// Combine overlapping 24 fps Cycles takes. Frame N in every take is the same
// simulation time. The tide is the single packed VSE audio strip.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const [source='blender/renders/Native',audio=source+'.wav',target='Pelagia-Cycles.mp4',ffmpeg='ffmpeg']=process.argv.slice(2);
const plan=[[0,1,60],[3,49,121],[1,110,191],[2,180,247],[0,236,288]];
const fps=24,frames=288;
const sec=n=>(n/fps).toFixed(9);
const opt=['-nostdin','-hide_banner','-loglevel','error','-xerror','-n'];
const pattern=(i,f)=>source+'-'+i+'-'+f+'.png';
let prev='',shots=[],blend=[];
for(const [i,[cam,start,end]] of plan.entries()){
 for(let j=start;j<=end;j++){
   const file=pattern(cam,String(j).padStart(4,'0'));
   assert(fs.statSync(file).size>1024,'Empty image '+path.basename(file));
   const b=Buffer.alloc(32);const descriptor=fs.openSync(file,'r');
   fs.readSync(descriptor,b,0,b.length,0);fs.closeSync(descriptor);
   assert.strictEqual(b.readUInt32BE(16),1920);
   assert.strictEqual(b.readUInt32BE(20),1080);
 }
 opt.push('-framerate',String(fps),'-start_number',String(start),'-start_number_range','1','-i',pattern(cam,'%04d'));
 shots.push('['+i+':v]trim=end_frame='+(end-start+1)+',settb=expr=1/24,setpts=N,scale=iw:ih:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv444p[s'+i+']');
 if(i>0){
   const duration=plan[i-1][2]-start+1;
   assert.equal(duration,12);
   blend.push(prev+'[s'+i+']xfade=transition=fade:duration='+sec(duration)+':offset='+sec(start-1)+'[j'+i+']');
 }
 prev=i?'[j'+i+']':'[s0]';
}
opt.push('-i',audio);
blend.push(prev+'trim=end_frame='+frames+',format=yuv420p[v]');
blend.push('['+plan.length+":a]atrim=start=0:end=12,asetpts=PTS-STARTPTS,volume='1-0.269*clip((t-2.0)/.50,0,1)*clip((10.292-t)/.50,0,1)':eval=frame,afade=t=in:st=0:d=0.62,afade=t=out:st=11.13:d=0.87[a]");
opt.push('-filter_complex_threads','5','-filter_complex',shots.concat(blend).join(';'),'-map','[v]','-map','[a]','-c:v','libx264','-threads','8','-g','48','-preset','slow','-crf','16','-pix_fmt','yuv420p','-fps_mode','cfr','-r','24','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart','-metadata','title=浮游屿 · 绒毛与潮汐','-metadata','comment=Blender Cycles / Shore A / Alex_hears_things / Freesound 352356 / CC0',target);
const p=spawnSync(ffmpeg,opt,{windowsHide:true,stdio:'inherit'});
if(p.status!==0)throw Error('Encoding failed. Use a new filename when rebuilding.');
fs.writeFileSync(target.replace(/\.mp4$/i,'.json'),JSON.stringify({fps,frames,duration:frames/fps,plan,width:1920,height:1080,audio:'CC0 · Freesound 352356'},null,2));
console.log(target,frames,'frames,',fs.statSync(target).size,'bytes');