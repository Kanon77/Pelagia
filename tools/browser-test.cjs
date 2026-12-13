// All browser checks use isolated, headless Edge instances. No user profile.
const {spawnSync}=require('node:child_process');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const dir=process.argv[2]||'reports';
mkdirSync(dir,{recursive:true});
const dims='320x568,360x740,390x844,412x915,430x932,480x320,568x320,640x360,667x375,760x530,812x375,844x390,768x1024,820x600,960x540,998x612,1024x768,1024x1366,1100x605,1130x720,1280x720,1440x900,1920x1080';
function test(name,...args){
 console.log('Testing',name,args.join(' '));
 const r=spawnSync(process.execPath,[path.join('tools',name),...args],{stdio:'inherit',windowsHide:true});
 if(r.status!==0)throw Error(name+' failed '+String(r.status));
}
test('build.mjs');
test('surf-browser.cjs');
test('sea-test.mjs',path.join(dir,'seams.json'));
for(const [id,mode,file] of [['desktop','desktop','Pelagia.html'],['mobile','mobile','Pelagia.html'],['pure','desktop','Pelagia-Pure.html'],['pure-mobile','mobile','Pelagia-Pure.html']]){
 test('validate.cjs',path.join(dir,id),file,mode);
}
test('holiday-browser.cjs',path.join(dir,'christmas'));
test('presents-browser.cjs',path.join(dir,'friends'));
test('devtest.cjs',path.join(dir,'dev'));
test('layout.cjs',path.join(dir,'layout'),'Pelagia.html',dims);
test('transitions.cjs',path.join(dir,'transitions'));
test('transitions.cjs',path.join(dir,'holiday-transitions'),'Pelagia-Christmas.html','octo,berry,octo,berry');
console.log('Browser reports in',dir);
