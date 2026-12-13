const {chromium}=require('playwright'),fs=require('fs'),sharp=require('sharp'),path=require('node:path');
const three=path.resolve(__dirname,'../../vendor/three.module.js');
const src=fs.readFileSync(three,'utf8');
const [name='deer',cmd='review',num='64']=process.argv.slice(2);
(async()=>{const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling'],headless:true});
try {
const p=await b.newPage({offline:true});p.on('pageerror',e=>console.log(e.message,e.stack));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,500))});
await p.setContent('<body style="background:#122d49"></body>');await p.addScriptTag({type:'module',content:src.slice(0,src.lastIndexOf('export {'))+';window.THREE={WebGLRenderer,MeshStandardMaterial,Mesh,Scene,OrthographicCamera,Vector3,Group,SphereGeometry,BoxGeometry,CatmullRomCurve3,TubeGeometry,CylinderGeometry,ExtrudeGeometry,Shape,TorusGeometry,HemisphereLight,DirectionalLight,DoubleSide};'});
await p.waitForFunction(()=>window.THREE,null,{timeout:5000});
await p.addScriptTag({path:path.join(__dirname,'models.js')});
if(cmd!=='atlas')fs.mkdirSync('tests',{recursive:true});
const save=cmd==='atlas',side=save?(name==='deer'?192:240):420,N=save?Number(num):6,cols=save?8:3,rows=Math.ceil(N/cols);
await p.evaluate(([a,d])=>mount(a,d),[name,side*2]);const entries=[];let pad=999;
for(let i=0;i<N;i++){
 let data=Buffer.from(await p.evaluate(f=>render(f),i/N),'base64');
 const {data:rgba,info}=await sharp(data).resize(side).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 for(let j=3;j<rgba.length;j+=4)if(rgba[j]>22){const x=(j>>2)%side,y=(j>>2)/side|0;pad=Math.min(pad,x,y,side-1-x,side-1-y)}
 const input=await sharp(rgba,{raw:info}).png().toBuffer();entries.push({input,top:Math.floor(i/cols)*side,left:(i%cols)*side});
}
let result=sharp({create:{width:cols*side,height:rows*side,channels:4,background:save?'#00000000':'#173458'}}).composite(entries);
if(save)await result.webp({quality:96,alphaQuality:100,smartSubsample:true,effort:5}).toFile(path.resolve(__dirname,'../../assets/noel',name+'.webp'));else await result.png().toFile('tests/'+name+'.png');
console.log(name,cmd,N,side,'margin',pad);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
