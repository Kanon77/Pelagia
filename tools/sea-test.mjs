// Test the field recording after actual Web Audio decoding and resampling.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const src=fs.readFileSync('acoustics.js').toString('base64');
const audio=fs.readFileSync('assets/surf.m4a').toString('base64');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({offline:true});
 const stats=await page.evaluate(async({src,audio})=>{
   window.pelagiaSurf=audio;
   const {offlineTrack,mixFor,climate}=await import('data:text/javascript;base64,'+src);
   const result={},fps=12,duration=490,rate=48000;
   for(const name of ['summer','autumn','winter','spring','muted']){
     const spring=+(name==='spring'),autumn=+(name==='autumn'),winter=+(name==='winter');
     const [gain,speed,shelf]=mixFor(0,{spring,autumn,winter});
     const x=await offlineTrack(Array(fps*duration).fill([0,0,0,0,0,0,0,spring,autumn,winter]),fps,name==='muted'?0:1);
     let p=0,s=0;
     for(const a of x){p=Math.max(p,Math.abs(a));s+=a*a}
     const seams=[];
     // Check both edges of the eight-second overlap in a complete lap.
     for(const edge of [420,428]){
        const at=edge/speed;
        const ix=Math.round(at*rate);
        // Browser playbackRate is evaluated on Web Audio render quanta.
        // Inspect all derivatives across a 0.5 ms window around the join.
        let slope=0,power=0,prev=0,next=0;
        for(let i=-2400;i<2400;i++){
          const d=x[ix+i]-x[ix+i-1];power+=d*d;
          if(Math.abs(i)<=12)slope=Math.max(slope,Math.abs(d));
          if(i<0)prev+=x[ix+i]**2;else next+=x[ix+i]**2;
        }
        seams.push({at,slope,ratio:slope/Math.max(.000001,Math.sqrt(power/4800)),deltaDb:10*Math.log10((next+1e-10)/(prev+1e-10))});
     }
     // Compare three-second energy windows outside the opening and closing fades.
     const levels=[];
     for(let i=rate*3;i<x.length-rate*6;i+=rate){
        let power=0;
        for(let j=i;j<i+rate*3;j++)power+=x[j]**2;
        levels.push(10*Math.log10(1e-14+power/(rate*3)));
     }
     levels.sort((a,b)=>a-b);
     const spread=levels[Math.floor(levels.length*.95)]-levels[Math.floor(levels.length*.1)];
     result[name]={gain,speed,shelf,peak:p,rms:Math.sqrt(s/x.length),spread,seams};
   }
   result.auto=['snow','rain','cloud','clear'].map(weather=>climate({time:'noon',weather}));
   return result;
 },{src,audio});
 for(const [k,stat] of Object.entries(stats)){
   if(k==='auto')continue;
   const {peak,rms,speed,seams}=stat;
   if(k==='muted'){assert.equal(peak,0);continue}
   assert(stat.spread<5,k+' quiet long-term dynamics');
   assert(peak<.986&&rms>.001&&rms<.2,k);
   assert(seams.every(s=>s.ratio<8&&Math.abs(s.deltaDb)<7),k+' loop continuity');
   console.log(k,speed.toFixed(3),'x | max dBFS',(20*Math.log10(peak)).toFixed(1),'| range dB',stat.spread.toFixed(2),'| joins',seams.map(s=>[s.at.toFixed(2),s.ratio.toFixed(2),s.deltaDb.toFixed(2)]));
 }
 assert.deepEqual(stats.auto,['winter','spring','autumn','summer']);
 assert(stats.winter.rms<stats.autumn.rms&&stats.autumn.rms<stats.spring.rms&&stats.spring.rms<stats.summer.rms);
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(stats,null,2));
}finally{await browser.close()}
