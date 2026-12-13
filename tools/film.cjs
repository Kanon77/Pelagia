// Render exact timesteps through the production WebGL scene and encode to H.264.
// Arguments: output prefix, encoder, FPS, duration, width, height, scene, optional script.
const {chromium}=require('playwright'),{spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),{once}=require('node:events'),{pathToFileURL}=require('node:url');
const [out,ffmpeg,fps='30',time='15',width='1600',height='900',file='Pelagia.html',track='',crf='17']=process.argv.slice(2);
const shots=track?JSON.parse(fs.readFileSync(track,'utf8')):[[0,'orbit',-.13,.244,1.02],[1.6,'orbit',.132,.302,1.08],[3.35,'change','time','morning'],[4.64,'choose','shark'],[7.87,'focus',null],[8.19,'change','time','dusk'],[9.15,'orbit',.02,.162,1.016],[10.79,'change','time','noon'],[11.27,'change','weather','snow'],[13.44,'change','weather','clear'],[13.51,'orbit',-.154,.246,1.015]];
const total=Math.round(+fps*+time);
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
 let encoder,done;const log={width:+width,height:+height,fps:+fps,errors:[],samples:[],cameraJumps:[],lens:[],scenes:shots};let status=0;
 try{
   const p=await b.newPage({viewport:{width:+width,height:+height},offline:true});
   p.on('pageerror',e=>log.errors.push(e.message.slice(0,600)));
   p.on('console',m=>{if(['error','warning'].includes(m.type())&&log.errors.length<5)log.errors.push(m.text().slice(0,1600))});
   const url=pathToFileURL(path.resolve(file)).href+'?inspect&film'+(path.basename(file)==='Pelagia.html'?'&theme=classic':'');
   await p.goto(url,{waitUntil:'load'});await p.waitForFunction(()=>window.inspectSea?.manual()&&(!inspectSea.festive||inspectSea.festival.sky.loaded),null,{timeout:14000});
   await p.evaluate(()=>{document.body.classList.add('clean');});
   const start=Date.now();
   const dest=fs.createWriteStream(out+'.mp4',{flags:'wx'});const complete=once(dest,'close');
   const args=['-loglevel','error','-n','-f','image2pipe','-framerate',fps,'-vcodec','mjpeg','-i','pipe:0','-an','-vf','scale=iw:ih:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','fast','-threads','8','-crf',crf,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+frag_keyframe+empty_moov+default_base_moof','-g',String(2*+fps),'-f','mp4','pipe:1'];
   encoder=spawn(ffmpeg,args,{windowsHide:true,stdio:['pipe','pipe','inherit']});
   encoder.stdout.pipe(dest);
   done=once(encoder,'close');encoder.stdin.on('error',e=>{status=e});
   let lastEye=null,high=0;
   for(let i=0;i<total;i++){
     const cmds=shots.filter(s=>Math.round(s[0]*fps)===i);
     const [data,detail]=await p.evaluate(([cmds,dt])=>{
       const S=inspectSea;
       for(const [_,act,...values] of cmds)S[act](...values);
       S.advance(dt);
       const point=S.selected?.pos.clone().project(S.cam);
       return [S.renderer.domElement.toDataURL('image/jpeg',.977).split(',')[1],[
        S.time.toFixed(4),...S.cam.position.toArray(),S.selected?.kind||'wide',point?.x,point?.y,S.renderer.info.render.triangles,S.animals.filter(a=>!a.pivot.visible).length,S.camera.closeView,S.world.snow,S.world.rain,S.camera.yaw,S.camera.pitch,S.camera.distance,S.world.dark,S.world.spring,S.world.autumn,S.world.winter
       ]];
     },[cmds,1/fps]);
     if(!data||log.errors.length||status)throw Error(String(status||log.errors[0]||'no data'));
     const frame=Buffer.from(data,'base64');
     log.lens.push(detail.slice(9).map(n=>+n.toFixed(5)));
     if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
     if(i%Math.round(.5*fps)===0||i===total-1||cmds.length){
       fs.writeFileSync(out+'-'+i+'.jpg',frame);
       log.samples.push({frame:i,detail});
     }
     if(lastEye){
        const m=Math.hypot(detail[1]-lastEye[1],detail[2]-lastEye[2],detail[3]-lastEye[3]);high=Math.max(high,m);
        if(m>1.05)log.cameraJumps.push([i,m]);
     }
     lastEye=detail;
     if(i%Math.floor(4*fps)===0)console.log('frame',i,'of',total,'elapsed',(Date.now()-start)*.001,detail[4]);
   }
   encoder.stdin.end();
   const [code]=await done;await complete;if(code!==0)throw new Error('ffmpeg exit '+code);
   Object.assign(log,{duration:total/fps,frames:total,peakMovement:high,elapsed:(Date.now()-start)/1000,bytes:fs.statSync(out+'.mp4').size});
   console.log('Finished',total,'frames',log.elapsed,'seconds',log.bytes,'bytes. Warnings',log.errors.length,log.cameraJumps.length);
 }finally{
   if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end();
   fs.writeFileSync(out+'.json',JSON.stringify(log,null,2));await b.close()
 }
})().catch(e=>{console.error(e.message);process.exitCode=1})
