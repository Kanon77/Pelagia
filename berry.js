import * as THREE from './vendor/three.module.js';
import {Body,along,bind} from './animals.js';

const {PI,sin,cos,exp,sqrt,min,max,abs}=Math,T=2*PI;
const V=(...a)=>new THREE.Vector3(...a);
const mix=(c,d,t)=>new THREE.Color(c).lerp(new THREE.Color(d),THREE.MathUtils.clamp(t,0,1));
const ease=(x,a=0,b=1)=>THREE.MathUtils.smoothstep(x,a,b);
const mound=x=>exp(-x*x);
const signPow=(a,b)=>Math.sign(a)*abs(a)**b;
const rose=0xff537c,blush=0xff7b92,cream=0xfff5ec,red=0xc30726,light=0xed2143;
const curve=points=>new THREE.CatmullRomCurve3(points.map(p=>V(...p)));

// +X is the face, +Z is the viewer's left. All accessories are drawn in
// rest space and weighted to real joints, including the four palm sockets.
function holly(b,c,size,skin){
 const p=(x,y,z)=>[c[0]+size*x,c[1]+size*y,c[2]+size*z];
 b.trim=1;
 for(const side of [1,-1]){
   const point=(u,v)=>{
     const w=v*sin(Math.PI*u)**.66*(.265+.067*cos(u*6*PI));
     const lift=side===1?.983:.642,drift=side===1?.5:.92;
     return p(.12*sin(u*PI)-.063*abs(w)+.055*u,u*lift+w*drift,side*(drift*u-w*lift))
   };
   for(const back of [false,true])b.patch(21,8,(u,v)=>{
     const q=point(u,2*v-1);
     q[0]+=(back?-.005:.005)*size;
     return [...q,mix(0x036332,0x21a15a,u*.46+.39*v),null,skin]
   },false,back);
   b.strand(u=>point(u,.0),.025*size,0x4aaf4b,skin,14,5);
   for(let i=1;i<4;i++)for(const d of [-1,1])b.strand(u=>point(.16*i+.2*u,d*.75*u),.009*size,0x178344,skin,5,4);
 }
 for(const [y,z] of [[0,.14],[.01,-.143],[-.19,.002]]){
   b.oval(p(.094,y,z),[.158,.16,.16].map(v=>size*v),0xb0031a,skin,9,13);
   b.oval(p(.223,y+.071,z+.041),[.029,.027,.027].map(v=>size*v),0xff917b,skin,5,6);
 }
 b.trim=0;
}

function mantle(b,skin){
 b.weight=()=>skin;
 const face=(u,a,extra=0)=>{
   const t=u*PI,k=cos(t);
   const seam=mound(sin(2*a+1.54+.07*sin(t*5))/.041);
   const r=sin(t)*(.229+.011*k-.0026*seam+.0012*sin(a*16+t)*mound((u-.73)/.096))+extra;
   return [.978*r*cos(a)-.009*k,.073+.222*k+.011*cos(a)*sin(t),r*sin(a)];
 };
 b.patch(62,104,(u,v)=>{
   const a=T*v,p=face(u,a);
   const tint=.25+.091*cos(a*2-.21)+.054*sin(a*4+41*u)+.37*ease(u,.61,.96);
   let col=mix(rose,blush,tint);
   col.multiplyScalar(1.-.116*mound((u-.333)/.049));
   for(const side of [-1,1]){
     const pit=(p[1]-.041)**2+(p[2]-side*.084)**2;
     const indent=exp(-pit/.0011)*ease(p[0],.108,.183);
     p[0]-=.0093*indent;
     col.multiplyScalar(1.-.426*indent);
   }
   return [...p,col,null,skin];
 },true,true);
 b.trim=1;
 for(let s=0;s<4;s++){
   b.strand(v=>{const u=.156+.74*v;return face(u,(PI*s-1.54-.07*sin(u*PI*5))*.5,.00037)},.00125,0xdb315c,skin,48,5);
 }
 // Dark glass buttons with a raised rim, a brown inner crescent and
 // two tiny inset reflections. The surrounding knit is pulled inward.
 for(const s of [-1,1]){
   const z=.084*s,c=V(.2028,.041,z),n=V(.95,-.147,.34*s).normalize();
   const right=V(n.z,0,-n.x).normalize(),up=V().crossVectors(n,right).normalize();
   const eye=(u,v,h)=>c.clone().addScaledVector(right,u).addScaledVector(up,v).addScaledVector(n,h).toArray();
   b.patch(17,46,(u,v)=>{
     const r=.0294*u,a=T*v,h=.0181*sqrt(max(0,1.-u**2))-.012*ease(u,.81,1);
     const col=u>.945?0x84263e:u>.839?0x29151b:u>.644?mix(0x13090d,0x592928,.36-.56*sin(a)):0x0d070c;
     return [...eye(r*cos(a),r*sin(a),h),col,null,skin];
   },true);
   for(const [x,y,h,r] of [[-.0077,.0082,.0165,.00455],[.0049,.0118,.0164,.00195]]){
     b.oval(eye(x,y,h),[.0027,r,r],0xfffcf4,skin,6,11);
   }
 }
 const smile=u=>{
   const z=.029*(1.-2*u),y=.001-.0174*sin(PI*u)**.83;
   return [.2215-.51*(y-.081)**2/.219-.5*z*z/.228,y,z]
 };
 b.strand(smile,.00277,0x2e0f19,skin,28,8);
 for(const t of [0,1])b.oval(smile(t),[.0028,.0028,.0028],0x341321,skin,6,7);
 b.trim=0;
 b.oval([.004,-.137,0],[.194,.079,.198],mix(rose,blush,.36),bind(0),16,42);
 b.oval([.002,-.161,0],[.176,.074,.172],cream,bind(0),13,34);
}

function stockingCap(b,skin,tail){
 // The slouching top folds to the right. Round cross sections become
 // flattened velvet at the bend, with gathers tucked behind the cuff.
 const crown=curve([[0,.191,.005],[-.009,.262,.0],[-.011,.314,-.021],[-.001,.362,-.066],
    [.018,.377,-.115],[.024,.354,-.175],[.038,.322,-.213],[.053,.259,-.252],
    [.064,.165,-.27],[.072,.066,-.275],[.081,.024,-.269]]);
 const widths=[.198,.187,.155,.115,.084,.073,.062,.052,.038,.021,.011];
 // A sewn-in crown follows the tilted band. It keeps the head
 // covered under the fold even on the downhill side of the cuff.
 b.patch(24,73,(u,v)=>{
   const a=T*v,r=.207*cos(u*PI*.5)*(1.+.016*sin(9*a+u*13)+.013*cos(5*a+u*4));
   const z=r*sin(a)-.041*u;
   return [r*cos(a),.182+z*.219+.182*sin(u*PI*.5),z,mix(0x94011d,0xdd0321,.56+.32*sin(11*a+u*10)),null,skin]
 },true);
 const knit=(t,a)=>{
   const f=t*10,i=min(9,Math.floor(f));
   const p=crown.getPoint(t),d=crown.getTangent(t),lat=V(1,0,0);
   const across=V().crossVectors(lat,d).normalize();lat.crossVectors(d,across).normalize();
   const k=.67*sin(24*t+2.2*cos(a)+.51*sin(4*a))+.33*cos(45*t-3*a);
   const r=(widths[i]+(widths[i+1]-widths[i])*(f-i))*(1.+(.044+.059*ease(t,.03,.36))*k+.022*sin(5*a+.87));
   p.addScaledVector(lat,cos(a)*r).addScaledVector(across,sin(a)*r*(1.-.32*ease(t,.2,.46)));
   p.y+=.207*p.z*(1.-ease(t,.18,.47));
   const weight=ease(t,.55,.965);
   return [...p.toArray(),mix(0x95001f,0xe30925,.48+.43*k),null,[skin[0],tail,weight]];
 };
 b.patch(61,74,(u,v)=>knit(u,T*v),true);
 const brim=(u,v)=>{
   const a=T*v,f=T*u,rad=.211+.0207*cos(f)+.00148*sin(41*a+2*u);
   const z=rad*sin(a),y=.193+.042*sin(f)+z*.224+.004*sin(a*3);
   return [rad*cos(a),y,z]
 };
 b.patch(17,127,(u,v)=>[...brim(u,v),mix(0xffeee6,0xfffdf6,.45+.18*cos(T*v*50+5*u)),null,skin],true);
 // A little fleece along the edges of the band and pom-pom.
 for(let j=0;j<147;j++){
   const u=.137+.73*((.6180339*j)%1),v=j/147;
   const p=brim(u,v),r=.0049+.003*sin(1.67*j);
   b.oval(p,[r,r*.87,r],cream,skin,4,6);
 }
 const pom=bind(tail);
 b.oval([.081,.014,-.269],[.044,.044,.043],0xfff7ef,pom,15,21);
 for(let i=0;i<58;i++){
   const h=i/29-1,d=sqrt(1-h*h),phi=i*2.4;
   b.oval([.081+.04*d*cos(phi),.014+.04*h,-.269+.04*d*sin(phi)],[.006,.008,.007],cream,pom,4,6);
 }
 holly(b,[.218,.177,-.082],.091,skin);
}

// Soft ornaments. Local +Y starts at the fabric on the palm.
function trinket(b,id,base,part){
 const skin=bind(id),p=(...v)=>[base.x+v[0],base.y+v[1],base.z+v[2]];
 const oval=(o,r,c,n=11,m=17)=>b.oval(p(...o),r,c,skin,n,m);
 const cord=(fn,r,c,n=20,m=7)=>b.strand(u=>p(...fn(u)),r,c,skin,n,m);
 const band=(pts,r,c,n)=>{const path=curve(pts);cord(t=>path.getPoint(t).toArray(),r,c,n,7)};
 const ivory=0xffffed,leaf=0x086430;
 if(part==='box'){
   // Rounded, stuffed sides with the bow crossing the two satin straps.
   const side=(a,v,r=1)=>[.078*signPow(cos(a),.59)*r,.086+.076*signPow(sin(a),.59)*r,v];
   b.patch(23,44,(u,v)=>{
     const a=(u-.5)*PI,h=.081*signPow(sin(a),.58),rad=signPow(cos(a),.58),phi=T*v;
     const x=.079*signPow(cos(phi),.59)*rad,z=.082*signPow(sin(phi),.59)*rad;
     return [...p(x,.086+h,z),mix(leaf,0x37a442,.4+.24*cos(phi-.86)+.19*sin(a)),null,skin]
   },true);
   b.trim=1;
   for(const k of [0,1])for(const j of [-1,0,1]){
     cord(t=>{
       const [x,y,z]=side(t*T,.0063*j,k?1.098:1.064);
       return k?[z,y,x]:[x,y,z]
     },.0051,j===0?0xe3082b:0xb2001d,48);
   }
   for(const s of [-1,1]){
     band([[.004,.175,0],[.004,.214,s*.034],[.011,.21,s*.054],[.016,.184,s*.043],[.006,.174,0]],.0074,red,24);
     band([[.012,.174,0],[.042,.183,.021*s],[.074,.161,.036*s],[.084,.125,.038*s]],.0053,light,16);
   }
   oval([.009,.177,0],[.014,.013,.014],0xd70423);
 }else if(part==='star'){
   oval([0,.047,0],[.089,.048,.097],0xc30329);
   b.trim=1;
   cord(t=>[.075*cos(T*t),.072,.078*sin(T*t)],.0047,ivory,36);
   cord(t=>[.064*cos(T*t),.079,.067*sin(T*t)],.0018,light,36);
   oval([0,.052,.088],[.018,.019,.024],0xfcd674,7,10);
   holly(b,p(0,.069,.073),.039,skin);
 }else if(part==='bauble'){
   // The embroidery follows the sphere, not a billboard.
   oval([0,.077,0],[.076,.082,.081],0x1153bc,14,27);
   b.trim=1;
   const flake=(x,y)=>{
     const l=sqrt(max(.0,1.-(x*x+y*y)/(.082**2)));
     return [.0616*l-.054*y/.077,.077+.0534*l+.062*y/.077,x]
   };
   for(let j=0;j<6;j++){
     const a=j*T/6+.22;
     const line=(r,k)=>flake(cos(a)*r-sin(a)*k,sin(a)*r+cos(a)*k);
     cord(t=>line(t*.057,0),.0025,ivory,11,6);
     for(const s of [-1,1])cord(t=>line(.028+.012*t,s*.013*t),.00226,cream,5,5);
   }
   oval([-.027,.154,-.002],[.019,.014,.019],0xd2d9f0,8,10);
   cord(t=>[-.029,.165+.014*cos(T*t),.014*sin(T*t)],.0036,cream,14);
 }else{
   oval([0,.045,0],[.031,.049,.031],0x874120);
   for(let j=0;j<3;j++){
     b.patch(10,31,(u,v)=>{
       const a=T*v,r=(.091-.0156*j)*(1.-u)**.708*(1.+.061*cos(7*a));
       const y=.054+j*.059+.125*u+(.016*cos(7*a+.7*j))*((1.-u)**2);
       return [...p(r*cos(a),y,r*sin(a)),mix(0x00621d,0x26a83e,.18+.33*u+.162*j),null,skin]
     },true);
     b.trim=1;
     for(let k=0;k<6;k++){
       const a=k*T/6+j*.57,r=(.091-.0156*j)*.83;
       oval([r*cos(a),.081+.06*j,r*sin(a)],[.008,.009,.008],k%3?red:0xffce4e,5,8)
     }
     b.trim=0;
   }
   b.trim=1;
   for(const d of [-1,1])b.patch(7,60,(u,v)=>{
     const a=v*T,r=(.027+.011*cos(5*a))*u;
     return [...p(d*.012*(1.-u*u),.307+cos(a)*r,sin(a)*r),mix(0xd78f19,0xffea87,.61+.33*cos(5*a)),null,skin];
   },true,d<0);
 }
 b.trim=0;
}

const joints=18,palm=11,seat=.069;
const lift=[.459,.017,.058,.033,.039,.043,.093,.081];
function sewArm(b,i,angle,prop){
 const c=cos(angle),s=sin(angle),side=.037*sin(i*2.41+.47);
 const reach=prop?1.0:.967+.045*sin(i*3.8);
 const roll=prop?.0:.034;
 const raw=[[.048,-.113,0],[.176,-.162,-.22*side],[.262,-.204,-.32*side],
  [.408,-.24,.34*side],[.599,-.247,side],[.752,-.24,1.24*side],
  [.831,-.213,side],[.858,-.157+.68*roll,.67*side],[.843,-.105+roll,.55*side],
  [.815,-.08+roll,.46*side],[.787,-.087+roll,.43*side]];
 const path=curve(raw.map(([r,y,d])=>[c*r*reach-s*d,y,s*r*reach+c*d]));
 path.arcLengthDivisions=260;
 const rest=[],ids=[],steps=[],lengths=[],centres=[],width=[],ground=[];
 const size=u=>(.067+.0085*sin(u*PI)+.013*mound((u-.2)/.108))*(1.-.34*ease(u,.78,.989))*sqrt(max(0,1.-u**48));
 for(let k=0;k<=joints;k++){
   const p=path.getPointAt(k/joints);
   const step=k?p.clone().sub(rest[k-1]):p.clone();
   ids.push(b.joint(k?ids[k-1]:0,...step.toArray()));
   rest.push(p);centres.push(p.clone());steps.push(step);lengths.push(step.length());
   width.push(size(k/joints)*.898);ground.push(0);
 }
 let current=-1,point,dir,across,under;
 const surface=(u,t)=>{
   if(u!==current){
     current=u;point=path.getPointAt(u);dir=path.getTangentAt(u);
     across=V(-s,0,c);under=V().crossVectors(dir,across).normalize();
     across.crossVectors(under,dir).normalize()
   }
   const a=T*t,v=sin(a),iv=ease(v,-.165,.01);
   // Actual transverse ribs in the cream corduroy. A subtler nap and two
   // rows of stitches follow the pink outside of the same padded panel.
   const knit=cos(T*26*u+.43*cos(a)+.17*i);
   const r=size(u)*(1.+iv*.073*knit+.017*sin(23*u+3*a));
   const p=point.clone().addScaledVector(across,cos(a)*r).addScaledVector(under,r*v*.934);
   return {p,v,iv,knit}
 };
 b.patch(130,24,(u,v)=>{
   const {p,iv,knit}=surface(u,v);
   const col=mix(mix(rose,blush,.17+.21*u),cream,iv);
   col.multiplyScalar((.884+.116*ease(u,.037,.238))*(1.+.073*iv*knit));
   return [...p.toArray(),col,null,along(ids,u)];
 },true,true);
 b.trim=1;
 for(const a of [-.012,.512])b.strand(t=>surface(.14+.842*t,a).p.toArray(),.00167,0xe24e70,t=>along(ids,.14+.842*t),68,5);
 b.trim=0;
 let socket;
 if(prop){
   const p=rest[palm].clone();p.y+=seat;
   const id=b.joint(0,...p.toArray());
   socket=b.bones[id];socket.name=prop;
   trinket(b,id,p,prop);
 }
 return {i,c,s,ids,steps,rest,lengths,centres,width,ground,socket}
}

export function createBerry(){
 const b=new Body(),group=new THREE.Group();
 const cap=b.joint(0,0,-.094,0),tail=b.joint(cap,.048,.349,-.232);
 mantle(b,bind(cap));stockingCap(b,bind(cap),tail);
 const props=['box','star',null,null,null,null,'tree','bauble'];
 const arms=[.286,.884,1.622,2.496,3.801,4.68,5.403,6.002].map((a,i)=>sewArm(b,i,a,props[i]));
 const parcels=arms.map(a=>a.socket).filter(Boolean);
 const skin=b.finish({roughness:.908,metalness:.012});
 skin.name='莓莓的绒衣与八条腕足';group.name='berry';group.add(skin);
 const v=V(),w=V(),axis=V(),before=new THREE.Quaternion(),q=new THREE.Quaternion();
 const carol=b.bones[cap],pom=b.bones[tail];
 function animate(t,speed=1,turn=0,bed=null,offer=0){
   const wave=t*1.79;
   carol.rotation.set(-.05+.058*sin(.53*wave)+.173*offer,.062*cos(.72*wave)-.053*offer,.031*cos(wave)+.062*offer);
   carol.scale.set(1.-.008*sin(wave),1.+.014*sin(wave),1.-.008*sin(wave));
   pom.rotation.set(.1*sin(wave*1.24+.4)+.19*offer,.125*cos(wave),.056*sin(.82*wave));
   const scale=group.scale.x;
   function floor(p,r){
     if(!bed)return -10;
     w.copy(p).multiplyScalar(scale).applyQuaternion(group.quaternion).add(group.position);
     const d=scale*r*.55;
     const h=max(bed(w.x,w.z),bed(w.x+d,w.z)-d*.24,bed(w.x-d,w.z)-d*.24,bed(w.x,w.z-d)-d*.24,bed(w.x,w.z+d)-d*.24);
     return p.y+(h-w.y)/scale+r+.008
   }
   for(const a of arms){
     const {i,steps,rest,lengths,ids,centres,width,ground,socket}=a;
     const f=wave+.86*i;
     const raise=offer*lift[i];
     const fan=(i===0?.688:i===1?.275:i===7?-.116:0)*offer;
     for(let k=1;k<=joints;k++){
       const u=k/joints;
       v.copy(rest[k]);v.x-=a.s*fan*.28*u;v.z+=a.c*fan*.28*u;
       ground[k]=floor(v,width[k]);
     }
     // Reserve enough upstream travel for the tips to clear a bank.
     for(let k=joints-1;k>0;k--)ground[k]=max(ground[k],ground[k+1]-lengths[k+1]*.58);
     before.identity();
     for(let k=1;k<=joints;k++){
       const u=k/joints,h=rest[k],segment=steps[k],len=lengths[k];
       const prev=centres[k-1],p=centres[k];
       const sway=.076*sin(f-3.86*u)*u+fan*(i===0?1.31-.51*ease(u,.07,.413):ease(u,.05,.68));
       const x=segment.x*cos(sway)-segment.z*sin(sway);
       const z=segment.z*cos(sway)+segment.x*sin(sway);
       const up=i===0?.6*ease(u,.046,.621)+.4*min(1,u/.604):ease(u,.02,.622);
       const y=h.y+.028*sin(f-u*4.24)*u+.028*cos(f*.77)*u*u+raise*up;
       let low=ground[k];
       for(let j=0;j<2;j++){
         const dy=THREE.MathUtils.clamp(max(y,low)-prev.y,-.981*len,.988*len);
         v.set(x,0,z).setLength(sqrt(max(0,len*len-dy*dy)));v.y=dy;
         p.copy(prev).add(v);
         if(j||!bed)break;
         const actual=floor(p,width[k]);
         if(actual<=p.y+.0003)break;
         low=actual;
       }
       q.setFromUnitVectors(axis.copy(segment).normalize(),v.normalize());
       b.bones[ids[k-1]].quaternion.multiplyQuaternions(before.invert(),q);
       before.copy(q);
     }
     if(socket){
       socket.position.copy(centres[palm]);socket.position.y+=seat;
       socket.rotation.set(.091*sin(f-.62),.17*sin(f*.73)-fan*.28,-.126+.034*sin(f)+.083*offer);
     }
   }
 }
 animate(0);
 return {group,animate,arms,parcels}
}
