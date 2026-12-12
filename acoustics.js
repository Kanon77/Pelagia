// A single location recording, Alex_hears_things / Freesound 352356 (CC0).
// See assets/SOURCES.md. This module is shared by live and offline rendering.
export const defaultVolume=.25;
// Peak of the prepared track is 0.449. Preserve room for the shelf and
// a full slider range. At the default the direct signal runs at -6 dB.
const masterGain=value=>2*Math.max(0,Math.min(1,value));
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
 // Preserve individual crests and the quiet between them. Just change
 // the swell period and listening distance. No extra surf or noise.
 const rate=1+.027*spring-.056*autumn-.095*winter;
 const distance=(1.-.155*spring-.217*autumn-.408*winter)*(1.-.18*dark-.124*rain-.21*snow);
 const gain=distance*(1.-.514*inside);
 const shelf=-(inside*7.4+winter*.73+snow*.45);
 return [gain,rate,shelf];
}
let track;
async function bytes(){
 if(window.pelagiaSurf){
   const encoded=window.pelagiaSurf;
   if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded).buffer;
   const data=atob(encoded),raw=new Uint8Array(data.length);
   for(let k=0;k<data.length;k++)raw[k]=data.charCodeAt(k);
   return raw.buffer;
 }
 const r=await fetch('./assets/shore-a.flac');
 if(!r.ok)throw Error('Unable to load A');
 return r.arrayBuffer();
}
async function audioFile(context){
 if(!track)track=bytes().then(buffer=>context.decodeAudioData(buffer));
 try{return await track}catch(error){track=null;throw error}
}
function player(context){
 const src=context.createBufferSource(),distance=context.createGain(),shelf=context.createBiquadFilter(),master=context.createGain();
 const p=[distance.gain,src.playbackRate,shelf.gain];
 let values=null;
 shelf.type='highshelf';shelf.frequency.value=3510;
 src.loop=true;
 src.connect(shelf).connect(distance).connect(master).connect(context.destination);
 function move(point,time=context.currentTime){
    for(let i=0;i<3;i++){
      const v=point[i],param=p[i];
      if(!values)param.setValueAtTime(v,time);
      else if(Math.abs(values[i]-v)>.00008)param.setTargetAtTime(v,time,i===1?.32:.136);
      else continue;
      if(values)values[i]=v;
    }
    if(!values)values=point.slice();
 }
 return {src,master:master.gain,move,get targets(){return values?.slice()}};
}
export function soundscape(context){
 const node=player(context);
 let active=false,hidden=false,volume=defaultVolume;
 node.master.value=0;
 const ready=audioFile(context).then(buffer=>{node.src.buffer=buffer;node.src.start();return buffer.duration});
 const refresh=()=>node.master.setTargetAtTime(active&&!hidden?masterGain(volume):0,context.currentTime,.105);
 return {ready,
   switch(on){active=on;refresh()},
   mute(value){hidden=value;refresh()},
   adjust(value){volume=Math.min(1,Math.max(0,value));refresh()},
   move(inside,world){if(active)node.move(mixFor(inside,world))},
   get level(){return volume},
   get targets(){return node.targets},
   get duration(){return node.src.buffer?.duration||0}
 };
}
// Render the same graph using the production camera and climate samples.
// Rendering one mono track preserves the original near-identical channels.
export async function offlineTrack(samples,fps,level=defaultVolume){
 const sr=48000,n=Math.round(sr*samples.length/fps);
 const ctx=new OfflineAudioContext(1,n,sr);
 const node=player(ctx);
 node.src.buffer=await audioFile(ctx);
 for(let i=0;i<samples.length;i++){
   const [inside,snow,rain,,, ,dark,spring,autumn,winter]=samples[i];
   node.move(mixFor(inside,{snow,rain,dark,spring,autumn,winter}),i/fps);
 }
 level=masterGain(level);
 const v=node.master,duration=n/sr;
 v.setValueAtTime(0,0);
 v.linearRampToValueAtTime(level,Math.min(.98,duration*.24));
 v.setValueAtTime(level,duration-Math.min(1.69,duration*.26));
 v.linearRampToValueAtTime(0,duration);
 node.src.start();
 const result=await ctx.startRendering();
 return result.getChannelData(0);
}