const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path');
const [stamp,file='Pelagia-Atlas.html',document='Pelagia-Atlas.pdf']=process.argv.slice(2);
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 const errors=[];
 try{
   const p=await b.newPage({viewport:{width:1400,height:957},offline:true});
   p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http'))errors.push('Offsite')});
   await p.goto(pathToFileURL(path.resolve(file)).href);
   p.setDefaultTimeout(4000);
   const snap=tag=>p.screenshot({path:stamp+'-'+tag+'.jpg',quality:96,fullPage:true});
   const data=await p.evaluate(async()=>{
      await Promise.all([...document.querySelectorAll('article img,nav img')].map(i=>i.decode()));
      return [document.querySelectorAll('article').length,document.querySelectorAll('article img').length];
   });
   assert.deepEqual(data,[7,35]);
   await snap('a');
   await p.locator('article:visible [data-zoom="4"]').click();
   await p.keyboard.press('ArrowRight');
   await p.waitForSelector('dialog[open]');assert.match(await p.locator('dialog b').innerText(),/棚拍/);
   await p.keyboard.press('Escape');
   for(let i=0;i<7;i++){
     await p.locator('nav a').nth(i).click();
     assert.equal(await p.locator('article:visible').count(),1);
     await p.locator('article:visible [data-zoom="1"]').click();
     await p.locator('dialog .next').click();await p.locator('dialog .close').click();
     if(i===6)await snap('j');
   }
   await p.keyboard.press('ArrowRight');
   await p.waitForFunction(()=>location.hash==='#shark');
   for(const w of [1120,1000,830,760,430,375,320]){
     await p.setViewportSize({width:w,height:856});
     const r=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.body.scrollHeight]);
     console.log(r);assert.ok(r[0]<=r[1]);
     if([1000,375,320].includes(w))await snap(w);
   }
   await p.setViewportSize({width:1380,height:900});
   await p.emulateMedia({media:'print'});
   await p.evaluate(async()=>{
     await document.fonts.ready;
     // Chrome otherwise expands every WebP to a lossless bitmap in the PDF.
     for(const img of document.querySelectorAll('article img')){
       const c=document.createElement('canvas'),ctx=c.getContext('2d',{alpha:false});
       c.width=img.naturalWidth;c.height=img.naturalHeight;
       ctx.fillStyle=getComputedStyle(img).backgroundColor;
       ctx.fillRect(0,0,c.width,c.height);
       ctx.drawImage(img,0,0);
       img.src=c.toDataURL('image/jpeg',.944);
       await img.decode();
     }
   });
   await p.pdf({path:document,printBackground:true,preferCSSPageSize:true,tagged:true});
   console.log('printed',fs.statSync(document).size,'bytes, errors',errors);
   assert.equal(errors.length,0);
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})