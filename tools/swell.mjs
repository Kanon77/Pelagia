// Prepare the CC0 recording described in assets/SOURCES.md.
// node tools/swell.mjs perfect-ocean-hq.mp3 [ffmpeg] [assets/surf.m4a]
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [source,ffmpeg='ffmpeg',out='assets/surf.m4a']=process.argv.slice(2);
if(!source)throw Error('Expected the Freesound 693745 HQ MP3');
const hash=createHash('sha256').update(fs.readFileSync(source)).digest('hex');
if(hash!=='455d0983f15facba146de2249bd82e747d047cc1e0b5caf543d5ff4fc519e5b8')
 throw Error('Source changed. Check cut positions and channel polarity before remixing.');
const run=(args,input)=>{
 const p=spawnSync(ffmpeg,['-nostdin','-loglevel','error','-xerror',...args],{input,maxBuffer:200*1024*1024,windowsHide:true});
 if(p.error||p.status!==0)throw p.error||Error(String(p.stderr));
 return p.stdout;
};
const sr=48000,join=1.75*sr;
const cuts=[[315,349],[60,138],[142,158],[160,209.5],[211.5,241],[293,311],[390,458],[574,626],[6,19]];
const count=Math.round(cuts.reduce((sum,[a,b])=>sum+(b-a)*sr,0))-(cuts.length-1)*join;
const mix=new Float32Array(count*2);
let cursor=0;
// Leave out gulls, bells and the loudest splashes. Each take is used once.
for(const [start,end] of cuts){
 // Correct the out-of-phase stereo image before any mono fold-down.
 // Keep both mics. Cut wind rumble without dulling the wash.
 const eq='pan=stereo|c0=0.94*c0-0.06*c1|c1=0.06*c0-0.94*c1,highpass=f=98:p=2,equalizer=f=360:t=q:w=0.74:g=-1.2,treble=g=-0.6:f=4200';
 const n=Math.round((end-start)*sr);
 const bytes=run(['-ss',String(start),'-i',source,'-af',eq,'-ar',String(sr),'-t',String(n/sr),'-f','f32le','pipe:1']);
 const x=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
 if(x.length!==n*2)throw Error('Unexpected number of samples');
 // Reduce short gusts only in the low band. A forward/backward one-pole
 // low pass isolates the thud without shifting the phase of the wash.
 const gusts=[70.1,88.6,91,107.7,142.3,156.8,191.2,193.6,208.1,293.9,296.3,345.1,347.55,396.5,398.9,447.8,450.2,597.25];
 for(const at of gusts){
   const center=Math.round((at-start)*sr),r=Math.round(sr*.55);
   if(center+r<0||center-r>=n)continue;
   const low=new Float32Array(r*2+1),a=1-Math.exp(-2*Math.PI*480/sr);
   for(let c=0;c<2;c++){
     let p=0;
     for(let j=-r;j<=r;j++)low[j+r]=p+=a*((x[(center+j)*2+c]||0)-p);
     for(let j=r;j>=-r;j--){
       p+=a*(low[j+r]-p);
       const i=center+j;
       if(i>=0&&i<n)x[2*i+c]-=p*(.5+.5*Math.cos(j*Math.PI/r));
     }
   }
 }
 // One stereo envelope smooths level changes without following every ripple.
 const hop=sr/20,db=new Float64Array(Math.ceil(n/hop));
 for(let k=0;k<db.length;k++){
   let sum=0;
   for(let i=k*hop*2;i<(k+1)*hop*2;i++)sum+=x[i]*x[i];
   db[k]=10*Math.log10(Math.max(1e-10,sum/(2*hop)));
 }
 const smooth=(v,r)=>v.map((_,k)=>{
   let sum=0;
   for(let i=-r;i<=r;i++)sum+=v[Math.min(v.length-1,Math.max(0,k+i))];
   return sum/(2*r+1);
 });
 const near=smooth(smooth(db,6),6),bed=smooth(smooth(db,38),38);
 const envelope=near.map((value,k)=>10**(Math.min(24,-26.9-(.62*value+.38*bed[k]))/20));
 const first=cursor===0;
 if(!first)cursor-=join;
 for(let i=0;i<n;i++){
   const j=i/hop,k=Math.floor(j),g=envelope[k]+(j-k)*((envelope[k+1]??envelope[k])-envelope[k]);
   const a=(!first&&i<join)?i/join*Math.PI/2:Math.PI/2;
   const keep=Math.cos(a),take=g*Math.sin(a);
   for(let c=0;c<2;c++){
     const target=(cursor+i)*2+c;
     mix[target]=mix[target]*keep+x[i*2+c]*take;
   }
 }
 cursor+=n;
}
if(cursor!==count||count!==38400*430)throw Error('Check duration');
let peak=0,limited=0;
for(let i=0;i<mix.length;i++){
 const a=Math.abs(mix[i]);
 if(a>.36){
   mix[i]=Math.sign(mix[i])*(.36+.10*Math.tanh((a-.36)/.10));limited++;
 }
 peak=Math.max(peak,Math.abs(mix[i]));
}
// Longer swell, 420 s per lap plus a ten-second handle for the live overlap.
run(['-f','f32le','-ar','38400','-ac','2','-i','pipe:0','-ar','44100','-c:a','aac','-b:a','144k',
     '-movflags','+faststart','-metadata','title=Pelagia · 远岸潮声','-metadata','artist=composingatnight',
     '-metadata','comment=Perfect Ocean / Freesound 693745 / CC0 1.0 / edited for Pelagia','-y',out],Buffer.from(mix.buffer));
console.log({out,bytes:fs.statSync(out).size,peak,limited,total:mix.length});
