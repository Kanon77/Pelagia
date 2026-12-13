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
// Sample the fabric away from the darts and piping. The blue panels can
// have a vertical dye gradient and grain but no pale spots or bands.
function sharkFabric({width,height,data}){
  let pale=0,contrast=0;
  for(let y=Math.floor(.12*height);y<.95*height;y+=3){
    const v=y/height;
    if(v>.23&&v<.465)continue;
    let high=0,low=255;
    for(let x=Math.floor(.19*width);x<.85*width;x+=3){
      if(x/width>.44&&x/width<.54)continue;
      const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];
      if(v<.24)assert(r>205&&g>205&&b>180,'Shark belly lost its ivory fabric');
      else{
        if(b-r<=35||g<=r)pale++;
        high=Math.max(high,r);low=Math.min(low,r);
      }
    }
    if(v>.46)contrast=Math.max(contrast,high-low);
  }
  assert.equal(pale,0,'Pale marks on the blue shark panel');
  assert(contrast<22,'Light bands on the blue shark panel');
}
// The fins use vertex paint instead of the body texture. Only their
// undersides should share the pale belly colour.
function sharkFins({position,normal,color}){
  const seen=new Set();
  for(let i=0;i<position.count;i++){
    const z=position.getZ(i);
    if(Math.abs(z)<.20||normal.getY(i)<.8)continue;
    seen.add(Math.sign(z));
    assert(color.getZ(i)>color.getX(i),'Pale inlay on the upper shark fin');
  }
  assert.equal(seen.size,2,'Expected both pectoral fins');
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
   if(key==='shark')sharkFins(g.attributes);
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
     if(key==='shark')sharkFabric(image);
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
