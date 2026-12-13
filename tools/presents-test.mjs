import * as THREE from '../vendor/three.module.js';
import {strict as assert} from 'node:assert';
import {school} from '../life.js';
import {createReef} from '../reef.js';

const reef=createReef(),scene=new THREE.Scene();
const sim=school(scene,reef,true);
const berry=sim.animals.find(a=>a.kind==='berry');
const peach=sim.animals.find(a=>a.kind==='octo');
assert(berry,'the pink Christmas octopus arrives with the holiday school');
assert(peach&&peach!==berry);
assert.equal(sim.animals.length,18);
assert.equal(berry.model.arms.length,8);
assert.equal(berry.model.parcels.length,4);
assert.equal(berry.pivot.children.filter(m=>m.isSkinnedMesh).length,1);
const {present,advancePresent,makeShell}=await import('../presents.js');
const shell=makeShell();
const rest=new THREE.Vector3();
const gift=berry.model.parcels[0];
const pose=(v)=>berry.model.animate(1,1,0,null,v);
pose(0);rest.copy(gift.position);
pose(1);
assert(gift.position.y-rest.y>.32,'the green box rises above its resting palm');
const interact=animal=>present(animal,0,false);
interact(berry);
for(let i=0;i<47;i++)advancePresent(berry,1/60);
assert(berry.offering>.87);
const current=berry.offering;
interact(berry);advancePresent(berry,1/60);
assert(Math.abs(berry.offering-current)<.08,'repeated taps never teleport the present');
interact(peach);
let revealed=false;
for(let i=0;i<320;i++){
  for(const a of [peach,berry])advancePresent(a,1/60);
  shell.pose(peach.offering);
  if(peach.offering>.92){
    assert(shell.lid.rotation.x< -1.1&&shell.pearl.visible&&Math.abs(shell.pearl.position.y-.033)<.013);
    revealed=true;
  }
}
assert(revealed&&shell.lid.rotation.x===0&&!shell.pearl.visible,'the lid closes over a concealed pearl');
assert.equal(berry.offering,0);
assert.equal(peach.offering,0);
const old=berry.pos.clone(),q=new THREE.Vector3();
let lowest=1,closest=9,worst=0;
for(let i=1;i<=60*48;i++){
  const t=i/60;
  if(i%175===1)interact(berry);
  advancePresent(berry,1/60);
  sim.step(1/60,t,{dark:1,rain:0,noel:1});
  const b=berry.pivot;
  assert(berry.pos.length()<4.3&&peach.pos.length()<4.3);
  closest=Math.min(closest,berry.pos.distanceTo(peach.pos));
  worst=Math.max(worst,60*old.distanceTo(berry.pos));
  old.copy(berry.pos);
  for(const arm of berry.model.arms){
    for(const [k,p] of arm.centres.entries()){
      q.copy(p).multiplyScalar(b.scale.x).applyQuaternion(b.quaternion).add(b.position);
      lowest=Math.min(lowest,q.y-reef.bed(q.x,q.z)-arm.width[k]*b.scale.x);
      assert(q.length()<4.958,'arms stay within glass');
      if(k)assert(Math.abs(p.distanceTo(arm.centres[k-1])-arm.lengths[k])<.00001,'sewn lengths are fixed');
    }
  }
}
console.log('Holiday octopuses',{closest,worst,lowest});
assert(closest>1.22&&worst<1.98&&lowest>-.045);

// The first two side props pass the tallest blades in these beds. Re-run
// their actual camera cues and measure clearance from the flexible leaves.
const testReef=createReef(),pair=school(new THREE.Scene(),testReef,true);
const pink=pair.animals.find(a=>a.kind==='berry'),orange=pair.animals.find(a=>a.kind==='octo');
const blades=testReef.group.children.find(m=>m.name==='海草床').geometry.attributes.position;
let pearlSpace=1,redSpace=1;
for(let frame=1;frame<=650;frame++){
  const t=frame/60;
  pink.presentation=+(t>1.26&&t<6.54);
  orange.presentation=1.-Math.exp(-2.52*Math.max(0,t-6.54));
  if(frame===145)present(pink);
  if(frame===489)present(orange);
  for(const a of [pink,orange])advancePresent(a,1/60);
  const water={dark:1,rain:0,noel:1};
  pair.step(1/60,t,water);
  if(frame%4)continue;
  testReef.animate(t,pair.animals,water);
  const shellCenter=orange.pivot.localToWorld(orange.model.giftPalm.clone().add(q.set(.019,.093,.017)));
  const red=pink.pivot.localToWorld(pink.model.parcels[1].position.clone().add(q.set(0,.037,0)));
  for(let j=0;j<blades.count;j++){
    q.fromBufferAttribute(blades,j);
    assert(q.lengthSq()<4.98**2,'grass remains inside the glass');
    if(t>8.65)pearlSpace=Math.min(pearlSpace,q.distanceTo(shellCenter));
    redSpace=Math.min(redSpace,q.distanceTo(red));
  }
}
console.log('Plant clearance',{pearlSpace,redSpace});
assert(pearlSpace>.132&&redSpace>.083,'keep sea grass out of the pearl and red ornament');
