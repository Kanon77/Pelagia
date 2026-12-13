// Validate the GitHub Pages project prefix in an isolated browser with no user login.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {once}=require('node:events'),{spawn}=require('node:child_process');
const [out='reports/pages',where='local']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const live=where==='live', publicUrl='https://kanon77.github.io/Pelagia/';
const log={live,checks:[],requests:[],errors:[]};
const check=(name,passed)=>{assert.ok(passed,name);log.checks.push(name)};
(async()=>{
 let host=publicUrl,server,browser,tab;
 try{
   if(!live){
     server=spawn(process.execPath,['tools/server.mjs','0','/Pelagia'],{stdio:['ignore','pipe','inherit'],windowsHide:true});
     const [port]=await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Server stopped')})]);
     host=port.toString().trim()+'/';
     assert(/^http:\/\/127\.0\.0\.1:\d+\/Pelagia\/$/.test(host));
   }
   browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
   const page=async(mobile=false)=>{
     if(tab)await tab.close();
     const p=tab=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},
        isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',deviceScaleFactor:mobile?2:1});
     p.setDefaultTimeout(live?48000:14000);
     p.on('console',m=>{if(m.text().startsWith('Using procedural patterns'))console.log('Model fallback',m.text().slice(0,220))});
     p.on('pageerror',e=>log.errors.push(e.message.slice(0,250)));
     p.on('request',r=>{if(/^https?:/.test(r.url()))log.requests.push(r.url())});
     p.on('response',r=>{if(r.status()>=400)log.errors.push(r.status()+' '+r.url())});
     return p;
   };
   const shot=name=>tab.screenshot({path:path.join(out,name+'.jpg'),quality:91});
   const ready=()=>tab.waitForFunction(()=>document.getElementById('load')?.hidden===true);
   const go=async suffix=>{const r=await tab.goto(host+suffix,{waitUntil:'domcontentloaded',timeout:60000});if(r)check('HTTP '+(suffix||'/'),r.ok())};
   let p=await page();await go('');await ready();
   check('Only the sea may start automatically',!log.requests.some(r=>/\.(flac|m4a|mp4)$/.test(r)&&!r.endsWith('/assets/surf.m4a')));
   check('Main archive loaded',log.requests.filter(u=>u===host+'assets/models.gz').length===1&&await p.locator('#photo').isVisible());
   check('No debug mode',await p.evaluate(()=>typeof window.inspectSea==='undefined'));
   await shot('globe');
   await p.locator('[data-kind="octo"]').click();
   await p.locator('#time').click();await p.locator('#choices').getByText('黄昏',{exact:true}).click();
   await p.locator('#weather').click();await p.locator('#choices').getByText('多云',{exact:true}).click();
   await p.locator('#season').click();await p.locator('#choices').getByText('初冬',{exact:true}).click();
   const shared=new URL(p.url());log.shared=shared.href;
   check('URL includes the scene',shared.hash==='#octo'&&shared.searchParams.get('time')==='dusk'&&shared.searchParams.get('season')==='winter'&&shared.searchParams.get('weather')==='cloud');
   await p.reload({waitUntil:'domcontentloaded'});await ready();
   check('Link restores animal, time, weather and season',await p.evaluate(()=>['who','time','weather','season'].every((k,i)=>document.getElementById(k).textContent.includes(['桃桃','黄昏','多云','初冬'][i]))));
   await p.waitForTimeout(1200);await shot('shared');
   await p.locator('#pause').click();
   await p.waitForFunction(()=>document.getElementById('sound').getAttribute('aria-pressed')==='true');
   check('Long field recording on by default',log.requests.includes(host+'assets/surf.m4a'));
   await p.locator('#sound').click();await p.locator('#exit').click();
   check('Exit removes animal from URL',new URL(p.url()).hash==='');
   await p.locator('.home-link').click();await p.waitForURL(host+'showcase.html');
   await p.waitForFunction(()=>[...document.images].filter(im=>!im.closest('dialog')).every(im=>im.naturalWidth>100));
   check('Three video choices, no eager video requests',await p.locator('.movie').count()===3&&!log.requests.some(r=>r.endsWith('.mp4')));
   check('Eight direct links',await p.locator('.animals a').evaluateAll(nodes=>nodes.length===8&&nodes.every(n=>new URL(n.href).pathname==='/Pelagia/'&&n.hash.length>1)));
   for(const key of ['berry','octo']){
     const friend=p.locator('.animals a[href$="#'+key+'"]');
     check('Christmas portrait '+key,await friend.evaluate(node=>new URL(node.href).searchParams.get('theme')==='christmas'));
   }
   await p.locator('.animals img[src$="/berry.webp"]').scrollIntoViewIfNeeded();
   await p.waitForFunction(()=>Array.from(document.querySelectorAll('.animals img,.movie img')).every(m=>m.naturalWidth>0));
   await shot('friends');
   for(const [width,height] of [[320,568],[390,844],[760,885],[1024,768],[1440,900]]){
     await p.setViewportSize({width,height});
     check('Showcase '+width,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.hero').getBoundingClientRect().top>document.querySelector('nav').getBoundingClientRect().bottom-2));
     if(width===320||width===1440)await shot('showcase-'+width);
   }
   await p.locator('#shareLink').click();
   await p.waitForFunction(()=>document.querySelector('#share img').naturalWidth>0);
   check('Share address',await p.locator('#shareURL').getAttribute('href')===publicUrl);
   await shot('share');await p.keyboard.press('Escape');
   await p.locator('[data-second="16"]').click();
   await p.waitForFunction(()=>{const a=document.querySelector('audio');return a.currentTime>16&&a.currentTime<23&&!a.paused});
   check('Season seek',await p.locator('audio').evaluate(a=>Math.abs(a.duration-32)<.06));
   for(const i of [0,1,2]){
     await p.locator('.movie').nth(i).click();await p.waitForFunction(()=>document.querySelector('video').currentTime>.18);
     const v=await p.locator('video').evaluate(n=>[n.videoWidth,n.videoHeight,n.duration,document.querySelector('audio').paused]);
     check('Video '+i,v[0]===1600&&v[1]===900&&Math.abs(v[2]-[38,12,17.5][i])<.05&&v[3]);
     await shot('video'+i);await p.keyboard.press('Escape');
   }
   await p.locator('#residents .heading a').click();await p.waitForURL(host+'atlas.html');
   const kinds=['shark','turtle','ray','clown','tang','octo','jelly'];
   for(const k of kinds){
     await p.locator('nav a[href="#'+k+'"]').click();
     await p.waitForFunction(k=>{
       const pane=document.querySelector('article[aria-hidden="false"]');
       return pane.dataset.animal===k&&[...pane.querySelectorAll('img')].every(el=>el.complete&&el.naturalWidth>350&&el.getAttribute('src')===el.dataset.full);
     },k);
     await p.locator('article[aria-hidden="false"] img').evaluateAll(async list=>{
       await Promise.all(list.map(img=>img.decode()));
       await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
     });
     check('Model book '+k,await p.locator('#follow').getAttribute('href')==='./#'+k);
   }
   await shot('atlas');await p.locator('#follow').click();await ready();
   check('Book to live jelly',await p.locator('#who').textContent().then(t=>t.includes('云朵')));
   p=await page(true);
   const localStart=log.requests.length;
   await go('?theme=christmas#berry');await ready();
   check('Mobile Christmas archive loaded',await p.locator('#photo').evaluate(button=>!button.parentElement.hidden));
   check('Visitor deep link',await p.locator('#who').textContent().then(t=>t.includes('莓莓'))&&await p.locator('#offer').isVisible());
   check('No song preload',!log.requests.slice(localStart).some(u=>u.includes('snowbox.m4a')));
   await p.locator('#offer').tap();await shot('berry');
   await p.locator('#music').tap();await p.locator('#shelf button').first().tap();
   await p.waitForFunction(()=>document.querySelector('#nowPlaying')?.currentTime>.1);
   check('Instrumental served from project path',await p.locator('#nowPlaying').evaluate((n,host)=>n.loop&&n.src===host+'assets/noel/snowbox.m4a'&&Math.abs(n.duration-83)<.18,host));
   check('No third-party music request',!log.requests.slice(localStart).some(r=>r.includes('music.163.com')));
   await p.locator('#stopRecord').tap();await p.locator('#foldPlayer').tap();
   await p.locator('#theme').tap();
   check('Visitor leaves the URL with Christmas',new URL(p.url()).hash===''&&new URL(p.url()).searchParams.get('theme')==='classic'&&await p.locator('[data-kind=berry]').count()===0);
   const start=log.requests.length;
   await go('?pure=1#turtle');await ready();
   check('Mobile procedural edition',await p.locator('#compare').isHidden()&&!(log.requests.slice(start).some(u=>/models\.gz|lagoon\.jpg/.test(u))));
   await p.waitForTimeout(920);await shot('phone');
   await go('?tour=1');await ready();
   check('Tour plays',await p.locator('body.touring').count()===1);
   if(!live){
     p=await page();await p.route('**/assets/models.gz',route=>route.abort());
     await go('');await ready();check('No archive fallback',await p.locator('#compare').isHidden());
     p=await page();await p.route('**/assets/models.gz',route=>route.fulfill({status:200,body:require('node:zlib').gunzipSync(fs.readFileSync('assets/models.gz')),contentType:'application/octet-stream'}));
     await go('');await ready();check('Already decompressed model cache',await p.locator('#photo').isVisible());
     p=await page();await p.addInitScript(()=>{const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:real.call(this,kind,...args)}});
     await go('');await p.waitForSelector('#load.webgl-error a');
     check('WebGL disabled offers films',await p.locator('#load a').getAttribute('href')==='showcase.html#films');
     log.errors=log.errors.filter(s=>!s.includes('Error creating WebGL context'));
   }
   check('Only project subpaths requested',log.requests.every(u=>u.startsWith(host)));
   check('No page errors',log.errors.length===0);
   console.log(log.checks.length,'checks passed at',host);
 }catch(error){
   console.error('Last check',log.checks.at(-1),'problems',log.errors.slice(-4));
   if(tab){console.error('At',tab.url());await tab.screenshot({path:path.join(out,'debug.jpg')}).catch(()=>{})}
   throw error;
 }finally{
   fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(log,null,2));
   if(browser)await browser.close();
   if(server&&server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}
 }
})().catch(e=>{console.error(e.stack?.slice(0,680));process.exitCode=1});
