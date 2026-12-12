// Reproducible browser benchmark. Requires playwright and Microsoft Edge, not an Internet connection.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const [file='Pelagia.html',output='measurements',samples='144',width='1600',height='900']=process.argv.slice(2);
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
 const log={file,dimensions:[+width,+height],frames:+samples,errors:[],scenarios:{}};
 try{
  const c=await b.newContext({viewport:{width:+width,height:+height},offline:true});
  const p=await c.newPage();
  p.on('console',m=>{if(['warning','error'].includes(m.type()))log.errors.push(m.text().slice(0,420))});
  p.on('pageerror',m=>log.errors.push(m.message));
  const now=Date.now();
  await p.goto(pathToFileURL(path.resolve(file)).href+'?inspect');
  await p.waitForFunction(()=>window.inspectSea?.time>0);
  log.loadMs=Date.now()-now;
  log.startup=await p.evaluate(()=>({timings:inspectSea.perf,prebuilt:inspectSea.prebuilt}));
  log.gpu=await p.evaluate(()=>{let gl=inspectSea.renderer.getContext();let dbg=gl.getExtension('WEBGL_debug_renderer_info');return dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'WebGL2'});
  const bench=async (name,delay=750)=>{
   await p.waitForTimeout(delay);
   const result=await p.evaluate(async frames=>{
    const {renderer:r}=inspectSea;
    let frameStart=0;const t=[];
    await new Promise(resolve=>{function tick(ts){if(!t.length)frameStart=inspectSea.draws;t.push(ts);if(t.length>frames)resolve();else requestAnimationFrame(tick)}requestAnimationFrame(tick)});
    const sorted=t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b);
    const q=n=>Number(sorted[Math.floor(n*frames)].toFixed(2));
    const compact=inspectSea.lowDetail;
    return {fps:+(1000*(inspectSea.draws-frameStart)/(t.at(-1)-t[0])).toFixed(1),compact,raf:+(1000*frames/(t.at(-1)-t[0])).toFixed(1),p50:q(.5),p95:q(.95),p99:q(.99),long:sorted.filter(x=>x>34).length,
     actualFrames:r.info.render.frame,drawn:inspectSea.draws-frameStart,drawCalls:r.info.render.calls,triangles:r.info.render.triangles,geometries:r.info.memory.geometries,textures:r.info.memory.textures,
     buffer:[r.domElement.width,r.domElement.height]};
   },+samples);
   log.scenarios[name]=result;
   await p.screenshot({path:output+'-'+name+'.png'});
  };
  await bench('wide');
  // Profile the whole zoom, including generating and uploading a new coat.
  log.approach=await p.evaluate(async()=>{
    const S=inspectSea,begin=performance.now(),frameTimes=[];
    let mounted=0,previous=performance.now();
    document.querySelector('[data-kind=shark]').click();
    const event=performance.now()-begin;
    await new Promise(done=>{
      function tick(){
        const now=performance.now();
        frameTimes.push(now-previous);previous=now;
        if(!mounted&&!S.waitingForFur)mounted=now-begin;
        if(now-begin>1870)done();else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    });
    const elapsed=performance.now()-begin;
    frameTimes.sort((a,b)=>a-b);
    let fibres=0;
    S.selected.pivot.traverse(o=>{if(o.userData.isFur)fibres+=o.geometry.attributes.position.count/3;});
    return {event,mounted,fibres,fps:frameTimes.length*1000/elapsed,max:frameTimes.at(-1),p95:frameTimes[Math.floor(frameTimes.length*.95)],long:frameTimes.filter(x=>x>34).length}
  });
  await bench('coat',420);
  await p.locator('#reset').click();
  await p.locator('#weather').click();await p.getByText('小雨',{exact:true}).click();
  await bench('rain',2170);
  if(await p.locator('#code').isVisible()){
   await p.locator('#code').click();
   await bench('alternate',650);
  }
  await p.locator('#pause').click();await bench('paused',2820);
  console.log(JSON.stringify(log,null,2));
 }finally{
  fs.writeFileSync(output+'.json',JSON.stringify(log,null,2));await b.close()
 }
})().catch(err=>{console.error(err);process.exit(1)})