// Render the same Web Audio graph in an OfflineAudioContext, no speaker output.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import {timeline} from '../director.js';
import {climate,defaultVolume} from '../acoustics.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const [file,out=file==='--seasons'?'Pelagia-Seasons.wav':file.replace(/\.json$/,'.wav'),volume=String(defaultVolume)]=process.argv.slice(2);
const demo=file==='--seasons';
const meta=demo ? {fps:24,duration:32,lens:[]} : JSON.parse(fs.readFileSync(file,'utf8'));
const mode={time:'noon',weather:'clear',season:'auto'};
const state=[0,0,0];let nextCue=0;
const samples=meta.lens.map(([a,b,c,yaw,pitch,distance,night=0,spring,autumn,winter],f)=>{
 while(timeline[nextCue]&&timeline[nextCue].at<=(f+1)/meta.fps){
    const cue=timeline[nextCue++];
    if(cue.weather)mode.weather=cue.weather;if(cue.time)mode.time=cue.time;
 }
 const s=climate(mode);
 for(let i=0;i<3;i++)state[i]+=(+(['spring','autumn','winter'][i]===s)-state[i])*(1-Math.exp(-2.39/meta.fps));
 return [a,b,c,yaw,pitch,distance,night,spring??state[0],autumn??state[1],winter??state[2]];
});
const b=await chromium.launch({channel:'msedge',headless:true});
try{
 const p=await b.newPage({offline:true});
 const src=fs.readFileSync('acoustics.js').toString('base64'),audio=fs.readFileSync('assets/surf.m4a').toString('base64');
 const result=await p.evaluate(async({audio,src,samples,fps,level,demo})=>{
   window.pelagiaSurf=audio;
   const mod=await import('data:text/javascript;base64,'+src);
   // In the optional listening test the same crest is presented four times.
   // Every season uses the outdoor daytime camera and the same master gain.
   let data;
   if(demo){
     data=new Float32Array(32*48000);
     const keys=['spring','summer','autumn','winter'];
     for(const [i,season] of keys.entries()){
       const sample=[0,0,0,0,0,0,0,+(season==='spring'),+(season==='autumn'),+(season==='winter')];
       data.set(await mod.offlineTrack(Array(fps*8).fill(sample),fps,level),i*8*48000);
     }
   }else data=await mod.offlineTrack(samples,fps,level);
   const samples16=new Int16Array(data.length);
   let peak=0,energy=0;
   for(let i=0;i<data.length;i++){
     peak=Math.max(peak,Math.abs(data[i]));energy+=data[i]**2;
     samples16[i]=Math.round(32767*data[i]);
   }
   const bytes=new Uint8Array(samples16.buffer);
   let enc='';
   for(let i=0;i<bytes.length;i+=16384)enc+=String.fromCharCode(...bytes.subarray(i,i+16384));
   return {audio:btoa(enc),peak,rms:Math.sqrt(energy/data.length),n:data.length};
 },{audio,src,samples,fps:meta.fps,level:+volume,demo});
 const {n,peak,rms}=result,sr=48000;
 if(peak>.98||rms<.0001||Math.round(sr*meta.duration)!==n)throw Error('Check the mix');
 const wav=Buffer.alloc(44+n*2);
 wav.write('RIFF',0);wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*2,28);
 wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);
 Buffer.from(result.audio,'base64').copy(wav,44);fs.writeFileSync(out,wav);
 console.log('Perfect Ocean, 48 kHz / seconds',n/sr,'peak dBFS',20*Math.log10(peak),'RMS dBFS',20*Math.log10(rms));
}finally{await b.close()}
