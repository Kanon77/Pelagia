"""Conservative lens fit for animated bodies. Evaluate every geometry vertex
including the split jellyfish veil against every sampled camera transform."""
from __main__ import arr,np,Vector,Matrix
def project(rec,origins,axes,lens,ratio):
    world=np.array(rec['transforms']).reshape(-1,4,4).transpose(0,2,1)
    pose=np.array(rec['bonePoses']).reshape(len(world),-1,4,4).transpose(0,1,3,2)
    inv=np.linalg.inv(np.array(rec['bind']).reshape(-1,4,4).transpose(0,2,1))
    xform=np.array([[1,0,0,0],[0,0,-1,0],[0,1,0,0],[0,0,0,1.]])
    to_local=np.tile(np.eye(4),(len(world),1,1))
    to_local[:,:3,:3]=axes
    to_local[:,:3,3]=-np.einsum('ijk,ik->ij',axes,origins)
    skin=((to_local@xform@world)[:,None,:,:]@(pose@inv))[:,:,:3,:]
    position=arr(rec['position'])
    p=np.column_stack([position,np.ones(len(position))])
    joints=arr(rec['skinIndex']).astype('i');weights=arr(rec['skinWeight'])
    values=[]
    # Vertex groups avoid an Nx4x4 temporary per frame. A rim stitch is just
    # as important to the framing as a mantle or a fin.
    for j in range(len(inv)):
        idx,chan=np.where((joints==j)&(weights>0))
        if not len(idx):continue
        values.append((j,idx,p[idx]*weights[idx,chan,None]))
    result=[]
    norm=2*lens/36.
    for frame,block in enumerate(skin):
        pts=np.zeros_like(position,dtype='d')
        for j,idx,local in values:pts[idx]+=local@block[j].T
        size=np.maximum(abs(pts[:,0]),abs(pts[:,1])*ratio)*norm
        depth=pts[:,2]
        result.append(((size*1.141+depth).max(),depth.max(),len(pts)))
    return np.array(result)
def fit(rec,actors,xf,length,clip,distances,lens):
    coords=np.array([np.array(x) for x in xf])
    axes=coords[:,:3,:3].transpose(0,2,1)
    origins=coords[:,:3,3]-axes[:,2,:]*length
    num=rec['num']
    extent=np.concatenate([project(r,origins,axes,lens,16/9) for _,r in actors if r['num']==num])
    minimum,depth=extent[:,:2].max(axis=0)
    maximum=length
    margin=.022*rec['scale'] if rec['kind']!='jelly' else .006*rec['scale']
    maximum=max(length,minimum+margin)
    nearest=max(depth+margin,.41*rec['scale'])
    plane=max(.008,maximum-nearest-.036*rec['scale'])
    # Only cut away glass and material in front of the complete character.
    # This prevents partial geometry from a different toy crossing a close lens.
    plane=min(plane,maximum-clip*rec['scale'])
    delta=maximum-length
    for x,d in zip(xf,axes[:,2,:]):x.translation+=Vector(d)*delta
    print('Lens',rec['kind'],'points',int(extent[:,2].sum()),'distance %.3f → %.3f, nearest gap %.3f'%(length,maximum,maximum-depth-plane),flush=True)
    return plane,np.asarray(distances)+delta