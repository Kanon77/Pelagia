import * as THREE from './vendor/three.module.js';
import {Body,eyes,along,bind} from './animals.js';

const {sin,cos,PI,sqrt,abs,min,max}=Math,TAU=PI*2;
const V=(...v)=>new THREE.Vector3(...v),C=c=>new THREE.Color(c);
const clamp=x=>max(0,min(1,x));
const ss=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const mix=(a,b,t)=>C(a).lerp(C(b),clamp(t));
const G=x=>Math.exp(-x*x);

// The mantle, underside and eight separate helical arms are padded panels.
// At rest an arm's positive X describes distance from the head, +Y its
// height above the sediment and Z a sideways sweep. Its tip folds back.
export function createOcto(seed=1){
 const b=new Body(undefined,'octo'),group=new THREE.Group(),chains=[],phase=seed*2.39996323;
 const cap=b.joint(0,.035,.04,0),capBone=bind(cap);
 const shape=(u,v,raised=0)=>{
   const angle=TAU*v,t=PI*u,k=cos(t);
   const creases=(.0028*sin(41*t+2*angle)+.0021*sin(28*t+sin(7*angle)))*G((u-.683)/.096);
   const seam=G(sin(2*angle-.56+.09*sin(4*t))/.061);
   const r=(.248+.053*k+.017*G((u-.687)/.116)-.0043*seam+creases)*sin(t)+raised;
   return [r*cos(angle)-.055*k,.146+.294*k+.036*sin(t)*cos(angle),r*.94*sin(angle)];
 };
 b.patch(61,86,(u,v)=>{
   const [x,y,z]=shape(u,v);
   let c=mix(0xd56734,0xf19a4b,.45+.37*cos(u*PI)+.04*sin(18*u+12*v));
   c=mix(c,0xb7472a,ss(.4,.82,u)*.55);
   c=mix(c,0xf9c486,ss(.762,.84,u));
   const x1=.6*sin(61*u+16*cos(TAU*v))+sin(88*v-u*13);
   return [x,y,z,c.multiplyScalar(.947+.032*x1),null,capBone];
 },true,true);
 b.trim=1;
 for(let j=0;j<4;j++){
   const seam=u=>(j*PI+.56-.09*sin(4*PI*u))/(2*TAU);
   b.strand(t=>shape(.006+.828*t,seam(.006+.828*t),.0005),.00176,0x9d4228,capBone,51,6);
   for(let i=1;i<=27;i++){
     const a=.029*i;
     b.strand(t=>{const u=a+.014*t;return shape(u,seam(u)+.0038,.0026)},.00124,0xffce8d,capBone,2,5);
   }
 }
 for(const s of [-1,1]){
   // Linen-coloured freckles along the sides of each panel.
   for(let i=0;i<14;i++){
     const u=.19+.049*(i%4)+.03*sin(6.1*i),a=s*(.12+.019*i+.01*cos(i*1.3));
     const r=.0055+.0051*(.5+.5*cos(12.16*i));
     b.oval(shape(u,a,.0015),[r,r*.75,r],mix(0xe9945b,0xffdf9c,.53+.31*sin(7*i)),capBone,5,8);
   }
 }
 b.trim=0;b.weight=()=>capBone;
 eyes(b,.2018,.083,.121,.0378,0x6f351a,1.332,-.117,.926);
 b.trim=1;
 const smile=u=>shape(.659+.015*sin(PI*u),.089*(u-.5),.0038);
 b.strand(smile,u=>.00315+.00128*sin(PI*u),0x663936,capBone,24,7);
 b.trim=0;
 // A lightly gathered central web tucks under the mantle.
 b.weight=()=>bind(0);
 b.patch(18,112,(u,v)=>{
   const a=TAU*v,r=.044+u*(.14+.038*cos(8*a+PI));
   const y=-.041-.102*u+.012*sin(PI*u)+.017*u*cos(a*8+PI);
   return [r*cos(a),y,r*sin(a),mix(0xbb4f2b,0xe7773d,u)];
 },true,true);
 b.oval([0,-.094,0],[.223,.089,.218],0xf2b574,bind(0),13,36);
 const joints=11,giftPalm=V();
 for(let i=0;i<8;i++){
   const angle=(i+.5)*TAU/8+.038*sin(i*5);
   const cs=cos(angle),sn=sin(angle);
   const sweep=.073*sin(i*3.69+2.42),reach=.99+.108*cos(i*2.308);
   const lift=[.12,.043,.02,.163,.075,.027,.089,.194][i];
   const curl=lift>.08;
   const raw=[
    [.031,-.036,0],[.119,-.077,0],[.196,-.129,-sweep*.34],
    [.277,-.222,-sweep*.38],[.375,-.281,.14*sweep],[.474,-.302,.84*sweep],
    [.553,-.299+.16*lift,1.27*sweep],[.615,-.295+.41*lift,1.49*sweep],
    [.644,-.289+.71*lift,1.22*sweep],[curl?.617:.68,-.287+.957*lift,.63*sweep],
    [curl?.565:.713,-.277+.971*lift,curl?.12*sweep:-.71*sweep],
    [curl?.539:.724,-.283+.764*lift,curl?.15*sweep:-1.31*sweep]
   ];
   const path=new THREE.CatmullRomCurve3(raw.map(([r,y,t])=>V(cs*r*reach-sn*t,y,sn*r*reach+cs*t)));
   path.arcLengthDivisions=112;
   const ids=[],rest=[],steps=[];
   for(let j=0;j<=joints;j++){
     const p=path.getPointAt(j/joints);
     const step=j?p.clone().sub(rest.at(-1)):p.clone();
     rest.push(p);steps.push(step);
     ids.push(b.joint(j?ids.at(-1):0,...step.toArray()));
   }
   chains.push({ids,rest,steps,cs,sn,angle,i,lift});
   const frame=u=>{
     const p=path.getPointAt(u),dir=path.getTangentAt(u),lat=V(-sn,0,cs),down=V().crossVectors(dir,lat).normalize();
     lat.crossVectors(down,dir).normalize();
     const r=(.093*(1.-u)**.88+.011+.014*G((u-.14)/.12))*(1.+.044*cos(113*u+i))*sqrt(max(0,1.-u**41));
     return {p,dir,lat,down,r};
   };
   let last=-1,f;
   b.patch(48,24,(t,v)=>{
     const u=1.-(1.-t)**1.38;
     if(u!==last){f=frame(u);last=u}
     const a=TAU*v,d=sin(a);
     const point=f.p.clone().addScaledVector(f.lat,cos(a)*f.r).addScaledVector(f.down,.889*f.r*d);
     const top=mix(0xbe4e27,0xf18c3b,.23+.62*u+.12*sin(15*u+i*.72));
     const col=mix(top,0xffd69e,ss(.21,.38,d)).multiplyScalar(.81+.19*ss(.0,.24,u)+.048*sin(74*u));
     return [...point.toArray(),col,null,along(ids,u)];
   },true,true);
   b.trim=1;
   // Both side seams follow the same deformation as the cover.
   for(const dir of [-1,1]){
     b.strand(u=>{
       const t=.145+.8*u,f=frame(t);
       return f.p.clone().addScaledVector(f.lat,.961*dir*f.r).addScaledVector(f.down,.247*f.r).toArray();
     },u=>.00163-.00072*u,0xa95129,u=>along(ids,.145+.8*u),33,5);
   }
   // Each sucker is a tapered ring over a recessed centre.
   for(let j=0;j<11;j++)for(const dir of [-1,1]){
     const u=.21+j*.064+.011*dir;
     const f=frame(u);
     const axis=f.down.clone().multiplyScalar(.93).addScaledVector(f.lat,dir*.36).normalize();
     const across=V().crossVectors(axis,f.dir).normalize();
     const c=f.p.clone().addScaledVector(axis,f.r*.856);
     const size=f.r*.31;
     b.patch(5,10,(v,a)=>{
       const r=[0,.42,.69,.94,1.,.81][Math.round(5*v)];
       const h=[.257,.429,.713,.64,.348,-.19][Math.round(5*v)];
       const p=c.clone().addScaledVector(axis,h*size).addScaledVector(across,cos(TAU*a)*size*r).addScaledVector(f.dir,sin(TAU*a)*size*r);
       return [...p.toArray(),v<.23?0xd07547:v<.735?0xffe6bb:0xffba84,null,along(ids,u)];
     },true,true);
   }
   b.trim=0;
 }
 group.name='octo';group.add(b.finish({roughness:.92}));
 const goals=Array.from({length:joints+1},()=>V());
 const limits=new Float32Array(joints+1);
 const prev=V(),step=V(),world=V(),point=V(),axis=V(),rotation=new THREE.Quaternion(),inv=new THREE.Quaternion(),q=new THREE.Quaternion();
 // Conservative clearance under the width of the arm, including its suckers.
 function height(p,u,bed){
   if(!bed)return -10;
   const size=group.scale.x;
   world.copy(p).multiplyScalar(size).applyQuaternion(group.quaternion).add(group.position);
   const {x,y,z}=world,w=size*(.096*(1.-u)**.88+.017+.014*G((u-.14)/.12));
   const d=w*.72;
   const support=max(bed(x,z),max(bed(x-d,z),bed(x+d,z),bed(x,z+d),bed(x,z-d))-.214*w);
   return p.y+(support+w-y)/size+.0025+.013*ss(.34,.72,u)+.006*G((u-.774)/.126)+.008*G((u-.596)/.108);
 }
 function animate(t,speed=1,turn=0,bed=null,gift=0){
   const wave=1.91*t+phase;
   const pulse=.026*sin(wave);
   b.bones[cap].scale.set(1.-pulse*.47,1.+pulse,1.-pulse*.47);
   b.bones[cap].rotation.set(.049*cos(.74*wave),.105*sin(.63*wave),.049*sin(.59*wave));
   for(const arm of chains){
     const {ids,steps,rest,cs,sn,angle,i,lift}=arm;
     prev.copy(rest[0]);goals[0].copy(prev);rotation.identity();
     const f=wave+angle*2.85;
     for(let j=1;j<=joints;j++){
       const u=j/joints,beat=f-u*3.67;
       const target=goals[j].copy(rest[j]);
       const curl=(.047+.014*cos(phase+i))*u*u*sin(beat);
       const side=.038*sin(.81*beat+i)*u*u;
       target.x+=cs*curl-sn*side;
       target.z+=sn*curl+cs*side;
       target.y+=.036*sin(beat-.1)*u+.067*sin(.69*beat)*u*u*u+.066*ss(.18,.8,u)*max(0.,sin(f+1.3-u*3.9))**2;
       if(i===6&&gift>0){
         const prop=ss(.18,.89,u);
         target.y+=gift*(.36+.032*sin(wave*1.22))*prop;
         target.x+=gift*.069*prop;target.z+=gift*.091*prop;
       }
       limits[j]=height(target,u,bed);
     }
     // Smooth the profile above a shell or starfish before fitting the chain.
     for(let k=0;k<2;k++){
       let a=limits[1];
       for(let j=2;j<joints;j++){
         const v=limits[j];limits[j]=max(v,.285*(a+limits[j+1])+.43*v);a=v;
       }
     }
     // Plan the lift backwards so that an upstream joint starts to rise
     // before its tip reaches a step. Each segment keeps its sewn length.
     for(let j=joints-1;j>0;j--)limits[j]=max(limits[j],limits[j+1]-.535*steps[j+1].length());
     for(let j=1;j<=joints;j++){
       const target=goals[j],u=j/joints,len=steps[j].length();
       let low=limits[j];
       const y0=target.y;
       for(let k=0;k<2;k++){
         const dy=max(-.884*len,min(.889*len,max(y0,low)-prev.y));
         step.subVectors(target,goals[j-1]);step.y=0;
         // Follow the tangent even where an arm curls tightly back on itself.
         step.x=.66*step.x+.34*steps[j].x;
         step.z=.66*step.z+.34*steps[j].z;
         step.setLength(sqrt(max(0.,len*len-dy*dy)));step.y=dy;
         if(k)break;
         const actual=height(point.copy(step).add(prev),u,bed);
         if(actual<=prev.y+dy+.00002)break;
         low=actual;
       }
       step.normalize();
       axis.copy(steps[j]).normalize();
       q.setFromUnitVectors(axis,step);
       inv.copy(rotation).invert();
       b.bones[ids[j-1]].quaternion.multiplyQuaternions(inv,q);
       rotation.copy(q);
       prev.addScaledVector(step,steps[j].length());
       if(i===6&&j===joints-1)giftPalm.copy(prev);
     }
   }
 }
 return {group,animate,giftPalm};
}
