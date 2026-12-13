// Assemble the local launch page. Pass a Cycles output directory and a sunset
// capture to refresh the thumbnail set. No remote sources are loaded.
const fs=require('node:fs'),path=require('node:path');
const [dest='Pelagia-Start.html',mode='project',renders,dusk]=process.argv.slice(2);
const root='assets/exhibit';
const cast=[
 ['shark','洄星','鲸鲨',1,132],
 ['turtle','青团','绿海龟',2,288],
 ['ray','风筝','蝠鲼',4,132],
 ['clown','蜜柑','小丑鱼',5,1],
 ['tang','柠黄','黄高鳍刺尾鱼',6,1],
 ['octo','桃桃','章鱼',3,1],
 ['jelly','云朵','水母',7,132]
];
const symbol=paths=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+paths+'</svg>';
const arrow=symbol('<path d="M3 12h17m-7-7 7 7-7 7"/>');
const triangle='<path fill="currentColor" stroke="none" d="M9 6.8a.8.8 0 0 1 1.18-.7l8 5.2a.8.8 0 0 1 0 1.4l-8 5.2a.8.8 0 0 1-1.18-.7Z"/>';
const icons={
 arrow,play:symbol(triangle),
 playRing:symbol('<circle cx="12" cy="12" r="10"/>'+triangle),
 wave:symbol('<path d="M1 8c4-6 7 5 13-.5s7-3 9-2M1 13c4-6 7 5 13-.5s7-3 9-2M1 18c4-6 7 5 13-.5s7-3 9-2"/>'),
 download:symbol('<path d="M4 15v5h16v-5M12 3v13m-5-5 5 5 5-5"/>')
};
const photo=key=>mode==='web'?root+'/'+key+'.webp':'data:image/webp;base64,'+fs.readFileSync(path.join(root,key+'.webp')).toString('base64');
(async()=>{
 if(renders&&dusk){
   const sharp=require('sharp');
   fs.mkdirSync(root,{recursive:true});
   const f=(name,source,width,quality=91)=>sharp(source).resize(width).webp({quality,effort:5}).toFile(path.join(root,name+'.webp'));
   await f('cover',path.join(renders,'Pelagia-Globe.png'),1920,94);
   await f('tour',dusk,1080);
   await f('macro',path.join(renders,'film','Tidepool-1-0110.png'),1080);
   for(const [key,name,animal,index,frame] of cast)
     await f(key,path.join(renders,'nativeFinal-'+index+'-'+String(frame).padStart(3,'0')+'.png'),648);
 }
 // Keep the Christmas friends together, including on the two-column phone layout.
 const portraits=mode==='web'?[...cast.filter(([key])=>key!=='octo'),
   cast.find(([key])=>key==='octo'),['berry','莓莓','圣诞小章鱼']]:cast;
 const scene=key=>mode==='web'&&(key==='berry'||key==='octo')?'?theme=christmas':'';
 const residents=portraits.map(([key,name,animal])=>
   '<a href="Pelagia.html'+scene(key)+'#'+key+'" aria-label="跟随'+animal+name+'"><figure><span class="window"><img alt="" src="'+photo(key)+'"></span><figcaption><b>'+name+'</b><small>'+animal+'</small></figcaption></figure></a>').join('\n');
 const vars={...icons,residents,cover:photo('cover'),tour:photo('tour'),macro:photo('macro'),ref:mode==='project'?'references/':'',blend:mode==='project'?'blender/':''};
 let raw=fs.readFileSync('tools/start.html','utf8').replace(/{{(\w+)}}/g,(token,k)=>{
    if(!Object.hasOwn(vars,k))throw Error(token);
    return vars[k]
 });
 if(mode==='web')raw=require('./pages.cjs').showcase(raw,icons);
 fs.writeFileSync(dest,raw);
 console.log(dest,fs.statSync(dest).size);
})().catch(e=>{console.error(e.message);process.exitCode=1});
