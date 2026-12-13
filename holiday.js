import * as THREE from './vendor/three.module.js';
import {Batch,V,PI,TAU,sin,cos,pow,max,min,sqrt,lerp,abs,pigment,random,path} from './snow-geometry.js';
import {lampCount,starCenter,treeLights} from './garland.js';
import {ribbon} from './ribbon.js';
import {harbour} from './sleigh.js';

const cx=1.24,cz=-1.24,crown=3.43,base=-2.46;
const radius=y=>.211+.278*(crown-y);
const spine=y=>V(cx-.074*sin(y*1.52),y,cz+.076*cos(y*2.2));
const branchPoint=(y,a,r)=>spine(y).add(V(cos(a)*r,0,sin(a)*r));
const onSurface=(p,y=0)=>V(p.x,p.y+y,p.z);
const linear=(a,b,t)=>a.clone().lerp(b,t);
function starfish(batch){
 const tips=[];
 const star=(size,phi,z)=>V(sin(phi)*size,cos(phi)*size-.05*sin(phi)*size,z).add(starCenter);
 const face=(u,v,sign)=>{
   let a=v*TAU,k=.5+.5*cos(a*5),h=.211+.33*pow(k,2.34);
   const r=max(.0005,h*u);
   const p=star(r,a,sign*(.061+.103*(1-u*u))*sqrt(max(.0,1.-u**8)));
   return [p,pigment(0xe36c06,0xfa9315,.53*(1-u)+.28*k),1,.65+.32*u]
 };
 for(const sign of [1,-1])batch.patch(14,150,(u,v)=>face(u,v,sign));
 for(let i=0;i<5;i++){
   for(let j=1;j<=7;j++){
     const a=i*TAU/5,r=.067*j,t=r/.541;
     const p=star(r,a,(.061+.103*(1.-t*t))*sqrt(1-t**8));
     batch.bead(p,.025-j*.00083,0xffcc87,3.9,6);
     if(j===7)tips.push(p);
   }
 }
 const tip=star(0,0,.19);
 batch.bead(tip,.048,0xffd276,4.57);
 return tips
}
function growTree(u){
 const group=new THREE.Group(),reef=new Batch(),glitter=new Batch(),bulbs=[],rng=random(184738);
 group.name='星光鹿角珊瑚';
 const roll=(a,b)=>lerp(a,b,rng());
 const wood=(curve,r,colour,sections=8,sides=8)=>{
   const q=path(curve);
   reef.branch(q,x=>r*(1.-.63*x+.038*cos(21*x)),colour,sections,sides,.03,1);
   reef.bead(curve.at(-1),r*.403,typeof colour==='function'?colour(1):colour,.064,5)
 };
 wood(Array.from({length:18},(_,i)=>spine(lerp(-2.99,3.56,i/17))),.232,v=>pigment(0x224038,0x386c42,v),49,14);
 // Each crown has staghorn forks, conical buds and its own azimuth.
 for(let level=0;level<10;level++){
  const y=-2.39+level*.552,n=level<6?10:8,reach=radius(y);
  for(let j=0;j<n;j++){
   const a=TAU*(j+roll(-.175,.175))/n+.62*level+.44;
   const A=spine(y+roll(-.07,.07)),r=reach*roll(.791,1.042);
   const B=branchPoint(y+roll(.09,.23),a+.068,.51*r);
   const C=branchPoint(y+.373+roll(-.048,.062),a,r*.827);
   const D=branchPoint(y+.637+roll(-.12,.116),a+roll(-.068,.068),r*.901);
   const R=roll(.081,.124)*(1.-level*.038);
   const tint=pigment(0x075348,0x44783a,rng());
   const c=u=>pigment(tint,0x91bb68,u**3*.63);
   wood([A,B,C,D],R,c);
   for(let k=0;k<4;k++){
     const side=k%2===0?-1:1,at=roll(.13,.74);
     const start=linear(B,C,at),D1=sin(a)*side,D2=-cos(a)*side;
     const vr=V(D1,0,D2).multiplyScalar(roll(.095,.316)).add(V(.098*cos(a),.086,.095*sin(a)));
     const elbow=start.clone().add(vr);
     const end=elbow.clone().add(V(roll(-.12,.12),roll(.119,.308),roll(-.136,.124)));
     wood([start,elbow,end],R*.683,c,5,6);
     if(k%2===0){
       const sep=linear(start,elbow,.74),bud=elbow.clone().add(V(-D1*.107,.154,-D2*.11));
       wood([sep,bud],R*.449,c,3,5);
     }
     if(end.y>2.13)reef.ell(end,.072,.042,.072,0xfff6e5,roll(-.38,.31),6,9,.238);
   }
   if(D.y>2.07){
     reef.ell(D,.093,.045,.091,0xfff4e4,0,6,10,.24);
     for(let k=0;k<5;k++)reef.ell(onSurface(linear(B,C,k/5),R*.65),.088,.047,.076,0xd9eef9,0,5,7,.23)
   }
   if(rng()<.51){
     for(let k=0;k<3;k++)glitter.bead(C.clone().add(V(.064*cos(a+k*1.9),.01+k*.043,.073*sin(a+k*1.9))),roll(.048,.071),k===0?0xff142b:0xb50720,.321);
   }
  }
 }
 // A continuous wire is supported by the tips at intervals.
 const pearl=f=>{
   const y=lerp(-1.881,3.175,f);
   const a=4.769-f*TAU*4.64;
   return branchPoint(y+.053*cos(a*2.11),a,radius(y)*1.051+.117+.024*cos(a*4.0))
 };
 const strand=path(Array.from({length:119},(_,i)=>pearl(i/118)));
 glitter.branch(strand,.014,0xe1a346,297,6,.53);
 strand.arcLengthDivisions=437;
 for(let i=0;i<lampCount;i++){
   const p=strand.getPointAt(i/(lampCount-1)),large=i%3===0,start=glitter.tags.length;
   glitter.bead(p,large?.055:.032,large?0xffcd72:0xffc466,large?2.67:1.14,large?7:5);
   bulbs.push([p,large?.698:.435,large?1.295:.875,start])
 }
 wood([spine(3.14),spine(3.38),V(cx-.025,3.72,cz)],.103,0x437544,7,9);
 const starStart=glitter.tags.length,tips=starfish(glitter);
 const stems=reef.mesh('鹿角珊瑚树','coral');
 const gems=glitter.mesh('海星与珠光','pearl',.38);
 gems.castShadow=false;
 group.add(stems,gems,treeLights(u,gems,bulbs,starStart,tips));
 return group
}

function knitCap(){
 const hat=new Batch(),r=random(15);
 const knit=path([[0,-.008,0],[-.015,.064,.001],[-.047,.107,.005],[-.102,.118,.016],[-.156,.088,.042],[-.188,.064,.071]]);
 const wool=pigment(0xfffceb,0xffead1,.41);
 hat.branch(knit,u=>.106*(1.-.89*u)**1.08*(1.+.042*sin(u*38)),u=>pigment(0x8b0018,0xf20b27,.38+.36*sin(u*4)),48,56,.14,.8);
 for(let i=0;i<38;i++){
   const a=TAU*i/38;
   const x=.103*cos(a),z=.104*sin(a),y=.001-.011*cos(a)-.02*sin(a)**2;
   hat.ell(V(x,y,z),.019,.024,.018,wool,sin(a)*.21,9,11,.124);
   for(let j=0;j<6;j++){
     const k=TAU*r(),frac=r();
     const p=V(x+.017*cos(k),y+.018*sin(k),z+.023*(frac-.5));
     hat.bead(p,.006+r()*.005,pigment(0xfff9ea,0xf6ceac,r()*.36),.14,4);
   }
 }
 const pom=knit.getPoint(1);pom.y-=.014;
 hat.bead(pom,.039,wool,.13,12);
 for(let i=0;i<104;i++){
   const a=i*2.399963,h=i/52-1,k=sqrt(1-h*h),rr=.035+r()*.006;
   hat.bead(pom.clone().add(V(k*cos(a),h,k*sin(a)).multiplyScalar(rr)),.006+.008*r(),wool,.147,5)
 }
 const mesh=hat.mesh('洄星的手织圣诞帽','knit',.963);
 mesh.position.set(.207,.148,0);mesh.rotation.z=-.021;
 return mesh
}
function seashell(){
 const shell=new Batch(),chalk=0xffe5b3,red=0xd3031d;
 // A fluted fan with a raised porcelain hinge, two sides and a tied bow.
 for(const side of [-1,1]){
   const fan=(r,a)=>{
     const u=(a-.5)*2.38,d=r*(.298+.006*cos(22*PI*a));
     const k=sin(PI*r)**.61;
     return V(d*sin(u)*.746,d*cos(u)+.018,side*(.011+k*(.049+.01*cos(22*PI*a))*(1.-.34*sin(u)**2)))
   };
   shell.patch(26,100,(r,a)=>{
     const frost=cos(a*PI*22);
     return [fan(r,a),pigment(0xdb8146,chalk,.42+.3*r+.21*frost),.86+.1*frost,.268]
   },false);
   for(let j=0;j<=11;j++)shell.branch(Array.from({length:7},(_,k)=>fan(.938*k/6+.06,j/11)),.0037,chalk,9,5,.36)
 }
 shell.ell(V(0,.028,0),.07,.036,.028,0xffb277,0,7,17,.12);
 const bow=V(0,.139,.079);
 shell.branch([[-.173,.135,0],[-.107,.137,.047],[0,.14,.073],[.108,.138,.049],[.173,.135,0]],.0117,red,24,7,.187);
 shell.branch([[0,.01,.012],[0,.146,.079],[0,.278,.047],[0,.309,0],[0,.274,-.051],[0,.146,-.071],[0,.01,-.02]],.011,red,36,7,.191);
 for(let s of [1,-1]){
    shell.branch([bow,V(.066*s,.211,.085),V(.118*s,.199,.082),V(.106*s,.161,.089),V(.064*s,.15,.093),bow],.011,red,24,7,.3);
    shell.branch([bow,V(.051*s,.107,.091),V(.08*s,.065,.069),V(.107*s,.063,.064)],.011,red,14,6,.19)
 }
 shell.bead(bow,.024,0xce0a1b,.21);
 const gift=shell.mesh('桃桃的圣诞贝壳','porcelain',.416);gift.castShadow=false;
 return gift
}

// Mount holiday props after portraits and precomputed skin channels are ready.
export function solstice({animals,scene,sea,renderer,cam,invalidate,reduced}){
 const u=sea.optics.uniforms;
 const sky=harbour(u,invalidate),shark=animals.find(a=>a.kind==='shark'),octo=animals.find(a=>a.kind==='octo');
 let decor,tree,hat,gift,rung=-60,ring,calltime=-500;
 // Keep the short celebration independent from animal time, including when
 // the viewer has paused the tank. A second tap never adds another emitter.
 const screen=V(),light=u.treeLight.value;
 const duration=reduced?1.82:4.84;
 let age=-1;
 function lightStar(){
   if(!tree||(age>=0&&age<.48))return;
   age=0;invalidate()
 }
 function stopLights(){age=-1;light.y=-10;light.z=0}
 function advance(dt){
   if(age<0)return;
   age+=dt;
   if(age>=duration)stopLights()
 }
 function starHit(x,y,touch=false){
   if(!tree?.visible||u.noel.value<.36)return false;
   screen.copy(starCenter).applyMatrix4(cam.matrixWorldInverse);
   const depth=-screen.z;
   if(depth<=max(u.treeClip.value+.32,u.cutDistance.value+.14))return false;
   screen.applyMatrix4(cam.projectionMatrix);
   if(abs(screen.x)>1.||abs(screen.y)>1.||abs(screen.z)>1.)return false;
   const pixels=.5*innerHeight*cam.projectionMatrix.elements[5]/depth;
   const reach=max(touch?24:15,.574*pixels+(touch?7:3));
   const dx=x-(screen.x+1)*innerWidth*.5,dy=y-(1-screen.y)*innerHeight*.5;
   return dx*dx+dy*dy<=reach*reach
 }
 function install(t){
   sky.start();sky.reset(t);
   if(tree)return;
   decor=ribbon(renderer,cam,u);
   tree=growTree(u);
   for(const piece of tree.children)piece.userData.bough=true;
   scene.add(tree);sea.immerse(tree);
   hat=knitCap();gift=seashell();
   shark.pivot.children.find(m=>m.isSkinnedMesh).skeleton.bones[0].add(hat);
   octo.pivot.add(gift);
   for(const [accessory,body] of [[hat,shark],[gift,octo]]){
     accessory.userData.body=body;sea.immerse(accessory);
     accessory.visible=false
   }
 }
 function update(t,world,close,compact){
   if(!tree)return;
   const v=world.noel,active=v>.006;
   const smooth=THREE.MathUtils.smoothstep;
   const envelope=age<0?0:smooth(age,0,reduced?.45:.15)*(1.-smooth(age,reduced?.85:3.49,duration));
   light.set(reduced?0:t,age<0?-10:age,envelope,+!reduced);
   sky.update(t,active&&close<.982,compact,reduced);
   hat.visible=gift.visible=tree.visible=active;
   if(!active)return;
   for(const obj of tree.children)if(obj.userData.filmFade)obj.userData.filmFade.value=v;
   const k=THREE.MathUtils.smoothstep(v,.06,.81);
   hat.scale.setScalar(k);gift.scale.setScalar(k);
   gift.position.copy(octo.model.giftPalm);gift.position.y+=.015;
   gift.rotation.set(.08*sin(t*1.1),1.496+.117*sin(t*.62),-.105+.067*cos(t*.72));
   if(!reduced)hat.rotation.z=-.025+.038*sin(shark.beat*2.);
 }
 function ringBell(t){
   if(!tree)return;
   sky.launch(t);
   const now=performance.now();
   if(!window.NO_SOUND&&window.AudioContext&&now-calltime>340){
     calltime=now;
     try{
       ring??=new AudioContext();
       ring.resume().catch(()=>{});
       const when=ring.currentTime;
       for(const [note,delay,vol] of [[1318.51,0,1],[1975.53,.13,.48],[1567.98,.36,.42]]){
          for(const [mult,rel,len]of [[1,1,1.75],[2.005,.37,1.08],[2.65,.12,.61],[3.56,.074,.43]]){
           const src=ring.createOscillator(),env=ring.createGain(),a=when+delay;
           src.frequency.value=note*mult;
           env.gain.setValueAtTime(.000001,a);env.gain.exponentialRampToValueAtTime(.021*rel*vol,a+.009);env.gain.exponentialRampToValueAtTime(.000001,a+len);
           src.connect(env).connect(ring.destination);src.start(a);src.stop(a+len+.01)
          }
       }
     }catch{}
   }
   rung=t;invalidate()
 }
 return {install,update,sky,ringBell,lightStar,starHit,advance,stopLights,
   get lighting(){return age>=0},
   draw:(t,close,yaw,scale,v)=>decor?.draw(t,1-close,yaw,scale,v),
   hit:(x,y)=>decor?.hit(x,y),
   get knob(){return decor?.screen},
   get lastBell(){return rung},
   get tree(){return tree}
 };
}
