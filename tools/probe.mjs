// Inspect skinned vertices in world space. This is more conservative than the
// control volumes used by the swimming simulation, especially around fin tips.
import * as T from '../vendor/three.module.js';
import {school, species} from '../life.js';
import {createReef} from '../reef.js';
import fs from 'node:fs';
const seconds=Number(process.argv[2]||90),output=process.argv[3],hz=Number(process.argv[4]||60);
const {sin,cos,PI,max,min,abs,sqrt}=Math;
const V=(...a)=>new T.Vector3(...a),q=V(),dir=V(),tmp=V();
const scene=new T.Scene(),reef=createReef();
const {step,animals}=school(scene,reef);
const dt=1/hz;
const stat={},saved=new Map(),issues={},reports=[];
const bad=(base,value,record)=>{
 if(!issues[base]||issues[base][0]<value)issues[base]=[value,...record]
};
function offsets(mesh){
  const g=mesh.geometry,pos=g.attributes.position;
  if(saved.has(pos.count))return saved.get(pos.count);
  const samples=new Set();
  // Fibonacci directions for convex extrema plus dense interior-segment probes.
  for(let d=0;d<74;d++){
   const y=((d+.5)/74)*2-1,r=sqrt(1-y*y);
   dir.set(cos(d*2.39996)*r,y,sin(d*2.39996)*r);
   let best=-1,idx=0;
   for(let j=0;j<pos.count;j++){
     if(q.fromBufferAttribute(pos,j).dot(dir)>best){best=q.dot(dir);idx=j}
   }
   samples.add(idx);
  }
  const step=Math.max(1,Math.floor(pos.count/148));
  for(let i=0;i<pos.count;i+=step)samples.add(i);
  const ids=Array.from(samples);
  saved.set(pos.count,ids);return ids;
}
const caps=animals.map(a=>{
 const meshes=[];
 a.pivot.traverse(m=>{if(m.isSkinnedMesh)meshes.push([m,offsets(m)])});
 return {a,meshes,prev:a.pos.clone(),oldV:a.vel.clone(),maxSpeed:0,maxAccel:0};
});
const ground=(x,z)=>reef.terrain(x,z);
let sampleCount=0,frameCount=0,allAlerts=0;
const time=Date.now();
for(let frame=0;frame<hz*seconds;frame++){
 const t=frame*dt;
 const weather={dark:.5+.5*sin(t*.053),rain:.5+.5*sin(.148*t)};
 if(frame>0&&frame%(hz*19)===0){
   let a=animals[(19+Math.floor(frame/(hz*19)))%animals.length];a.alert=.97;a.source=a.pos.clone().add(V(.34,.2,.1));allAlerts++;
 }
 step(dt,t,weather);
 for(const c of caps){
    const a=c.a;
    const speed=tmp.subVectors(a.pos,c.prev).multiplyScalar(hz);
    const v=speed.length();
    if(v>c.maxSpeed){c.maxSpeed=v;c.speedTime=t}
    bad(a.kind+'.speed',v,[t,a.seed,...a.pos.toArray(),...speed.toArray()]);
    if(!Number.isFinite(v))throw Error('non-finite speed at '+frame+' for '+a.kind);
    const acc=c.oldV.distanceTo(speed)*hz;
    if(acc>c.maxAccel){c.maxAccel=acc;c.accTime=t}
    if(frame)bad(a.kind+'.acceleration',acc,[t,a.seed,...speed.toArray()]);
    c.oldV.copy(speed);c.prev.copy(a.pos);
 }
 if(frame%max(1,Math.floor(hz/8))!==0)continue;
 frameCount++;scene.updateMatrixWorld(true);
 for(const c of caps){
   const {a,meshes}=c;
   const k=a.kind;
   const info=(stat[k]||={wall:-10,water:-10,ground:-10,canopy:-10,body:-10,collider:-10,touch:0,hitFloor:0,hitWater:0,n:0,speed:0,accel:0});
   info.speed=max(info.speed,c.maxSpeed);info.accel=max(info.accel,c.maxAccel);info.n++;
   for(const other of animals){
     if(other===a)continue;
     const overlap=a.r+other.r-a.pos.distanceTo(other.pos);
     if(overlap>info.collider){info.collider=overlap;bad(k+'.core',overlap,[t,a.seed,other.kind,other.seed,...a.pos.toArray()])}
   }
   let maxHit=-10,maxFloor=-10,maxWater=-10;
   const near=animals.filter(o=>o!==a&&a.pos.distanceTo(o.pos)<a.size*.9+o.size*.43);
   for(const [m,ids] of meshes){
     const pos=m.geometry.attributes.position;
     for(const j of ids){
       m.applyBoneTransform(j,q.fromBufferAttribute(pos,j)).applyMatrix4(m.matrixWorld);
       sampleCount++;
       const wall=q.length()-5,water=q.y-2.012;
       if(wall>info.wall){info.wall=wall;bad(k+'.wall',wall,[t,a.seed,j,...q.toArray()])}
       if(water>info.water){info.water=water;bad(k+'.water',water,[t,a.seed,j,...q.toArray()])}
       maxWater=max(maxWater,water);
       if(q.y<.65){
         const h=reef.terrain(q.x,q.z,true)-q.y;
         if(h>info.canopy){info.canopy=h;bad(k+'.canopy',h,[t,a.seed,j,...q.toArray()])}
       }
       if(q.y<-.46){
         const g=ground(q.x,q.z)-q.y;
         if(g>info.ground){info.ground=g;bad(k+'.terrain',g,[t,a.seed,j,...q.toArray()])}
         maxFloor=max(maxFloor,g);
       }
       for(const other of near){
        const o=other;
        const outer=o.size*({shark:.135,turtle:.14,ray:.054,octo:.2,clown:.142,tang:.131,jelly:.161}[o.kind]);
        tmp.copy(o.pos);
        if(o.kind==='shark')tmp.addScaledVector(dir.set(cos(o.heading),0,sin(o.heading)),o.size*.2);
        if(o.kind==='jelly')tmp.y+=o.size*.24;
        if(o.kind==='octo')tmp.y+=o.size*.156;
        const d=outer-q.distanceTo(tmp);
        maxHit=max(maxHit,d);
        if(d>info.body){
          info.body=d;bad(k+'.body',d,[t,a.seed,j,o.kind,o.seed,...q.toArray()]);
        }
       }
     }
   }
   if(k==='octo')bad(k+'.clearance',-maxFloor,[t,a.seed,...a.pos.toArray()]);
   if(maxHit>.007)info.touch++;
   if(maxFloor>.012)info.hitFloor++;
   if(maxWater>.0)info.hitWater++;
 }
}
const limits={body:.008,ground:.012,canopy:.008,wall:0,water:0,collider:.003,speed:2.5};
const failures=[];
for(const [key,row] of Object.entries(stat))for(const [metric,boundary] of Object.entries(limits)){
  if(row[metric]>boundary)failures.push({key,metric,measured:row[metric],boundary});
}
const end={limits,failures,timeSec:(Date.now()-time)/1000,hz,seconds,frameCount,sampleCount,allAlerts,stat,issues};
console.log('Simulation',seconds,'seconds at',hz,'Hz •',sampleCount,'real vertex samples in',end.timeSec,'s');
console.table(Object.fromEntries(Object.entries(stat).map(([k,row])=>[k,Object.fromEntries(Object.entries(row).map(([key,x])=>[key,+x.toFixed(4)]))])));
if(output)fs.writeFileSync(output,JSON.stringify(end,null,2));
if(failures.length){console.error('Outside tolerance',failures);process.exitCode=1}