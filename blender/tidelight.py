"""Local sky gradients and spectral ripples for the Cycles set."""
from __main__ import (args,data,bpy,np,Matrix,Vector,sc,collection,obj,mesh_obj,
                      mat,node,link,setv,flat,solid,water,views,studio,lights)
from rigs import Keys
from math import sin,cos,pi,sqrt
def colour_ramp(t,values,pos):
    n=node(t,'ShaderNodeValToRGB',*pos)
    ramp=n.color_ramp;ramp.interpolation='EASE'
    for i,(position,c) in enumerate(values):
        stop=ramp.elements[i] if i<2 else ramp.elements.new(position)
        stop.position=position;stop.color=(*c,1)
    return n

def environment(t,b,normal,glass=False,cap=False):
    # Directions of the virtual sky and soft sun. High frequency specular is
    # resolved on the same displaced normal as the reflection of the habitat.
    geo=node(t,'ShaderNodeNewGeometry',-2260,1070)
    view=node(t,'ShaderNodeVectorMath',-1960,1130);view.operation='SCALE'
    link(t,geo,'Incoming',view,0);setv(view,'Scale',-1.)
    ray=node(t,'ShaderNodeVectorMath',-1650,1010);ray.operation='REFLECT'
    link(t,view,0,ray,0);link(t,normal or geo,'Normal',ray,1)
    separate=node(t,'ShaderNodeSeparateXYZ',-1360,1200);link(t,ray,0,separate,0)
    def highlight(direction,width,energy,y):
        uv=node(t,'ShaderNodeVectorMath',-1340,y);uv.operation='DOT_PRODUCT'
        link(t,ray,0,uv,0);v=Vector(direction);v.normalize();setv(uv,1,v)
        n=node(t,'ShaderNodeMath',-1090,y);n.operation='MAXIMUM';setv(n,1,0)
        link(t,uv,1,n,0)
        p=node(t,'ShaderNodeMath',-864,y);p.operation='POWER'
        link(t,n,0,p,0);setv(p,1,width)
        a=node(t,'ShaderNodeMixRGB',-646,y);a.blend_type='MULTIPLY'
        setv(a,0,1.);link(t,p,0,a,1);setv(a,2,(*energy,1.))
        return a
    if glass or cap:
        colour=colour_ramp(t,[(0.,(.062,.176,.216)),(.17,(.309,.664,.825)),(.31,(.725,1.48,1.81)),(.73,(.43,.91,1.45)),(1.,(.82,1.87,2.24))],(-1086,1440))
        link(t,separate,'Z',colour,0)
        band=highlight((-.834,.103,.65),13,(1.22,2.38,3.57),950)
        edge=highlight((.421,.74,.51),64,(5.7,6.9,7.3),690)
        flicker=highlight((.399,.852,.347),642,(34.,31.,26.),451)
    else:
        depth=node(t,'ShaderNodeSeparateXYZ',-1610,1510)
        link(t,geo,'Position',depth,0)
        k=node(t,'ShaderNodeMapRange',-1340,1540)
        link(t,depth,'Y',k,'Value');setv(k,'From Min',-6);setv(k,'From Max',37)
        colour=colour_ramp(t,[(0.,(.003,.017,.041)),(.37,(.009,.048,.103)),(.87,(.046,.142,.32)),(1.,(.085,.245,.49))],(-1078,1510))
        link(t,k,0,colour,0)
        band=highlight((-.532,.887,.332),9,(.027,.074,.133),1050)
        edge=highlight((.435,.897,.319),63,(.214,.302,.344),774)
        flicker=highlight((.443,.899,.28),5468,(57.,54.,48.),480)
    for i,n in enumerate([band,edge,flicker]):
        mix=node(t,'ShaderNodeMixRGB',-343+i*219,1240-i*147);mix.blend_type='ADD'
        setv(mix,0,1.);link(t,colour,0,mix,1);link(t,n,0,mix,2);colour=mix
    if glass:
        # A narrow line of sky caught in the thickness of the outer lip.
        facing=node(t,'ShaderNodeVectorMath',-1240,2063);facing.operation='DOT_PRODUCT'
        link(t,geo,'Normal',facing,0);link(t,geo,'Incoming',facing,1)
        r=colour_ramp(t,[(0.,(3.52,4.56,5.84)),(.051,(.728,1.06,1.539)),(.104,(0.,0.,0.))],(-894,1929))
        link(t,facing,1,r,0)
        mix=node(t,'ShaderNodeMixRGB',445,1310);mix.blend_type='ADD'
        setv(mix,0,1.);link(t,colour,0,mix,1);link(t,r,0,mix,2);colour=mix
    link(t,colour,0,b,'Emission Color')
    setv(b,'Emission Strength',.838 if glass else (.398 if cap else .968))

def seascape(floor,roughen):
    nx=433;ny=461
    xs=np.linspace(-1,1,nx)
    ys=np.r_[-40.,np.linspace(-18,64,ny-8),np.linspace(64.23,105,7)]
    x,y=np.meshgrid(xs,ys);x*=17.+np.maximum(0,y)*.864
    x[:,0]=-140;x[:,-1]=140;x=x.ravel();y=y.ravel()
    contact=np.abs(np.hypot(x,y)-sqrt(25.-floor*floor))
    z=floor+.016*np.maximum(0,y-15)**2+.088*np.exp(-7.57*contact)
    pts=np.column_stack([x,y,z]).astype('f')
    i=np.arange(nx*ny).reshape(ny,nx)[:-1,:-1].ravel()
    tri=np.vstack([np.column_stack((i,i+1,i+nx)),np.column_stack((i+1,i+1+nx,i+nx))])
    sea=mesh_obj('碧湾  /  Sea and horizon',pts,tri,studio)
    sea.shape_key_add(name='Tide',from_mix=False)
    k=Keys(sea.data.shape_keys,'Far water · Tidal field')
    f=np.arange(sc.frame_end)/data['fps']
    for i,(freq,az,amp,period) in enumerate([(3.73,1.38,.024,4.28),(5.84,2.037,.012,3.21),(8.15,-.86,.006,2.39)]):
        wave=(x*cos(az)+y*sin(az))*freq+1.11*np.sin(y*.94+x*1.63)+np.sin(2.16*y-2.933*x) + .64*np.cos(3.1*x+.71*y+np.sin(x*2.12-y*1.1))
        for j,phase in enumerate((0,pi*.5)):
            a=sea.shape_key_add(name='Current %d.%d'%(i+1,j+1),from_mix=False)
            loc=pts.copy();loc[:,2]+=amp*np.cos(wave-phase)*(1.-.71*np.exp(-5.12*contact))
            a.data.foreach_set('co',flat(loc));a.slider_min=-1.
            k.curve(a.path_from_id('value'),np.cos(f*2*pi/period-phase))
    m,t,b,o=mat('Open water   /   reflected sky')
    setv(b,'Base Color',(.117,.245,.339,1.));setv(b,'Metallic',.965)
    setv(b,'Roughness',.057);setv(b,'IOR',1.34)
    setv(b,'Coat Weight',.81);setv(b,'Coat Roughness',.044)
    bump,tex,vec=roughen(t,b,1.,.058,(.795,2.043,.73),2.563,.472,3.37,.168,'Open water')
    link(t,bump,'Normal',b,'Coat Normal')
    environment(t,b,bump)
    sea.data.materials.append(m)
    m.cycles.emission_sampling='NONE'
    return sea

def caustics():
    """The filter only attenuates light rays. Transparent colour casts a
    patterned moving shadow on sand, plants, cloth and wakes in world space."""
    r=9.21;n=113
    pts=[(0.,0.,2.106)]+[(r*cos(a),r*sin(a),2.106) for a in np.arange(n)*2*pi/n]
    tri=[(0,1+i,1+((i+1)%n)) for i in range(n)]
    disc=mesh_obj('05 · 水下聚光  /  Sun filter',np.array(pts),np.array(tri),water)
    disc.display_type='WIRE';disc.hide_select=True
    for prop in ('camera','glossy','transmission','diffuse','volume_scatter'):
        setattr(disc,'visible_'+prop,False)
    m,t,s,o=mat('Refracted light   /   caustic shadow')
    t.nodes.remove(s)
    k=Keys(t,'Sunlight through ripples')
    coords=node(t,'ShaderNodeTexCoord',-1850,309)
    def cycle(noise,origin,speed):
        axis=noise.inputs['W']
        k.curve(axis.path_from_id('default_value'),[origin,origin+sc.frame_end*speed/data['fps']],0,[1,sc.frame_end])
    # The cells are perturbed by two wave fields with different advection.
    stretch=node(t,'ShaderNodeVectorMath',-1580,290);stretch.operation='MULTIPLY'
    setv(stretch,1,(1.12,1.715,1.))
    link(t,coords,'Object',stretch,0)
    displace=node(t,'ShaderNodeTexNoise',-1320,266);displace.noise_dimensions='4D'
    setv(displace,'Scale',1.214);setv(displace,'Detail',2.43);setv(displace,'Roughness',.493)
    cycle(displace,2.1,.213);link(t,stretch,0,displace,0)
    scaled=node(t,'ShaderNodeVectorMath',-1060,152);scaled.operation='SCALE'
    link(t,displace,1,scaled,0);setv(scaled,'Scale',1.093)
    add=node(t,'ShaderNodeVectorMath',-787,295);add.operation='ADD'
    link(t,scaled,0,add,1);link(t,stretch,0,add,0)
    cells=node(t,'ShaderNodeTexVoronoi',-598,308)
    cells.voronoi_dimensions='2D';cells.feature='DISTANCE_TO_EDGE'
    setv(cells,'Scale',1.258);setv(cells,'Randomness',.935)
    link(t,add,0,cells,'Vector')
    gate=colour_ramp(t,[(.0,(1.,1.,1.)),(.033,(.815,.866,.891)),(.086,(.392,.465,.526)),(.29,(.361,.412,.503))],(-328,417))
    link(t,cells,'Distance',gate,0)
    trans=node(t,'ShaderNodeBsdfTransparent',31,203)
    link(t,gate,0,trans,0);link(t,trans,0,o,0)
    disc.data.materials.append(m)
    return disc

def underwater():
    """Subtle far-wall scattering driven by water depth, with no near-side tint."""
    from globe import ring_mesh,LEVEL
    r=4.967
    angles=np.linspace(-pi*.5,np.arcsin(LEVEL/r),111)
    rings=[(r*cos(a),r*sin(a)) for a in angles]
    haze,_=ring_mesh('06 · 远处水色  /  Haze',rings,224,water,False)
    haze.visible_shadow=False;haze.display_type='WIRE';haze.hide_select=True
    m,t,s,o=mat('Light at depth   /   far rim')
    t.nodes.remove(s)
    geo=node(t,'ShaderNodeNewGeometry',-1225,137)
    channel=node(t,'ShaderNodeSeparateXYZ',-1062,393)
    link(t,geo,'Position',channel,0)
    level=node(t,'ShaderNodeMapRange',-852,410)
    link(t,channel,'Z',level,'Value');setv(level,'From Min',-3.45);setv(level,'From Max',LEVEL)
    ramp=colour_ramp(t,[(.0,(.008,.044,.064)),(.62,(.013,.216,.303)),(.93,(.035,.518,.638)),(1.,(.135,.814,1.12))],(-642,435))
    link(t,level,0,ramp,0)
    mix=node(t,'ShaderNodeMixShader',66,229)
    trans=node(t,'ShaderNodeBsdfTransparent',-248,91)
    tint=node(t,'ShaderNodeEmission',-248,-149);link(t,ramp,0,tint,0);setv(tint,1,1.13)
    front=node(t,'ShaderNodeMath',-502,-54);front.operation='MULTIPLY'
    setv(front,1,.647);link(t,geo,'Backfacing',front,0)
    link(t,front,0,mix,0);link(t,trans,0,mix,1);link(t,tint,0,mix,2);link(t,mix,0,o,0)
    m.cycles.emission_sampling='NONE'
    haze.data.materials.append(m)

def leaves(cam):
    """Cupped blades on a curved stem, placed a few metres ahead of the lens."""
    twig=collection('叶影  /  Near bank',studio)
    m,t,b,o=mat('Bay leaf  /  wax')
    dye=node(t,'ShaderNodeAttribute',-415,446);dye.attribute_name='Dye'
    link(t,dye,'Color',b,'Base Color')
    setv(b,'Roughness',.495);setv(b,'Specular IOR Level',.413)
    setv(b,'Subsurface Weight',.13)
    setv(b,'Subsurface Scale',.016)
    bark=solid('Stem   /   bay leaf',(.041,.098,.018),.586)
    rnd=np.random.default_rng(72598)
    k=0
    def branch(side,root,tip,dist,extent,twirl):
        nonlocal k
        k+=1
        unit=dist*18./cam.data.lens
        begin=Vector((root[0]*side*unit,root[1]*unit*.5625,-dist))
        end=Vector((tip[0]*side*unit,tip[1]*unit*.5625,-dist+.168))
        def path(t):return begin.lerp(end,t)+Vector((side*.151,.04,.13))*sin(t*pi)
        name='%02d · 幼叶'%k
        stem=bpy.data.curves.new(name,'CURVE');stem.dimensions='3D'
        stem.bevel_depth=extent*.028;stem.bevel_resolution=3
        spline=stem.splines.new('POLY');spline.points.add(35)
        for i,p in enumerate(spline.points):
            t=i/35;p.co=(*path(t),1);p.radius=(1-t*.935)
        stalk=obj(name,stem,twig);stalk.parent=cam
        stalk.visible_shadow=False;stalk.data.materials.append(bark)
        points=[];faces=[];colours=[]
        for j in range(10):
            t=.15+.094*j;centre=path(t)
            a=twirl+.083*sin(6*t)+(-1 if j%2 else 1)*(1.-.43*t)*rnd.uniform(.5,1.77)
            if j==9:a=twirl
            run=Vector((-side*sin(a),cos(a),rnd.uniform(-.34,.46))).normalized()
            cross=Vector((run.y,-run.x,rnd.uniform(-.61,.86))).normalized()
            normal=cross.cross(run).normalized()
            length=extent*rnd.uniform(.81,1.21)*(1.-t*.32)
            width=length*rnd.uniform(.176,.29)
            shade=Vector((.064,.124,.019)).lerp(Vector((.306,.409,.046)),rnd.uniform(.083,.84))
            shade*=rnd.uniform(.43,1.057)
            m0=len(points)
            for i in range(16):
                u=i/15;curl=sin(u*pi)*.146*length
                centreline=centre+run*u*length+normal*curl-Vector((0,1,0))*length*.16*u*u
                half=width*max(.0001,sin(pi*u))**.746*(1.06-.366*u)
                for v in range(9):
                    q=v/4-1.
                    p=centreline+cross*q*half+normal*half*(q*q*.303-.63*abs(q)+q*(u-.5)*.381)
                    points.append(p)
                    c=shade*(.644+.366*u+.214*q+.135*cos(u*29.4-abs(q)*2.3)+.164*abs(q)**12)
                    if v==4:c=c.lerp(Vector((.577,.608,.155)),.278)
                    colours.append((*c,1.))
                    if i>0 and v>0:
                        f=m0+i*9+v;faces.extend([(f-10,f-9,f),(f,f-1,f-10)])
        frond=mesh_obj(name+'  /  blade',np.array(points),np.array(faces),twig,True,dye=np.array(colours))
        frond.data.materials.append(m);frond.parent=cam;frond.visible_shadow=False
        for a in [stalk,frond]:
            a.visible_glossy=False;a.visible_diffuse=False
            a.hide_select=True
            track=Keys(a,name+' · Breeze')
            seconds=np.arange(sc.frame_end)/data['fps']
            track.curve('location',.019*np.sin(seconds*1.156+.713*k)+.008*np.cos(seconds*2.035),0)
            track.curve('location',.014*np.cos(seconds*.867+1.22*k),1)
    branch(-1,(1.158,-1.22),(.774,-.609),4.62,.71,.86)
    branch(-1,(1.142,-.999),(.966,-.224),5.21,.63,.363)
    branch(1,(1.073,-1.26),(.806,-.626),4.81,.692,.677)
    branch(1,(1.17,-.92),(.962,-.468),3.76,.463,.83)

def suspended():
    """Little flecks of marine snow and three fine rising bubble trails.
    The whole field is two animated meshes. No object-per-frame particles."""
    rng=np.random.default_rng(516231)
    def beads(name,rad,centres,segments,rings):
        # UV spheres, staggered density along each current.
        q=[[0.,0.,-1.]];idx=[]
        for j in range(1,rings):
            v=pi*(j/rings-.5)
            for col in range(segments):
                u=col*2*pi/segments
                q.append([cos(u)*cos(v),sin(u)*cos(v),sin(v)])
                first=(j-1)*segments+1
                l=first+col;r=first+(col+1)%segments
                if j==1:idx.append((0,r,l))
                else:idx.extend(((l-segments,r-segments,r),(l-segments,r,l)))
        n=len(q);q.append([0,0,1])
        for i in range(segments):idx.append((n-segments+i,n-segments+(i+1)%segments,n))
        offsets=np.asarray(q,dtype='f')[None,:,:]*rad[:,None,None]
        indices=np.asarray(idx)[None,:,:]+np.arange(len(rad))[:,None,None]*(n+1)
        loc=centres[:,None,:]+offsets
        o=mesh_obj(name,loc.reshape(-1,3),indices.reshape(-1,3),water)
        o.visible_shadow=False;o.hide_select=True
        o.shape_key_add(name='Start',from_mix=False)
        k=Keys(o.data.shape_keys,name+' · Drift')
        return o,k,loc,offsets
    centres=rng.uniform([-4.79,-4.79,-2.99],[4.79,4.79,1.666],(1120,3))
    centres=centres[np.linalg.norm(centres,axis=1)<4.298]
    n=len(centres);rad=.0018+.0049*rng.random(n)**2.77
    o,k,loc,ofs=beads('07 · 浮游尘  /  Specks',rad,centres,5,3)
    frame=np.arange(sc.frame_end,dtype='f');time=frame/data['fps']
    p=rng.uniform(0,pi*2,n)
    for j in range(4):
        a=o.shape_key_add(name='Drift.%02d'%(j+1),from_mix=False);a.slider_min=-1.
        if j<2:
            delta=np.column_stack((.049*np.cos(p+pi*.5*j),.077*np.sin(p+j*pi*.5),.083*np.sin(p+j*1.71)))
            values=np.cos(.655*time+j*pi*.5)
        elif j==2:
            delta=rng.uniform([-.276,-.117,-.197],[.258,.177,.128],(n,3))
            values=frame/len(frame)
        else:
            delta=np.column_stack((.037*np.sin(2*p),.042*np.cos(p+.53),.02*np.sin(.5*p)))
            values=np.sin(.981*time+.21)
        a.data.foreach_set('co',flat(loc+delta[:,None,:]));k.curve(a.path_from_id('value'),values)
    m,t,s,_=mat('Marine snow   /   pearl')
    setv(s,'Base Color',(.401,.713,.778,1.));setv(s,'Alpha',.328)
    setv(s,'Emission Color',(.536,.91,1.,1.));setv(s,'Emission Strength',1.82)
    m.cycles.emission_sampling='NONE'
    o.data.materials.append(m)
    # Clustered trails shrink at the surface, then emerge from the coral again.
    base=np.array([[-2.842,-.939,-1.573],[2.533,1.955,-1.024],[1.691,-1.465,-1.315]])
    stream=np.repeat(base,9,axis=0);n=len(stream)
    rad=.007+.0218*rng.random(n)**2.74
    phase=np.sort(rng.uniform(0,1,(3,9)),axis=1).ravel()
    speed=rng.uniform(.141,.235,n);side=rng.uniform(.021,.126,n)
    stream[:,0]+=rng.uniform(-.13,.11,n);stream[:,1]+=rng.uniform(-.17,.165,n)
    o,k,loc,ofs=beads('08 · 气泡  /  Rising air',rad,stream,12,7)
    ticks=np.arange(0,sc.frame_end,3)
    if ticks[-1]!=sc.frame_end-1:ticks=np.r_[ticks,sc.frame_end-1]
    # The cycle is timed so the bubble shrinks to a point before moving back.
    # A completely collapsed hidden frame separates surfacing and emission.
    for j,index in enumerate(ticks):
        t0=time[index]
        key=o.shape_key_add(name='Rise.%03d'%(index+1),from_mix=False)
        h=np.mod(t0*speed+phase,1.)
        state=stream.copy();state[:,2]+=(2.003-stream[:,2])*np.minimum(1.,np.maximum(0.,(h-.04)/.92))
        state[:,0]+=np.sin(h*11.+t0*.83+phase)*side
        state[:,1]+=np.cos(h*14.+t0*.88+phase*4.1)*side
        growth=np.clip(np.minimum(h-.04,.96-h)*28,0,1)*(.77+.236*h)
        pts=state[:,None,:]+ofs*growth[:,None,None]
        key.data.foreach_set('co',flat(pts))
        a=ticks[j-1]+1 if j else -2;c=ticks[j+1]+1 if j<len(ticks)-1 else sc.frame_end+3
        k.curve(key.path_from_id('value'),[0.,1.,0.],0,[a,index+1,c])
    from globe import transparent_reflector
    m,t,s,_,_,_=transparent_reflector('Air pearls',1.316,1.6,.086,(.795,.976,1.))
    setv(s,'Emission Color',(.849,.998,1.,1.));setv(s,'Emission Strength',2.99)
    m.cycles.emission_sampling='NONE'
    o.data.materials.append(m)