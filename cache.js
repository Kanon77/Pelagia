import * as THREE from './vendor/three.module.js';

// The portable build embeds the same archive that the development server
// supplies locally. If streaming decompression is unavailable all generators
// still work, including on a pure-code copy saved on its own.
let archive=null;
const fields={Uint8Array,Uint16Array,Uint32Array,Float32Array};
export async function preload(){
 if(typeof window==='undefined'||window.PURE_CODE||typeof DecompressionStream==='undefined')return false;
 try{
   let stream,compressed=true;
   if(window.pelagiaData){
     const encoded=window.pelagiaData;
     let bytes;
     if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
     else{
       const str=atob(encoded);bytes=new Uint8Array(str.length);
       for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
     }
     stream=new Blob([bytes]).stream();window.pelagiaData=null;
   }else{
     // Some static hosts send Content-Encoding: gzip too. Inspect the
     // decoded response and inflate only when the archive is still gzipped.
     const controller=new AbortController();
     const timer=setTimeout(()=>controller.abort(),9500);
     try{
       const response=await fetch('./assets/models.gz',{signal:controller.signal});
       if(!response.ok)return false;
       const data=await response.blob();
       const header=new Uint8Array(await data.slice(0,2).arrayBuffer());
       compressed=header[0]===31&&header[1]===139;
       stream=data.stream();
     }finally{clearTimeout(timer)}
   }
   const bytes=await new Response(compressed?stream.pipeThrough(new DecompressionStream('gzip')):stream).arrayBuffer();
   const size=new DataView(bytes).getUint32(0,true),offset=(size+7)&~3;
   const spec=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
   if(spec.version!==1)return false;
   const field=([at,n,type])=>new fields[type](bytes,offset+at,n/fields[type].BYTES_PER_ELEMENT);
   archive={...spec,field};
   return true;
 }catch(err){
   console.info('Using procedural patterns',err.message);
   return false;
 }
}
export function storedMap(key,w,h){
 const rec=archive?.maps[key];
 return rec&&rec.w===w&&rec.h===h?archive.field(rec.data):null;
}
const templates=new Map();
export function pattern(key){
 if(!archive?.patterns[key])return null;
 if(!templates.has(key)){
   const g=new THREE.BufferGeometry(),rec=archive.patterns[key];
   for(const [attr,spec] of Object.entries(rec)){
     if(attr==='joints')continue;
     const a=new THREE.BufferAttribute(archive.field(spec),spec[3]);
     if(attr==='index')g.setIndex(a);else g.setAttribute(attr,a);
   }
   g.userData.joints=rec.joints;
   templates.set(key,g);
 }
 return templates.get(key);
}
export function ambient(mesh,key){
 const rec=archive?.light[key];
 if(!rec)return;
 const g=mesh.geometry;
 if(g.hasAttribute('indirect'))return;
 if(g.attributes.position.count!==rec[1]/4)throw Error('Lighting data is out of date: '+key);
 g.setAttribute('indirect',new THREE.BufferAttribute(archive.field(rec),4,true));
}
export function useLighting(reef,animals){
 for(const m of reef.group.children)ambient(m,m.name);
 for(const a of animals)a.pivot.traverse(m=>{if(m.isMesh)ambient(m,a.kind)});
}