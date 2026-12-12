const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [output='snap',seq='wide,shark',width='1380',height='880',file='Pelagia.html']=process.argv.slice(2);
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:+width,height:+height},deviceScaleFactor:1,offline:true});
 let err=0;
 p.on('console',m=>{if(['warning','error'].includes(m.type())&&err++<3)console.log(m.type(),m.text().slice(0,1850))});
 p.on('pageerror',m=>{if(err++<3)console.log('error',m.message,m.stack?.slice(0,100))});
 await p.goto(pathToFileURL(path.resolve(file)).href+'?inspect');
 await p.waitForFunction(()=>window.inspectSea?.time>0,{},{timeout:11000});
 if(err)throw Error("WebGL startup failed");
 await p.evaluate(()=>document.querySelector('#pause').click());
 p.setDefaultTimeout(4500);
 for(const s of seq.split(',')){
 const [k,param]=s.split('=');
 let shot=true;
 if(k==='clean'||k==='ui'){await p.evaluate(c=>document.querySelectorAll('body>*:not(canvas)').forEach(el=>el.style.visibility=c?'hidden':''),k==='clean');continue}
 if(k==='tick'){await p.evaluate(t=>window.inspectSea.advance?.(+t),param);continue}
 if(k==='yaw'){await p.mouse.move(650,345);await p.mouse.down();await p.mouse.move(650+Number(param),355,{steps:7});await p.mouse.up()}
 else if(k==='zoom'){await p.mouse.wheel(0,Number(param))}
 else if(k==='wide')await p.evaluate(()=>inspectSea.focus(null));
 else if(['noon','night','dusk','morning','clear','rain','cloud','snow'].includes(k))await p.evaluate(k=>{let i=['noon','dusk','night','morning'].indexOf(k);let j=['clear','cloud','rain','snow'].indexOf(k);document.getElementById(i<0?'weather':'time').click();document.getElementById('choices').children[Math.max(i,j)].click()},k);
 else if(k==='play'||k==='stop') {await p.evaluate(()=>document.querySelector('#pause').click());continue}
 else if(k==='code'||k==='photo')await p.evaluate(k=>document.getElementById(k).click(),k);
 else await p.evaluate(k=>document.querySelector('[data-kind="'+k+'"]').click(),k);
 await p.waitForTimeout(k==='wide'?1660:1670);
 const detail=await p.evaluate(()=>[inspectSea.time.toFixed(3),inspectSea.renderer.info.render.triangles,inspectSea.renderer.info.render.calls,...inspectSea.cam.position.toArray().map(n=>n.toFixed(1))]);
 if(err)throw Error("Rendering failed");await p.screenshot({path:output+'-'+s+'.jpg',quality:96});console.log(s,detail);
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})