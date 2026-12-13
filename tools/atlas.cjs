// Pack the Cycles turnarounds and WebGL portraits into a self-contained book.
// node tools/atlas.cjs <Blender PNG directory> <WebGL stills prefix>
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const [renders='blender/renders',frames='blender/renders/env',dest='Pelagia-Atlas.html']=process.argv.slice(2);
const guide=[
 ['shark','洄星','鲸鲨','Whale shark','1b3b59 265d75 4d92a0 e4debd f4efdf',
  '深蓝色从背脊向两侧渐渐变浅，顺着胸鳍延伸到鳍尖。宽吻下的白绒向内卷起，露出粉色内衬和两排圆尖的小布牙。',
  '用乳白色短绒拼出圆腹。上排 17 颗、下排 15 颗小牙沿着嘴角弯过去，牙面上的白绒只留了脸颊的四分之一长。',
  '头部稳稳朝前，越靠近尾尖，摆幅越大。转向时，两侧胸鳍会一高一低。'],
 ['turtle','青团','绿海龟','Green sea turtle','355732 648041 91ab5b c0cc87 ead9ac',
  '圆拱形的背甲压低了前缘，头从壳的前侧探出来。前鳍肢宽而长，后鳍肢短，方便调整方向。',
  '深浅不一的苔绿色绒布围成一块块鼓起的甲片，边缘包一圈淡色滚边，再用浅线缝合。',
  '向下划水时，力从肩部传到鳍尖。划过一段后放慢动作，向较亮的上层水域滑行。'],
 ['ray','风筝','蝠鲼','Manta ray','1a2945 365679 587e9d badfe6 f4ebd9',
  '两侧胸鳍舒展开，翼尖略微上卷。短小的头鳍从嘴角向前伸，细尾拖在身后。',
  '深蓝绒面拼接两道浅色肩斑。沿翼缘缝入一排亮线，尾侧散落着大小不同的浅蓝斑点。',
  '胸鳍从翼根到翼尖逐节弯曲，左右两边一起抬起和落下，长尾稍晚才跟上。'],
 ['clown','蜜柑','小丑鱼','Clownfish','311d1d bd4722 f57927 fdb14a fdf0d7',
  '短圆的身体收在扇形尾鳍前。略微鼓起的脸颊和上扬的嘴角，从正面也能看清。',
  '橘色绒面上嵌入三条奶白色宽带。深色包边旁留出细密的浅线，眼睛顺着脸颊的弧度绣上去。',
  '小幅摆尾，短距离加速后折返。在礁石和海葵附近，偶尔会和同伴交错而过。'],
 ['tang','柠黄','黄高鳍刺尾鱼','Yellow tang','ba7211 efa61a ffce3d f4d975 f6e9ad',
  '身体从侧面看接近一枚圆叶，从上方看却很薄。细长的吻部配上高背鳍，远看也容易辨认。',
  '从背部的金黄逐渐过渡到浅色腹部。尾柄上缝有一块窄白斑，旁边点着三颗浅色小圆斑。',
  '沿着礁石的外缘绕行。遇到同伴时会调整朝向，和它们并行一小段。'],
 ['octo','桃桃','章鱼','Octopus','883722 b7522e df743c f6a763 ffe3b7',
  '饱满的头部略向前倾，八条腕足从下方铺开。每条腕足的长度、伸展方向和卷曲程度都略有差别。',
  '四片橘色面料在头顶会合。翻开的腕足露出米色内衬，沿两侧排布着共 176 枚小吸盘。',
  '先探出腕尖，再慢慢抬起相邻的几节。遇到海星或凸起的贝壳，腕足会顺着表面弯起来。'],
 ['jelly','云朵','水母','Jellyfish','713e73 b470a8 d99ed1 ebc8e6 f9eefd',
  '半透明的伞部沿下缘起伏。六条宽褶从中央垂下，外侧环绕着长短不一的细触手。',
  '以薄纱的透光感取代厚绒。十六条浅色伞脉沿弧面展开，花瓣状的内层结构能从外面看到。',
  '伞部有节奏地收缩、舒展，触手跟随水流摆动。入夜后，淡紫色的伞部更显眼。']
];
(async()=>{
 const records=[];
 for(const [kind,name,label,en,swatches,silhouette,texture,motion] of guide){
   const files=['main','side','front','back'].map(v=>path.join(renders,'Atlas-'+kind+'-'+v+'.png'));
   files.push(frames+'-'+kind+'.jpg');
   const images=[];
   for(const [i,f] of files.entries()){
     const bytes=await sharp(f).webp({quality:i===0?92:89,effort:5,alphaQuality:91,smartSubsample:true}).toBuffer();
     images.push('data:image/webp;base64,'+bytes.toString('base64'));
   }
   records.push({kind,name,label,en,swatches:swatches.split(' '),silhouette,texture,motion,images});
 }
 const output=fs.readFileSync(path.join(__dirname,'atlas.html'),'utf8').replace('/*PLATES*/[]',()=>JSON.stringify(records));
 fs.writeFileSync(dest,output);
 console.log(dest,records.length,'residents,',records.length*5,'views,',Math.round(Buffer.byteLength(output)/1024),'KiB');
})().catch(e=>{console.error(e);process.exitCode=1})
