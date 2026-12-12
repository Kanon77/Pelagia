// Precompute rest meshes, cloth maps and ambient light for the studio edition.
// Arrays are copied byte-for-byte. The pure build embeds no model data.
import fs from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
const d=process.argv[2]||'blender/cache',out=process.argv[3]||'assets/models.gz';
const read=f=>fs.readFileSync(join(d,f));
const db=JSON.parse(read('habitat.json')),blob=read('habitat.bin');
const light=JSON.parse(read('irradiance.json')),baked=read('irradiance.bin');
const table={version:1,patterns:{},maps:{},light:{},samples:light.samples},data=[];
let extent=0;
function push(buffer,ty,width){
 const rec=[extent,buffer.length,ty,width];data.push(buffer);extent+=buffer.length;
 if(extent%4){const pad=4-extent%4;data.push(Buffer.alloc(pad));extent+=pad}
 return rec;
}
const pushArray=a=>push(blob.subarray(a.offset,a.offset+a.bytes),a.type,a.size||1);
for(const r of light.records){
 const m=db.meshes.find(m=>m.name===r.key);
 if(!m||m.position.count!==r.count)throw Error('Mesh topology changed. Re-bake '+r.key);
 table.light[r.key]=push(baked.subarray(r.offset,r.offset+r.count*4),'Uint8Array',4);
}
const seen=new Set();
for(const r of db.meshes){
 if(r.kind==='reef')continue;
 const key=r.kind==='jelly'?(r.position.count===7318?'bell':'strands'):r.kind;
 if(seen.has(key))continue;
 seen.add(key);
 const g=table.patterns[key]={};
 for(const k of ['position','normal','color','uv','skinIndex','skinWeight','finish','index'])g[k]=pushArray(r[k]);
 g.joints=r.bind.length;
 if(r.map>=0){
   const tex=db.maps[r.map],code=r.kind==='shark'?'indigo':r.kind;
   table.maps[code]={w:tex.width,h:tex.height,data:pushArray(tex.data)};
 }
}
const header=Buffer.from(JSON.stringify(table));
const pre=Buffer.alloc(4);pre.writeUInt32LE(header.length);
const bin=Buffer.concat([pre,header,Buffer.alloc((-header.length)&3),...data]);
const packed=gzipSync(bin,{level:9});
fs.writeFileSync(out,packed);console.log('Patterns',seen.size,'Float/int bytes',bin.length,'packed',packed.length);