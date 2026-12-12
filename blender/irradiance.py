"""Occlusion and a single short colour bounce sampled in Blender with mathutils.
Run after export_scene.mjs. A single table is shared among members of a species.
Does not store camera, time, wind, sun or motion, so those remain interactive.
"""
from pathlib import Path
import json,time,sys,math,argparse
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np

parser=argparse.ArgumentParser()
parser.add_argument('--cache',default='blender/cache')
parser.add_argument('--samples',type=int,default=36)
parser.add_argument('--save',default='blender/cache/irradiance')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
cache=Path(args.cache);target=Path(args.save)
db=json.loads((cache/'habitat.json').read_text(encoding='utf-8'))
blob=(cache/'habitat.bin').read_bytes()
kinds={'Uint8Array':'u1','Uint16Array':'<u2','Uint32Array':'<u4','Float32Array':'<f4'}
def read(entry,dim):
    ty=np.dtype(kinds[entry['type']])
    return np.frombuffer(blob,ty,offset=entry['offset'],count=entry['bytes']//ty.itemsize).reshape(-1,dim)
start=time.time()
def log(*xs):print(round(time.time()-start,1),'s',*xs,flush=True)

records=[]
payload=bytearray()
def smooth(occl,tri):
    a,b,c=(q.astype('i') for q in tri.T)
    n=len(occl)
    src=np.concatenate((a,a,b,b,c,c))
    end=np.concatenate((b,c,c,a,a,b))
    count=np.bincount(src,minlength=n)
    for _ in range(2):
        for k in range(4):
            buf=np.bincount(src,occl[end,k],minlength=n)/np.maximum(count,1)
            occl[:,k]=.54*occl[:,k]+.46*buf
    return occl

def solve(parts,reef=False):
    indices=[];count=0;cloth=[]
    for rec in parts:
        pts=read(rec['position'],3)
        tri=read(rec['index'],3).astype(np.int32)
        indices.append(tri+count)
        count+=len(pts)
        col=read(rec['color'],rec['color']['size'])[:,:3].copy()
        if rec['map']>=0 and not reef:
            tex=db['maps'][rec['map']]
            pixels=read(tex['data'],4).reshape(tex['height'],tex['width'],4)
            uv=read(rec['uv'],2)
            x=(uv[:,0]*(tex['width']-1)).astype('i').clip(0,tex['width']-1)
            y=(uv[:,1]*(tex['height']-1)).astype('i').clip(0,tex['height']-1)
            col*=(pixels[y,x,:3]/255.)**2.18
        cloth.append(col)
    vertices=np.vstack([read(r['position'],3) for r in parts])
    faces=np.vstack(indices)
    dye=np.vstack(cloth)[faces].mean(axis=1)
    # A preconditioned tint. The runtime scales indirect irradiance with
    # the sky colour and the current directional light.
    pigment=[Vector(x) for x in np.sqrt(np.clip(dye,0,1))]
    bvh=BVHTree.FromPolygons(vertices.tolist(),faces.tolist(),all_triangles=True)
    log('Cage',parts[0]['kind'],len(faces),'triangles')
    n=args.samples
    dirs=[Vector((math.cos(2.39996323*i)*math.sqrt((i+.5)/n),math.sin(2.39996323*i)*math.sqrt((i+.5)/n),math.sqrt(1-(i+.5)/n))) for i in range(n)]
    length=.927 if reef else .104
    eps=.0051 if reef else .00159
    for rec in parts:
        name=rec['name'];pos=read(rec['position'],3);normals=read(rec['normal'],3)
        sample=np.zeros((len(pos),4),dtype='f')
        moving=bool(rec['shape'])
        for i,(point,normal) in enumerate(zip(pos,normals)):
            v=Vector(normal)
            if v.length_squared<.000001:continue
            v.normalize()
            q=v.to_track_quat('Z','Y')
            launch=Vector(point)+eps*v
            cover=0.
            bounce=Vector((0,0,0))
            for d in dirs:
                h,_,face,r=bvh.ray_cast(launch,q@d,length)
                if face is not None and r>.16*eps:
                    energy=(1.-r/length)**2
                    cover+=energy
                    bounce+=pigment[face]*energy
            sample[i,0]=cover/n
            sample[i,1:]=bounce/n
        sample=smooth(sample,read(rec['index'],3))
        # Limit the persistent component on waving leaves and loose arms.
        if moving:sample*=.56
        if name=='octo':sample*=.76
        if name=='含贝屑砂岩层':sample*=.41
        records.append({'key':name,'offset':len(payload),'count':len(sample)})
        payload.extend(np.rint(np.clip(sample*255,0,255)).astype(np.uint8).tobytes())
        log(name,len(pos),'points','mean',round(float(sample[:,0].mean()),4),'peak',round(float(sample[:,0].max()),4))
    del bvh

solve([r for r in db['meshes'] if r['kind']=='reef'],True)
seen={'reef','jelly'}
for rec in db['meshes']:
    if rec['kind'] in seen:continue
    seen.add(rec['kind'])
    solve([rec])
target.parent.mkdir(parents=True,exist_ok=True)
target.with_suffix('.bin').write_bytes(payload)
target.with_suffix('.json').write_text(json.dumps({'records':records,'samples':args.samples}),encoding='utf8')
log('Wrote',len(payload),'bytes',len(payload)//4*args.samples,'rays requested')
