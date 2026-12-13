import * as THREE from './vendor/three.module.js';
import {createAnimal} from './animals.js';

import {fitBody,followSkin,resolveContacts,avoidParts,steerBranch} from './contacts.js';
import {createOcto} from './octo.js';
import {createBerry} from './berry.js';
export const visitors={berry:['莓莓','圣诞小章鱼','送礼','她把小礼物藏在卷起的腕尖上。轻点她，看看哪只手会把礼物举得最高。','雪港的沙洲','小虾、贝类']};
export const species={
 shark:['洄星','鲸鲨','缓游','深蓝色的背和乳白色的肚皮沿着一道弧形缝线相接。它摆动尾鳍缓慢巡游，转弯时两侧的胸鳍会一高一低。鲸鲨靠过滤海水中的小生物进食。','近海与外海表层','浮游生物、小鱼'],
 turtle:['青团','绿海龟','划水','前鳍肢像一对长桨，划动几次就能滑行一段距离。留意它靠近水面时的姿势，海龟用肺呼吸，需要浮上来换气。','近岸浅海','海草、藻类'],
 ray:['风筝','蝠鲼','滑翔','宽阔的胸鳍从身体两侧展开，波浪一样的动作从鳍根传到翼尖。它迎着水流张口，把细小的浮游生物滤出来。','开阔水域','浮游生物'],
 clown:['蜜柑','小丑鱼','巡视','常在海葵附近来回穿梭，游出一小段又折返。其他鱼游近时，它会退回熟悉的礁石间。','海葵附近','小型甲壳类、藻类'],
 tang:['柠黄','黄高鳍刺尾鱼','觅食','喜欢沿着礁石寻找藻类。扁扁的身体便于在狭窄的珊瑚间转弯，游动时也会跟着同伴改变方向。','浅水珊瑚礁','附着藻类'],
 octo:['桃桃','章鱼','探索','八条腕足可以各自弯曲，用吸盘探索沙地和石缝。它喜欢躲在礁石旁，在沙地上方慢慢挪动。','海底礁石','螃蟹、贝类'],
 jelly:['云朵','水母','漂游','收缩伞部，将水向下推出，身体就会向上漂一点。舒张时，细长的触手随水流慢慢散开。','随流漂浮','浮游生物']
};
const {sin,cos,hypot,atan2,PI,min,max,exp}=Math;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;
export const deltaAngle=a=>atan2(sin(a),cos(a));

function fabric(m){
 m.roughness=.96;m.metalness=0;
 m.customProgramCacheKey=()=> 'pelagia-rest-nap-3';
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float finish; varying float hem; varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;hem=finish;');
  shader.fragmentShader=`
   varying vec3 rest;
   varying float hem;
   float floss(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
   }
   float yarn(vec3 p){
     vec3 q=floor(p),x=fract(p);x=x*x*(3.-2.*x);
     return mix(mix(mix(floss(q),floss(q+vec3(1.,0.,0.)),x.x),
                    mix(floss(q+vec3(0.,1.,0.)),floss(q+vec3(1.,1.,0.)),x.x),x.y),
                mix(mix(floss(q+vec3(0.,0.,1.)),floss(q+vec3(1.,0.,1.)),x.x),
                    mix(floss(q+vec3(0.,1.,1.)),floss(q+vec3(1.,1.,1.)),x.x),x.y),x.z);
   }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 comb=rest*vec3(173.,513.,476.);
   comb.y+=sin(comb.x*.52+comb.z*.092)*1.17;
   comb.z+=1.62*cos(.37*comb.x+.071*comb.y);
   float visible=1.-smoothstep(1.3,6.,length(fwidth(comb)));
   float grain=yarn(comb*.274)*.71+yarn(comb)*.29;
   float pile=mix(.5,.63*grain+.37*floss(floor(comb*1.37)),visible);
   float plush=1.-smoothstep(.29,.63,hem);
   float yarnRelief=sin(1480.*(rest.y+.035*sin(12.*rest.z)));
   diffuseColor.rgb*=1.+(pile-.5)*.884*plush+.094*yarnRelief*visible*(1.-plush);
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec3 threadSlope=vec3(dFdx(grain),dFdy(grain),0.);
     normal=normalize(normal+threadSlope*(.2+.35*plush)*visible);
   `).replace('#include <opaque_fragment>',`
    float rimF=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.07);
    outgoingLight+=plush*(.59+.93*pile)*rimF*(.196*sqrt(diffuseColor.rgb)+.057);
    #include <opaque_fragment>
   `);
 };
}
export function school(scene,reef,christmas=false){
 const animals=[];
 function add(kind,size,x,y,z,heading,speed,home=0){
  const seed=animals.length+1, model=kind==='octo'?createOcto(seed):kind==='berry'?createBerry():createAnimal(kind,seed);
  const pivot=model.group; pivot.scale.setScalar(size);
  const pos=pivot.position.set(x,y,z);
  const r=size*({shark:.255,turtle:.315,ray:.28,clown:.34,tang:.37,jelly:.31,octo:.347,berry:.328}[kind]);
  let body={kind,size,seed,pivot,pos,heading,home,speed,r,base:pos.clone(),start:pos.clone(),vel:V(cos(heading)*speed,0,sin(heading)*speed),model,turn:0,beat:seed*1.72};
  pivot.traverse(o=>{if(o.isMesh){
    if(o.isSkinnedMesh)o.boundingSphere=new THREE.Sphere(V(0,0,0),kind==='berry'?1.15:kind==='octo'?.984:.776);
    o.userData.body=body;if(kind!=='jelly')fabric(o.material)}});
  fitBody(body);animals.push(body);scene.add(pivot);return body;
 }
 add('shark',2.97,-1.27,.74,1.04,.07,.52);
 add('turtle',1.57,2.1,.09,1.87,2.71,.39);
 add('ray',1.93,christmas?-.56:-.33,-.52,christmas?.561:.38,-2.61,.48);
 add('jelly',1.12,-3.02,-.31,1.55,0,.12);
 add('jelly',.76,3.04,.91,-.77,0,.13);
 add('jelly',.64,-2.68,.22,.05,0,.12);
 add('clown',.65,-1.41,-1.29,2.67,.17,.42);
 add('clown',.46,-1.94,-1.78,2.12,-.38,.43);
 add('clown',.59,1.42,-1.45,1.79,3.12,.39);
 add('clown',.44,1.9,-1.12,.59,2.62,.45);
 add('clown',.43,.31,.5,-2.42,2.85,.44);
 add('tang',.61,2.82,-.79,1.58,2.72,.47);
 add('tang',.52,3.45,-.35,1.06,2.84,.49);
 add('tang',.45,2.52,-.65,.44,2.69,.45);
 add('tang',.52,-2.93,.45,-1.68,.09,.46,1);
 add('tang',.41,-3.45,.32,-1.07,.08,.51,1);
 const peach=add('octo',1.15,christmas?.735:-.105,-2.524,christmas?2.12:1.883,1.29,.144);
 const residents=animals.slice();
 let berry;
 function invite(){
   if(!berry){
     berry=add('berry',1.22,christmas?-.783:-1.33,-2.633,2.07,1.39,.097);
     berry.pivot.visible=christmas;
   }
   return berry
 }
 if(christmas)invite();
 function faceFriends(dressed,t){
   if(berry&&dressed>.006){
     const yaw=1.486+(.134*sin(.61*t)+.067*cos(.29*t))*(1.-.826*(berry.presentation||0));
     berry.pivot.rotation.set(0,-yaw,0);
   }
   const view=1.36+(.56*sin(.64*t)+.26*sin(.34*t))*(1.-.83*dressed*(peach.presentation||0));
   peach.pivot.rotation.set(.027*sin(t*.54),-view,.024*sin(t*.79),'YZX');
 }
 function poseFriends(dressed,pausedAt){
   if(pausedAt!==undefined)faceFriends(dressed,pausedAt);
   peach.model.animate(peach.beat,1,peach.turn,reef.bed,dressed*(.66+.134*(peach.presentation||0)+.193*(peach.offering||0)));
   if(berry&&dressed>.006)berry.model.animate(berry.beat,1,berry.turn,reef.bed,berry.offering||0);
 }
 const tmp=V(),ahead=V(),desired=V();
 const scenery=reef.obstacles.map(b=>({pos:V(b.x,b.y,b.z),r:b.r}));
 const seasonal=[], obstacles=scenery.slice();
 // An overlapping chain follows the taper of the branches.
 for(let k=0;k<8;k++){
   const y=-2.34+k*.66;
   const s={pos:V(1.24-.074*sin(y*1.52),y,-1.24+.076*cos(y*2.2)),r:0,full:.404+.266*(3.43-y)};
   seasonal.push(s);obstacles.push(s)
 }
 function step(dt,t,world){
  const dressed=world.noel||0;
  if(dressed>.006&&!berry)invite();
  const active=dressed>.006?animals:residents;
  if(berry){
    berry.pivot.visible=dressed>.006;
    if(!berry.pivot.visible)berry.pos.set(-1.33,-2.601,2.07);
  }
  const obs=dressed>.025?obstacles:scenery;
  for(const s of seasonal)s.r=dressed*s.full;
  for(const a of active){
   const {pos:p,base:b,size,seed,kind,r,vel}=a;
   a.start.copy(p);
   const f=t+seed,l=hypot(p.x,p.z)||.1;
   let y=b.y,spd=a.speed,turn=1.36;
   const dir=a.home?-1:1;
   switch(kind){
    case 'shark':
     y=.59+.42*sin(t*.4)+.09*sin(t*1.15);
     desired.set(p.z+.48,-.1,-p.x+.12).normalize().addScaledVector(tmp.set(p.x/l,0,p.z/l),clamp((2.29-l)*.7,-.99,.76));
     turn=.92;break;
    case 'turtle':
     y=.13+.33*sin(.5*t)+.96*Math.pow(.5+.5*sin(.238*t-.3),5);
     desired.set(-p.z-.2,0,p.x).normalize().addScaledVector(tmp.set(p.x/l,0,p.z/l),clamp((2.47-l)*.77,-1,.59));
     spd*=.88+.23*sin(2.08*a.beat);turn=.85;break;
    case 'ray':
     y=-.54+.53*sin(.56*t-.36);
     desired.set(-cos(t*.255),0,-sin(f*.54)*.98).addScaledVector(p,-.13);turn=1.05;break;
    case 'jelly':
     y=b.y*.62+.14+sin(f*.36)*.68+.13*sin(f*.89);
     desired.set(.48*sin(f*.35)+(b.x-p.x),0,.46*cos(f*.6)+(b.z-p.z));break;
    case 'clown':
     y=b.y+.32*sin(1.3*f);
     desired.set(b.x+.68*sin(t*.84+seed)-p.x,0,b.z+.49*cos(t*.81+seed)-p.z);
     turn=3.72;spd*=(.86+.42*sin(t*2.35+seed))*(1.-world.dark*.39);break;
    case 'tang':
     y=b.y+.3*sin(f*.77)-.16*world.dark;
     desired.set(dir*p.z+.32*cos(f),0,-dir*p.x+.38*sin(f*.5)).normalize().addScaledVector(tmp.set(p.x/l,0,p.z/l),clamp((2.72-l)*.95,-1,.75));
     turn=2.49;spd*=1.-world.dark*.37;break;
    case 'berry':
     y=reef.bed(p.x,p.z)+size*.337+.019*sin(.73*t)+.034*(a.offering||0);
     desired.set(-.801+.109*sin(t*.386)-p.x,0,2.061+.128*cos(t*.447)-p.z);
     turn=1.23;break;
    case 'octo':
     y=reef.bed(p.x,p.z)+size*.322+.023*sin(.7*t)+.183*Math.pow(.5+.5*cos(.61*t),4.);
     desired.set(-.167+.901*dressed+.164*sin(.461*t)-p.x,.0,1.931+.206*dressed+.302*cos(.31*t)-p.z);turn=1.32;break;
   }
   // The long whale shark uses the open diagonal lane in front of the tree.
   // An elliptic flow field leaves it free to react to wakes and other animals.
   if(dressed>.01&&kind==='shark'){
     const c=Math.SQRT1_2,dx=(p.x+p.z)*c-.78,dz=(p.z-p.x)*c-1.51;
     const major=1.76,minor=1.02,u=dx/major,v=dz/minor;
     const radial=clamp((1.-hypot(u,v))*1.95,-1.86,1.);
     const launch=1-THREE.MathUtils.smoothstep(hypot(u,v),.23,.94);
     const ax=(v+radial*u)*major+launch*2.85,az=(-u+radial*v)*minor+launch*.91;
     desired.lerp(tmp.set((ax-az)*c,0,(ax+az)*c).normalize(),dressed);
     turn+=dressed*.26;
   }
   // Follow the taper in opposite directions instead of accumulating
   // eight opposing forces from the overlapping collision spheres.
   if(dressed>.01&&(kind==='turtle'||kind==='ray')){
     const x=p.x-1.24,z=p.z+1.24;
     const d=hypot(x,z);
     const push=clamp((2.68-d)*1.57,0,1);
     const outward=clamp((2.01-d)*1.6,-.49,.65);
     const side=kind==='turtle'?1:-1;
     desired.lerp(tmp.set(-z*side+x*outward,0,x*side+z*outward).normalize(),push*dressed);
   }
   if(a.alert>.002){
     const stress=a.alert*(kind==='jelly'?.41:kind==='shark'?.36:1);
     desired.addScaledVector(tmp.subVectors(p,a.source).normalize(),2.42*stress);
     spd*=1+.83*stress;y-=.19*stress;
     a.alert*=exp(-dt*1.38);
   }
   desired.y=0;desired.normalize();
   desired.y=(y-p.y)*1.33;
   ahead.copy(p).addScaledVector(vel,.68+size*.22);
   if(kind!=='octo'&&kind!=='berry'&&ahead.y-r<1.08){
     steerBranch(a,ahead,desired,reef.bed);
     const above=reef.bed.ceiling(ahead.x,ahead.z)+r+.193-ahead.y;
     if(above>0)desired.y+=min(.829,above*2.11);
   }
   const maxR=4.83-size*.48,dist=ahead.length();
   if(dist>maxR-.48)desired.addScaledVector(ahead,-(dist-maxR+.48)*2.1/dist);
   for(const rock of obs){
    if(rock.full&&(kind==='shark'||kind==='turtle'||kind==='ray'))continue;
    const d=tmp.subVectors(ahead,rock.pos).length(),safe=rock.r+r+.39;
    if(d<safe)desired.addScaledVector(tmp,(safe-d)*3.2/max(.001,d));
   }
   for(const o of active){
    if(o===a)continue;
    const d=tmp.subVectors(ahead,o.pos).length(),safe=r+o.r+.21;
    avoidParts(a,o,ahead,desired);
    if(d>=safe&&kind==='tang'&&o.kind===kind&&d<1.6){
     desired.addScaledVector(o.vel,.62).addScaledVector(tmp,-.2);
    }
   }
   if(kind==='berry'){
     desired.x-=6.36*(p.x+.79);desired.z-=5.87*(p.z-2.061);
     spd*=.52+.44*sin(t*.59)**2;
   }
   if(kind==='octo'){
     desired.x-=6.4*(p.x+.133-.888*dressed);desired.z-=3.62*(p.z-1.932-.184*dressed);
     spd*=.65+.35*sin(t*1.027)**2;
     // Survey the channel before extending the outer arms into the rock.
     const gap=min(.064+.85*dressed-p.x,.32+p.x-.86*dressed,2.33+.11*dressed-p.z,p.z-1.51-.38*dressed);
     spd*=.4+.6*THREE.MathUtils.smoothstep(gap,.0,.103);
   }
   const diff=deltaAngle(atan2(desired.z,desired.x)-a.heading);
   const dy=kind==='octo'||kind==='berry'?clamp(desired.y,-.186,.243):clamp(desired.y*max(spd,.29),-spd*.58,spd*.58);
   const angular=clamp(diff*2.6,-turn,turn);
   a.heading+=angular*dt;
   a.turn+=(angular-a.turn)*(1.-exp(-4*dt));
   vel.x=cos(a.heading)*spd;vel.z=sin(a.heading)*spd;
   vel.y+=(dy-vel.y)*(1.-exp(-dt*3.1));
   if(kind==='jelly')vel.y=.55*(y-p.y)+.109*(sin(2.7*a.beat+seed)+.12);
   p.addScaledVector(vel,dt);
   a.beat+=dt*(1.-world.dark*.15+world.rain*.055);
  }
  faceFriends(dressed,t);
  for(const a of active){
   const {pivot,vel,kind,heading,turn}=a;
   if(kind!=='octo'&&kind!=='berry'){
     const pitch=clamp(Math.atan2(vel.y,hypot(vel.x,vel.z)),kind==='shark'?-.214:-.34,.34);
     pivot.rotation.set(kind==='jelly'?.105*sin(t*.77+a.seed):turn*.131,-heading,kind==='jelly'?.09*cos(t*.67+a.seed):pitch,'YZX');
     a.model.animate(a.beat,clamp(vel.length()/a.speed+.15*Math.abs(turn),.5,1.65),turn);
   }
   followSkin(a,dt);
   if(dressed&&kind==='shark')a.top=max(a.top,a.size*(.3+dressed*.028));
  }
  resolveContacts(active,obs,reef.bed,dt,dressed);
  poseFriends(dressed);
 }
 return {animals,step,seasonal,invite,poseFriends,residents};
}
