// Test the actual local files. Video plays muted in the isolated test process.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL,fileURLToPath}=require('node:url');
const assert=require('node:assert/strict');
const [dir='reports',file='Pelagia-Start.html',phase='complete']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href;
fs.mkdirSync(dir,{recursive:true});
const log={sizes:[],requests:[],errors:[],links:[],clips:[],subjects:[]};
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});
 try{
   const p=await b.newPage({offline:true,reducedMotion:'reduce'});
   p.setDefaultTimeout(24000);
   p.on('request',r=>{if(/^https?:/.test(r.url()))log.requests.push(r.url())});
   p.on('pageerror',e=>log.errors.push(e.message));
   await p.goto(url);
   await p.evaluate(async()=>await Promise.all([...document.images].map(i=>i.decode())));
   for(const [width,height] of [[1440,900],[1024,768],[820,825],[730,570],[640,910],[412,875],[390,844],[320,568],[844,390],[1920,1080]]){
      await p.setViewportSize({width,height});
      const info=await p.evaluate(()=>{
         const box=sel=>document.querySelector(sel).getBoundingClientRect();
         const top=box('.top'),hero=box('.hero'),nav=box('nav');
         const b=[...document.querySelectorAll('a,button:not(#dismiss)')].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
         return {width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,
          contained:b.every(r=>r.left>=-.5&&r.right<=innerWidth+.5),inside:hero.top>=nav.bottom-2&&hero.bottom<top.bottom,
          animal:document.querySelectorAll('.animals a').length,images:[...document.images].every(i=>i.naturalWidth>300)}
      });
      log.sizes.push(info);
      await p.screenshot({path:path.join(dir,'start-'+width+'.jpg'),quality:94,fullPage:true});
      assert(info.scroll<=width+1&&info.contained&&info.inside&&info.animal===7&&info.images,'layout '+width);
   }
   await p.setViewportSize({width:1366,height:768});
   log.links=await p.evaluate(()=>[...document.querySelectorAll('a')].map(a=>a.href));
   for(const link of log.links){
      const basename=fileURLToPath(link);if(phase!=='complete'&&/Cycles\.mp4|Source\.zip/.test(basename))continue;
      assert(fs.statSync(basename).size>1000,'link '+basename)
   }
   const sample=p.locator('#sample'),current=p.locator('.listen [aria-current="true"]');
   assert(await p.locator('audio').evaluate(a=>a.paused&&a.currentTime===0));
   log.seasons=[];
   for(const at of [16,24,0,8]){
     await p.locator('[data-second="'+at+'"]').click();
     await p.waitForFunction(s=>{
        const a=document.querySelector('audio');
        return !a.paused&&a.currentTime>s+.08&&a.currentTime<s+2&&a.duration===32&&
          document.querySelector('.listen [aria-current=true]')?.getAttribute('data-second')===String(s);
     },at);
     log.seasons.push(await current.textContent());
   }
   assert.deepEqual(log.seasons,['深秋','初冬','春日','盛夏']);
   await sample.click();
   await p.waitForFunction(()=>document.querySelector('audio').paused);
   await sample.click();
   await p.waitForFunction(()=>!document.querySelector('audio').paused&&document.getElementById('sample').getAttribute('aria-pressed')==='true');
   await p.screenshot({path:path.join(dir,'sound.jpg'),quality:92});
   for(let i=0;i<(phase==='complete'?2:1);i++){
      const selector='.movie:nth-child('+(i+1)+')';
      const button=p.locator(selector);await button.click();
      await p.waitForFunction(()=>document.querySelector('video').currentTime>.18);
      const data=await p.evaluate(()=>{const v=document.querySelector('video');return [v.videoWidth,v.videoHeight,v.duration]});
      assert(await p.locator('audio').evaluate(a=>a.paused));log.clips.push(data);assert.equal(data[0],1920);assert.equal(data[1],1080);assert(Math.abs(data[2]-[38,12][i])<.05);
      await p.screenshot({path:path.join(dir,'dialog-'+i+'.jpg'),quality:92});
      if(i===0)await p.keyboard.press('Escape');else await p.locator('#dismiss').click();
      await p.waitForFunction(()=>document.querySelector('video').paused&&!document.querySelector('dialog').open);
   }
   if(phase!=='layout'){
     const target=log.links.filter(l=>/Pelagia\.html#/.test(l));
     assert.equal(target.length,7);
     await p.locator('.animals a').first().click();
     await p.waitForSelector('body.following');
     for(const link of target){
        const kind=new URL(link).hash.slice(1);
        if(link!==p.url())await p.goto(link);
        await p.waitForFunction(s=>document.getElementById('who').textContent.includes(s),({shark:'洄星',turtle:'青团',ray:'风筝',clown:'蜜柑',tang:'柠黄',jelly:'云朵',octo:'桃桃'})[kind]);
        await p.waitForTimeout(1804);
        log.subjects.push(kind);
        await p.screenshot({path:path.join(dir,'link-'+kind+'.jpg'),quality:92});
     }
   }
   assert.equal(log.errors.length+log.requests.length,0);
   console.log('Passed',log.sizes.length,'layouts,',log.links.length,'links,',log.clips.length,'videos,',log.seasons.length,'seasons,',log.subjects.length,'subjects');
 }finally{
    fs.writeFileSync(path.join(dir,'start.json'),JSON.stringify(log,null,2));await b.close()
 }
})().catch(e=>{console.error(e.stack.slice(0,640));process.exitCode=1});