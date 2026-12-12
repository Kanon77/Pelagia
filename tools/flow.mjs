// Only flexible vegetation should move, and it must remain inside the glass.
import * as T from '../vendor/three.module.js';
import {school} from '../life.js';
import {createReef} from '../reef.js';
import assert from 'node:assert/strict';
const reef=createReef(),scene=new T.Scene(),{step,animals}=school(scene,reef);
const plants=reef.group.children.filter(m=>m.geometry.attributes.position.usage===T.DynamicDrawUsage);
const world={rain:.7,dark:0};
const staticMesh=reef.group.children.slice(0,-2).map(m=>m.geometry.attributes.position.version);
let peak=0,near=0,r2=0,regular=0,total=0;
for(let i=0;i<2400;i++){
  const t=i/60;
  step(1/60,t,world);
  if(i%3)continue;
  const flow=reef.animate(t,animals,world);
  assert(Number.isFinite(flow)&&flow>=0);
  peak=Math.max(peak,flow);regular+=flow;total++;
  if(flow>.005)near++;
  if(i%60===0)for(const m of plants){
    const p=m.geometry.attributes.position.array;
    for(let j=0;j<p.length;j+=3)r2=Math.max(r2,p[j]*p[j]+p[j+1]*p[j+1]+p[j+2]*p[j+2]);
  }
}
console.log({plants:plants.map(m=>[m.name,m.geometry.attributes.position.count]),duration:40,peak,mean:regular/total,near,total,radius:Math.sqrt(r2)});
assert.deepEqual(reef.group.children.slice(0,-2).map(m=>m.geometry.attributes.position.version),staticMesh);
assert.equal(plants.length,2);
assert(r2<25&&peak>.009&&near>0);