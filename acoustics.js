// Seaside field recording and preparation notes in assets/SOURCES.md.
export const defaultVolume=.25;
const masterGain=value=>1.24*Math.max(0,Math.min(1,value));
const overlap=10,fade=8;
export const seasons={auto:'随景',spring:'春日',summer:'盛夏',autumn:'深秋',winter:'初冬'};
export function climate({season,time,weather}){
 if(season&&season!=='auto')return season;
 if(weather==='snow')return 'winter';
 if(weather==='rain')return 'spring';
 if(time==='dusk'||weather==='cloud')return 'autumn';
 return time==='morning'?'spring':'summer';
}
export function mixFor(inside=0,sky={}){
 const {spring=0,autumn=0,winter=0,rain=0,snow=0,dark=0}=sky;
 // A closer camera softens the treble while leaving the waves audible.
 const rate=1+.027*spring-.056*autumn-.095*winter;
 const distance=(1-.075*spring-.14*autumn-.24*winter)*(1-.112*dark-.084*rain-.105*snow);
 const gain=distance*(1-.316*inside);
 const shelf=-(inside*4.2+winter*.73+snow*.45);
 return [gain,rate,shelf];
}
function embedded(){
 const data=window.pelagiaSurf;
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data);
 const raw=atob(data),bytes=new Uint8Array(raw.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
const file='./assets/surf.m4a';
// Live and exported sound share the same distance and air filters.
function mixer(context){
 const input=context.createBiquadFilter(),distance=context.createGain(),master=context.createGain();
 input.type='highshelf';input.frequency.value=3850;
 input.connect(distance).connect(master).connect(context.destination);
 master.gain.value=0;
 let last;
 function move(point,time=context.currentTime){
   for(const [i,param] of [[0,distance.gain],[2,input.gain]]){
     if(!last)param.setValueAtTime(point[i],time);
     else if(Math.abs(last[i]-point[i])>.00008)param.setTargetAtTime(point[i],time,.136);
     else continue;
     if(last)last[i]=point[i];
   }
   if(!last)last=point.slice();
   last[1]=point[1];
 }
 return {input,master:master.gain,move,get targets(){return last?.slice()}};
}
// Stream the long recording with the platform decoder. Only the end of a
// lap needs two voices. The native loop is a fallback if the next stream
// cannot start, for instance when the device restricts a second player.
export function soundscape(context){
 const bus=mixer(context);
 const url=window.pelagiaSurf?URL.createObjectURL(new Blob([embedded()],{type:'audio/mp4'})):file;
 let active=false,volume=defaultVolume,rate=1,stopTimer;
 function voice(level){
   const media=new Audio(),fader=context.createGain();
   fader.gain.value=level;
   media.preservesPitch=false;media.loop=true;
   media.playbackRate=rate;
   const source=context.createMediaElementSource(media);
   source.connect(fader).connect(bus.input);
   media.preload=level?'none':'auto';media.src=url;
   function dispose(){
     media.ontimeupdate=null;media.pause();
     source.disconnect();fader.disconnect();
     media.removeAttribute('src');media.load();
   }
   return {media,gain:fader.gain,dispose};
 }
 let front=voice(1),back;
 function startBack(){
   const next=back;
   next.started=true;
   next.media.play().catch(error=>{
     if(next!==back||error.name==='AbortError')return;
     next.failed=true;
     front.gain.setTargetAtTime(1,context.currentTime,.1);
   });
 }
 function blend(){
   if(!active)return;
   const left=front.media.duration-front.media.currentTime;
   if(!back&&left<overlap+8)back=voice(0);
   if(!back||back.failed)return;
   if(!back.started&&left<=overlap)startBack();
   if(back.media.paused||back.media.currentTime<=0)return;
   const t=Math.min(1,back.media.currentTime/fade);
   const now=context.currentTime;
   front.gain.setTargetAtTime(Math.cos(t*Math.PI/2),now,.11);
   back.gain.setTargetAtTime(Math.sin(t*Math.PI/2),now,.11);
   if(t===1&&back.media.currentTime>fade+.4){
     front.dispose();
     front=back;back=null;
     front.media.ontimeupdate=blend;
   }
 }
 front.media.ontimeupdate=blend;
 function level(seconds){bus.master.setTargetAtTime(active?masterGain(volume):0,context.currentTime,seconds)}
 return {
   async play(){
     clearTimeout(stopTimer);
     const start=front.media.play();
     if(back?.started&&!back.failed)startBack();
     await Promise.all([context.resume(),start]);
   },
   dispose(){
     clearTimeout(stopTimer);front.dispose();back?.dispose();
     if(url.startsWith('blob:'))URL.revokeObjectURL(url);
   },
   switch(on){
     active=on;
     clearTimeout(stopTimer);
     level(on?.55:.045);
     if(!on)stopTimer=setTimeout(()=>{
       front.media.pause();back?.media.pause();
       if(context.state==='running')context.suspend().catch(()=>{});
     },320);
   },
   adjust(value){volume=Math.max(0,Math.min(1,value));if(active)level(.085)},
   move(inside,world){
     const point=mixFor(inside,world);
     bus.move(point);
     // Climate itself interpolates in the scene. Avoid resetting a native
     // decoder's speed every animation frame once the new rate has settled.
     if(Math.abs(rate-point[1])>.001){
       rate=point[1];front.media.playbackRate=rate;
       if(back)back.media.playbackRate=rate;
     }
   },
   get targets(){return bus.targets},
   get position(){return front.media.currentTime},
   get duration(){return Math.max(0,(front.media.duration||0)-overlap)}
 };
}
// Only the offline movie renderer decodes the whole piece. Fold a copy
// of the head into the tail so render jobs also cross the end smoothly.
let recording;
async function decode(context){
 const bytes=window.pelagiaSurf?embedded().buffer:await (await fetch(file)).arrayBuffer();
 const audio=await context.decodeAudioData(bytes);
 const start=audio.length-overlap*audio.sampleRate,n=fade*audio.sampleRate;
 for(let c=0;c<audio.numberOfChannels;c++){
   const x=audio.getChannelData(c);
   for(let i=0;i<n;i++){
     const a=i/n*Math.PI/2;
     x[start+i]=x[start+i]*Math.cos(a)+x[i]*Math.sin(a);
   }
 }
 return audio;
}
// Render the production camera and climate samples as a mono soundtrack.
export async function offlineTrack(samples,fps,level=defaultVolume){
 const sr=48000,n=Math.round(sr*samples.length/fps);
 const ctx=new OfflineAudioContext(1,n,sr);
 const node=mixer(ctx),src=ctx.createBufferSource();
 recording??=decode(ctx);
 src.buffer=await recording;
 src.loop=true;
 src.loopStart=fade;
 src.loopEnd=src.buffer.duration-overlap+fade;
 src.connect(node.input);
 for(let i=0;i<samples.length;i++){
   const [inside,snow,rain,,,,dark,spring,autumn,winter]=samples[i];
   const point=mixFor(inside,{snow,rain,dark,spring,autumn,winter});
   node.move(point,i/fps);
   if(i===0)src.playbackRate.setValueAtTime(point[1],0);
   else src.playbackRate.setTargetAtTime(point[1],i/fps,.136);
 }
 level=masterGain(level);
 const v=node.master,duration=n/sr;
 v.setValueAtTime(0,0);
 v.linearRampToValueAtTime(level,Math.min(.98,duration*.24));
 v.setValueAtTime(level,duration-Math.min(1.69,duration*.26));
 v.linearRampToValueAtTime(0,duration);
 src.start();
 const result=await ctx.startRendering();
 return result.getChannelData(0);
}
