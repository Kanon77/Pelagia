// Reproducible stills from the same clock as the movie, skipping unused GPU frames.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [dest,track,width='1380',height='880',file='Pelagia.html',fps='30',ui='false']=process.argv.slice(2);
const cues=JSON.parse(fs.readFileSync(track,'utf8'));
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
 const errors=[],log=[];
 try{
 const p=await b.newPage({viewport:{width:+width,height:+height},offline:true});
 p.on('pageerror',e=>errors.push(e.message.slice(0,510)));
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.text().slice(0,1328))});
 const now=Date.now();
 await p.goto(pathToFileURL(path.resolve(file)).href+'?inspect&film'+(path.basename(file)==='Pelagia.html'?'&theme=classic':''));
 await p.waitForFunction(()=>window.inspectSea?.manual(),null,{timeout:22000});
 const perf=await p.evaluate(ui=>{if(!ui)document.body.classList.add('clean');return {...inspectSea.perf,prebuilt:inspectSea.prebuilt}},ui==='true');
 console.log('launch',Date.now()-now,perf);
 for(const cue of cues){
   const result=await p.evaluate(([cue,fps,ui])=>{
     const S=inspectSea,[t,action,...params]=cue, dt=1/fps;
     while(S.time+dt<=t-.0002)S.advance(dt,false);
     if(action==='snap'){
       S.advance(Math.max(.0001,t-S.time));
       const aim=S.selected?.pos.clone().project(S.cam);
       return {time:t,tag:params[0],subject:S.selected?.kind,aim:aim?.toArray(),cam:S.camera,
        projection:S.animals.map(a=>[a.kind,...a.pos.clone().project(S.cam).toArray(),a.pos.distanceTo(S.cam.position),a.vis,a.haze,a.heading,...a.pos.toArray()]),
        image:ui?null:S.renderer.domElement.toDataURL('image/jpeg',.972).split(',')[1]};
     }
     if(action==='follow')S.focus(S.animals[params[0]]);
     else S[action](...params);
   },[cue,+fps,ui==='true']);
   if(errors.length)throw Error(errors[0]);
   if(result){
     const filename=dest+'-'+result.tag+'.jpg';
     if(result.image)fs.writeFileSync(filename,Buffer.from(result.image,'base64'));
     else await p.screenshot({path:filename,quality:96});
     delete result.image;log.push(result);
     console.log(result.time,result.tag,result.subject||'-',result.aim?.slice(0,2).map(v=>+v.toFixed(2))||'');
   }
 }
 }finally{
  fs.writeFileSync(dest+'.json',JSON.stringify({errors,log},null,2));await b.close();
 }
})().catch(e=>{console.error(e.message);process.exitCode=1})
