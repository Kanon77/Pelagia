"""One wide view and seven editable follow cameras, with focus on the visible eye."""
from __main__ import args,data,bpy,np,Matrix,Vector,space,sc,camera,arr,xyz
from rigs import Keys
from camera_fit import fit
from math import sin,cos,pi
def smooth(values,r):
    width=2*r+1
    kernel=np.hanning(width)
    return np.convolve(np.pad(values,r,mode='edge'),kernel/kernel.sum(),mode='valid')

def path_matrix(where,to):
    orient=(where-to).to_track_quat('Z','Y')
    return Matrix.Translation(where)@orient.to_matrix().to_4x4()

def eye_path(rec):
    # Positions of the nearest stitches to the eyes. Query the cached pose
    # matrices so that focusing never relies on the undeformed bounding box.
    if rec['kind']=='jelly':return None
    kind=rec['kind']
    pts=xyz(arr(rec['position']))
    stitches=arr(rec['finish']).ravel()
    where={'octo':(.21,.128,.084),'turtle':(.435,.10,.022),
           'shark':(.315,.117,.014),'ray':(.211,.11,.011),
           'clown':(.316,.097,.033),'tang':(.331,.092,.041)}[kind]
    eyes=[]
    for side in (-1.,1.):
        target=Vector((where[0],side*where[1],where[2]))
        delta=np.sum((pts-np.array(target))**2,axis=1)
        dark=arr(rec['color'])[:,:3].max(axis=1)<.052
        index=np.argmin(delta+np.where(dark&(stitches>.49),0.,.095))
        local=Vector(pts[index])
        joints=arr(rec['skinIndex'])[index];weights=arr(rec['skinWeight'])[index]
        probes=[(int(j),float(w),space(rec['bind'][int(j)]).inverted()@local) for j,w in zip(joints,weights) if w>1e-5]
        positions=[]
        for loc,pose in zip(rec['transforms'],rec['bonePoses']):
            pivot=space(loc)
            positions.append(pivot@sum((space(pose[j])@point*weight for j,weight,point in probes),Vector()))
        eyes.append(positions)
    return list(zip(*eyes))

def lenses(actors):
    opts={}
    hero=camera('01 · 海晶球  /  Pelagia',(0.,-18.25,4.53),(0,0,-.35),28.1,.141)
    hero.data.dof.focus_distance=17.46
    hero.data.display_size=.3
    opts['wide']=hero
    wide=Keys(hero,'Globe   /   Slow drift')
    xf=[]
    for i in range(sc.frame_end):
        u=i/max(1,sc.frame_end-1)
        a=-.058+.157*u
        where=Vector((sin(a)*18.26,-cos(a)*18.26,4.438+.703*sin(u*pi)))
        xf.append(path_matrix(where,Vector((0,0,-.266-.087*sin(u*pi)))))
    wide.trs(hero,xf)
    for kind,elevation,span,lens,opening,clip in [
       ('shark',.160,1.38,38.,1.376,.639),
       ('turtle',.306,1.46,41.,1.396,.689),
       ('octo',.438,2.429,38.,1.817,.893),
       ('ray',.756,1.512,39.,1.357,.43),
       ('clown',.108,1.462,44.5,3.814,.724),
       ('tang',.19,1.672,41.,3.021,.37),
       ('jelly',.128,2.029,46.,2.608,.728)]:
        body,rec=next((ob,r) for ob,r in actors if r['kind']==kind)
        span*=rec['scale'];length=span*lens/36.
        cam=camera('%02d · %s  /  Follow'%(len(opts)+1,body.name.split(' · ')[1]),(0,-length,0),(0,0,0),lens,opening)
        cam.data.clip_start=max(.009,length-clip*rec['scale'])
        cam.data.display_size=.106
        track=Keys(cam,kind+' · Follow')
        focus_keys=Keys(cam.data,kind+' · Watch the eyes')
        xf=[];foci=[];eyes=eye_path(rec)
        transforms=rec['transforms'];t=np.arange(len(transforms))/data['fps']
        mat=np.array(transforms)
        heading=np.unwrap(np.arctan2(-mat[:,2],mat[:,0]))
        bearing=smooth(heading,round(data['fps']*.911))
        if kind=='shark':az=bearing+pi*.5-.993+.083*np.sin(t*.411)
        if kind=='turtle':az=bearing+pi*.5+1.043-.133*np.cos(t*.583)
        if kind=='octo':az=(bearing+pi*.5)*.532+.081*np.cos(t*.419)
        if kind=='ray':az=smooth(heading,round(data['fps']*1.76))+pi*.5-.995-.132*np.tanh((t-10.)*1.2)
        if kind=='clown':az=.15+.32*np.sin(t*.289)
        if kind=='jelly':az=.634+.41*np.sin(t*.316)
        if kind=='tang':az=bearing+pi*.5+1.145+.106*np.sin(t*.46)
        for i,frame in enumerate(transforms):
            a=az[i];el=elevation+.041*sin(t[i]*.522+1.77)
            direction=Vector((cos(el)*sin(a),-cos(el)*cos(a),sin(el)))
            focus=space(frame).translation
            if kind=='octo':focus.z-=.039
            if kind=='jelly':focus.z-=.048
            if kind=='tang':focus.z+=.032*rec['scale']
            where=focus+direction*length
            xf.append(path_matrix(where,focus))
            if eyes:
                measured=min((where-pt).dot(direction) for pt in eyes[i])
                foci.append(length*.092+measured*.908)
            else:foci.append(length-.094*rec['scale'])
        plane,foci=fit(rec,actors,xf,length,clip,foci,lens)
        # On the seabed, leave foreground stones in front of the near plane
        # so their outer skin is visible even as a tentacle lifts into focus.
        cam.data.clip_start=min(plane,.927) if kind=='octo' else plane
        if kind in ('ray','jelly','tang'):
            cam.pass_index=rec['num']
        track.trs(cam,xf)
        focus_keys.curve('dof.focus_distance',smooth(foci,6))
        cam['subject']=rec['num']
        opts[kind]=cam
    sc.camera=opts[args.look]
    return hero