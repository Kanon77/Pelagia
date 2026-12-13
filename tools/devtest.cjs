// Run a source-mode integration test against an isolated local HTTP port.
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const [dest='devtest',mode='desktop']=process.argv.slice(2);
(async()=>{
 const local=spawn(process.execPath,['tools/server.mjs','0'],{stdio:['ignore','pipe','inherit'],windowsHide:true});
 try{
   const [response]=await Promise.race([once(local.stdout,'data'),once(local,'exit').then(()=>{throw Error('Dev server exited early')})]);
   const url=response.toString().trim();
   if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))throw Error('Unexpected test URL');
   for(const [resource,mime] of [['/assets/noel/snowbox.m4a','audio/mp4'],['/assets/surf.m4a','audio/mp4'],['/assets/shore-a.flac','audio/flac'],['/assets/models.gz','application/octet-stream']]){
     const r=await fetch(url+resource);
     if(!r.ok||r.headers.get('content-type')!==mime)throw Error(resource);
     console.log(resource,mime,(await r.arrayBuffer()).byteLength);
   }
   const cases=[['/assets/surf.m4a','bytes=1024-1423',206,400],['/assets/noel/snowbox.m4a','bytes=48-447',206,400],
                ['/assets/shore-a.flac','bytes=48-447',206,400],
                ['/assets/models.gz','bytes=-100',206,100],
                ['/assets/shore-a.flac','bytes=99999999-',416,0]];
   for(const [route,range,code,count] of cases){
      const r=await fetch(url+route,{headers:{Range:range}});
      if(r.status!==code||(await r.arrayBuffer()).byteLength!==count)throw Error('Bad media range '+range);
   }
   for(const route of ['Pelagia.mp4','Pelagia-Cycles.mp4','Pelagia-Seasons.wav','Pelagia-Atlas.pdf','Pelagia-Source.zip','blender/Pelagia.blend']){
      if(!require('node:fs').existsSync(route))continue;
      const h=await fetch(url+'/'+route,{method:'HEAD'});
      const len=require('node:fs').statSync(route).size;
      if(h.status!==200||Number(h.headers.get('content-length'))!==len)throw Error('Missing '+route);
      const tail=await fetch(url+'/'+route,{headers:{Range:'bytes=-64'}});
      if(tail.status!==206||(await tail.arrayBuffer()).byteLength!==64)throw Error('Cannot seek in '+route);
   }
   console.log('Media seeking and resource lengths passed');
   const test=spawn(process.execPath,['tools/validate.cjs',dest,url+'/',mode],{stdio:'inherit',windowsHide:true});
   const [code]=await once(test,'exit');if(code!==0)throw Error('Source test failed');
 }finally{
   if(local.exitCode===null){const done=once(local,'exit');local.kill();await done}
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
