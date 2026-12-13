// The two teams are encoded as independent 3D motion studies. Scene time
// drives gait and reins so pausing the ocean also freezes the runners.
import * as THREE from './vendor/three.module.js';
const W=1672,skyH=324,T=Math.PI*2,{sin,cos,exp,PI,floor,round,min,max}=Math;
const make=(w,h)=>{const m=document.createElement('canvas');m.width=w;m.height=h;return m};
const clamp=(x,lo=0,hi=1)=>min(max(x,lo),hi),frac=x=>x-floor(x),sq=x=>x*x;
const smooth=x=>clamp(x)*clamp(x)*(3-2*clamp(x));
let seed=102708;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const between=(a,b)=>a+(b-a)*rng();
function field(n,fn){return Array.from({length:n},(_,i)=>fn(i))}

const profiles=new Map();
function spot(col,hardness=0){
 const id=col+':'+hardness;if(profiles.has(id))return profiles.get(id);
 const b=make(96,96),a=b.getContext('2d'),gl=a.createRadialGradient(48,48,0,48,48,48);
 for(const [n,s] of (hardness===0?[[0,1],[.16,.72],[.38,.28],[.64,.081],[1,0]]:hardness===1?[[0,.99],[.4,.88],[.62,.66],[.8,.21],[1,0]]:[[0,1],[.59,1],[.85,.88],[1,0]]))gl.addColorStop(n,'rgba('+col+','+s+')');
 a.fillStyle=gl;a.fillRect(0,0,96,96);profiles.set(id,b);return b
}
const sun=spot('255,160,60'),gold=spot('255,202,109'),ice=spot('144,198,255'),pink=spot('248,90,132'),ruby=spot('255,51,22'),beam=spot('255,250,203'),emerald=spot('74,242,237'),halo=spot('249,241,255'),dust=spot('255,234,181',2);
function blit(c,id,x,y,r,a,h=r){
 if(a<.001)return;
 const old=c.globalAlpha;c.globalAlpha=old*clamp(a);
 c.drawImage(id,x-r,y-h,2*r,2*h);c.globalAlpha=old;
}

function glint(c,x,y,r,a,blue=false,rot=0){
 if(a<.01)return;
 const flare=blue?ice:gold;
 c.save();c.translate(x,y);c.rotate(rot);c.globalAlpha*=a;
 blit(c,flare,0,0,r*1.5,.23);blit(c,flare,0,0,r*.46,.88);
 blit(c,beam,0,0,r*1.18,.92,r*.067);blit(c,beam,0,0,r*.077,.97,r*.93);blit(c,halo,0,0,r*.214,1);c.restore()
}
function line(c,p1,p2,tension,width,color,alpha=1){
 c.save();c.strokeStyle=color;c.globalAlpha*=alpha;c.lineWidth=width;c.beginPath();c.moveTo(p1.x,p1.y);
 c.quadraticCurveTo(.5*(p1.x+p2.x),.5*(p1.y+p2.y)+tension,p2.x,p2.y);c.stroke();c.restore()
}
const pathY=(x,small)=>small?
  96+25*cos((x-140)/171)+21*sin((x-192)/141)-23*sin((x-400)/207)-36*exp(-sq((x-247)/211)):
  128-35*cos((x-259)/196)+36*exp(-sq((x-839)/278))+11*sin((x-182)/118)+19*exp(-sq((x-1430)/251));
const pitch=(x,small)=>Math.atan(.05*(pathY(x+10,small)-pathY(x-10,small)));
const teams=[
 {delay:0,start:-378,speed:228,size:1,offset:[0,117,201,285],end:10.6},
 {delay:5.01,start:-198,speed:166,size:.528,offset:[0,125,217],end:13.8}];
function chart(t,n){
 const trip=teams[n],dt=t-trip.delay;if(dt<0||dt>trip.end)return [];
 const far=n===1,x0=trip.start+dt*trip.speed,k=trip.size*(far?.995+.1*sin(x0*.006):.961+.066*sin(.0049*(x0-914)));
 return trip.offset.map((d,i)=>{
   const x=x0+d*k,theta=dt*(far?1.26:1.51)-.197*i+.029*sin(i*2.83+dt*3)+3;
   const gallop=frac(theta),angle=pitch(x,far)+.026*cos(T*theta-.3);
   const y=pathY(x,far)+k*(i===0?6+sin(dt*4.8)*2.3:3.78*sin(T*(gallop+.2))+1.52*cos(3.71*dt+i));
   return {x,y,a:angle,k,d:k*(i?89:118),ph:i?gallop:frac(dt*.577+.13),far}
 })
}
function point(m,x,y){return{x:m.x+(x*cos(m.a)-y*sin(m.a))*m.d,y:m.y+(y*cos(m.a)+x*sin(m.a))*m.d}}
const trailRaw=field(220,()=>[rng(),between(-1,1),between(.25,1.55),between(0,T),between(-1,1)]);

export function harbour(u,invalidate){
 const stag=new Image(),sleigh=new Image(),layers=make(W,skyH),air=layers.getContext('2d');
 const film=new THREE.CanvasTexture(layers),plates=new Map();
 film.generateMipmaps=false;film.minFilter=THREE.LinearFilter;film.magFilter=THREE.LinearFilter;
 let plate='';
 let started=false,picture=false,ready=false,waiting=false,first=0,last=-100,drawn=false,since=-99,history=-99,deadline=38;
 function src(img,file){img.src=window.noelAssets?.[file]||'assets/noel/'+file+'.webp';return img.decode()}
 function art(){
   const key=innerWidth/innerHeight<.89?'portrait':'harbour';
   if(plate===key)return;
   plate=key;
   if(!plates.has(key)){
     const img=new Image();
     plates.set(key,src(img,key).then(()=>{
        const sky=new THREE.Texture(img);sky.needsUpdate=true;return sky
     }));
   }
   plates.get(key).then(sky=>{
     if(plate!==key)return;
     picture=true;u.port.value=sky;u.portLoaded.value=1;u.verticalPort.value=+(key==='portrait');
     invalidate();
   }).catch(()=>{plates.delete(key);started=false});
 }
 function start(){
   art();
   if(started)return;
   started=true;
   Promise.all([src(stag,'deer'),src(sleigh,'sleigh')]).then(()=>{
     ready=true;u.fleet.value=film;invalidate();
   }).catch(()=>{started=false});
 }
 function sparks(s,t){
  const k=s.k,far=s.far,h=far?125:248;
  air.save();air.globalCompositeOperation='lighter';
  // Remnants lose horizontal momentum as they fall away from the brass runners.
  for(const sign of [-1,1]){
    for(let i=0;i<29;i++){
      const u=i/29,x=s.x-k*34-u*h,y=pathY(x,far)+(32+10*u+sin(u*11-t*2+sign)*u*5+sign*(2+5*u))*k;
      blit(air,sun,x,y,13*k,.074*sq(1-u),6*k)
    }
  }
  for(let j=0;j<(far?99:trailRaw.length);j++){
     const [b,dy,r,ph,v]=trailRaw[j],u=frac(b+t/(far?1.04:1.38)),x=s.x-29*k-h*u+v*10*k;
     const y=pathY(x,far)+(32+12*u*u+(4+26*u)*dy+sin(u*8+ph+t*2)*8*u)*k;
     const a=(1-smooth(u))*(.25+.75*sq(sin(ph+t*6.3)))*smooth(u*17);
     const z=k*r*(1-u*.22);
     blit(air,j%3===0?ice:sun,x,y,z*4.1,.5*a);blit(air,dust,x,y,z,.97*a);
     if(j%20===0)glint(air,x,y,z*5.2,a*.83,j%60===0,t*.61+ph)
  }
  air.restore();
 }
 function models(c,sheet,m){
  const index=round(m.ph*64)%64,px=sheet.naturalWidth/8;
  c.save();c.translate(m.x,m.y);c.rotate(m.a);c.drawImage(sheet,(index%8)*px,floor(index/8)*px,px,px,-m.d*.5,-m.d*.5,m.d,m.d);c.restore();
 }
 function carriage(arr,t){
  if(!arr.length)return;
  const s=arr[0],far=s.far,k=s.k,c=air;
  sparks(s,t);
  c.save();
  c.globalCompositeOperation='lighter';
  for(const [i,m] of arr.entries()){
     blit(c,ice,m.x-6*k,m.y-2*k,m.d*.73,(i?.074:.091)*(far?.68:1),m.d*.63);
     if(!i)blit(c,sun,m.x+21*k,m.y+9*k,m.d*.63,.123,m.d*.36)
  }
  c.restore();
  for(let i=0;i<arr.length-1;i++){
   const m=arr[i],n=arr[i+1];
   const start=i?point(m,.147,.019):point(m,.21,-.089);
   const end=point(n,.15,-.024),slack=k*((i?13:18)+2.8*sin(m.ph*T+.4));
   line(c,start,end,slack,k*1.84,'#481c19',.9);
   line(c,start,end,slack-1.3*k,k*.92,'#ffda84',.86);
   line(c,{x:start.x+3*k,y:start.y+4*k},{x:end.x,y:end.y+1*k},slack+3.3*k,k*.95,'#fbb145',.67)
  }
  const light=(m,x,y,s,color,opacity=1)=>{
     const p=point(m,x,y);c.save();c.globalCompositeOperation='lighter';
     blit(c,color,p.x,p.y,s*k*2.35,opacity*.33);blit(c,color,p.x,p.y,s*k*.83,opacity*.78);blit(c,dust,p.x,p.y,k*s*.24,.89*opacity);c.restore()
  };
  for(let i=arr.length-1;i>=0;i--){
    const m=arr[i],isLead=i===arr.length-1;
    models(c,i?stag:sleigh,m);
    if(i){
      const turn=.083*sin(T*m.ph+1.23),nod=.109*sin(T*m.ph-.2)-.009;
      const x=.328-.152*turn-.138*nod,y=-.146-.332*turn-.225*nod-.022*sin(T*m.ph-.99)+.025*sin(T*m.ph+.1);
      light(m,.157,-.04-.145*turn,3.75,gold,.87);
      if(isLead)light(m,x,y,6.1,ruby,.95);
    }else{
      light(m,.243,-.002,8,sun,.98);light(m,.333,-.045,7.55,gold);
      light(m,-.367,.054,4.24,sun,.91);
      light(m,.391,.228,4.8,gold,.94);
      light(m,-.24,.267,6.6,gold,.87)
    }
  }
 }
 function sail(age){
    const near=chart(age,0),far=chart(age,1);
    if(!near.length&&!far.length)return false;
    air.save();air.globalAlpha=.9;carriage(far,age);air.restore();carriage(near,age);
    return true;
 }
 function launch(t){
    if(t-first>11.55)history=first;
    if(t-first>11.55||t-first<0||!drawn)first=t-.265;
    since=t;last=-100;deadline=37.8;
    waiting=true;
 }
 function update(t,visible,compact,reduced){
   u.signal.value=t-since;
   if(!visible){
     if(drawn){u.inFlight.value=0;drawn=false}
     return
   }
   art();if(!ready)return;
   let age=t-first;
   if(!reduced&&age>deadline){first=t;age=0;deadline=34.5+9.5*(.5+.5*cos(t*13.33))}
   if(reduced&&!waiting){u.inFlight.value=0;return}
   if(age>19&&t-history>19&&!drawn)return;
   if(t>=last&&t-last<(compact?.032:.015))return;
   last=t;air.clearRect(0,0,W,skyH);
   const old=sail(t-history),current=sail(age);
   drawn=old||current;u.inFlight.value=+drawn;
   if(drawn)film.needsUpdate=true;
   else waiting=false;
 }
 return {start,launch,update,reset(t){first=t;last=-100;history=-99;deadline=38;waiting=false},get loaded(){return picture&&ready},get active(){return drawn},get elapsed(){return u.clockTime.value-first}};
}
