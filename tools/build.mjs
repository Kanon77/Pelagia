// Package the visual scene and surf for local use. NetEase loads only on demand.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read = f=>fs.readFileSync(f,'utf8');
const modules = ['vendor/three.module','cache','reef','animals','octo','berry','presents','sky','weather','sun','shore','optics','ocean','contacts','life','fur','director','acoustics','garland','snow-geometry','ribbon','sleigh','holiday','radio','main'];
function build(pure){
 const imports={};
 for(const file of modules) {
  let src=read(file+'.js').replaceAll("from './","from 'pelagia/");
  if(file==='ocean'){
   if(pure)src=src.replace("window.PURE_CODE?null:new THREE.TextureLoader().load('assets/lagoon.jpg')","null");
   else src=src.replaceAll('assets/lagoon.jpg','data:image/jpeg;base64,'+fs.readFileSync('assets/lagoon.jpg').toString('base64'));
  }
  imports['pelagia/'+file+'.js']='data:text/javascript;charset=utf-8;base64,'+Buffer.from(src).toString('base64');
 }
 const audio=process.argv.includes('--silent')?';window.NO_SOUND=true':';window.pelagiaSurf="'+fs.readFileSync('assets/shore-a.flac').toString('base64')+'"';
 const models=pure?'':';window.pelagiaData="'+fs.readFileSync('assets/models.gz').toString('base64')+'"';
 const pack=Object.fromEntries(['harbour','portrait','deer','sleigh'].map(art=>[art,'data:image/webp;base64,'+fs.readFileSync('assets/noel/'+art+'.webp').toString('base64')]));
 const snowbox=';window.pelagiaSnowbox="data:audio/mp4;base64,'+fs.readFileSync('assets/noel/snowbox.m4a').toString('base64')+'"';
 const holiday=';window.noelAssets='+JSON.stringify(pack)+snowbox;
 const out=read('index.html').replace(/<!-- web-only -->[\s\S]*?<!-- end-web -->/g,'').replace('</head>','<link rel="icon" href="data:,">\n'+'<!--\n'+read('vendor/LICENSE.txt')+'\n-->\n</head>').replace('<link rel="stylesheet" href="ui.css">','<style>'+read('ui.css')+'</style>').replace('<script type="module" src="main.js"></script>','<script>window.PURE_CODE='+pure+models+audio+holiday+'</script><script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "pelagia/main.js"</script>');
 const name=pure?'Pelagia-Pure.html':'Pelagia.html';
 fs.writeFileSync(name,out);
 if(!pure){
   const edition=out.replace('window.PURE_CODE=false','window.CHRISTMAS=true;window.PURE_CODE=false');
   fs.writeFileSync('Pelagia-Christmas.html',edition);
   console.log('Pelagia-Christmas.html',Math.round(Buffer.byteLength(edition)/1024)+' KB');
 }
 console.log(name,Math.round(Buffer.byteLength(out)/1024)+' KB');
}
build(true);
if(!process.argv.includes('--pure'))build(false);
