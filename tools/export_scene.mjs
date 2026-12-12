// Transfer deterministic rest meshes and live poses to Blender without a plug-in.
// All geometry is in the same units as the interactive habitat. Bin is little-endian.
import fs from 'node:fs';
import path from 'node:path';
import * as T from '../vendor/three.module.js';
import {createReef} from '../reef.js';
import {school,species} from '../life.js';
const flag=(k,fallback)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:fallback;
const out=path.resolve(flag('--out','blender/cache'));
const frameCount=Number(flag('--frames',1)),fps=Number(flag('--fps',24)),start=Number(flag('--start',.38));
fs.mkdirSync(out,{recursive:true});
const reef=createReef(),scene=new T.Scene();scene.add(reef.group);
const {animals,step}=school(scene,reef);
const world={dark:0,dusk:0,rain:0,cloud:0};
const header={version:1,meshes:[],maps:[],fps,start,frameCount,world};
const fd=fs.openSync(path.join(out,'habitat.bin'),'w');let cursor=0;
function push(arr){
 const rec={offset:cursor,bytes:arr.byteLength,type:arr.constructor.name};
 fs.writeSync(fd,arr);cursor+=arr.byteLength;return rec
}
const textures=new Map();
function tex(map){
 if(!map)return -1;
 if(!textures.has(map)){
  textures.set(map,header.maps.length);
  const {width,height,data}=map.image;
  header.maps.push({width,height,srgb:map.colorSpace===T.SRGBColorSpace,data:push(data)});
 }
 return textures.get(map);
}
const nodes=[];
function mesh(m,kind,num=0,scale=1){
 const geo=m.geometry;
 const rec={kind,num,name:m.name||kind,scale,map:tex(m.material.map),transparent:m.material.transparent,opacity:m.material.opacity,
            roughness:m.material.roughness,emissive:m.material.emissive?.toArray(),emission:m.material.emissiveIntensity};
 for(const n of ['position','normal','color','uv','skinWeight','skinIndex','fibre','finish']){
  const a=geo.attributes[n];
  if(a)rec[n]={...push(a.array),size:a.itemSize,count:a.count};
 }
 rec.index=push(geo.index.array);
 rec.transforms=[];rec.bonePoses=[];rec.shape=[];
 if(m.isSkinnedMesh){
  rec.bind=m.skeleton.boneInverses.map(b=>b.clone().invert().toArray());
  rec.parents=m.skeleton.bones.map(b=>m.skeleton.bones.indexOf(b.parent));
 }
 nodes.push(m);header.meshes.push(rec);
}
reef.group.children.forEach(m=>mesh(m,'reef'));
animals.forEach((a,i)=>a.pivot.traverse(m=>{if(m.isMesh)mesh(m,a.kind,i+1,a.size)}));
let at=0;
const tmp=new T.Vector3(),localMat=new T.Matrix4(),inv=new T.Matrix4();
function pose(m,rec,frame){
 rec.transforms.push(m.matrixWorld.toArray());
 if(m.isSkinnedMesh){
  const skinData=[];
  inv.copy(m.matrixWorld).invert();
  for(const b of m.skeleton.bones)skinData.push(localMat.multiplyMatrices(inv,b.matrixWorld).toArray());
  rec.bonePoses.push(skinData);
  if(frame===0){
   const count=m.geometry.attributes.position.count;
   const xyz=new Float32Array(count*3);
   for(let j=0;j<count;j++){
    tmp.fromBufferAttribute(m.geometry.attributes.position,j);
    m.applyBoneTransform(j,tmp).toArray(xyz,j*3);
   }
   rec.posed=push(xyz);
  }
  // A few witness points per mesh, measured after skinning. Blender
  // verifies the imported action at several non-adjacent frames.
  if(frameCount>1&&(frame===0||frame===frameCount-1||frame===Math.floor(frameCount*.5))){
    const pos=m.geometry.attributes.position;
    const vertices=[];
    for(let j=0;j<pos.count;j+=Math.max(1,Math.floor(pos.count/57))){
      m.applyBoneTransform(j,tmp.fromBufferAttribute(pos,j)).applyMatrix4(m.matrixWorld);
      vertices.push([j,tmp.x,-tmp.z,tmp.y]);
    }
    (rec.witness||=[]).push({frame,vertices});
  }
 }else if(m.geometry.attributes.position.usage===T.DynamicDrawUsage&&(frame%4===0||frame===frameCount-1)){
  rec.shape.push({frame,data:push(m.geometry.attributes.position.array)});
 }
}
for(let frame=0;frame<frameCount;frame++){
 const time=start+frame/fps;
 while(at<time-1e-8){const dt=Math.min(1/60,time-at);at+=dt;step(dt,at,world)}
 reef.animate(at,animals,world);scene.updateMatrixWorld(true);
 nodes.forEach((m,i)=>pose(m,header.meshes[i],frame));
}
fs.closeSync(fd);
fs.writeFileSync(path.join(out,'habitat.json'),JSON.stringify(header));
console.log('Exported',header.meshes.length,'meshes,',header.maps.length,'maps,',header.frameCount,'poses,', (cursor/1048576).toFixed(1),'MiB');
