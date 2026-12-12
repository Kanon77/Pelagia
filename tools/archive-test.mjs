// The light cache must match what the procedural version constructs. This tests
// topology and every stored channel, in addition to cumulative index lengths.
import {gunzipSync} from 'node:zlib';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createReef} from '../reef.js';
import * as Three from '../vendor/three.module.js';
import {school} from '../life.js';
const scene=new Three.Scene(),reef=createReef();scene.add(reef.group);
const {animals}=school(scene,reef);
const blob=gunzipSync(fs.readFileSync('assets/models.gz'));
const length=blob.readUint32LE(),base=(length+7)&~3;
const db=JSON.parse(blob.subarray(4,length+4));
assert.equal(db.version,1);
const slice=([off,n])=>blob.subarray(base+off,base+off+n);
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
let meshes=0,attributes=0,textures=0,ambient=0,corners=0;
function illumination(key,geo){
  const field=db.light[key];if(!field)return;
  const data=slice(field);
  assert.equal(data.byteLength,geo.attributes.position.count*4,key+' light');
  let lo=255,hi=0;
  for(let i=0;i<data.length;i+=4){lo=Math.min(lo,data[i]);hi=Math.max(hi,data[i])}
  // The sandstone base faces away from the globe. Rays leaving this convex
  // exterior have no nearby occluder and correctly return a zero mask.
  if(key==='含贝屑砂岩层')assert.equal(hi,0,key+' exterior');
  else assert(hi>lo,key+' irradiance');
  ambient+=data.length/4;
}
for(const child of reef.group.children)illumination(child.name,child.geometry);
const visited=new Set();
for(const actor of animals){
 actor.pivot.traverse(m=>{
   if(!m.isMesh)return;
   const g=m.geometry;
   const key=actor.kind==='jelly'?(g.attributes.position.count===7318?'bell':'strands'):actor.kind;
   if(visited.has(key))return;visited.add(key);
   const spec=db.patterns[key];
   assert(spec,key);assert.equal(spec.joints,m.skeleton.bones.length);
   corners+=g.attributes.position.count;
   for(const [id,arr] of Object.entries(spec)){
     if(id==='joints')continue;
     const a=id==='index'?g.index:g.attributes[id];
     assert.equal(a.array.constructor.name,arr[2],key+' '+id);
     assert.equal(a.itemSize,arr[3]);
     assert(raw(a.array).equals(slice(arr)),key+' differs in '+id);
     attributes++;
   }
   if(m.material.map){
     const image=m.material.map.image,tex=db.maps[key==='shark'?'indigo':key];
     assert.equal(tex.w,image.width);assert.equal(tex.h,image.height);
     assert(raw(image.data).equals(slice(tex.data)),key+' pigment');
     textures++;
   }
   illumination(actor.kind,g);meshes++;
 });
}
assert.equal(Object.keys(db.patterns).length,meshes);assert.equal(meshes,8);
assert.equal(Object.keys(db.maps).length,textures);
console.log('Baked and procedural geometry match',{meshes,attributes,corners,textures,ambient,samplesPerVertex:db.samples});