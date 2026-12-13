"""Blender 5.0+ batch bridge. Use tools/export_scene.mjs first. Local files only."""
from pathlib import Path
import math,sys,os,json,argparse,warnings
import bpy
import numpy as np
from mathutils import Vector,Matrix
from math import sin,cos,pi,sqrt
warnings.filterwarnings("ignore",category=DeprecationWarning)
parser=argparse.ArgumentParser()
def arg(name, default, kind=str):
    parser.add_argument('--'+name,default=default,type=kind)
arg('cache','blender/cache')
arg('out','blender/renders')
arg('look','shark')
arg('name','preview')
arg('samples',24,int)
arg('width',1280,int)
arg('height',800,int)
arg('coat',1.0,float)
arg('save','')
arg('device','OPTIX')
arg('seed',457,int)
arg('still',1,int)
arg('mode','studio')
arg('views','main,side,front,back')
arg('time',0.0,float)
arg('turn',0.0,float)
arg('render',1,int)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
cache=Path(args.cache);out=Path(args.out);out.mkdir(parents=True,exist_ok=True)
data=json.loads((cache/'habitat.json').read_text(encoding='utf8'))
binary=(cache/'habitat.bin').read_bytes()
dtypes={'Uint8Array':'u1','Uint16Array':'<u2','Uint32Array':'<u4','Float32Array':'<f4'}
def arr(record,size=0):
    typ=np.dtype(dtypes[record['type']])
    items=np.frombuffer(binary,dtype=typ,count=record['bytes']//typ.itemsize,offset=record['offset'])
    width=record.get('size',size)
    return items.reshape(-1,width) if width else items
def xyz(p):
    pts=p[:,[0,2,1]].copy()
    pts[:,1]*=-1
    return np.ascontiguousarray(pts,dtype='f')
def flat(a,typ='f'):return np.ascontiguousarray(a,dtype=typ).ravel()
X=Matrix.Rotation(pi/2,4,'X')
def space(mat):
    return X@Matrix(np.array(mat).reshape((4,4)).T)@X.inverted()

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='Pelagia'
sc.render.engine='CYCLES'
sc.render.resolution_x=args.width;sc.render.resolution_y=args.height
sc.render.resolution_percentage=100
sc.render.film_transparent=False
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGB'
sc.render.image_settings.color_depth='8'
sc.render.fps=round(data['fps'])
sc.render.filepath=str(out/(args.name+'.png'))
sc.cycles.samples=args.samples
sc.cycles.max_bounces=8
sc.cycles.diffuse_bounces=3
sc.cycles.glossy_bounces=4
sc.cycles.transmission_bounces=8
sc.cycles.transparent_max_bounces=12
sc.cycles.volume_bounces=2
sc.cycles.use_denoising=True
sc.cycles.denoiser='OPENIMAGEDENOISE'
sc.cycles.denoising_use_gpu=True
sc.cycles.use_adaptive_sampling=True
sc.cycles.adaptive_threshold=.015
sc.cycles.seed=args.seed
sc.cycles.caustics_reflective=False
sc.cycles.caustics_refractive=False
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=0
if args.device!='CPU':
    prefs=bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type=args.device
        devices=prefs.get_devices_for_type(args.device)
        for d in devices:d.use=d.type==args.device
        if any(d.use for d in devices):sc.cycles.device='GPU'
    except Exception as exc:print('Cycles CPU fallback',exc)

def collection(name,parent=None):
    c=bpy.data.collections.new(name)
    (parent if parent else sc.collection).children.link(c)
    return c
animals=collection('01  •  Pelagic residents')
reef=collection('02  •  Reef')
water=collection('03  •  Water and glass')
studio=collection('04  •  Studio')
lights=collection('05  •  Lighting')
views=collection('06  •  Cameras')
def obj(name,block,coll):
    o=bpy.data.objects.new(name,block)
    coll.objects.link(o)
    return o
def node(tree,kind,x=0,y=0):
    n=tree.nodes.new(kind)
    n.location=(x,y)
    return n
def mat(name):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    t=m.node_tree;t.nodes.clear()
    sh=node(t,'ShaderNodeBsdfPrincipled',0,200)
    output=node(t,'ShaderNodeOutputMaterial',360,200)
    t.links.new(sh.outputs[0],output.inputs[0])
    return m,t,sh,output
def setv(n,k,v):
    n.inputs[k].default_value=v
def link(t,origin,outidx,to,idx):
    t.links.new(origin.outputs[outidx],to.inputs[idx])
def solid(name,c,rough=.6):
    m,t,b,_=mat(name)
    setv(b,'Base Color',(*c,1.));setv(b,'Roughness',rough)
    m.diffuse_color=(*c,1.)
    return m
def mesh_obj(name,pts,tri,coll,smooth=True,uv=None,dye=None):
    me=bpy.data.meshes.new(name)
    me.vertices.add(len(pts))
    me.vertices.foreach_set('co',flat(pts))
    me.loops.add(tri.size)
    me.loops.foreach_set('vertex_index',flat(tri,'i'))
    me.polygons.add(len(tri))
    me.polygons.foreach_set('loop_start',np.arange(0,tri.size,3,dtype='i'))
    me.update(calc_edges=True)
    if uv is not None:
        layer=me.uv_layers.new(name='Surface')
        layer.uv.foreach_set('vector',flat(uv[tri.ravel()]))
    if dye is not None:
        c=me.color_attributes.new(name='Dye',type='FLOAT_COLOR',domain='POINT')
        c.data.foreach_set('color',flat(dye))
    if smooth:me.polygons.foreach_set('use_smooth',np.ones(len(tri),dtype=bool))
    return obj(name,me,coll)
def look_at(o,target):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(name,position,target,lens=53,aperture=0):
    lensdata=bpy.data.cameras.new(name)
    o=obj(name,lensdata,views)
    o.location=position;look_at(o,target)
    lensdata.lens=lens;lensdata.clip_start=.008;lensdata.clip_end=160
    if aperture:
        lensdata.dof.use_dof=True
        lensdata.dof.focus_distance=(Vector(target)-o.location).length
        lensdata.dof.aperture_fstop=aperture
        lensdata.dof.aperture_blades=9
    sc.camera=o
    return o
def light(name,position,target,w,c,size=1.,kind='AREA'):
    ld=bpy.data.lights.new(name,kind);l=obj(name,ld,lights)
    l.location=position;look_at(l,target)
    ld.energy=w;ld.color=c
    if kind=='AREA':ld.shape='DISK';ld.size=size
    if kind=='SUN':ld.angle=size
    return l
def world(c,intensity):
    w=bpy.data.worlds.new('Atmosphere')
    w.use_nodes=True;sc.world=w
    setv(w.node_tree.nodes.get('Background'),'Color',(*c,1))
    setv(w.node_tree.nodes.get('Background'),'Strength',intensity)
    return w
def attribute(t,name,x,y):
    a=node(t,'ShaderNodeAttribute',x,y);a.attribute_name=name
    return a
def linear(x):return np.where(x < .04045, x/12.92, ((x+.055)/1.055)**2.4)
def maps(i):
    rec=data['maps'][i]
    tex=arr(rec['data']).reshape((rec['height'],rec['width'],4)).astype('f')*(1/255)
    if rec['srgb']:tex[:,:,:3]=linear(tex[:,:,:3])
    return tex
def map_image(i):
    key='Pelagia Atlas '+str(i)
    img=bpy.data.images.get(key)
    if img is None:
        rec=data['maps'][i]
        tex=maps(i)
        img=bpy.data.images.new(key,rec['width'],rec['height'],alpha=True,float_buffer=True)
        img.colorspace_settings.name='Non-Color'
        img.pixels.foreach_set(flat(tex));img.pack()
    return img
def surface_material(rec):
    kind=rec['kind'];reefmesh=kind=='reef';jelly=kind=='jelly'
    key=rec['name']+' / '+str(rec['map'])+' / '+str(rec['opacity'])
    if bpy.data.materials.get(key):return bpy.data.materials[key]
    m,t,b,output=mat(key)
    dye=attribute(t,'Dye',-940,310);pigment=dye
    if rec['map']>=0:
        tex=node(t,'ShaderNodeTexImage',-970,15);tex.image=map_image(rec['map'])
        tex.extension='REPEAT' if reefmesh else 'EXTEND'
        mix=node(t,'ShaderNodeMixRGB',-523,230);mix.blend_type='MULTIPLY'
        setv(mix,0,1.);link(t,dye,0,mix,1);link(t,tex,0,mix,2)
        pigment=mix
    link(t,pigment,0,b,'Base Color')
    setv(b,'Roughness',.79)
    setv(b,'Specular IOR Level',.24)
    if jelly:
        setv(b,'Transmission Weight',.26)
        setv(b,'Roughness',.25)
        setv(b,'IOR',1.11)
        setv(b,'Emission Strength',.24)
        link(t,dye,0,b,'Emission Color');link(t,dye,'Alpha',b,'Alpha')
    else:
        if not reefmesh:
            setv(b,'Sheen Weight',.28);setv(b,'Sheen Roughness',.76)
            link(t,pigment,0,b,'Sheen Tint')
        texco=node(t,'ShaderNodeTexCoord',-1090,-380)
        texture=node(t,'ShaderNodeTexNoise',-777,-385)
        setv(texture,'Scale',125 if reefmesh else 520)
        setv(texture,'Detail',3.);setv(texture,'Roughness',.64)
        link(t,texco,'Object',texture,'Vector')
        bump=node(t,'ShaderNodeBump',-378,-260)
        setv(bump,'Strength',.34 if reefmesh else .27);setv(bump,'Distance',.008 if reefmesh else .00088)
        link(t,texture,'Fac',bump,'Height');link(t,bump,'Normal',b,'Normal')
    return m


def velvet(o,rec,pts,tri,dye,uv,count,coll,mobile=False):
    if count<100:return None
    rnd=np.random.default_rng(args.seed+rec['num'])
    p=pts[tri]
    face=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
    areas=np.linalg.norm(face,axis=1)
    if 'finish' in rec:
        mask=arr(rec['finish']).ravel()[tri].max(axis=1)
        areas*=mask<.5
    totals=areas.cumsum(dtype='d')
    indices=np.searchsorted(totals,(np.arange(count)+rnd.random(count))*totals[-1]/count)
    ids=tri[indices]
    alpha=rnd.random((count,3)).astype('f')
    alpha[:,:2]=np.where(alpha[:,0:1]+alpha[:,1:2]>1,1-alpha[:,:2],alpha[:,:2])
    alpha[:,2]=1-alpha[:,0]-alpha[:,1]
    def blend(v):
        return np.einsum('ijk,ij->ik',v[ids],alpha)
    root=blend(pts)
    col=blend(dye)
    if rec['map']>=0:
        im=maps(rec['map'])
        st=np.minimum(np.maximum(0,(blend(uv)*im.shape[1::-1]).astype('i')),np.array(im.shape[1::-1])-1)
        col*=im[st[:,1],st[:,0]]
    def unit(v):
        return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),.0000001)
    normals=np.zeros_like(pts)
    for k in range(3):np.add.at(normals,tri[:,k],face)
    n=unit(blend(unit(normals)))
    valid=col[:,:3].max(axis=1)>.058
    n=n[valid];root=root[valid];col=col[valid];count=len(root)
    hair=bpy.data.hair_curves.new(o.name+' · Groom')
    h=obj(o.name+' · Velvet',hair,coll)
    h.parent=o
    hair.add_curves([3]*count)
    lean=rnd.normal(0,.27,(count,3))+np.array([-.57,.012,-.24])
    lean[:,1]+=.22*np.sin(root[:,0]*33+root[:,2]*48)
    lean-=n*(n*lean).sum(axis=1,keepdims=True)
    lng=(.00224+.0029*rnd.random((count,1))+.0036*rnd.random((count,1))**14)
    # Shear the pile around embroidery so that a dark thread never disappears
    # under fibres from the surface beneath it. Neighbourhoods are quantized
    # in garment space, including the curl around the tongue and flippers.
    if 'finish' in rec:
        # Fractional trim is a short pile on the felt teeth. Full trim
        # marks embroidery and lining, excluded from the groom above.
        pile=mask[indices[valid]]
        short=pile>0
        lng[short,0]*=pile[short]
        trim=pts[arr(rec['finish']).ravel()>.5]
        if len(trim):
            def grid(p):
                cells=np.floor(p*285).astype(np.int32)
                return cells[:,0]+512*cells[:,1]+262144*cells[:,2]
            keys=grid(root)
            shaped=np.unique(grid(trim))
            neighbourhood=(np.arange(-1,2,dtype=np.int32)[:,None,None]*262144+np.arange(-1,2,dtype=np.int32)[None,:,None]*512+np.arange(-1,2,dtype=np.int32)[None,None,:]).ravel()
            collar=np.unique((shaped[:,None]+neighbourhood[None,:]).ravel())
            inside=collar[np.searchsorted(collar,keys).clip(0,len(collar)-1)]==keys
            lng[inside]*=.282
    if rec['kind']=='octo':
        lean[:,0]+=.57+root[:,0]*.26
        lean[:,1]+=root[:,1]*.46
        lean[:,2]-=.134
        lng*=1.16
    if rec['kind']=='ray':lng*=.82
    start=root-n*.00027
    lean-=n*(n*lean).sum(axis=1,keepdims=True)
    end=root+lng*(n*.918+lean*.78)
    mid=(start+end)*.5+lng*(n*.18+rnd.normal(0,.082,(count,3)))
    hair.attributes['position'].data.foreach_set('vector',flat(np.stack([start,mid,end],1)))
    radius=hair.attributes.get('radius') or hair.attributes.new('radius','FLOAT','POINT')
    radius.data.foreach_set('value',flat((rnd.random((count,1))*.35+.83)*np.array([.000604,.000421,.000053])))
    col[:,:3]*=rnd.uniform(.81,1.22,(count,1))
    attr=hair.attributes.new('Fibre','FLOAT_COLOR','CURVE')
    attr.data.foreach_set('color',flat(col))
    print(o.name,'strands',count)
    m=bpy.data.materials.get('Combed velour')
    if not m:
        m,t,b,_=mat('Combed velour')
        fibre=attribute(t,'Fibre',-400,130)
        link(t,fibre,'Color',b,'Base Color')
        setv(b,'Roughness',.79)
        setv(b,'Specular IOR Level',.26)
        setv(b,'Sheen Weight',.23)
        link(t,fibre,'Color',b,'Sheen Tint')
    hair.materials.append(m)
    if mobile:
        from grooming import attach
        attach(h,o,indices[valid],alpha[valid],ids[valid])
    return h

def import_mesh(rec,coll,studio_obj=False,coat=0):
    tri=arr(rec['index'],3)
    pts=xyz(arr(rec.get('posed',rec['position']),3))
    uv=arr(rec['uv'])
    dye=arr(rec['color'])
    if dye.shape[1]==3:dye=np.column_stack([dye,np.ones(len(dye),dtype='f')])
    label=rec['name']+' • %02d'%rec['num']
    o=mesh_obj(label,pts,tri,coll,True,uv,dye)
    o.data.materials.append(surface_material(rec))
    if not studio_obj:o.matrix_world=space(rec['transforms'][0])
    else:o.scale=space(rec['transforms'][0]).to_scale()/rec['scale']
    if coat>0 and rec['kind'] not in ['jelly','reef']:
        velvet(o,rec,pts,tri,dye,uv,round(coat),coll)
    return o

def studio_lighting():
    world((.55,.74,1.),.36)
    light('01 • Window key',(-.22,-1.7,2.1),(0,0,0),110.,(1.,.945,.84),1.78)
    light('02 • Bounce',(1.4,-.54,1.1),(0,0,.1),40.,(.75,.918,1.),1.05)
    light('03 • Rim',(-.67,.9,.82),(0,0,0),100.,(.79,.883,1.),.72)
    light('04 • Low fill',(.54,-1.2,-.08),(0,0,0),13.,(1.,.86,.70),1.2)
def studio_shot():
    studio_lighting()
    chosen=next(x for x in data['meshes'] if x['kind']==args.look)
    objs=[]
    for rec in data['meshes']:
        if rec['num']==chosen['num']:
            o=import_mesh(rec,animals,True,args.coat*245000)
            objs.append(o)
    bpy.context.view_layer.update()
    low=min((o.matrix_world@v.co).z for o in objs for v in o.data.vertices)
    floor=low-.009
    path=[(-8,floor),(.53,floor)]
    for j in range(1,31):
        a=j*pi/60;path.append((.53+.77*sin(a),floor+.77*(1-cos(a))))
    path.append((1.3,6))
    pts=[(x,y,z) for y,z in path for x in (-7,7)]
    tri=[v for i in range(0,len(pts)-2,2) for v in ((i,i+1,i+2),(i+1,i+3,i+2))]
    backdrop=mesh_obj('Soft aqua cyclorama',np.array(pts),np.array(tri),studio)
    backdrop.data.materials.append(solid('Lagoon blue',(.155,.338,.364),.77))
    angle=args.turn*pi/180 + {'octo':1.26,'ray':1.0,'shark':.45,'turtle':.59}.get(args.look,.35)
    length={'octo':2.84,'jelly':3.14,'ray':2.13}.get(args.look,2.1)
    elev={'octo':.49,'ray':.97,'shark':.159,'turtle':.46}.get(args.look,.19)
    ctr=(0,0, .045 if args.look in ['shark','octo','turtle'] else 0)
    cam=camera('Fibre proof',(length*cos(elev)*sin(angle),-length*cos(elev)*cos(angle),length*sin(elev)+ctr[2]),ctr,60,8.)
    cam.data.dof.focus_distance=max(.2,length-.173)

# Studio plates share the exact WebGL mesh, map and pose at the capture time.
# Locations are separated in the editable file to allow work on one animal at a time.
DESIGN={
 'shark': ('洄星', '鲸鲨', .596, .202, 615000),
 'turtle':('青团', '绿海龟', .848, .503, 597000),
 'ray':   ('风筝', '蝠鲼', 1.257, .806, 327000),
 'clown': ('蜜柑', '小丑鱼', .444, .205, 328000),
 'tang':  ('柠黄', '黄高鳍刺尾鱼', .54, .245, 396000),
 'octo':  ('桃桃', '章鱼', 1.252, .397, 744000),
 'jelly': ('云朵', '水母', .266, .24, 0)
}
def place_camera(name,pts,a,e,hero=False,margin=1.12):
    direction=Vector((sin(a)*cos(e),-cos(a)*cos(e),sin(e)))
    rot=direction.to_track_quat('Z','Y').to_matrix()
    projection=pts@np.asarray(rot)
    lo=projection.min(axis=0);hi=projection.max(axis=0)
    ctr=Vector((lo+hi)*.5)
    focus=rot@ctr
    pw=(hi-lo)[:2];aspect=args.width/args.height
    w=max(float(pw[0]),float(pw[1])*aspect)*margin
    lens=63.
    length=lens/36*w
    if hero:
        # Exact projected extents after perspective, including fins toward camera.
        coords=projection-np.asarray(ctr)
        length=(np.maximum(abs(coords[:,0]),abs(coords[:,1])*aspect)*(margin*2*lens/36)+coords[:,2]).max()
    cam=camera(name,focus+direction*length,focus,lens,11 if hero else 0)
    if not hero:
        cam.data.type='ORTHO';cam.data.ortho_scale=w
    else:cam.data.dof.focus_distance=max(.2,length-.31*(hi[2]-lo[2]))
    return cam

def plate_stage():
    world((.524,.746,1.),.306)
    # A broad wraparound window. Each station has the same local lighting.
    width=19.
    path=[(-9,0),(2.05,0)]
    for j in range(1,37):
        a=j*pi/72
        path.append((2.05+1.76*sin(a),1.76*(1-cos(a))))
    path.append((3.81,10))
    pts=[(x,y,z) for y,z in path for x in (-width,width)]
    tri=[v for i in range(0,len(pts)-2,2) for v in ((i,i+1,i+2),(i+1,i+3,i+2))]
    screen=mesh_obj('Lagoon cyclorama',np.array(pts),np.array(tri),studio)
    textile=solid('Blue linen',(.144,.309,.385),.888)
    dark=solid('Night linen',(.01,.051,.081),.84)
    screen.data.materials.append(textile)
    screen.visible_shadow=False
    def box(name,p,aim,w,c,l,h):
        source=light(name,p,aim,w,c,l)
        source.data.shape='RECTANGLE';source.data.size_y=h
        return source
    box('01 • Linen skylight',(-.8,-2.12,4.07),(0,0,0),1265,(1.,.96,.864),25,3.7)
    box('02 • Ceiling bounce',(0,1.16,2.41),(0,0,.1),696,(.813,.927,1.),25,1.12)
    box('03 • Strip reflection',(0,1.1,1.45),(0,0,.35),294,(.659,.879,1.),25,.59)
    box('04 • Low fill',(0,-2,.246),(0,0,.48),148,(.84,.908,1.),25,.86)
    light('05 • Directional key',(5.4,-2.4,5.78),(0,0,0),1.73,(1.,.946,.839),.34,'SUN')
    return screen,textile,dark

def plates():
    screen,textile,dark=plate_stage()
    stations=[];allpts=[]
    for i,(kind,(name,label,a,e,n)) in enumerate(DESIGN.items()):
        if args.look not in ['all',kind]:continue
        chosen=next(x for x in data['meshes'] if x['kind']==kind)
        title='%02d · %s · %s'%(1+i,name,label)
        coll=collection(title,animals)
        pts=[];objs=[]
        for rec in data['meshes']:
            if rec['num']!=chosen['num']:continue
            o=import_mesh(rec,coll,True,args.coat*n)
            objs.append(o)
            pts.append(xyz(arr(rec['posed'],3))*np.array(o.scale))
        points=np.vstack(pts)
        offset=Vector(((i-3)*2.138,0.,.008-float(points[:,2].min())))
        for obj0 in objs:obj0.location=offset
        points+=np.array(offset);allpts.append(points)
        front=pi/2
        shots={'main':(a,e),'side':(0,0),'front':(front,.001),'back':(.0001,pi/2-.001)}
        if kind in ['octo','ray','jelly']:shots['back']=(pi/2,pi/2-.001)
        angles={}
        for view,(az,el) in shots.items():
            angles[view]=place_camera(title+' / '+view,points,az,el,view=='main',1.126 if view=='main' else 1.12)
        stations.append((kind,coll,angles))
    bpy.context.view_layer.update()
    w,h=args.width,args.height
    sc.view_settings.exposure=-.718
    sc.render.image_settings.color_mode='RGBA'
    for kind,coll,angles in stations:
        for _,other,_ in stations:other.hide_render=other!=coll
        screen.data.materials[0]=dark if kind=='jelly' else textile
        for view,cam in angles.items():
            if not args.render or view not in args.views.split(','):continue
            hero=view=='main'
            studio.hide_render=not hero
            sc.render.film_transparent=not hero
            sc.render.resolution_percentage=100 if hero else 68
            sc.cycles.samples=args.samples if hero else max(10,int(.65*args.samples))
            sc.render.filepath=str(out/(args.name+'-'+kind+'-'+view+'.png'))
            sc.camera=cam
            bpy.ops.render.render(write_still=True)
    if args.save:
        for _,coll,_ in stations:coll.hide_render=False
        screen.data.materials[0]=textile
        sc.render.film_transparent=False
        studio.hide_render=False
        sc.render.image_settings.color_mode='RGB'
        sc.render.resolution_percentage=100
        sc.cycles.samples=64
        sc.camera=stations[0][-1]['main']
        sc.render.filepath='//renders/Atelier'
        sc['description']='Pelagia · 海晶球造型室  /  模型依序排列，选择相机查看每种动物的四个角度。'
        file=Path(args.save).resolve()
        file.parent.mkdir(parents=True,exist_ok=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True)

def finish():
    if args.save:
        path_preview=sc.render.filepath
        sc.render.filepath='//renders/Pelagia-'
        file=Path(args.save).resolve()
        file.parent.mkdir(parents=True,exist_ok=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True)
        sc.render.filepath=path_preview
    if args.render:
        bpy.ops.render.render(write_still=True)

if args.mode=='studio':
    studio_shot()
    finish()
elif args.mode=='plates':
    plates()
elif args.mode in ('rig','habitat'):
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from rigs import make_school,check_poses
    actors=make_school(animals,reef)
    check_poses(actors)
    if args.mode=='habitat':
        from globe import exhibit
        exhibit(actors)
    sc.frame_set(min(sc.frame_end,max(sc.frame_start,args.still)))
    if args.mode=='habitat' and args.save:
        from workspace import prepare
        prepare()
    finish()
