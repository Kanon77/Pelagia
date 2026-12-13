import * as THREE from './vendor/three.module.js';
import {Batch,PI,TAU,sin,cos,sqrt,pow,max,min,abs,V,random,pigment,path} from './snow-geometry.js';

// Ruled velvet ribbons, with gathered folds, brass selvedges and cut ends.
// All the vertices on an edge share the same wind and bend weights.
function cloth(){
 const data=new Batch(),sprig=new Batch(),metal=new Batch(),rng=random(154392);
 const silk=0xbf071e,lacquer=0x7c0412,braid=0xe7aa48;
 function strip(line,normal,halfWidth,turn,tail=0){
   const curve=path(line);
   const length=tail?147:88;
   function sample(s,v){
     const side=v*2-1,heft=halfWidth(s);
     const u=s-(tail?.024*pow(s,14)*(1.-abs(side)):0);
     const p=curve.getPoint(u);
     const dir=curve.getTangent(u);
     const away=normal(u,dir);
     away.addScaledVector(dir,-away.dot(dir)).normalize().applyAxisAngle(dir,turn(u));
     const n=V().crossVectors(dir,away);
     const pinch=tail?pow(1.-u,8.):pow(abs(2*u-1.),4);
     const front=.205*side*side+.139*pinch*sin(11.*side+u*3.)+.024*sin(7.2*side+u*10.);
     p.addScaledVector(away,heft*side).addScaledVector(n,heft*front);
     return p
   }
   const mask=tail?11:0;
   data.patch(length,24,(s,v)=>{
     const p=sample(s,v);
     const ripple=pow(.5-.5*cos(2*PI*v),4)*.136+.056*sin(v*17+s*9);
     return [p,tail?silk:pigment(lacquer,silk,.894-.18*cos(5*s)),.933+ripple,mask]
   },false);
   for(const edge of [.018,.982]){
     const points=Array.from({length:length+1},(_,j)=>sample(j/length,edge));
     data.branch(points,tail?.012:.014,braid,length*2,6,mask+1);
     const inner=points.map((_,j)=>sample(j/length,edge<.5?.06:.94));
     data.branch(inner,.0058,0xffcc76,length*2,5,mask+1);
     for(let k=0;k<length;k+=2){
        data.branch([points[k],inner[k+1]],.005,braid,1,4,mask+1);
     }
   }
 }
 for(let sign of [-1,1]){
   const L=sign===1?1.951:2.103;
   const rot=sign===1?.761:2.93;
   const D=V(cos(rot),sin(rot),0),B=V(-sin(rot),cos(rot),0);
   const line=Array.from({length:29},(_,i)=>{
     const u=i/28,h=sin(u*PI);
     return D.clone().multiplyScalar(.084+L*pow(h,.925)).addScaledVector(B,.15*sin(TAU*u)*sign+.102*h*h)
       .add(V(0,.014,.509*sin(u*TAU)+.167*h-.14))
   });
   strip(line,()=>B.clone(),u=>.121+.517*pow(max(.0,sin(PI*u)),.701),u=>sign*(.146+.452*cos(u*4.8))+.153*sin(u*PI))
 }
 const outward=(u,d)=>V(-d.y,d.x,.0).normalize();
 strip([[0,0,-.21],[-.471,-.806,-.321],[-1.29,-1.516,-.481],[-2.389,-2.078,-.58],[-2.746,-2.967,-.487],[-2.58,-3.46,-.029],[-3.27,-4.065,.213],[-3.107,-4.81,.05]],
   outward,u=>.102+.236*(1.-(1.-u)**7),u=>.21+6.1*u-.235*sin(u*9),1);
 strip([[0,.138,-.14],[-.733,-.577,-.393],[-1.368,-1.736,-.32],[-1.904,-2.924,-.429],[-1.747,-3.97,-.223],[-2.14,-4.79,.065],[-3.176,-5.149,.012],[-4.027,-4.996,.029],[-5.217,-5.039,-.11],[-5.877,-5.583,-.216]],
   outward,u=>.134+.238*(1.-(1.-u)**9)-.112*u**3,u=>.33+u*7.4+.81*sin(10*u-.83),1);
 data.ell(V(0,.071,.146),.304,.316,.223,0xaa0919,-.32,17,26,0);
 for(let k=0;k<3;k++){
   const end=[[-1.25,1.247,-.437],[-.395,1.57,-.235],[.17,1.185,-.266]][k];
   const a=V(-.08,.18,.04),b=V(...end);
   sprig.branch([a,b],.02,0x8e5e2a,3,6,3);
   const v=b.clone().sub(a).normalize(),cross=V(-v.y,v.x,0);
   for(let j=0;j<118;j++){
     const t=.26+.74*j/118,r=.118+rng()*.212,ph=j*2.397;
     const from=a.clone().lerp(b,t);
     const tip=from.clone().addScaledVector(v,r*.914).addScaledVector(cross,cos(ph)*r).add(V(0,0,r*sin(ph)*.81));
     const green=pigment(0x07502d,0x8c9c4c,rng());
     sprig.branch([from,tip],f=>.024*(1.-.916*f),green,2,4,3)
   }
 }
 for(const sign of [-1,1]){
    const v=V(sign,sign<0?.517:.84,.236).normalize(),B=V(-v.y,v.x,.154);
    sprig.patch(38,12,(u,t)=>{
      const w=t*2-1;
      const p=v.clone().multiplyScalar(.02+u*1.135);
      p.addScaledVector(B,w*(.204-.053*cos(u*9*PI))*sin(u*PI));
      p.z+=.151*(1.-w*w)*sin(u*PI)+.063*sin(5*u);p.y+=.203;
      return [p,0x134626,1.-w*w*.32,3]
    },false)
 }
 for(const [x,y,z,size]of [[-.3,.42,.29,.14],[-.09,.643,.227,.16],[.13,.446,.33,.14],[.364,.315,.263,.133],[-.019,.333,.353,.11]]){
   sprig.bead(V(x,y,z),size,0xe3091e,4,15)
 }
 const h=V(.009,-.106,.391);
 const rad=.287;
 metal.bead(h,rad,0xffb83f,2,39);
 const circ=(a,r)=>V(h.x+r*cos(a),h.y-.003,h.z+r*sin(a));
 metal.branch(Array.from({length:56},(_,i)=>circ(TAU*i/55,rad)),.016,0xf8b341,2*56,7,2);
 metal.branch([V(-.091,.129,.384),V(-.085,.278,.269),V(0,.31,.236),V(.089,.274,.237),V(.093,.119,.356)],.028,braid,17,8,2);
 for(let sign of [-1,1]){
   const marks=[];
   for(let i=0;i<=13;i++){
     const a=.373+i*.077;
     marks.push(V(h.x+sign*rad*sin(a)*.388,h.y-rad*cos(a),h.z+rad*sin(a)*.932))
   }
   metal.branch(marks,.014,0x1d0902,17,7,5);metal.bead(marks.at(-1),.037,0x270f00,5,11)
 }
 return {data,sprig,metal,center:h}
}
export function ribbon(renderer,camera,u){
 const {data,sprig,metal,center}=cloth();
 const layer=new THREE.Scene(),bundle=new THREE.Group();
 const opacity={value:1},bell=new THREE.Group(),screen=V();
 layer.add(bundle);bundle.add(bell);
 const velvet=new THREE.ShaderMaterial({uniforms:{clock:u.clockTime,opacityValue:opacity,signal:u.signal},
 transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:true,vertexColors:true,
 vertexShader:`
  attribute float winterTrim;
  uniform float clock;
  varying vec3 n,coord,paint;
  varying float tag;
  void main(){
    vec3 pts=position;
    if(winterTrim>10.){
      float k=smoothstep(.12,5.4,-position.y);
      pts.x+=k*(.185*sin(clock*.92+.6*pts.y)+.081*sin(clock*1.325+pts.x));
      pts.y+=k*(.093*sin(clock*.98-pts.x*.84)+.054*cos(.711*clock+pts.z));
      pts.z+=k*.174*cos(clock*1.253+.763*pts.x+pts.y);
    }
    tag=mod(winterTrim,11.);
    coord=position;paint=color;
    n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pts,1.);
  }`,
 fragmentShader:`
   uniform float opacityValue,signal,clock;
   varying vec3 n,coord,paint;
   varying float tag;
   float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
   void main(){
     vec3 normal=normalize(n);
     if(normal.z<0.)normal=-normal;
     float rim=pow(1.-max(0.,normal.z),3.);
     vec3 L=normalize(vec3(-.66,1.,.51));
     vec3 key=normalize(vec3(-.61,.72,1.73));
     float high=pow(max(0.,dot(key,normal)),25.);
     float light=max(.0,dot(L,normal));
     float twinkle=grain(floor(coord.xy*229.+coord.z*116.));
     vec3 c=paint*(.21+.94*light)+paint*high*.22;
     float shadow=1.-.4*exp(-length(coord.xy)*2.49);
     if(tag<.5){
        vec2 slope=coord.xy+coord.z*vec2(.82,.784);
        float silk=sin(330.*slope.y+6.*cos(7.*slope.x));
        float grainSize=.5+.5*twinkle;
        float stripes=.025*silk*(1.-smoothstep(1.1,3.,length(fwidth(slope*330.))));
        c*=shadow*(.87+.26*twinkle+stripes);
        c+=vec3(.453,.046,.055)*rim*(.62+twinkle*.58);
        c+=vec3(.314,.041,.067)*high*grainSize;
     }else if(tag<2.5){
        float glint=pow(max(0.,dot(normal,key)),88.);
        vec3 r=reflect(vec3(0.,0.,-1.),normal);
        float ridge=pow(1.-abs(sin(.35+2.84*r.y)),6.);
        float stripe=pow(max(0.,sin(2.76*r.y+.82)),4.);
        float fleck=pow(max(0.,dot(r,normalize(vec3(.727,.25,.39)))),36.);
        vec3 gold=vec3(1.,.515,.132);
        c=gold*(.055+.532*light+.797*stripe+.76*ridge+rim*.672);
        c+=vec3(1.,.84,.541)*(glint*2.47+fleck*1.76+high*.42);
        if(tag<1.45)c+=gold*(.051+.71*twinkle);
        if(tag>1.45)c+=gold*(.05+.63*glint)*exp(-max(.0,signal)*2.)*step(0.,signal);
     }else if(tag<4.5){
        c+=vec3(1.,.928,.72)*pow(high,2.31)*.79+vec3(.432,.684,.627)*rim*.24;
        if(tag<3.5)c+=pow(light,6.)*vec3(.3,.39,.33);
     }
     gl_FragColor=vec4(pow(max(vec3(.001),c),vec3(.4545)),opacityValue);
   }`});
 for(const [mesh,name,holder] of [[data,'金边红丝带',bundle],[sprig,'冬青和松叶',bundle],[metal,'圣诞铃',bell]]){
   const item=mesh.mesh(name);item.material.dispose();item.material=velvet;
   item.castShadow=false;item.frustumCulled=false;holder.add(item)
 }
 let tap=0;
 function draw(time,wide,yaw,fit,active){
   const a=THREE.MathUtils.smoothstep(wide,.31,.946);
   const fade=(1.-THREE.MathUtils.smoothstep(fit,1.24,1.79))*a*active;
   opacity.value=fade;tap=0;if(fade<=.004)return;
   const swing=u.signal.value;
   bell.rotation.z=swing>0&&swing<3?.51*sin(swing*17)*Math.exp(-2.9*swing):0;
   // The bow hangs from the viewing-side rim, its depth revealing the pleats.
   bundle.quaternion.copy(camera.quaternion);
   bundle.position.set(-3.278,3.305,1.99).applyQuaternion(camera.quaternion);
   bundle.rotateY(.151*sin(yaw));bundle.rotateZ(.028*sin(time*.54)+.056*sin(yaw));
   const crop=THREE.MathUtils.smoothstep(camera.aspect,.62,1.54);
   bundle.scale.setScalar(.672+.29*crop);
   bundle.updateMatrixWorld(true);
   screen.copy(center).applyMatrix4(bell.matrixWorld).project(camera);
   const r=.5*innerHeight*camera.projectionMatrix.elements[5]/(camera.position.length()-2.);
   tap=max(19,r*.461*bundle.scale.x);
   const ac=renderer.autoClear;
   renderer.autoClear=false;
   renderer.clearDepth();renderer.render(layer,camera);
   renderer.autoClear=ac;
 }
 function hit(x,y){return tap>0&&Math.hypot(x-(screen.x+1)*innerWidth*.5,y-(1.-screen.y)*innerHeight*.5)<tap}
 return {draw,hit,screen}
}
