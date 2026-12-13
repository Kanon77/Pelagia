import * as THREE from './vendor/three.module.js';

export const lampCount=132;
export const starCenter=new THREE.Vector3(1.21,3.7925,-1.171);

// The geometry, its glow and the travelling reflections share a clock.
// x = idle seconds, y = seconds since touch, z = envelope, w = motion allowed.
export const garland=`
 uniform vec4 treeLight;
 const vec3 top=vec3(${starCenter.toArray().join(',')});
 float crest(float t,float width){
   float x=clamp(1.-abs(t)/width,0.,1.);
   return x*x*(3.-2.*x);
 }
 float arrival(float i,float y){
   return .26+2.30*mix(clamp((3.36-y)*.19,0.,1.),1.-i/${lampCount-1}.,.42);
 }
 vec3 starPose(vec3 p){
   float t=treeLight.y;
   if(t<0.||t>1.51||treeLight.w<.5)return p;
   vec3 q=p-top;
   float opening=crest(t-.41,.33);
   float tilt=.106*opening-.053*crest(t-.87,.39);
   q.xy+=vec2(-q.y,q.x)*tilt;
   return top+q*(1.-.081*crest(t-.09,.09)+.156*opening+.045*crest(t-1.04,.46));
 }
 // Lamps are numbered along the wire, starting at the foot of the tree.
 // Each lamp and its sprite get the same slow tide and the same bright crest.
 vec2 lampLight(float i,float y){
   float t=treeLight.x,age=treeLight.y;
   float tide=.5+.5*cos(.327*i+t*1.88+.43*sin(i*.113-t*.7));
   float twinkle=.5+.5*cos(i*2.486-t*2.73);
   float idle=.046+.91*tide*tide+.21*twinkle*twinkle+1.06*crest(twinkle-1.,.069)*tide;
   if(age<0.)return vec2(mix(.83,idle,treeLight.w),0.);
   float a=age-arrival(i,y);
   float wave=crest(a,.315)+.43*crest(a-.69,.26);
   float trail=smoothstep(-.23,.21,a)*(1.-smoothstep(.71,2.25,a));
   float light=treeLight.z*mix(.86,1.96*wave+.68*trail,treeLight.w);
   return vec2(mix(.83,idle,treeLight.w),light);
 }
 vec2 starLight(){
   float t=treeLight.x,a=treeLight.y;
   float pulse=crest(a-.38,.38)+.39*crest(a-.97,.44);
   return vec2(.87+treeLight.w*(.146*sin(t*2.4)+.31*crest(cos(t*1.82)-1.,.13)),
               treeLight.z*mix(.65,.26+1.76*pulse,treeLight.w));
 }
`;

// One extra attribute on the existing pearl mesh. All vertices of one bead
// have the same ID. Negative IDs distinguish the wire and berries from the star.
export function treeLights(u,gems,bulbs,starStart,tips){
 const ids=new Float32Array(gems.geometry.attributes.position.count).fill(-2);
 ids.fill(-1,starStart);
 // Kinds 0, 1 and 2 are lamps, star tips and centre. 3 and 4 are
 // the short-lived motes shed by the star and string respectively.
 const xyz=[],params=[];
 function add(p,radius,power,index,kind){
   xyz.push(p.x,p.y,p.z);params.push(radius,power,index,kind)
 }
 for(const [i,[p,size,power,start]]of bulbs.entries()){
   ids.fill(i,start,bulbs[i+1]?.[3]??starStart);
   add(p,size,power,i,0);
   // The sparks originate on real bulbs. They share the same draw call and
   // are clipped entirely outside the short illuminated part of their path.
   if(i%2===0)add(p,.163+.121*((i*37%67)/67),1,i,4);
 }
 gems.geometry.setAttribute('lampID',new THREE.BufferAttribute(ids,1));
 for(const [i,p]of tips.entries()){
   add(p,.545,1.13,i,1);
   for(let j=0;j<5;j++)add(p,.183+.074*(j%3),1,i*5+j,3);
 }
 add(starCenter,2.31,1.42,0,2);

 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 g.setAttribute('shimmer',new THREE.Float32BufferAttribute(params,4));
 // Give the glow coverage in empty air as well. Add RGB in linear light and
 // keep opaque surfaces opaque for the glass/depth compositor.
 const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
   blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
   blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
   vertexShader:garland+`
    attribute vec4 shimmer;
    uniform float macro,cutDistance,noel,signal,treeClip;
    uniform vec2 viewport;
    varying vec3 state;
    void main(){
     float i=shimmer.z,kind=shimmer.w,t=treeLight.x,a=treeLight.y;
     vec3 p=position;
     float size=shimmer.x,power=shimmer.y,ray=0.,white=0.;
     float lift=.064;
     if(kind<.5){
       vec2 k=lampLight(i,p.y);
       float bell=crest(signal*.96-i*.0228-.1,.287);
       power*=k.x+.89*k.y+.51*bell;
       size*=.83+.173*k.x+.106*k.y;
       ray=.42*smoothstep(1.2,2.1,k.x)+.39*k.y;
       white=.126*k.y;
     }else if(kind<2.5){
       p=starPose(p);
       vec2 k=starLight();
       float flash=crest(cos(i*1.257-t*2.58)-1.,.28)*treeLight.w;
       if(kind<1.5){
         ray=.08+.8*flash+.286*k.y;
         power*=.24*k.x+.59*k.y+1.54*flash;
         size*=.94+.218*k.y+.37*flash;
       }else{
         lift=.254;
         ray=.18+.174*k.x+.22*k.y;
         power*=.60*k.x+.27*k.y;
         size*=1.+.15*k.y;
       }
       white=.086+.073*k.y;
     }else{
       float seed=fract(.618034*i+.238);
       float delay=kind<3.5?.21+.39*seed:arrival(i,p.y)+.155*seed;
       float age=(a-delay)/(.86+.76*fract(.75488*i+.212));
       if(treeLight.w<.5||age<=.0||age>=1.){
         gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
       }
       float arc=age*(2.-age);
       if(kind<3.5){
         float angle=floor(i*.2)*1.256637+(seed-.5)*1.44;
         p=starPose(p);
         p.xy+=vec2(sin(angle),cos(angle))*(.44+.65*seed)*arc;
         p.y-=1.29*age*age+.09*arc;
         p.z+=sin(17.69*i)*arc*.56;
         p*=min(1.,4.76/length(p));
       }else{
         float angle=i*2.4+age*1.74;
         p.xz+=arc*vec2(cos(angle),sin(angle))*.49;
         p.y+=age*(p.y>2. ? .24 : .51+.58*seed);
       }
       float fade=smoothstep(0.,.14,age)*(1.-smoothstep(.33,1.,age));
       float glint=crest(age-.44,.32);
       power=fade*(2.05+1.87*glint);
       size*=.77+.47*glint;
       ray=.17+.54*glint;white=.064+.71*seed;
     }
     vec4 v=modelViewMatrix*vec4(p,1.);
     float range=max(.05,-v.z);
     v.xyz*=1.-min(.42,lift/range);
     gl_Position=projectionMatrix*v;
     gl_PointSize=clamp(.5*viewport.y*projectionMatrix[1][1]*size/range,1.,196.);
     float depth=smoothstep(max(.43,cutDistance+.11),max(1.56,cutDistance+1.49),range);
     depth*=smoothstep(treeClip+.04,treeClip+.57,range);
     state=vec3(power*depth*noel*(1.-.5*macro),ray,clamp(white,0.,1.));
    }`,
   fragmentShader:`
    varying vec3 state;
    void main(){
     vec2 delta=abs(gl_PointCoord-.5);
     float d=length(delta);
     float face=exp(-15.*d)+.178*exp(-7.*d);
     float rays=exp(-72.*min(delta.x,delta.y))*(1.-smoothstep(.0,.48,d));
     float halo=(face+.31*state.y*rays)*(1.-smoothstep(.29,.5,d));
     float strength=state.x*halo;
     vec3 hue=mix(vec3(1.,.371,.045),vec3(.94,.875,.72),state.z);
     gl_FragColor=vec4(hue*strength,min(.98,strength*1.18));
    }`});
 const out=new THREE.Points(g,mat);out.name='珍珠灯的水中散射';out.renderOrder=3;
 return out
}
