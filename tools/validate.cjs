// Real pointer, keyboard and touch checks against an offline file or a localhost URL.
// No test hook triggers a UI action. inspectSea is used for read-only observations.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [dest='validate',target='Pelagia.html',mode='desktop']=process.argv.slice(2);
const mobile=mode==='mobile',server=target.startsWith('http://127.0.0.1:');
const cleanUrl=server?target:pathToFileURL(path.resolve(target)).href;
const log={checks:[],warnings:[],errors:[],requests:[],mode,target};
const check=(label,pass=true)=>{assert.ok(pass,label);log.checks.push(label)};
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
   const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:890},
      deviceScaleFactor:mobile?2.5:1,isMobile:mobile,hasTouch:mobile,offline:!server});
   p.setDefaultTimeout(6400);
   const shot=async key=>p.screenshot({path:dest+'-'+key+'.jpg',quality:94});
   const state=()=>p.evaluate(()=>{const S=inspectSea;return {time:S.time,mode:S.mode,cruise:S.touring,paused:S.paused,
      chosen:S.selected?.kind||null,id:S.selected?.seed??null,cam:S.camera,draws:S.draws,clean:document.body.classList.contains('clean'),
      audio:document.getElementById('sound').getAttribute('aria-pressed'),full:!!document.fullscreenElement,
      loading:!document.getElementById('load').hidden,prebuilt:S.prebuilt,gpu:S.renderer.getContext().isContextLost()}});
   const click=async id=>{
      if(!mobile)return p.locator(id).click();
      await p.locator(id).evaluate(el=>{
        window.realClick=false;
        el.addEventListener('click',()=>window.realClick=true,{once:true,capture:true})
      });
      await p.locator(id).tap();
      await p.waitForFunction(()=>window.realClick,null,{timeout:1700});
    };
   const key=code=>p.keyboard.press(code);
   const wait=ms=>p.waitForTimeout(ms);
   const aim=kind=>p.evaluate(k=>{const S=inspectSea,a=S.animals.find(a=>a.kind===k),v=a.pos.clone().project(S.cam);return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]},kind);
   const waitNear=()=>p.waitForFunction(()=>inspectSea.camera.closeView>.989);
   const waitWide=()=>p.waitForFunction(()=>inspectSea.camera.closeView<.002);
   const choose=async(type,option)=>{await click('#'+type);await click('#choices button:nth-child('+option+')')};
   p.on('console',m=>{if(m.text().startsWith('Using procedural patterns'))console.log('Model fallback',m.text().slice(0,210));if(m.type()==='error')log.errors.push(m.text().slice(0,320));if(m.type()==='warning')log.warnings.push(m.text().slice(0,320))});
   p.on('pageerror',e=>log.errors.push(e.message.slice(0,300)));
   p.on('request',r=>{if(/^https?:/.test(r.url()))log.requests.push(r.url())});
   await p.goto(cleanUrl+'?inspect');
   await p.waitForFunction(()=>window.inspectSea?.time>.15,null,{timeout:22000});
   await p.waitForSelector('#load',{state:'hidden'});
   if(mobile)await p.evaluate(()=>{
      window.tapLog=[];
      for(const name of ['click','pointerdown','pointerup','touchstart','touchend','pointercancel']){
        document.addEventListener(name,e=>tapLog.push([name,e.target.tagName,e.target.closest('button,canvas')?.id,e.touches?.length,e.clientX,e.clientY,e.pointerId,+performance.now().toFixed(1)]),true)
      }
    });
   const initial=await state();
   log.start=initial;
   check('scene alive',!initial.gpu&&!initial.loading);
   check('geometry source',initial.prebuilt===!target.includes('Pure'));
   const cast=['ray','octo','jelly','shark','clown','tang','turtle'];
   if(await p.evaluate(()=>inspectSea.festive))cast.push('berry');
   check('resident portraits',(await p.locator('#icons button').count())===cast.length);
   await click('#pause');await wait(100);
   const freeze=await state();await wait(225);
   const held=await state();check('paused clock',held.time===freeze.time&&held.paused);
   check('GPU rests while paused',held.draws===freeze.draws);
   await shot('wide');
   const point=await aim('shark');
   if(mobile)await p.touchscreen.tap(...point);
   else{
     await p.mouse.move(...point);await wait(120);
     check('hover body name',await p.locator('#tip').isVisible());
     await p.mouse.click(...point);
   }
   const first=await state();
   check('mesh hit selected shark',first.chosen==='shark'&&first.paused);
   await waitNear();await wait(320);await shot('shark');
   check('profile visible',await p.locator('#info').isVisible()&&(await p.locator('#bio').innerText()).length>24);
   if(!mobile){
     const before=await state();
     await p.mouse.move(975,390);await p.mouse.down();await wait(180);
     await p.mouse.move(1035,348,{steps:6});await wait(180);
     check('drag updates before release when paused',Math.abs((await state()).cam.yaw-before.cam.yaw)>.055);
     await p.mouse.up();
     await p.mouse.wheel(0,-125);await wait(90);
     check('wheel zoom',(await state()).cam.scale>1.08);
   }else{
     const dev=await p.context().newCDPSession(p);
     const send=(type,points)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
     await send('touchStart',[[158,262],[238,262]]);
     await send('touchMove',[[132,262],[262,262]]);await send('touchEnd',[]);await wait(190);
     check('pinch zoom',(await state()).cam.scale>1.22&&(await state()).chosen==='shark');
     await send('touchStart',[[250,250]]);await send('touchMove',[[305,278]]);await send('touchEnd',[]);await wait(150);
     check('one-finger orbit',Math.abs((await state()).cam.az-first.cam.az)>.09);
   }
   if(mobile){await shot('gestures');log.beforeNext=await state()}
   await click('#next');if(mobile){log.afterNext=await state();log.events=await p.evaluate(()=>tapLog)}check('following next',(await state()).chosen==='turtle');
   await click('#prev');check('following previous',(await state()).chosen==='shark');
   const seen=new Set();
   for(const id of cast){
     await click('[data-kind='+id+']');
     const s=await state();
     check('portrait '+id,s.chosen===id);
     seen.add(await p.locator('#who').innerText());
   }
   check('distinct biographies',seen.size===cast.length);
   await click('[data-kind=clown]');const old=await state();await click('[data-kind=clown]');
   check('cycles school individuals',(await state()).id!==old.id);
   await click('#close');await waitWide();
   check('return to globe',!(await state()).chosen);
   if(!mobile){
     await click('#book');check('collapse dock',!(await p.locator('#icons').isVisible()));
     await p.setViewportSize({width:360,height:740});await wait(120);
     check('dock accessible after resize',await p.locator('#icons').isVisible());
     await p.setViewportSize({width:1440,height:890});await wait(120);
     await click('#book');
     if(await p.locator('#code').isVisible()){
       await click('#code');check('procedural light',await p.locator('#code').getAttribute('aria-pressed')==='true');
       await click('#photo');check('baked light',await p.locator('#photo').getAttribute('aria-pressed')==='true');
     }
   }
   for(const [type,order] of [['time',['noon','dusk','night','morning']],['weather',['clear','cloud','rain','snow']]]){
     for(let i=0;i<order.length;i++){
       await choose(type,i+1);
       check('select '+order[i],(await state()).mode[type]===order[i]&&!(await p.locator('#choices').isVisible()));
     }
   }
   await choose('time',2);await choose('weather',3);
   const mix=()=>p.evaluate(()=>inspectSea.mix);
   await p.waitForFunction(()=>inspectSea.mix.on&&inspectSea.mix.position>.1);
   check('sea on by default',(await state()).audio==='true');
   const sound=await mix();
   check('seven minute surf loop',Math.abs(sound.duration-420)<.05);
   await click('#sound');check('silence the sea',!(await mix()).on);
   await click('#sound');await p.waitForFunction(()=>inspectSea.mix.on);
   await wait(340);
   check('quarter volume',sound.volume===.25&&sound.season==='spring');
   await shot('volume');
   await p.locator('#volume').fill('12');
   check('user volume slider',(await mix()).volume===.12);
   await click('#resetVolume');check('volume reset',(await mix()).volume===.25);
   log.seasons={};
   for(const [i,id] of ['spring','summer','autumn','winter'].entries()){
     await choose('season',i+2);await wait(770);
     const profile=await mix();
     log.seasons[id]=profile;
     check('season '+id,profile.season===id&&profile.on);
     if(id==='autumn')await shot('autumn');
   }
   const all=log.seasons;
   check('seasons change the rate',all.spring.targets[1]>all.summer.targets[1]&&all.summer.targets[1]>all.autumn.targets[1]&&all.autumn.targets[1]>all.winter.targets[1]);
   check('quiet winter',all.winter.targets[0]<all.summer.targets[0]);
   await choose('season',1);
   check('follow weather again',(await mix()).season==='spring');
   if(mobile){
     const rect=await p.locator('#sound').boundingBox(),dev=await p.context().newCDPSession(p);
     const point={x:rect.x+rect.width*.5,y:rect.y+rect.height*.5,id:0};
     await dev.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
     await wait(576);
     await dev.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(160);await dev.detach();
     check('long press opens mixer',await p.locator('#mixer').isVisible()&&(await mix()).on);
     const bar=await p.locator('#volume').boundingBox();
     await p.touchscreen.tap(bar.x+bar.width*.38,bar.y+bar.height*.5);await wait(120);
     const level=(await mix()).volume;
     check('touch sets volume',level>.32&&level<.43);
   }else{
     await p.locator('#sound').focus();
     await key('ArrowUp');
     check('sound keyboard up',await p.locator('#mixer').isVisible()&&Math.abs((await mix()).volume-.30)<.001);
     await key('ArrowDown');check('sound keyboard down',(await mix()).volume===.25);
     await p.locator('#volume').focus();await key('Escape');
     check('close volume and keep focus',await p.locator('#mixer').isHidden()&&await p.locator('#sound').evaluate(e=>document.activeElement===e));
   }
   const level=(await mix()).volume;
   await click('#sound');await wait(120);
   check('mute audio',(await state()).audio==='false');
   await click('#sound');await wait(90);check('retain volume on unmute',(await mix()).on&&(await mix()).volume===level);
   await click('#sound');await wait(130);
   if(!mobile){
     await click('#full');await wait(230);
     const fs=await state();
     check('full-screen',fs.full||!(await p.locator('#full').isVisible()));
     if(fs.full){await click('#full');await wait(250);check('exit full-screen',!(await state()).full)}
   }
   await click('#hide');check('hide controls',(await state()).clean);
   await click('#reveal');check('restore controls',!(await state()).clean);
   await click('#tour');await wait(650);const starting=await state();
   check('tour enters clean mode',starting.cruise&&starting.clean&&!starting.paused&&starting.time>freeze.time);
   await click('#hold');await wait(100);const heldTour=await state();await wait(250);
   check('pause camera in tour',heldTour.paused&&heldTour.time===(await state()).time);
   await click('#hold');await wait(255);await click('#reveal');
   const restored=await state();
   check('restore exact time, weather, pause state',!restored.cruise&&restored.paused&&!restored.clean&&restored.mode.time==='dusk'&&restored.mode.weather==='rain');
   if(!mobile){
     await key('6');await waitNear();check('number key',(await state()).chosen==='octo');
     const saved=await state();
     await key('t');await wait(510);await key('Space');await wait(180);
     check('Space pauses tour',(await state()).paused);
     await key('Escape');
     check('Escape restores individual',(await state()).id===saved.id);
     await key('h');check('H hides controls',(await state()).clean);
     await key('h');check('H reveals controls',!(await state()).clean);
     await key('Escape');await waitWide();
     check('Escape exits follow',!(await state()).chosen);
   }
   await click('#reset');await wait(390);await click('#pause');await wait(290);
   const top=await p.evaluate(()=>{const S=inspectSea,v=S.animals[0].pos.clone().set(0,2.05,0).project(S.cam);
      return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]});
   if(mobile)await p.touchscreen.tap(...top);else await p.mouse.click(...top);
   await wait(95);
   const disturbed=await p.evaluate(()=>inspectSea.sea.optics.uniforms.waveSources.value.some(v=>v.w>1&&inspectSea.time-v.z<.7));
   check('tap starts a ripple',disturbed);
   await wait(650);await shot('rain');log.end=await state();
   check('zero remote requests',log.requests.every(r=>server&&r.startsWith('http://127.0.0.1:')));
   check('no runtime errors',log.errors.length===0&&log.warnings.length===0);
   console.log('Passed',log.checks.length,'checks',log.mode,log.target);
 }catch(err){
   log.fail=err.message.slice(0,500);console.log('Last passed',log.checks.at(-1),'Warnings',log.warnings,'Errors',log.errors);
   throw err
 }finally{
   fs.writeFileSync(dest+'.json',JSON.stringify(log,null,2));await b.close()
 }
})().catch(e=>{console.error(e.stack?.slice(0,760));process.exitCode=1})
