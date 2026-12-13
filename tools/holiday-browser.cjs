// Exercise the star, media playback, volume and touch without visiting any
// site. The short silent PCM fixture has an explicit, seekable duration.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const out=process.argv[2]||'reports/christmas';
// Project a point on the model separately from its hit tester.
const star=page=>page.evaluate(()=>{
  const c=inspectSea.cam,p=c.position.clone().set(1.21,3.79,-1.171).project(c);
  return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];
});
const base=pathToFileURL(path.resolve('Pelagia-Christmas.html')).href;
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const hz=8000,bytes=12*hz*2,sample=Buffer.alloc(44+bytes);
 sample.write('RIFF',0);sample.writeUInt32LE(36+bytes,4);sample.write('WAVEfmt ',8);
 sample.writeUInt32LE(16,16);sample.writeUInt16LE(1,20);sample.writeUInt16LE(1,22);
 sample.writeUInt32LE(hz,24);sample.writeUInt32LE(hz*2,28);sample.writeUInt16LE(2,32);
 sample.writeUInt16LE(16,34);sample.write('data',36);sample.writeUInt32LE(bytes,40);
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
 const errors=[],checks=[];
 const check=(condition,name)=>{assert.ok(condition,name);checks.push(name)};
 try{
  for(const [device,width,height,touch]of [['desktop',1440,900,false],['phone',439,953,true],['dense',390,844,true],['compact',320,568,true]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:device==='phone'?1.5:device==='dense'?3:1,reducedMotion:'reduce',offline:true});
   page.setDefaultTimeout(12000);
   page.on('pageerror',err=>errors.push(err.message.slice(0,240)));
   page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,240))});
   const requests=[];
   await page.route(/^https?:/,async route=>{
      requests.push(route.request().url());
      if(route.request().url().includes('/song/media/outer/')){
        const pos=route.request().headers().range?.match(/^bytes=(\d+)-/);
        const start=pos?Number(pos[1]):0;
        const headers={'accept-ranges':'bytes','content-length':String(sample.length-start)};
        if(pos)headers['content-range']='bytes '+start+'-'+(sample.length-1)+'/'+sample.length;
        await route.fulfill({status:pos?206:200,contentType:'audio/wav',headers,body:sample.subarray(start)});
      }else await route.fulfill({contentType:'text/html',body:'<title>Player URL test</title>'});
   });
   const click=id=>touch?page.locator(id).tap():page.locator(id).click();
   const shot=label=>page.screenshot({path:path.join(out,device+'-'+label+'.jpg'),quality:93});
   const test=(pass,label)=>check(pass,device+' '+label);
   await page.goto(base+'?inspect');
   await page.waitForFunction(()=>window.inspectSea?.festival.sky.loaded&&document.querySelector('#load').hidden);
   test(await page.evaluate(()=>inspectSea.festive&&inspectSea.mode.time==='night'&&inspectSea.mode.weather==='snow'&&
     inspectSea.sea.optics.uniforms.verticalPort.value===+(innerWidth/innerHeight<.89)),'snowy night and correct background');
   test(await page.evaluate(()=>!inspectSea.festival.sky.active),'reduced motion waits for the bell');
   const top=await star(page);
   if(touch)await page.touchscreen.tap(...top);else await page.mouse.click(...top);
   test(await page.evaluate(()=>inspectSea.festival.lighting&&!inspectSea.selected&&!inspectSea.festival.sky.active&&inspectSea.festival.lastBell<0),'tap the star without ringing the bell or selecting an animal');
   await page.waitForFunction(()=>inspectSea.sea.optics.uniforms.treeLight.value.z>.46);
   test(await page.evaluate(()=>inspectSea.sea.optics.uniforms.treeLight.value.w===0),'reduced motion lights the whole tree without travel');
   await page.waitForFunction(()=>!inspectSea.festival.lighting);
   if(!touch){
     await page.mouse.move(...top);
     await page.waitForFunction(()=>!document.querySelector('#tip').hidden&&document.querySelector('#tip').textContent.includes('海星'));
     await page.mouse.down();await page.mouse.move(top[0]+48,top[1]+5,{steps:4});await page.mouse.up();
     test(await page.evaluate(()=>!inspectSea.festival.lighting),'dragging the star only rotates the globe');
     await page.evaluate(()=>inspectSea.orbit(0,.174,1));
   }
   const point=await page.evaluate(()=>{
     const p=inspectSea.festival.knob;
     return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];
   });
   if(touch)await page.touchscreen.tap(...point);else await page.mouse.click(...point);
   await page.waitForFunction(()=>inspectSea.festival.lastBell>0&&inspectSea.festival.sky.active);
   test(await page.evaluate(()=>!inspectSea.selected),'bell without selecting an animal');
   await click('#pause');await shot('globe');
   if(!touch){
     const time=await page.evaluate(()=>inspectSea.time);
     await page.keyboard.press('l');
     test(await page.evaluate(()=>inspectSea.festival.lighting&&inspectSea.paused),'L lights the tree while paused');
     await page.waitForFunction(()=>!inspectSea.festival.lighting);
     test(await page.evaluate(()=>inspectSea.time)===time,'lighting leaves the simulation paused');
   }
   await page.waitForFunction(()=>inspectSea.mix.on&&inspectSea.mix.position>0);
   test(await page.locator('#nowPlaying').count()===0,'sea starts without starting a song');
   const surf=await page.evaluate(()=>inspectSea.mix.volume);
   if(touch)await click('#music');else await page.keyboard.press('m');
   test(await page.locator('#radio').isVisible()&&requests.length===0,'no requests before choice');
   test(await page.evaluate(()=>{
     const p=document.querySelector('#radio'),b=p.getBoundingClientRect();
     return b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight+1&&p.scrollWidth<=p.clientWidth+1;
   }),'music panel fits');
   await shot('songs');
   const live=()=>page.waitForFunction(()=>document.querySelector('#nowPlaying')?.currentTime>0);
   const sound=()=>page.evaluate(()=>{
     const m=document.getElementById('nowPlaying');
     return {src:m.src.slice(0,220),level:m.volume,muted:m.muted,paused:m.paused,time:m.currentTime,surf:inspectSea.mix.volume};
   });
   const drag=async(id,k)=>{
     const b=await page.locator(id).boundingBox(),x=b.x+8+(b.width-16)*k,y=b.y+b.height*.5;
     if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
   };
   await click('#shelf button:first-child');await live();
   test(requests.length===0&&await page.locator('#nowPlaying').evaluate(m=>m.loop&&m.src.startsWith('data:audio/mp4;base64,')&&Math.abs(m.duration-83.077)<.1),'offline instrumental loop');
   test(await page.locator('#cloudPage').isHidden()&&await page.locator('#repeatRecord').isVisible(),'local playback controls');
   await shot('snowbox');
   await drag('#musicVolume',.43);
   test(Math.abs((await sound()).level-.43)<.035&&(await sound()).surf===surf,'instrumental volume separate from waves');
   await click('#shelf button:first-child');test((await sound()).paused,'pause local on the shelf');
   await drag('#songSeek',.54);
   test((await sound()).time>38,'seek within local recording');
   await click('#playRecord');await live();
   await click('#repeatRecord');test(await page.locator('#nowPlaying').evaluate(m=>!m.loop),'disable repeat');
   await click('#repeatRecord');test(await page.locator('#nowPlaying').evaluate(m=>m.loop),'enable repeat');
   await click('#resetMusicVolume');
   await click('#shelf button:nth-child(3)');await live();
   test(await page.locator('audio').count()===1&&await page.locator('#cloudPage').isVisible()&&await page.locator('#repeatRecord').isHidden(),'switches source without double playback');
   test((await sound()).level===.25,'independent 25% default');
   test(await page.evaluate(()=>{
     const panel=document.getElementById('radio'),b=panel.getBoundingClientRect();
     return panel.scrollWidth<=panel.clientWidth+1&&panel.scrollHeight<=panel.clientHeight+1&&
       ['played','songSeek','total','playRecord','stopRecord','musicVolume','muteMusic','musicAmount'].every(id=>{
         const r=document.getElementById(id).getBoundingClientRect();
         return r.width>1&&r.height>1&&r.left>=b.left&&r.right<=b.right&&r.top>=b.top&&r.bottom<=b.bottom
       });
   }),'all song controls are in view');
   await drag('#musicVolume',.63);
   const song=await sound();
   test(Math.abs(song.level-.63)<.03&&song.surf===surf,'music volume leaves surf alone');
   await click('#muteMusic');
   test((await sound()).muted&&(await sound()).surf===surf,'only music muted');
   await click('#muteMusic');
   test((await sound()).level===song.level&&!(await sound()).muted,'restore prior level');
   await click('#playRecord');
   test((await sound()).paused,'pause');
   await drag('#songSeek',.38);
   await page.waitForFunction(()=>document.getElementById('nowPlaying').currentTime>3);
   test(Math.abs((await sound()).time-4.56)<.4,'seek');
   await click('#playRecord');
   await shot('playing');await click('#foldPlayer');
   test(await page.locator('#radio').isHidden()&&await page.locator('audio').count()===1&&!(await sound()).paused,'fold keeps one playing channel');
   await click('#music');await click('#nextRecord');await live();
   const next=await sound();
   test(next.src.endsWith('id=572440536.mp3')&&next.level===song.level,'volume follows next song');
   await click('#lastRecord');await live();
   test((await sound()).src.endsWith('id=2652594677.mp3'),'previous song');
   await click('#resetMusicVolume');test((await sound()).level===.25,'reset only music');
   await click('#stopRecord');
   test(await page.locator('iframe,audio').count()===0,'stop releases the stream');
   await click('#personal summary');
   await page.locator('#cloudLink').fill('https://music.163.com/#/song?id=36731197&uid=777');
   await click('#addCloud button');await live();
   test((await sound()).src==='https://music.163.com/song/media/outer/url?id=36731197.mp3','imported single uses the same transport');
   await click('#personal summary');
   await page.locator('#cloudLink').fill('https://music.163.com/#/playlist?id=123456&uid=777');
   await click('#addCloud button');
   test(await page.locator('#cloudPage').getAttribute('href')==='https://music.163.com/playlist?id=123456'&&await page.locator('audio').count()===0,'playlist removes previous song and tracking parameters');
   if(device==='dense'||device==='compact'){
     test(await page.locator('#cloudPage').isVisible()&&await page.locator('iframe').count()===0,'playlist link on narrow or dense screens');
   }else{
     test(await page.locator('#onAir iframe').getAttribute('src')==='https://music.163.com/outchain/player?type=0&id=123456&auto=0&height=260','full playlist widget');
   }
   await click('#stopRecord');await page.keyboard.press('Escape');
   test(await page.locator('#radio').isHidden(),'Escape closes the panel');
   await click('#theme');
   await page.waitForFunction(()=>inspectSea.world.noel<.005&&!inspectSea.festival.tree.visible);
   await page.keyboard.press('l');
   test(await page.evaluate(()=>!inspectSea.festive&&!inspectSea.festival.lighting),'classic mode ignores the lighting shortcut');
   await click('#theme');
   await page.waitForFunction(()=>inspectSea.world.noel>.996&&inspectSea.festival.tree.visible);
   test(await page.evaluate(()=>inspectSea.scene.children.filter(a=>a.name==='星光鹿角珊瑚').length===1),'single tree on return');
   test(requests.length>0&&requests.every(url=>url.startsWith('https://music.163.com/outchain/player?')||url.startsWith('https://music.163.com/song/media/outer/url?id=')),'only requested music URLs');
   await page.close();
  }
  // Freeze the simulation, but let the real tree and its low-cost mirror
  // advance. Read both render targets to catch missing or stale light.
  const p=await browser.newPage({viewport:{width:825,height:635},offline:true,hasTouch:true,reducedMotion:'no-preference'});
  p.on('pageerror',err=>errors.push(err.message.slice(0,240)));
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,240))});
  await p.goto(base+'?inspect&film');
  await p.waitForFunction(()=>window.inspectSea?.festival.sky.loaded&&document.querySelector('#load').hidden);
  await p.locator('#pause').click();
  const first=await star(p);
  await p.evaluate(()=>{
    const s=inspectSea;
    s.orbit(-1.17,.302,.92);
    for(let i=0;i<85;i++)s.advance(.05,false);
    s.advance(.01);
  });
  const pt=await star(p);
  check(Math.hypot(pt[0]-first[0],pt[1]-first[1])>40,'orbit moves the hit target');
  await p.touchscreen.tap(pt[0]+12,pt[1]);
  check(await p.evaluate(()=>inspectSea.festival.lighting&&inspectSea.paused&&!inspectSea.selected),'tap after orbit and zoom');
  const mirrored=await p.evaluate(()=>{
    const s=inspectSea,o=s.sea.optics;
    const start=s.time;
    function frame(steps){
      for(let i=0;i<steps;i++)s.advance(.05,false);
      s.festival.update(s.time,s.world,0,true);
      o.draw(s.cam,s.camera.distance,0,true,s.time);
      const r=o.reflection,pixels=new Uint8Array(4*r.width*r.height);
      s.renderer.readRenderTargetPixels(r,0,0,r.width,r.height,pixels);
      return pixels
    }
    const initial=frame(0),peak=frame(8),low=frame(37),end=frame(57);
    const different=pixels=>pixels.reduce((n,c,i)=>n+(Math.abs(c-initial[i])>3),0);
    return {peak:different(peak),low:different(low),end:different(end),settled:!s.festival.lighting&&start===s.time};
  });
  check(mirrored.peak>20&&mirrored.low>20,'compact mirror follows the star and lower light sweep '+JSON.stringify(mirrored));
  check(mirrored.end<10&&mirrored.settled,'mirror and scene return to rest');
  await p.keyboard.press('l');
  await p.locator('#theme').click();
  check(await p.evaluate(()=>!inspectSea.festive&&!inspectSea.festival.lighting),'switching themes cancels an active sweep');
  await p.close();
  assert.deepEqual(errors,[]);
  console.log(checks.length,'Christmas interface checks passed');
 }finally{
   fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({checks,errors},null,2));
   await browser.close();
 }
})().catch(e=>{console.error(e.stack?.slice(0,900));process.exitCode=1});
