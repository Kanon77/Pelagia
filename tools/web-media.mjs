// Make lightweight versions of our own local films for the public showcase.
// Run once after re-rendering the master files. No FFmpeg needed by visitors.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const [ffmpeg='ffmpeg',dir='assets/screening']=process.argv.slice(2);
fs.mkdirSync(dir,{recursive:true});
const save=(src,dest,...args)=>{
 const target=path.join(dir,dest);
 if(fs.existsSync(target))throw Error('Output exists. Use a new output directory for a fresh export.');
 const proc=spawnSync(ffmpeg,['-hide_banner','-nostdin','-nostats','-loglevel','error','-n','-i',src,'-map_metadata','-1',...args,target],{windowsHide:true,stdio:'inherit'});
 if(proc.status!==0)throw Error(src);
 console.log(target,fs.statSync(target).size,'bytes');
};
const surf='Perfect Ocean / composingatnight / Freesound 693745 / CC0';
const legacy='Shore A / Alex_hears_things / Freesound 352356 / CC0';
save('Pelagia.mp4','preview.jpg','-ss','1.15','-frames:v','1','-vf','scale=1280:720:flags=lanczos','-q:v','2','-update','1');
save('Pelagia-Seasons.wav','seasons.m4a','-c:a','aac','-b:a','112k','-ar','48000','-movflags','+faststart','-metadata','comment='+surf);
for(const [file,id,fps,ceiling] of [['Pelagia.mp4','tour',30,2900],['Pelagia-Cycles.mp4','macro',24,3600]]){
 save(file,id+'.mp4','-map','0:v:0','-map','0:a:0','-vf','fps='+fps+',scale=1600:900:flags=lanczos',
  '-c:v','libx264','-preset','slow','-threads','7','-crf','21','-pix_fmt','yuv420p','-g',String(fps*2),
  '-maxrate',ceiling+'k','-bufsize',ceiling*2+'k','-c:a','copy','-movflags','+faststart','-metadata','comment='+(id==='tour'?surf:legacy));
}
