// Loopback development server. No internet connection or npm install required.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const port=Number(process.argv[2]||4197);
const prefix=process.argv[3]||'';
if(prefix&&!/^\/[a-z0-9_-]+$/i.test(prefix))throw Error('Expected path such as /Pelagia');
const types={'.m4a':'audio/mp4','.svg':'image/svg+xml','.flac':'audio/flac','.wav':'audio/wav','.gz':'application/octet-stream','.html':'text/html',
 '.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp',
 '.css':'text/css','.json':'application/json','.txt':'text/plain','.md':'text/plain',
 '.mp4':'video/mp4','.pdf':'application/pdf','.zip':'application/zip','.blend':'application/octet-stream'};
const downloads=new Set(['Pelagia-Source.zip','blender/Pelagia.blend','blender/Pelagia-Atelier.blend']);
const server=http.createServer((req,res)=>{
 const stop=(status,headers={})=>{res.writeHead(status,headers);res.end()};
 if(!['GET','HEAD'].includes(req.method))return stop(405,{'Allow':'GET, HEAD'});
 let route;
 try{route=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}
 catch{return stop(400)}
 if(!route.startsWith(prefix+'/'))return stop(404);
 route=route.slice(prefix.length);
 if(route==='/')route='/index.html';
 const file=path.resolve(root,'.'+route);
 const type=types[path.extname(file).toLowerCase()];
 const relative=path.relative(root,file).split(path.sep).join('/');
 if(!type||!file.startsWith(root+path.sep)||relative.startsWith('.')||relative.startsWith('blender/')&&!downloads.has(relative))return stop(404);
 if((relative.endsWith('.blend')||relative.endsWith('.zip'))&&!downloads.has(relative))return stop(404);
 let size;
 try{
    const status=fs.statSync(file);
    if(!status.isFile()||!fs.realpathSync(file).startsWith(root+path.sep))return stop(404);
    size=status.size;
 }catch{return stop(404)}
 const headers={'Content-Type':type.startsWith('text/')?type+'; charset=utf-8':type,
  'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Accept-Ranges':'bytes'};
 if(downloads.has(relative))headers['Content-Disposition']='attachment; filename="'+path.basename(relative)+'"';
 let start=0,end=size-1;
 const range=req.headers.range;
 if(range){
    const result=/^bytes=(\d*)-(\d*)$/.exec(range);
    const skip=()=>stop(416,{'Content-Range':'bytes */'+size});
    if(!result||(!result[1]&&!result[2]))return skip();
    if(!result[1])start=Math.max(0,size-Number(result[2]));
    else{start=Number(result[1]);if(result[2])end=Math.min(end,Number(result[2]))}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end)return skip();
    headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 }
 headers['Content-Length']=end-start+1;
 res.writeHead(range?206:200,headers);
 if(req.method==='HEAD'||size===0){res.end();return}
 const stream=fs.createReadStream(file,{start,end});
 res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+prefix));