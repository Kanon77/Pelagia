const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [out,html='Pelagia.html',order='shark,turtle,shark,clown,tang,octo,jelly,ray,shark']=process.argv.slice(2);
(async()=>{
 const log={html,errors:[],records:[]};
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']});
 try{
   const p=await browser.newPage({viewport:{width:1600,height:900},offline:true});
   p.on('pageerror',e=>log.errors.push(e.message.slice(0,310)));
   p.on('console',m=>{if(['error','warning'].includes(m.type()))log.errors.push(m.text().slice(0,310))});
   const t=Date.now();
   await p.goto(pathToFileURL(path.resolve(html)).href+'?inspect');
   await p.waitForFunction(()=>window.inspectSea?.draws>0);
   log.startup=Date.now()-t;
   await p.waitForTimeout(1320);
   const programs=()=>p.evaluate(()=>inspectSea.renderer.info.programs.map(p=>[p.name,p.cacheKey,p.usedTimes]));
   log.links={start:await programs()};
   for(const kind of order.split(',')){
    const row=await p.evaluate(async kind=>{
      const S=inspectSea,then=performance.now(),heap=performance.memory?.usedJSHeapSize||0;
      let last=then;
      const frame=[],stalls=[];
      document.querySelector('[data-kind='+kind+']').click();
      const ui=performance.now()-then;
      let mounted=0;
      await new Promise(done=>{
       function measure(){
         const now=performance.now(),delta=now-last;
         frame.push(delta);
         if(delta>22)stalls.push([Math.round(now-then),Math.round(delta),S.waitingForFur]);
         if(!mounted&&!S.waitingForFur)mounted=now-then;
         last=now;
         if(now-then>1710)done();else requestAnimationFrame(measure)
       }
       requestAnimationFrame(measure)
      });
      let locks=0,coated=0;
      for(const a of S.animals)a.pivot.traverse(m=>{if(m.userData.isFur){locks+=m.geometry.attributes.position.count/3;coated++}});
      frame.sort((a,b)=>a-b);
      return {kind,mem:Math.round(heap/1048576),endMem:Math.round((performance.memory?.usedJSHeapSize||0)/1048576),ui:+ui.toFixed(1),mounted:Math.round(mounted),max:+frame.at(-1).toFixed(1),p95:+frame[Math.floor(.95*frame.length)].toFixed(1),stalls,locks,coated,geometry:S.renderer.info.memory.geometries,programs:S.renderer.info.programs.length}
    },kind);
    console.log(JSON.stringify(row));log.records.push(row);log.links[kind]=await programs();
    if(kind!=='jelly'&&(!row.locks||row.coated!==1)||kind==='jelly'&&row.coated!==0||log.errors.length)throw Error(log.errors[0]||'Incorrect count of active coats');
   }
 }finally{
   fs.writeFileSync(out+'.json',JSON.stringify(log,null,2));await browser.close()
 }
})().catch(err=>{console.error(err.message);process.exitCode=1})