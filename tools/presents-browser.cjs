// Project points on the real rig. Use browser pointer/touch events for
// every interaction, and advance the scene clock between gestures.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const root=process.argv[2]||'reports/friends';
const file=pathToFileURL(path.resolve('Pelagia-Christmas.html')).href;
fs.mkdirSync(root,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
 const errors=[];
 let checks=0;
 try{
  for(const [name,width,height,touch] of [['desktop',1440,900,false],['phone',390,844,true],['small',320,568,true],['landscape',667,375,true]]){
   const p=await browser.newPage({offline:true,hasTouch:touch,isMobile:touch,viewport:{width,height}});
   p.setDefaultTimeout(12000);
   p.on('pageerror',err=>errors.push(err.message.slice(0,180)));
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
   const ok=(truth,msg)=>{assert.ok(truth,name+' '+msg);checks++};
   const shot=id=>p.screenshot({path:path.join(root,name+'-'+id+'.jpg'),quality:94});
   const click=id=>touch?p.locator(id).tap():p.locator(id).click();
   await p.goto(file+'?inspect&film');
   await p.waitForFunction(()=>window.inspectSea?.festival.sky.loaded&&document.querySelector('#load').hidden);
   const step=time=>p.evaluate(seconds=>{
     const s=inspectSea,n=Math.max(1,Math.ceil(seconds*30));
     for(let i=0;i<n;i++)s.advance(seconds/n,i===n-1);
     return {kind:s.selected?.kind,scale:s.camera.scale,pose:s.selected?.offering||0,age:s.selected?.greeting?.age,
       open:s.festival.shell.lid.rotation.x,pearl:s.festival.shell.pearl.visible,paused:s.paused,time:s.time};
   },time);
   const tap=async(kind,part='face')=>{
     const [x,y,front]=await p.evaluate(([kind,part])=>{
       const s=inspectSea,a=s.animals.find(q=>q.kind===kind),v=a.pos.clone();
       if(part==='face')a.pivot.localToWorld(v.set(.13,.064,0));
       if(part==='present')a.model.parcels[0].localToWorld(v.set(0,.079,0));
       if(part==='shell')s.festival.shell.lid.localToWorld(v.set(0,.058,.175));
       v.project(s.cam);const x=(1+v.x)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
       return [x,y,document.elementFromPoint(x,y)?.id]
     },[kind,part]);
     ok(front==='ocean',kind+' '+part+' visible at '+[x,y,front]);
     if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)
   };
   const fits=()=>p.evaluate(()=>{
     const s=inspectSea,a=s.selected;
     const box=document.querySelector('#info').getBoundingClientRect();
     const btn=document.querySelector('#offer').getBoundingClientRect();
     const close=document.querySelector('#close').getBoundingClientRect();
     if(btn.width<=0||btn.right>box.right||btn.bottom>box.bottom||btn.top<close.bottom&&btn.right>close.left)return false;
     const visible=v=>{
       v.project(s.cam);
       const x=(1+v.x)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
       return Math.abs(v.x)<.998&&Math.abs(v.y)<.998&&document.elementFromPoint(x,y)?.id==='ocean'
     };
     if(a.kind==='octo'){
       const lid=s.festival.shell.lid,positions=lid.geometry.attributes.position;
       for(let i=0;i<positions.count;i+=13)if(!visible(a.pos.clone().fromBufferAttribute(positions,i).applyMatrix4(lid.matrixWorld)))return false;
     }else for(const x of [-.07,.07])for(const y of [0,.211]){
       if(!visible(a.model.parcels[0].localToWorld(a.pos.clone().set(x,y,.047))))return false;
     }
     return true
   });
   await step(.14);
   ok(await p.locator('#icons button').count()===8,'visitor portrait');
   await tap('berry');
   let a=await step(2.31);await shot('gift');
   ok(a.kind==='berry'&&a.pose>.93,'tap in panorama raises present');
   ok(await fits(),'raised present and controls inside viewport');
   await step(2.9);await click('#pause');
   if(await p.locator('#plus').isVisible())await click('#plus');
   else await p.keyboard.press('=');
   const still=await step(.71);
   await tap('berry','present');a=await step(1.19);
   ok(a.scale===still.scale&&a.scale>1&&a.pose>.94&&a.time===still.time,'tap present without resetting zoom or resuming');
   await tap('berry');const repeated=await step(.07);
   ok(repeated.age<.14&&repeated.pose>.9,'repeat while raised');
   a=await step(3.91);
   ok(a.pose===0&&a.kind==='berry','settles without losing focus');
   await click('#offer');ok((await step(1)).pose>.9,'gift button');
   await click('[data-kind=octo]');a=await step(2.78);
   await shot('pearl');
   ok(a.kind==='octo'&&a.open< -1.34&&a.pearl&&a.time===still.time,'pearl while paused');
   ok(await fits(),'entire moving lid and button unobstructed');
   a=await step(3.02);
   ok(a.open===0&&!a.pearl,'shell settles closed');
   await tap('octo','shell');a=await step(1.16);
   ok(a.pearl&&a.kind==='octo','tap shell itself');
   await step(3.94);
   await tap('octo');a=await step(1.17);
   ok(a.pearl&&a.kind==='octo','tap face');
   await click('#theme');a=await step(3.2);
   ok(!a.pearl&&a.open===0&&await p.locator('#offer').isHidden()&&await p.locator('#icons button').count()===7,'no holiday controls or active gifts in classic');
   await click('#theme');await step(2.1);
   await click('[data-kind=berry]');await step(2.72);await click('#theme');a=await step(3);
   ok(!a.kind&&a.paused&&await p.locator('#info').isHidden(),'exit with visitor selected');
   await p.close();
  }
  const p=await browser.newPage({offline:true,viewport:{width:1220,height:760},reducedMotion:'reduce'});
  p.on('pageerror',err=>errors.push(err.message.slice(0,180)));
  await p.goto(file+'?theme=classic&inspect&film');
  await p.waitForFunction(()=>window.inspectSea?.manual()&&document.getElementById('load').hidden);
  assert.deepEqual(await p.evaluate(()=>[inspectSea.animals.length,document.querySelectorAll('#icons button').length]),[17,7],'no holiday model allocated in a fresh classic scene');
  checks++;
  await p.locator('#pause').click();
  for(let i=0;i<2;i++){
    await p.locator('#theme').click();
    await p.waitForFunction(()=>inspectSea.festival.sky.loaded);
    await p.locator('[data-kind=berry]').click();
    const result=await p.evaluate(()=>{
      const s=inspectSea;
      for(let i=0;i<30;i++)s.advance(1/30,i===29);
      const a=s.selected;
      return [s.animals.length,s.animals.filter(a=>a.kind==='berry').length,a.kind,a.pivot.visible,a.pivot.rotation.y< -1.1,a.offering>.91,s.paused]
    });
    assert.deepEqual(result,[18,1,'berry',true,true,true,true],'switching while paused creates one forward-facing visitor');
    checks++;
    await p.locator('#theme').click();
    await p.evaluate(()=>{for(let i=0;i<90;i++)inspectSea.advance(1/30,i===89)});
  }
  await p.close();
  assert.deepEqual(errors,[]);
  console.log(checks,'holiday gesture checks passed');
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,520));process.exitCode=1});
