import * as THREE from '../vendor/three.module.js';
import {school,species} from '../life.js';
import {createReef} from '../reef.js';
import {strict as assert} from 'node:assert';
const reef=createReef();
const scene=new THREE.Scene();
const {step,animals}=school(scene,reef);
assert.equal(new Set(animals.map(a=>a.kind)).size,Object.keys(species).length);
let worstOverlap=0,wall=0,floorContact=0,nearRock=0,water=0,contacts=0;
for(let i=0;i<7200;i++){
 const t=i/60;
 step(1/60,t,{rain:i%3000>1800?1:0,dark:i%4000>2500?1:0});
 if(i%30===0)reef.animate(t);
 for(const a of animals){
  assert(Number.isFinite(a.pos.length()));
  wall=Math.max(wall,a.pos.length()+.50*a.size);
  water=Math.max(water,a.pos.y+a.size*(a.kind==='jelly'?.49:.3));
  if(a.kind==='octo'){
    assert(a.pos.y-reef.bed(a.pos.x,a.pos.z)>.3*a.size,'mantle above bed');
  }else floorContact=Math.max(floorContact,-a.pos.y+a.r);
  for(const rock of reef.obstacles)nearRock=Math.max(nearRock,a.r+rock.r-a.pos.distanceTo(rock));
  for(const b of animals){
   if(a===b)continue;
   const overlap=a.r+b.r-a.pos.distanceTo(b.pos);
   if(overlap>-.003)contacts++;
   worstOverlap=Math.max(worstOverlap,overlap);
  }
 }
}
console.table({species:Object.keys(species).length,animals:animals.length,wall,water,floorContact,nearRock,contacts,worstOverlap});
assert(wall<5&&water<2.05&&floorContact<3.12&&nearRock<.08&&worstOverlap<.06);