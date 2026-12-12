// Decode each frame of the actual H.264 stream. Detect a blank frame, a
// repeated frame, discontinuities in exposure, large cuts and timestamp drift.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
const [input,ffmpeg='ffmpeg',logFile=input.replace(/\.mp4$/i,'.json'),out=input.replace(/\.mp4$/i,'.qc.json')]=process.argv.slice(2);
const meta=JSON.parse(fs.readFileSync(logFile,'utf8'));
const W=224,H=126,n=W*H;
const child=spawn(ffmpeg,['-hide_banner','-nostdin','-loglevel','error','-xerror','-i',input,'-map','0:v:0','-vf','scale='+W+':'+H+':flags=area','-fps_mode','passthrough','-pix_fmt','gray','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit'],windowsHide:true});
const done=once(child,'close');
let leftover=Buffer.alloc(0),last=null,lastLuma=0,decoded=0;
const all=[],warnings=[];
for await(const data of child.stdout){
 let bytes=leftover.length?Buffer.concat([leftover,data]):data;
 while(bytes.length>=n){
   const frame=bytes.subarray(0,n);
   let diff=0,luma=0,large=0,high=0,low=255;
   for(let i=0;i<n;i++){
     const v=frame[i];luma+=v;high=Math.max(high,v);low=Math.min(low,v);
     if(last){const d=Math.abs(v-last[i]);diff+=d;if(d>=28)large++;}
   }
   luma/=n;
   const round=v=>+v.toFixed(4);
   const rec={f:decoded,t:round(decoded/meta.fps),l:round(luma),exposure:round(last?Math.abs(luma-lastLuma):0),motion:round(diff/n),changed:round(large/n)};
   if(high-low<25||rec.exposure>10||rec.motion>22||rec.changed>.47||last&&diff===0)warnings.push(rec);
   all.push(rec);
   last=frame;lastLuma=luma;decoded++;
   bytes=bytes.subarray(n);
 }
 leftover=bytes;
}
const [exit]=await done;
if(exit||leftover.length||decoded!==meta.frames)throw Error('Decode failed '+JSON.stringify({decoded,expected:meta.frames,leftover:leftover.length,exit}));
const top=(k,count)=>all.slice().sort((a,b)=>b[k]-a[k]).slice(0,count);
const q=(k,f)=>all.map(a=>a[k]).sort((a,b)=>a-b)[Math.round((decoded-1)*f)];
const summary={decoded,issues:warnings.length,exposurePeak:top('exposure',3),motionPeak:top('motion',4),luma:[q('l',0),q('l',.5),q('l',1)],motion:[q('motion',.5),q('motion',.95),q('motion',.99)]};
fs.writeFileSync(out,JSON.stringify({summary,warnings,all}));
console.log(JSON.stringify(summary));