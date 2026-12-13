import * as THREE from './vendor/three.module.js';

const V=(...coords)=>new THREE.Vector3(...coords);
const {max,min,sqrt}=Math, delta=V(),base=V();
const twin=(x,y,z,r)=>[[x,y,z,r],[x,y,-z,r]];
// Spheres in the rest coordinates of each pattern. Reuse the closest skin
// weights, so even the small ones on a turning fluke stick to the cloth.
const features={
 shark:[
    [.236,0,0,.188],[.376,0,0,.151],...twin(.411,.0,.097,.092),
    [-.238,0,0,.096],[-.346,.014,0,.079],[-.399,.105,0,.066],
    [-.455,.181,0,.048],[-.484,.212,0,.019],[-.413,-.063,0,.058],[-.468,-.102,0,.025],
    [-.024,.172,0,.079],[-.074,.23,0,.026],
    ...twin(.086,-.067,.201,.095),...twin(.007,-.083,.261,.085),...twin(-.085,-.084,.322,.057)
 ],
 turtle:[
    [.385,.007,0,.123],[-.357,-.021,0,.116],[-.458,-.043,0,.055],...twin(.185,-.033,.278,.111),
    ...twin(.121,-.036,.385,.106),...twin(-.015,-.013,.458,.082),
    ...twin(-.316,-.048,.17,.106),...twin(-.409,-.069,.234,.079)
 ],
 ray:[[.194,.006,0,.115],...twin(.012,.003,.325,.134),
       ...twin(-.043,.007,.408,.099),...twin(-.11,.007,.48,.053),
       [-.254,0,0,.067],[-.39,0,0,.05],[-.492,0,0,.035]],
 jelly:[[0,.228,0,.274],[0,-.256,0,.233,1],[.029,-.405,0,.143,1]],
 berry:[[0,.074,0,.228],[0,.284,-.02,.153]],
 octo:[[-.023,.18,0,.264]],
 clown:[[.334,0,0,.146],[-.356,0,0,.143]],
 tang:[[.315,.015,0,.157],[-.36,.011,0,.151]]
};
export function fitBody(a){
 const {size,pivot,r,kind}=a;
 const meshes=pivot.children.filter(o=>o.isSkinnedMesh);
 const parts=[{d:V(),r,v:V()}];
 for(const [x,y,z,r,meshId=0] of features[kind]){
   const m=meshes[meshId],pos=m.geometry.attributes.position,p=V(x,y,z);
   let nearest=Infinity,id=0;
   for(let i=0;i<pos.count;i++){
     const d=delta.fromBufferAttribute(pos,i).distanceToSquared(p);
     if(d<nearest){nearest=d;id=i}
   }
   parts.push({p,m,id,d:V(),r:r*size,v:V()});
 }
 a.parts=parts;
 a.reach=size*(kind==='jelly'?.75:.654);
 a.mass=size*size;
}
export function followSkin(a,dt){
 a.pivot.updateMatrixWorld(true);
 a.top=a.size*(a.kind==='jelly'?.49:a.kind==='tang'?.449:a.kind==='clown'?.333:.3);
 for(const s of a.parts){
   if(!s.m)continue;
   s.m.applyBoneTransform(s.id,delta.copy(s.p)).applyMatrix4(s.m.matrixWorld).sub(a.pos);
   if(a.hasPose){
     base.subVectors(delta,s.d).multiplyScalar(1/dt).clampLength(0,1.18);
     s.v.lerp(base,1-Math.exp(-dt*18));
   }
   s.d.copy(delta);
   a.top=max(a.top,s.d.y+s.r);
 }
 a.hasPose=true;
}
// Avoid the extended fins just before they arrive. Steering toward empty
// space keeps the positional solver for residual contact only.
export function avoidParts(a,o,ahead,desired){
 const reach=a.r+o.reach+.35;
 if(ahead.distanceToSquared(o.pos)>reach*reach)return;
 base.subVectors(ahead,o.pos).addScaledVector(o.vel,-.42);
 let hit=0,p=null;
 for(const {d,r} of o.parts){
   const h=a.r+r+.24-base.distanceTo(d);
   if(h>hit){hit=h;p=d}
 }
 if(p)desired.addScaledVector(base.sub(p).normalize(),hit*min(4.9,1.64*o.size/a.size));
}
const du=V(),nudge=V(),vel=V();
// Predict each limb's inward normal velocity. Start yielding gradually
// while there is still free water between the two moving surfaces.
function yieldWay(a,b,dt){
 const margin=.31;
 if(a.pos.distanceToSquared(b.pos)>(a.reach+b.reach+margin)**2)return;
 let amount=0;
 du.subVectors(a.vel,b.vel);
 for(const x of a.parts){
   base.subVectors(a.pos,b.pos).add(x.d);
   if(base.lengthSq()>(b.reach+x.r+margin)**2)continue;
   for(const y of b.parts){
     const d2=delta.subVectors(base,y.d).lengthSq(),limit=x.r+y.r;
     if(d2>=(limit+margin)**2||d2<1e-10)continue;
     const d=sqrt(d2),gap=d-limit;
     delta.multiplyScalar(1/d);
     const closing=-vel.copy(du).add(x.v).sub(y.v).dot(delta);
     const weight=1-THREE.MathUtils.smoothstep(gap,.024,margin);
     const urge=(max(0,closing)+max(0,.124-gap)*1.35)*weight;
     if(urge>amount){amount=urge;nudge.copy(delta)}
   }
 }
 if(amount>0){
   const share=b.mass/(a.mass+b.mass);
   a.pos.addScaledVector(nudge,dt*amount*share);
   b.pos.addScaledVector(nudge,dt*amount*(share-1));
 }
}
function pair(a,b){
 if(a.pos.distanceToSquared(b.pos)>(a.reach+b.reach)**2)return;
 const share=b.mass/(a.mass+b.mass);
 for(const x of a.parts){
   base.subVectors(a.pos,b.pos).add(x.d);
   if(base.lengthSq()>(b.reach+x.r+.009)**2)continue;
   for(const y of b.parts){
     const d2=delta.subVectors(base,y.d).lengthSq(),limit=x.r+y.r+.009;
     if(d2>=limit*limit||d2<1e-10)continue;
     delta.multiplyScalar(limit/sqrt(d2)-1);
     a.pos.addScaledVector(delta,share);
     b.pos.addScaledVector(delta,share-1);
     base.add(delta);
   }
 }
}
// The normal of the sloping branch envelope has a horizontal component.
// Slide along that normal instead of snapping to the highest branch.
export function steerBranch(a,ahead,desired,bed){
 const {x,y,z}=ahead;
 const h=bed.canopy(x,z),hit=h-y+a.r+.3;
 if(hit<0)return;
 const nx=(bed.canopy(x-.072,z)-bed.canopy(x+.072,z))/.144;
 const nz=(bed.canopy(x,z-.072)-bed.canopy(x,z+.072))/.144;
 const gain=min(1.39,hit*2.41);
 desired.x+=gain*nx;desired.z+=gain*nz;
 desired.y+=gain*.72;
}
function branch(a,bed,dt){
 const {pos:p}=a;
 let penetration=.0,px=0,pz=0;
 for(const s of a.parts){
    const y=p.y+s.d.y-s.r;
    if(y>1.085)continue;
    const x=p.x+s.d.x,z=p.z+s.d.z;
    const gap=bed.canopy(x,z)-y+s.r*.29;
    if(gap<penetration-(dt?.17:0))continue;
    const nx=(bed.canopy(x-.05,z)-bed.canopy(x+.05,z))*10;
    const nz=(bed.canopy(x,z-.05)-bed.canopy(x,z+.05))*10;
    const l2=1+nx*nx+nz*nz;
    let force=gap;
    if(dt&&gap<.012){
      const approach=-((a.vel.x+s.v.x)*nx+(a.vel.z+s.v.z)*nz+a.vel.y+s.v.y);
      force=max(gap,(max(0,approach)+.11)*dt*THREE.MathUtils.smoothstep(gap,-.17,.012));
    }
    const push=force/l2;
    if(push>penetration){penetration=push;px=nx;pz=nz}
 }
 if(penetration>0){p.x+=px*penetration;p.z+=pz*penetration;p.y+=penetration}
}
export function resolveContacts(animals,rocks,bed,dt,dressed=0){
 for(let j=0;j<animals.length;j++){
   for(let k=0;k<j;k++)yieldWay(animals[j],animals[k],dt);
 }
 for(let i=0;i<4;i++){
   for(let j=0;j<animals.length;j++){
     const a=animals[j],{pos:p,kind,size,r}=a;
     for(let k=0;k<j;k++)pair(a,animals[k]);
     for(const rock of rocks){
       if(p.distanceToSquared(rock.pos)>(a.reach+rock.r+.045)**2)continue;
       for(const s of a.parts){
         const d2=delta.subVectors(p,rock.pos).add(s.d).lengthSq(),limit=s.r+rock.r+.04;
         if(d2<limit*limit&&d2>1e-10)p.addScaledVector(delta,limit/sqrt(d2)-1);
       }
     }
     if(kind==='berry'){
       p.x=THREE.MathUtils.clamp(p.x,-1.413+.488*dressed,-1.273+.568*dressed);
       p.z=THREE.MathUtils.clamp(p.z,1.927,2.186);
       p.y=max(p.y,bed(p.x,p.z)+.326*size);
     }else if(kind==='octo'){
       p.x=THREE.MathUtils.clamp(p.x,-.347+.914*dressed,.073+.83*dressed);
       p.z=THREE.MathUtils.clamp(p.z,1.48+.387*dressed,2.357+.076*dressed);
       p.y=max(p.y,-2.839,bed(p.x,p.z)+.309*size);
     }else{
       let floor=-2.98+r*.97;
       if(p.y-a.reach<1.15)branch(a,bed,i===0?dt:0);
       if(p.y-a.reach<-.656){
         for(const {d,r} of a.parts){
           floor=max(floor,bed.ceiling(p.x+d.x,p.z+d.z)+r*1.087+.04-d.y);
         }
       }
       p.y=THREE.MathUtils.clamp(p.y,floor,1.978-a.top);
     }
     p.clampLength(0,4.92-size*(kind==='ray'?.55:.53));
   }
 }
 // When a small fish is pinched between a bank and a large wing, the
 // bank projection may have undone an earlier pair constraint. Split
 // the last few millimetres equally instead of pushing it into the bank.
 for(let j=1;j<animals.length;j++)for(let k=0;k<j;k++){
    const a=animals[j],b=animals[k],r=a.r+b.r+.001;
    const d2=delta.subVectors(a.pos,b.pos).lengthSq();
    if(d2<r*r&&d2>1e-10){
      delta.multiplyScalar((r/sqrt(d2)-1)*.5);
      a.pos.add(delta);b.pos.sub(delta);
    }
 }
 // Water damps short pressure spikes in a confined passage. Carry any
 // excess correction into the next substep instead of teleporting the fish.
 for(const a of animals){
   const d=delta.subVectors(a.pos,a.start).length(),v=d/dt;
   if(v>1.42){
     const limited=1.42+.56*Math.tanh((v-1.42)/.56);
     a.pos.copy(a.start).addScaledVector(delta,limited/v);
   }
 }
}
