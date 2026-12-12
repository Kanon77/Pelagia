"""Stable curve roots on a skinned toy. A separate non-overlapping UV atlas
is used for attachment, leaving the shared painted textile UVs unchanged."""
from __main__ import arr,xyz,flat,sc,args,bpy,np,velvet,Vector
import math
_witnesses=[]
def strand_group():
    tree=bpy.data.node_groups.get('Pelagia · Coat follows skin')
    if tree is not None:return tree
    tree=bpy.data.node_groups.new('Pelagia · Coat follows skin','GeometryNodeTree')
    tree.is_modifier=True
    for io in ('INPUT','OUTPUT'):
        tree.interface.new_socket(name='Curves',in_out=io,socket_type='NodeSocketGeometry')
    source=tree.nodes.new('NodeGroupInput');source.location=(-310,100)
    deform=tree.nodes.new('GeometryNodeDeformCurvesOnSurface');deform.location=(-80,100)
    target=tree.nodes.new('NodeGroupOutput');target.location=(210,100)
    tree.links.new(source.outputs[0],deform.inputs[0]);tree.links.new(deform.outputs[0],target.inputs[0])
    return tree

def attach(h,skin,triangles,bary,ids):
    me=skin.data
    total=len(me.polygons);side=math.ceil(math.sqrt(total))
    indices=np.arange(total,dtype='i')
    origin=np.column_stack((indices%side,indices//side)).astype('f')
    # 25 percent gap between each pair of triangles prevents neighbouring
    # UV islands from capturing an edge sample after float quantisation.
    corners=np.array([[.125,.125],[.875,.125],[.125,.875]],dtype='f')
    uv=(corners[None,:,:]+origin[:,None,:])/side
    atlas=me.uv_layers.new(name='Coat anchors',do_init=False)
    atlas.uv.foreach_set('vector',flat(uv))
    me.uv_layers.active_index=0
    me.uv_layers[0].active_render=True
    hair=h.data;hair.surface=skin;hair.surface_uv_map=atlas.name
    skin.add_rest_position_attribute=True
    root=hair.attributes.get('surface_uv_coordinate') or hair.attributes.new('surface_uv_coordinate','FLOAT2','CURVE')
    root.data.foreach_set('vector',flat((origin[triangles]+bary@corners)/side))
    mod=h.modifiers.new('Follow armature  /  随体短绒','NODES')
    mod.node_group=strand_group()
    subset=np.linspace(0,len(triangles)-1,83,dtype=int)
    _witnesses.append((h,skin,subset,ids[subset],bary[subset]))
    h['dimensions']='3 controls · combed pile · 0.002–0.009 body lengths'
    h['roots']=len(bary)
    h.hide_select=True

def coats(actors):
    if args.coat<=0:return
    count={'shark':598000,'octo':687000,'turtle':560000,'ray':273000,'clown':91500,'tang':72700}
    for skin,rec in actors:
        kind=rec['kind']
        if kind not in count:continue
        density=args.coat*count[kind]
        if kind in ('clown','tang') and rec['num'] in (7,12):density*=1.65
        dye=arr(rec['color'])
        if dye.shape[1]==3:dye=np.column_stack([dye,np.ones(len(dye),dtype='f')])
        velvet(skin,rec,xyz(arr(rec['position'])),arr(rec['index'],3),dye,arr(rec['uv']),round(density),skin.users_collection[0],True)
    check_strands()
    print('Fibre total:',sum(h['roots'] for h,*_ in _witnesses),flush=True)

def check_strands():
    count=0;peak=0;worst=None
    for f in sorted({1,sc.frame_end//2,sc.frame_end}):
        sc.frame_set(max(f,1))
        deps=bpy.context.evaluated_depsgraph_get()
        for h,obj,selection,vtx,weights in _witnesses:
            coat=h.evaluated_get(deps).data
            geo=obj.evaluated_get(deps).data
            for idx,pts,b in zip(selection,vtx,weights):
                root=coat.points[int(idx)*3].position
                p=sum((geo.vertices[int(j)].co*float(w) for j,w in zip(pts,b)),Vector())
                err=(root-p).length;count+=1
                if err>peak:peak=err;worst=(obj.name,int(idx),f)
    print('Coat attachment:',count,'anchor checks; max root depth',peak,'at',worst,flush=True)
    if peak>.00049:raise ValueError('Detached coat '+str(worst))
    sc.frame_set(1)