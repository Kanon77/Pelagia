"""Cycles staging for the native Pelagia animation. All scene data is native and self-contained."""
from __main__ import (args,data,bpy,np,Matrix,Vector,space,sc,collection,obj,mesh_obj,
                      mat,node,link,setv,flat,solid,light,world,camera,look_at,
                      animals,water,views,studio,lights,reef)
from rigs import Keys
from tidelight import environment,seascape,caustics,leaves,underwater,suspended
from pathlib import Path
from math import sin, cos, sqrt, asin, pi

RADIUS=5.
LEVEL=2.05
TIDE=-3.58
def ring_mesh(name,profile,segments,coll,pole=True):
    """Stitched rings in increasing z, with a south pole. Last ring is open."""
    p=[(0,0,profile[0][1])];faces=[]
    for i,(r,z) in enumerate(profile[1:]):
        for j in range(segments):
            a=j*2*pi/segments
            p.append((r*cos(a),r*sin(a),z))
            a=1+i*segments+j;b=1+i*segments+(j+1)%segments
            if i==0:faces.append((0,b,a))
            else:faces.extend(((a-segments,b-segments,b),(a-segments,b,a)))
    baseidx=len(faces)
    start=len(p)-segments
    if pole:
        p.append((0,0,profile[-1][1]));ix=len(p)-1
        for j in range(segments):
            faces.append((start+j,start+(j+1)%segments,ix))
    return mesh_obj(name,np.array(p),np.array(faces),coll),baseidx

def transparent_reflector(name,ior,scale,roughness,colour,pass_backface=True):
    # Leave the exhibit optically thin at the grazing angles of an underwater camera.
    m,t,s,out=mat(name);out.location=(840,220)
    s.location=(10,-80)
    setv(s,'Base Color',(*colour,1))
    setv(s,'Metallic',1.);setv(s,'Roughness',roughness)
    trans=node(t,'ShaderNodeBsdfTransparent',100,120)
    fresnel=node(t,'ShaderNodeFresnel',-810,370);setv(fresnel,'IOR',ior)
    geo=node(t,'ShaderNodeNewGeometry',-850,10)
    mul=node(t,'ShaderNodeMath',-578,387);mul.operation='MULTIPLY'
    link(t,fresnel,0,mul,0);setv(mul,1,scale);mul.use_clamp=True
    front=node(t,'ShaderNodeMath',-578,90);front.operation='SUBTRACT'
    setv(front,0,1.);setv(front,1,0.)
    if pass_backface:link(t,geo,'Backfacing',front,1)
    mask=node(t,'ShaderNodeMath',-305,309);mask.operation='MULTIPLY'
    link(t,mul,0,mask,0);link(t,front,0,mask,1)
    combine=node(t,'ShaderNodeMixShader',425,180)
    link(t,mask,0,combine,0);link(t,trans,0,combine,1);link(t,s,0,combine,2)
    link(t,combine,0,out,0)
    return m,t,s,fresnel,trans,combine

def globe_shell():
    r=RADIUS
    angles=np.linspace(-pi*.5,pi*.5,181)[:-1]
    profile=[(r*cos(a),r*sin(a)) for a in angles]
    shell,_=ring_mesh('01 · 硼硅薄壳  /  Crystal',profile,360,water)
    shell.data.vertices[-1].co.z=r
    glass,*_=transparent_reflector('Blown crystal   /   Fresnel',1.46,.86,.023,(.98,.999,1.))
    environment(glass.node_tree,glass.node_tree.nodes.get('Principled BSDF'),None,glass=True)
    glass.cycles.emission_sampling='NONE'
    shell.data.materials.append(glass)
    shell.visible_shadow=False;shell.display_type='WIRE'
    # Visible to the camera but never the object used when selecting a toy.
    shell.hide_select=True
    shell.data.update()
    r=RADIUS-.026
    angles=np.linspace(-pi*.5,asin(LEVEL/r),128)
    profile=[(r*cos(a),r*sin(a)) for a in angles]
    waterbody,_=ring_mesh('02 · 浅湾水体  /  Water body',profile,320,water)
    m,t,s,out=mat('Aquamarine   /   extinction per metre')
    t.nodes.remove(s)
    a=node(t,'ShaderNodeVolumeAbsorption',-284,320)
    setv(a,'Color',(.245,.755,.95,1));setv(a,'Density',.086)
    b=node(t,'ShaderNodeVolumeScatter',-284,90)
    setv(b,'Color',(.194,.824,1.,1));setv(b,'Density',.023)
    setv(b,'Anisotropy',.24)
    add=node(t,'ShaderNodeAddShader',-17,160)
    link(t,a,0,add,0);link(t,b,0,add,1);link(t,add,0,out,'Volume')
    waterbody.data.materials.append(m)
    waterbody.hide_select=True;waterbody.display_type='WIRE'
    return sqrt(r*r-LEVEL*LEVEL)

def roughen(t,bsdf,strength,distance,stretch,scale,falloff=.51,detail=3.,speed=0.,name=''):
    coords=node(t,'ShaderNodeTexCoord',-1410,-532)
    vec=node(t,'ShaderNodeVectorMath',-1190,-540);vec.operation='MULTIPLY'
    setv(vec,1,stretch);link(t,coords,'Object',vec,0)
    tex=node(t,'ShaderNodeTexNoise',-957,-540)
    setv(tex,'Scale',scale);setv(tex,'Detail',detail);setv(tex,'Roughness',falloff)
    link(t,vec,'Vector',tex,'Vector')
    if speed:
        tex.noise_dimensions='4D'
        k=Keys(t,name+' · Undulation')
        k.curve(tex.inputs['W'].path_from_id('default_value'),[.231,.231+sc.frame_end*speed/data['fps']],0,[1,sc.frame_end])
    bump=node(t,'ShaderNodeBump',-615,-500)
    setv(bump,'Strength',strength);setv(bump,'Distance',distance)
    link(t,tex,0,bump,'Height');link(t,bump,'Normal',bsdf,'Normal')
    return bump,tex,vec

def water_table(r):
    # A few non-aligned, pure travelling waves resolved on the mesh. Additional
    # short waves in shading. The contact with the bowl remains exactly anchored.
    n=86;segments=280
    surface,_=ring_mesh('03 · 涟漪  /  Ripples',np.column_stack([np.linspace(0,r,n+1),np.zeros(n+1)]),segments,water,False)
    surface.data.flip_normals()
    surface.data.update()
    surface.location.z=LEVEL+.001
    pts=np.empty(len(surface.data.vertices)*3,dtype='f')
    surface.data.vertices.foreach_get('co',pts)
    pts=pts.reshape(-1,3);x=pts[:,0];y=pts[:,1]
    envelope=np.minimum(1,np.maximum(0,(r-np.sqrt(x*x+y*y))*4.21))
    surface.shape_key_add(name='Calm',from_mix=False)
    k=Keys(surface.data.shape_keys,'Gentle capillaries')
    frames=np.arange(1,sc.frame_end+1,dtype='f')
    time=(frames-1)/data['fps']
    for i,(freq,az,amp,period) in enumerate([(4.87,1.76,.0107,2.55),(7.15,.61,.0086,2.13),(12.67,-1.86,.0031,1.39),(18.5,.92,.0028,1.17)]):
        a=(x*cos(az)+y*sin(az))*freq
        for j,phase in enumerate((0.,pi*.5)):
            key=surface.shape_key_add(name='Swell %d  ·  %d'%(i+1,j+1),from_mix=False)
            displacement=pts.copy()
            displacement[:,2]+=amp*envelope*np.cos(a-phase)
            key.data.foreach_set('co',flat(displacement));key.slider_min=-1
            k.curve(key.path_from_id('value'),np.cos(time*(pi*2/period)-phase))
    m,t,s,f,trans,combine=transparent_reflector('Air   /   water',1.333,1.,.037,(.85,.976,.99),False)
    bump,tex,vec=roughen(t,s,.36,.019,(1.,1.83,1.),3.11,.52,3.5,.128,'Water table')
    link(t,bump,'Normal',f,'Normal')
    refract=node(t,'ShaderNodeBsdfRefraction',120,-605)
    setv(refract,'IOR',1.24);setv(refract,'Roughness',.016)
    setv(refract,'Color',(.92,.994,1.,1.))
    link(t,bump,'Normal',refract,'Normal')
    link(t,refract,0,combine,1)
    environment(t,s,bump,cap=True)
    m.cycles.emission_sampling='NONE'
    surface.data.materials.append(m);surface.visible_shadow=False
    surface.display_type='WIRE'
    # The raised meniscus catches a narrow band of sky.
    ring=bpy.data.curves.new('Capillary rim','CURVE')
    ring.dimensions='3D';ring.bevel_depth=.013;ring.bevel_resolution=3
    ring.fill_mode='FULL';spline=ring.splines.new('POLY');spline.points.add(479);spline.use_cyclic_u=True
    for i,pt in enumerate(spline.points):
        t=i*pi/240
        pt.co=(r*cos(t),r*sin(t),LEVEL+.009,1)
    rim=obj('04 · 弯月面  /  Meniscus',ring,water)
    rim.visible_shadow=False
    rim.data.materials.append(solid('Edge of water',(.24,.758,.798),.17))
    return surface

def daylight():
    world((.371,.679,1.),.50)
    sun=light('01 · 窗外  /  Late morning',(6.92,-3.1,10.8),(0,0,0),11.96,(1.,.857,.686),.014,'SUN')
    key=light('02 · 晨光  /  High key',(4.14,4.8,8.46),(0,0,-1.8),921.,(1.,.939,.829),3.39)
    fill=light('03 · 漫射  /  Sky',(-3.2,-4.45,7.7),(.6,0.,-1.5),602,(.71,.849,1.),6.8)
    rim=light('04 · 轮廓  /  Rim',(-6,3.85,4.45),(0.,0.,.3),446,(.638,.941,1.),5.2)
    rim.data.shape='RECTANGLE';rim.data.size_y=1.54
    west=light('05 · 柔光  /  Window',(-9.2,-2.7,7.4),(0,0,0),1230,(.864,.974,1.),1.2)
    west.data.shape='RECTANGLE';west.data.size_y=7.4
    for lamp in [sun,key,fill,rim,west]:
        lamp.visible_glossy=False;lamp.visible_transmission=False
    sc.view_settings.exposure=-.512
    return sun

def surf_audio():
    src=Path(__file__).resolve().parents[1]/'assets'/'shore-a.flac'
    editor=sc.sequence_editor_create()
    strip=editor.strips.new_sound('A   ·   Shore   /   Alex_hears_things · CC0',str(src),1,1)
    strip.frame_final_end=sc.frame_end+1
    strip.volume=.5;strip.sound.pack()
    strip.sound.name='Pelagia · A · Freesound 352356 (CC0)'
    sc.render.use_sequencer=False
    sc['sound']='A · Alex_hears_things · CC0 · https://freesound.org/people/Alex_hears_things/sounds/352356/'

def exhibit(actors):
    from grooming import coats
    coats(actors)
    globe_shell_radius=globe_shell()
    water_table(globe_shell_radius)
    seascape(TIDE,roughen);daylight()
    caustics();underwater();suspended()
    from lenses import lenses
    hero=lenses(actors)
    from clearance import lens_guard
    lens_guard(actors)
    leaves(hero)
    surf_audio()
    sc['description']='Pelagia · 浮游屿    /    24 fps · 12 s    /    17 位居民    /    选中任意相机并按 Ctrl + 小键盘 0'
    print('Habitat:',len(bpy.data.objects),'objects,',sc.camera.name,flush=True)