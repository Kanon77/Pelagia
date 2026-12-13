// Use fresh profiles so neither the browser nor the app remembers a gesture.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
const server=spawn(process.execPath,['tools/server.mjs','0','/Pelagia'],{stdio:['ignore','pipe','inherit'],windowsHide:true});
(async()=>{
 const [data]=await once(server.stdout,'data');
 const url=data.toString().trim()+'/?inspect&theme=christmas#shark';
 for(const allow of [true,false]){
   const policy=allow?'no-user-gesture-required':'document-user-activation-required';
   const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader','--autoplay-policy='+policy]});
   try{
     const p=await b.newPage({viewport:allow?{width:1050,height:720}:{width:390,height:844},isMobile:!allow,hasTouch:!allow});
     const errors=[],files=[];
     p.on('request',r=>{if(r.url().includes('/assets/surf'))files.push(r.url())});
     p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
     p.setDefaultTimeout(24000);
     // Evaluating a script via automation before boot can count as activation.
     // Signal readiness from inside the document, without any injected gesture.
     await p.addInitScript(()=>{
       requestAnimationFrame(function ready(){
         if(window.inspectSea?.time>.1&&document.getElementById('load').hidden)console.debug('scene ready');
         else requestAnimationFrame(ready);
       });
     });
     const enter=async()=>{
       const loaded=p.waitForEvent('console',m=>m.text()==='scene ready');
       await Promise.all([loaded,p.url()===url?p.reload():p.goto(url)]);
     };
     const mix=()=>p.evaluate(()=>inspectSea.mix);
     const playing=()=>p.waitForFunction(()=>inspectSea.mix.on&&inspectSea.mix.position>.08);
     const click=selector=>allow?p.locator(selector).click():p.locator(selector).tap();
     await enter();
     assert.equal((await mix()).enabled,true,'default sea enabled');
     if(!allow){
        assert.equal((await mix()).on,false,'honor autoplay policy until a gesture');
        await click('#pause');
     }
     await playing();
     const initial=await mix();
     assert.ok(Math.abs(initial.duration-420)<.05&&initial.volume===.25,'long, quiet track');
     assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true');
     assert.equal(await p.locator('#nowPlaying').count(),0,'songs stay off');
     assert.equal(await p.locator('#mixer').isHidden(),true,'no unsolicited popup');
     await p.locator('#sound').focus();
     await p.keyboard.press('ArrowDown');
     assert.equal((await mix()).volume,.2);
     await click('#sound');
     assert.equal((await mix()).on,false);
     await click('#pause');
     assert.equal((await mix()).enabled,false,'no accidental restart');
     const requests=files.length;
     await enter();await click('#pause');
     assert.equal((await mix()).enabled,false,'explicit mute survives reload');
     assert.equal(files.length,requests,'no download for muted visits');
     await click('#sound');await playing();
     assert.equal((await mix()).volume,.2,'restore volume');
     // A background page should release its decoder clock and resume at
     // the same wave. Simulate visibility because headless tabs stay visible.
     const hidden=flag=>p.evaluate(value=>{
       Object.defineProperty(document,'hidden',{configurable:true,value});
       document.dispatchEvent(new Event('visibilitychange'));
     },flag);
     await hidden(true);
     await p.waitForTimeout(500);
     const stopped=await mix();
     assert.ok(stopped.enabled&&!stopped.on,'pause without changing preference');
     await p.waitForTimeout(250);
     assert.ok(Math.abs((await mix()).position-stopped.position)<.05,'decoder paused');
     await hidden(false);await playing();
     await p.waitForFunction(pos=>inspectSea.mix.position>pos+.08,stopped.position);
     assert.ok((await mix()).volume===.2,'resume the same mix');
     await click('#sound');await hidden(true);await hidden(false);
     assert.equal((await mix()).on,false,'a hidden tab cannot undo mute');
     assert.deepEqual(errors,[]);
     console.log(policy,'OK',initial.duration,'s');
   }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());
