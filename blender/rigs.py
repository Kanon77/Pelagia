"""Convert Three.js skinning into editable Blender 5 actions and bone groups."""
import bpy
import numpy as np
from mathutils import Matrix,Vector
from __main__ import arr, space, xyz, flat, obj, import_mesh, data, sc

NAMES=dict(shark='洄星 · 鲸鲨',turtle='青团 · 海龟',clown='蜜柑 · 小丑鱼',tang='柠黄 · 刺尾鱼',
           octo='桃桃 · 章鱼',ray='风筝 · 蝠鲼',jelly='云朵 · 水母')
class Keys:
    """Write each curve in one allocation, linear between simulation samples."""
    def __init__(self,id_block,caption):
        self.action=bpy.data.actions.new(caption)
        slot=self.action.slots.new(id_block.id_type,id_block.name)
        layer=self.action.layers.new('Performance')
        strip=layer.strips.new(type='KEYFRAME')
        self.channels=strip.channelbag(slot,ensure=True).fcurves
        track=id_block.animation_data_create()
        track.action=self.action
        track.action_slot=slot
    def curve(self,path,values,index=0,frames=None):
        values=np.asarray(values,'f')
        f=self.channels.new(data_path=path,index=index)
        count=len(values)
        if frames is None:frames=np.arange(1,count+1,dtype='f')
        f.keyframe_points.add(count)
        f.keyframe_points.foreach_set('co',flat(np.column_stack((frames,values))))
        f.keyframe_points.foreach_set('interpolation',np.ones(count,dtype='i'))
        f.update()
    def trs(self,owner,transforms):
        owner.rotation_mode='QUATERNION'
        buf=np.empty((len(transforms),10),'f')
        last=None
        for i,matrix in enumerate(transforms):
            p,q,s=matrix.decompose()
            if last is not None and q.dot(last)<0:q.negate()
            last=q
            buf[i]=(*p,*q,*s)
        for name,start,k,identity in [('location',0,3,(0,0,0)),('rotation_quaternion',3,4,(1,0,0,0)),('scale',7,3,(1,1,1))]:
            path=owner.path_from_id(name)
            values=buf[:,start:start+k]
            if np.max(np.abs(values-identity))<.000004:continue
            setattr(owner,name,values[0])
            for i in range(k):
                if np.ptp(values[:,i])<.000002:continue
                self.curve(path,values[:,i],i)

def names(rec,n):
    k=rec['kind']
    if k=='octo':return ['Pelvis','Mantle']+['Arm.%02d.%02d'%(i//12+1,i%12+1) for i in range(n-2)]
    if k=='shark':return ['Pelvis']+['Spine.%02d'%i for i in range(11)]+['Fin.L','Fin.ext.L','Fin.R','Fin.ext.R']
    if k=='turtle':return ['Pelvis','Neck','Humerus.L','Flipper.L','Paddle.L','Humerus.R','Flipper.R','Paddle.R']
    if k=='ray':return ['Pelvis']+['Tail.%02d'%i for i in range(5)]+['Wing.%s.%02d'%(side,i) for side in ['L','R'] for i in range(7)]
    if k=='jelly':return ['Bell']+['Tendril.%d.%d'%(i//7+1,i%7+1) for i in range(n-1)]
    return ['Pelvis']+['Spine.%02d'%i for i in range(n-3)]+['Fin.L','Fin.R']

def skin(mesh,rec,labels):
    groups=[mesh.vertex_groups.new(name=k) for k in labels]
    bones=arr(rec['skinIndex']);weights=arr(rec['skinWeight'])
    vi,col=np.nonzero(weights>1e-9)
    val=weights[vi,col]
    bone=bones[vi,col].astype('i8')
    # Most points on any one seam share the exact same source bone blend.
    key=(bone<<32)|val.view('u4')
    order=np.argsort(key,kind='stable')
    cuts=np.flatnonzero(np.diff(key[order]))+1
    for indices in np.split(order,cuts):
        j=indices[0]
        groups[bone[j]].add(vi[indices].tolist(),float(val[j]),'REPLACE')

def armature(mesh,rec,coll,label,action=True):
    bind=[space(b) for b in rec['bind']]
    n=len(bind);parents=rec['parents'];labels=names(rec,n)
    assert len(labels)==n,(label,n,len(labels))
    block=bpy.data.armatures.new(label+' · Skeleton')
    block.display_type='STICK'
    rig=obj(label+' · Rig',block,coll)
    rig.show_in_front=False
    rig['pelagia_id']=rec['num'];rig['kind']=rec['kind']
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    heads=[b.translation for b in bind]
    parts=[]
    for i,tag in enumerate(labels):
        parent=parents[i]
        joint=block.edit_bones.new(tag)
        h=heads[i];v=Vector((0,0,.1))
        child=next((j for j in range(n) if parents[j]==i and (heads[j]-h).length>.0001),None)
        if child is not None:v=heads[child]-h
        elif i and (h-heads[parent]).length>.0001:v=(h-heads[parent])*.59
        if i==0:v=Vector((0,0,.088))
        if i==1 and rec['kind']=='octo':v=Vector((0,0,.245))
        if v.length<.008:v.normalize();v*=.008
        joint.head=h;joint.tail=h+v
        if parent>=0:joint.parent=parts[parent]
        parts.append(joint)
    bpy.ops.object.mode_set(mode='OBJECT');rig.select_set(False)
    skin(mesh,rec,labels)
    mesh.parent=rig
    mesh.matrix_parent_inverse.identity()
    mesh.matrix_basis=Matrix.Identity(4)
    mod=mesh.modifiers.new('Pelagia · Skin','ARMATURE');mod.object=rig
    mod.use_deform_preserve_volume=False
    rest=[block.bones[name].matrix_local.copy() for name in labels]
    # A Blender bone has a Y-aligned display axis. Express each skinning
    # transformation on that rest frame, then solve for the relative pose.
    adjust=[b.inverted()@r for b,r in zip(bind,rest)]
    rel_inv=[r.inverted() if p<0 else r.inverted()@rest[p] for p,r in zip(parents,rest)]
    tracks=[[] for _ in range(n)]
    for frame in rec['bonePoses']:
        pose=[space(m)@b for m,b in zip(frame,adjust)]
        for i,p in enumerate(parents):
            relative=pose[i] if p<0 else pose[p].inverted()@pose[i]
            tracks[i].append(rel_inv[i]@relative)
    if action:
        k=Keys(rig,label+' · Swim')
        k.trs(rig,[space(m) for m in rec['transforms']])
        for i,tag in enumerate(labels):k.trs(rig.pose.bones[tag],tracks[i])
    else:
        rig.matrix_world=space(rec['transforms'][0])
        for i,tag in enumerate(labels):rig.pose.bones[tag].matrix_basis=tracks[i][0]
    return rig

def sway(mesh,rec):
    samples=rec['shape']
    if not samples:return
    mesh.shape_key_add(name='Rest',from_mix=False)
    anim=Keys(mesh.data.shape_keys,rec['name']+' · Drift')
    for i,s in enumerate(samples):
        frame=s['frame']+1
        block=mesh.shape_key_add(name='Water.%03d'%frame,from_mix=False)
        block.data.foreach_set('co',flat(xyz(arr(s['data'],3))))
        left=samples[i-1]['frame']+1 if i else frame-4
        right=samples[i+1]['frame']+1 if i<len(samples)-1 else frame+4
        anim.curve(block.path_from_id('value'),[0,1,0],frames=[left,frame,right])
    mesh.active_shape_key_index=0
    mesh.show_only_shape_key=False

def make_school(animals,reef):
    from __main__ import collection
    groups={};pairs=[];nrig=0;nbones=0
    for rec in data['meshes']:
        num=rec['num']
        if not num:
            o=import_mesh(rec,reef)
            o.name=rec['name']
            sway(o,rec)
        else:
            caption='%02d · %s'%(num,NAMES[rec['kind']])
            if num not in groups:groups[num]=collection(caption,animals)
            coll=groups[num]
            base=dict(rec);base.pop('posed',None)
            mesh=import_mesh(base,coll)
            if rec['kind']=='jelly':caption+=(' · 伞' if len(rec['bind'])==1 else ' · 触手')
            mesh.name=caption;mesh.data.name=caption+' · Body'
            mesh['pattern']=rec['kind'];mesh['number']=num
            rig=armature(mesh,rec,coll,caption)
            nrig+=1;nbones+=len(rig.data.bones)
            pairs.append((mesh,rec))
    sc.frame_start=1;sc.frame_end=data['frameCount']
    print('School:',len(groups),'individuals,',nrig,'rigs,',nbones,'bones',flush=True)
    return pairs

def check_poses(pairs):
    count=0;peak=0.;bad=None
    checks=sorted({w['frame'] for _,r in pairs for w in r.get('witness',[])})
    for f in checks:
        sc.frame_set(f+1)
        dg=bpy.context.evaluated_depsgraph_get()
        for o,rec in pairs:
            sample=next(w for w in rec['witness'] if w['frame']==f)
            evaluated=o.evaluated_get(dg)
            matrix=evaluated.matrix_world
            for j,x,y,z in sample['vertices']:
                d=(matrix@evaluated.data.vertices[j].co-Vector((x,y,z))).length
                if d>peak:peak=d;bad=(o.name,f+1,j)
                count+=1
    print('Pose verification:',count,'vertex checks; peak error',peak,'at',bad,flush=True)
    if peak>.00021:raise ValueError('Rig deviates from original pose '+str(bad))
    sc.frame_set(1)
    return count,peak