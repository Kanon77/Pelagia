// Prepare the one licensed recording for the exhibit. Give the script
// the HQ Freesound preview linked by the author's public CC0 page.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [source,ffmpeg='ffmpeg',out='assets/shore-a.flac']=process.argv.slice(2);
if(!source)throw Error('node tools/shoreline.mjs input.mp3 [ffmpeg] [destination.flac]');
const run=(args,input)=>{
 const p=spawnSync(ffmpeg,['-nostdin','-hide_banner','-loglevel','error','-xerror',...args],{input,maxBuffer:32*1024*1024,windowsHide:true});
 if(p.status)throw Error(String(p.stderr));
 return p.stdout;
};
const rate=48000;
const raw=run(['-i',source,'-t','41','-ac','2','-ar',String(rate),'-f','f32le','pipe:1']);
const f=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
const begin=8*rate,last=Math.floor(39.45*rate),n=last-begin,seam=Math.round(1.8*rate);
let sum=0,l=0,r=0,peak=0,energy=0;
const m=i=>(f[2*i]+f[2*i+1])*.5;
const pcm=Buffer.alloc(n*2);
const referenceGain=10**(10.9/20);
for(let i=0;i<n;i++){
 const x=f[(i+begin)*2],y=f[(i+begin)*2+1];
 sum+=x*y;l+=x*x;r+=y*y;
 // Keep the first 22 seconds intact. Crossfade only the return to
 // the start using the original pre-roll. No synthetic layer or denoising.
 let val=m(begin+i);
 if(i>=n-seam){
   const q=(1-(n-i)/seam)*Math.PI/2;
   val=Math.cos(q)*val+Math.sin(q)*m(begin-(n-i));
 }
 val*=referenceGain;peak=Math.max(peak,Math.abs(val));energy+=val*val;
 pcm.writeInt16LE(Math.round(val*32767),2*i);
}
const corr=sum/Math.sqrt(l*r);
if(corr<.9999||peak>.96)throw Error('Unexpected master or level');
const coded=run(['-f','s16le','-ac','1','-ar',String(rate),'-i','pipe:0','-compression_level','8','-f','flac','pipe:1'],pcm);
fs.writeFileSync(out,coded);
const decoded=run(['-i',out,'-f','s16le','pipe:1']);
if(!pcm.equals(decoded))throw Error('FLAC round trip mismatch');
console.log({duration:n/rate,corr,peak,rms:Math.sqrt(energy/n),bytes:coded.length,sha256:createHash('sha256').update(fs.readFileSync(source)).digest('hex')});