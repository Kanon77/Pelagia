// Adapt the self-contained launch page and model book for static hosting.
// All internal URLs are relative so a GitHub project path works as-is.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const repo='https://github.com/Kanon77/Pelagia';
const media='assets/screening/';
const read=f=>fs.readFileSync(f,'utf8');
const metadata=read('index.html').split('<!-- web-only -->')[1].split('<link rel="modulepreload"')[0].trim();
function chrome(html){
 return html.replace('<link rel="icon" href="data:,">',metadata);
}
function showcase(html,{arrow,download,play}){
 const film=`<button data-movie="${media}presents.mp4" class="movie"><span class="window"><img src="assets/exhibit/presents.webp" alt="戴着圣诞帽的莓莓和捧着贝壳的桃桃"><span class="badge">${play}</span></span><span class="row"><b>雪港的两份礼物</b><small>网页实景　·　17.5 秒　·　30 fps</small></span></button>`;
 const start=html.indexOf('<div class="archive">'),end=html.indexOf('<footer>');
 assert(start>0&&end>start);
 html=html.slice(0,start)+`<div class="archive"><div>
<a href="./?pure=1">纯代码视觉版<span>WEBGL 2 ${arrow}</span></a>
<a href="atlas.html">七种动物设定集<span>35 幅 ${arrow}</span></a>
<a href="./?tour=1">实时镜头巡游<span>38 秒 ${arrow}</span></a>
</div><div>
<a href="${repo}">项目源码<span>GITHUB ${arrow}</span></a>
<a href="${repo}/blob/main/BUILD.md">建模与制作过程<span>BLENDER ${arrow}</span></a>
<a href="assets/scan.png" download="Pelagia.png">分享海晶球二维码<span>PNG ${download}</span></a>
</div></div></section>
`+html.slice(end);
 return chrome(html)
   .replace('17 位毛绒伙伴，一片珊瑚海','17 位常住伙伴，一位圣诞访客')
   .replace('点一张照片，跟着它游进海晶球。','点照片跟随伙伴。找莓莓收礼物，找桃桃看珍珠。')
   .replace('</div>\n<div class="audio">',film+'\n</div>\n<div class="audio">')
   .replace('repeat(7,minmax(0,1fr))','repeat(8,minmax(0,1fr))')
   .replace('.animals{grid-template-columns:repeat(3,minmax(0,1fr))}','')
   .replace(/@media\(max-width:504px\)\{\s*\.animals a:last-child[^\n]+\n\}/,'')
   .replaceAll('href="Pelagia.html','href="./')
   .replaceAll('Pelagia-Atlas.html','atlas.html')
   .replaceAll('Pelagia-Cycles.mp4',media+'macro.mp4')
   .replaceAll('Pelagia.mp4',media+'tour.mp4')
   .replace('src="Pelagia-Seasons.wav"','src="'+media+'seasons.m4a"')
   .replace('请确认四季试听文件 Pelagia-Seasons.wav 与总入口放在同一目录。','暂时无法播放四季试听，请稍后重试。')
   .replace('60 fps','30 fps')
   .replace('沙滩浅浪 A 由 Alex_hears_things 实地录制。交互版点右上角扬声器开启。','海浪由 Alex_hears_things 实地录制。进入海晶球后，点扬声器开启。')
   .replace('独立创作的毛绒海洋生态球','毛绒海洋生态球')
   .replace('<div class="links">','<div class="links"><a href="#share" id="shareLink">分享</a>')
   .replace('</style>',`
@media(min-width:620px) and (max-width:720px){.animals{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(min-width:721px){
 .media{grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(14px,1.8vw,32px)}
 .movie .window img{aspect-ratio:1.78}
 .row{flex-direction:column;align-items:flex-start;gap:5px}
}
.sharebox{padding:26px 28px 24px;text-align:center;width:min(360px,90vw);color:#12434c;background:#f4f8f7;overflow:auto;max-height:90dvh}
.sharebox h2{font-size:25px}.sharebox p{font-size:13px;color:#48686f;margin:6px 0 17px}
.sharebox img{width:min(212px,60vw,45vh);margin:0 auto 14px}.sharebox a{display:block;overflow-wrap:anywhere;font-size:14px;text-decoration:underline;text-underline-offset:3px}
.sharebox form{margin:21px 0 0;display:flex;justify-content:center;gap:9px}
.sharebox button{padding:10px 17px;font-size:14px;border-radius:26px;border:1px solid #c6d7d7}
#copy{background:#13595b;border-color:#13595b;color:white}
@media(max-width:405px){.links{font-size:12px;gap:14px}.logo{font-size:10px}}
@media(max-width:345px){.links{gap:10px}.logo{gap:5px;letter-spacing:.13em}}
</style>`)
   .replace('</body>',`<dialog class="sharebox" id="share" aria-labelledby="sharing">
<h2 id="sharing">分享浮游屿</h2><p>用手机扫码，或把链接发给朋友。</p>
<img src="assets/scan.png" alt="浮游屿交互版二维码" width="820" height="820" loading="lazy">
<a href="https://kanon77.github.io/Pelagia/" id="shareURL">kanon77.github.io/Pelagia/</a>
<form method="dialog"><button value="close">关闭</button><button id="copy" type="button" aria-live="polite">复制链接</button></form>
</dialog>
<script>
const box=document.getElementById('share'),copy=document.getElementById('copy');
document.getElementById('shareLink').onclick=e=>{
 e.preventDefault();sea.pause();copy.textContent='复制链接';box.showModal();
};
box.onclick=e=>{if(e.target===box)box.close()};
copy.onclick=async()=>{
 const url=document.getElementById('shareURL');
 try{await navigator.clipboard.writeText(url.href);copy.textContent='已复制'}
 catch{const range=document.createRange();range.selectNodeContents(url);
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
   copy.textContent='请复制上方网址';}
};
</script>
</body>`);
}
async function atlas(){
 const sharp=require('sharp');
 // Keep the source book embedded offline. The hosted copy loads each plate on demand.
 const book=read('Pelagia-Atlas.html');
 const data=JSON.parse(book.split('const plates=')[1].split(';\nconst $=')[0].trim());
 assert.equal(data.length,7);
 fs.mkdirSync('assets/plates',{recursive:true});
 for(const record of data){
   assert(/^[a-z]+$/.test(record.kind));assert.equal(record.images.length,5);
   record.images=record.images.map((src,i)=>{
     assert(src.startsWith('data:image/webp;base64,'));
     const file='assets/plates/'+record.kind+'-'+i+'.webp';
     const bytes=Buffer.from(src.split(',')[1],'base64');
     assert.equal(bytes.toString('ascii',8,12),'WEBP');fs.writeFileSync(file,bytes);
     return file;
   });
   // A short preview is visible while the selected full-size plates arrive.
   record.previews=await Promise.all(record.images.map(async source=>{
     const sample=await sharp(source).resize({width:144}).webp({quality:69,effort:5}).toBuffer();
     return 'data:image/webp;base64,'+sample.toString('base64');
   }));
 }
 const html=chrome(read('tools/atlas.html'))
  .replace('/*PLATES*/[]',()=>JSON.stringify(data))
  .replace('<div class="brand">','<a href="showcase.html" class="brand" title="返回浮游屿作品页">')
  .replace('</b></div>\n</div>\n<nav','</b></div>\n</a>\n<nav')
  .replace("p.images[(p.kind===","p.previews[(p.kind===")
  .replace(`src="'+p.images[i]+'"`,`src="'+p.previews[i]+'" data-full="'+p.images[i]+'" decoding="async"`)
  .replace('function show(){',`async function detail(img){
 const file=img.dataset.full;
 if(!file||img.getAttribute('src')===file)return;
 await img.decode().catch(()=>{});
 if(img.getAttribute('src')!==file)img.src=file;
}
function show(){`)
  .replace(' document.title=plates[page]'," book.children[page].querySelectorAll('img').forEach(detail);\n document.title=plates[page]")
  .replace('<footer><span class="legend">','<footer><a id="follow" href="./">进入海晶球 →</a><span class="legend">')
  .replace('document.title=plates[page]',"$('#follow').href='./#'+plates[page].kind;$('#follow').textContent='跟随'+plates[page].name+' →';\n document.title=plates[page]")
  .replace('</style>','#follow{font-weight:600;color:var(--accent)}@media(max-width:680px){.legend{display:none}}\n</style>')
  .replace("$('#print').onclick=()=>window.print();",`$('#print').onclick=async()=>{
 const btn=$('#print');btn.disabled=true;
 try{
  await Promise.all(Array.from(book.querySelectorAll('img'),img=>{return detail(img).then(()=>img.decode())}));
  window.print();
 }catch{btn.textContent='图片加载失败，请重试'}
 finally{btn.disabled=false}
};`);
 assert(html.includes('</a>\n<nav')&&html.includes('data-full=')&&html.includes('forEach(detail)')&&html.includes('p.previews['));
 fs.writeFileSync('atlas.html',html);
 console.log('atlas.html',data.length*5,'plates');
}
module.exports={showcase,atlas};
if(require.main===module){process.chdir(path.resolve(__dirname,'..'));atlas().catch(e=>{console.error(e.message);process.exitCode=1})}
