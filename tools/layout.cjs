// Render each responsive breakpoint in the actual standalone browser build.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [dest,html='Pelagia.html',list='320x568,360x740,390x844,430x932,568x320,667x375,844x390,768x1024,820x600,960x540,1024x768,1130x720,1280x720,1440x900,1920x1080']=process.argv.slice(2);
const snaps=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']});
 const errors=[];
 try{
   const p=await browser.newPage({offline:true,viewport:{width:1300,height:820},reducedMotion:'reduce'});
   p.on('pageerror',e=>errors.push(e.message.slice(0,350)));
   p.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text().slice(0,380))});
   await p.goto(pathToFileURL(path.resolve(html)).href+'?inspect&film');
   await p.waitForFunction(()=>window.inspectSea?.manual());
   await p.waitForTimeout(570);
   for(const dim of list.split(',')){
     const [width,height]=dim.split('x').map(Number);
     await p.setViewportSize({width,height});
     await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h&&Math.abs(inspectSea.cam.aspect-w/h)<.001,[width,height]);
     for(const state of ['wide','near']){
       const metrics=await p.evaluate(state=>{
         const S=inspectSea;
         if(state==='wide')S.focus(null);else S.choose('shark');
         for(let i=0;i<27;i++)S.advance(1/30,false);
         S.advance(1/30);
         const round=Math.round;
         const boxes={};
         const selectors=['.brand>div:nth-child(2)','.festiveTray','#compare','.climate','#hide','#sound','#full','#info','#tour','.help','#dock','.controls'];
         for(const sel of selectors){
           const node=document.querySelector(sel);
           if(getComputedStyle(node).visibility==='hidden')continue;
           const {x,y,width,height}=node.getBoundingClientRect();
           if(width*height>1)boxes[sel]=[round(x),round(y),round(x+width),round(y+height)];
         }
         const subject=S.selected?(p=>[round((1+p.x)*innerWidth/2),round((1-p.y)*innerHeight/2)])(S.selected.pos.clone().project(S.cam)):null;
         const checks=[];
         for(const [x,a] of Object.entries(boxes)){
           if(a[0]<0||a[1]<0||a[2]>innerWidth||a[3]>innerHeight)checks.push('outside '+x);
           if(subject&&a[0]<subject[0]&&a[1]<subject[1]&&a[2]>subject[0]&&a[3]>subject[1])checks.push('cover '+x);
           for(const [y,b] of Object.entries(boxes)){
             if(x<y&&a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])checks.push(x+' '+y);
           }
         }
         const dock=document.querySelector('#icons');
         if(dock.scrollWidth>dock.clientWidth+2)checks.push('scroll '+(dock.scrollWidth-dock.clientWidth));
         return {boxes,subject,checks};
       },state);
       if(errors.length)throw Error(errors[0]);
       snaps.push({dim,state,...metrics});
       if(metrics.checks.length)console.log(dim,state,metrics.checks.join('; '));
       await p.screenshot({path:dest+'-'+dim+'-'+state+'.jpg',quality:93});
     }
   }
   const issues=snaps.filter(a=>a.checks.length>0).length;
   console.log('checked',snaps.length,'layouts. issues',issues);
   if(issues||errors.length)process.exitCode=1;
 }finally{
   await browser.close();fs.writeFileSync(dest+'.json',JSON.stringify({errors,snaps},null,2));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
