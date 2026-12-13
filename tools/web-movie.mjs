// Reproducible fixed-step, offline film of the running WebGL version.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const [dir='blender/renders',out='Pelagia.mp4',ffmpeg='ffmpeg']=process.argv.slice(2);
const run=(file,args)=>{
 const r=spawnSync(file,args,{stdio:'inherit',windowsHide:true});
 if(r.status!==0)throw Error(file+' failed with code '+r.status);
};
const node=(name,...args)=>run(process.execPath,[path.join('tools',name),...args]);
fs.mkdirSync(dir,{recursive:true});
const source=path.join(dir,'Cruise');
if(fs.existsSync(out)||fs.existsSync(source+'.mp4'))throw Error('Please use an empty frame directory and a new output filename.');
node('film.cjs',source,ffmpeg,'60','38','1920','1080','Pelagia.html','tools/voyage.json','18');
node('mix.mjs',source+'.json',source+'.wav');
run(ffmpeg,['-nostdin','-loglevel','error','-n','-i',source+'.mp4','-i',source+'.wav','-map','0:v:0','-map','1:a:0','-c:v','copy','-af','pan=stereo|c0=c0|c1=c0','-c:a','aac','-b:a','192k','-movflags','+faststart','-metadata','title=Pelagia · 浮游屿','-metadata','artist=Pelagia','-metadata','comment=Perfect Ocean / composingatnight / Freesound 693745 / CC0',out]);
node('qc.mjs',out,ffmpeg,source+'.json',source+'.qc.json');
