"""Camera-only near-object falloff. Drivers are single property links.
No expression, embedded script or frame handler. Secondary rays keep their shadows."""
from __main__ import bpy,node,link,setv,sc
def reference(t,label,path,y):
    n=node(t,'ShaderNodeValue',-1330,y);n.label=label
    driver=n.outputs[0].driver_add('default_value').driver
    driver.type='AVERAGE'
    v=driver.variables.new();v.type='SINGLE_PROP';v.name='camera'
    ref=v.targets[0];ref.id_type='SCENE';ref.id=sc;ref.data_path=path
    return n
def math(t,name,x,y,a,b,ao=0,bo=0):
    n=node(t,'ShaderNodeMath',x,y);n.operation=name
    for v,i,out in [(a,0,ao),(b,1,bo)]:
        if isinstance(v,(float,int)):setv(n,i,v)
        else:link(t,v,out,n,i)
    return n
def lens_guard(actors):
    tree=bpy.data.node_groups.new('Pelagia · Near-lens falloff','ShaderNodeTree')
    tree.interface.new_socket(name='Fade',in_out='OUTPUT',socket_type='NodeSocketFloat')
    target=node(tree,'NodeGroupOutput',675,90)
    info=node(tree,'ShaderNodeObjectInfo',-1310,-365)
    near=reference(tree,'Near plane','camera.data.clip_start',607)
    tag=reference(tree,'Subject','camera.pass_index',-153)
    active=math(tree,'GREATER_THAN',-938,-668,tag,.5)
    tracked=math(tree,'COMPARE',-934,-357,tag,info,0,'Object Index')
    setv(tracked,2,.492)
    allow=math(tree,'SUBTRACT',-642,-472,active,tracked)
    where=node(tree,'ShaderNodeVectorTransform',-1362,336)
    where.vector_type='POINT';where.convert_from='OBJECT';where.convert_to='CAMERA'
    setv(where,'Vector',(0.,0.,0.))
    depth=node(tree,'ShaderNodeSeparateXYZ',-1080,343)
    link(tree,where,0,depth,0)
    size=node(tree,'ShaderNodeVectorTransform',-1080,56)
    size.vector_type='VECTOR';size.convert_from='OBJECT';size.convert_to='WORLD'
    setv(size,'Vector',(1.,0.,0.))
    span=node(tree,'ShaderNodeVectorMath',-809,32);span.operation='LENGTH'
    link(tree,size,0,span,0)
    gap=math(tree,'ADD',-812,431,near,depth,0,'Z')
    ratio=math(tree,'DIVIDE',-606,270,gap,span,0,'Value')
    fall=node(tree,'ShaderNodeMapRange',-368,257)
    fall.interpolation_type='SMOOTHERSTEP';fall.clamp=True
    link(tree,ratio,0,fall,0);setv(fall,'From Min',-.852);setv(fall,'From Max',-.546)
    gate=math(tree,'MULTIPLY',-68,254,fall,allow)
    path=node(tree,'ShaderNodeLightPath',-224,-207)
    mask=math(tree,'MULTIPLY',225,234,gate,path,0,'Is Camera Ray');mask.use_clamp=True
    link(tree,mask,0,target,0)
    materials=set()
    for skin,rec in actors:
        for o in [skin,*[obj for obj in skin.children if obj.type=='CURVES']]:
            o.pass_index=rec['num']
            for m in o.data.materials:materials.add(m)
    for m in materials:
        t=m.node_tree
        out=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL')
        source=out.inputs['Surface'].links[0].from_socket
        gate=node(t,'ShaderNodeGroup',352,503);gate.node_tree=tree
        trans=node(t,'ShaderNodeBsdfTransparent',356,-229)
        blend=node(t,'ShaderNodeMixShader',659,231)
        link(t,gate,0,blend,0);t.links.new(source,blend.inputs[1]);link(t,trans,0,blend,2)
        link(t,blend,0,out,0);out.location=(965,249)
    bpy.context.view_layer.update()
    print('Camera falloff:',len(materials),'materials',flush=True)