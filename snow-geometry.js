// Static mesh builder for the winter decorations. Each coloured patch is
// indexed directly in its material batch, including its thread or light mask.
import * as T from './vendor/three.module.js';
import {garland} from './garland.js';
export const V=(...args)=>new T.Vector3(...args);
export const {PI,sin,cos,sqrt,pow,abs,min,max}=Math,TAU=PI*2;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const random=(s)=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
export const path=points=>new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:V(...p)));
const pigments=new Map();
function paint(c){
 if(c.isColor)return c;
 if(!pigments.has(c))pigments.set(c,new T.Color(c));
 return pigments.get(c)
}
export function pigment(a,b,t){return paint(a).clone().lerp(paint(b),t)}
export class Batch{
 constructor(){this.xyz=[];this.ink=[];this.cells=[];this.tags=[]}
 patch(n,m,sample,wrap=true){
   const start=this.tags.length,cols=wrap?m:m+1;
   for(let i=0;i<=n;i++)for(let j=0;j<cols;j++){
     const [p,tint,gain=1,mask=0]=sample(i/n,j/m,i,j);
     const col=paint(tint);
     this.xyz.push(p.x,p.y,p.z);
     this.ink.push(col.r*gain,col.g*gain,col.b*gain);this.tags.push(mask);
     if(i===n||j===m)continue;
     const a=start+i*cols+j,b=start+i*cols+(j+1)%cols;
     this.cells.push(a,b,a+cols,b,b+cols,a+cols)
   }
 }
 ell(p,rx,ry,rz,c,angle=0,latitude=7,side=11,mask=0){
   const ca=cos(angle),sa=sin(angle);
   this.patch(latitude,side,(u,v)=>{
     const a=u*PI,h=max(.0004,sin(a)),x=cos(v*TAU)*rx*h,y=ry*cos(a);
     return [V(x*ca-y*sa+p.x,x*sa+y*ca+p.y,p.z+sin(v*TAU)*rz*h),c,1,mask]
   })
 }
 bead(p,r,c,mask=0,k=6){this.ell(p,r,r,r,c,0,k,k+3,mask)}
 branch(samples,r,c,n=9,sides=7,mask=0,texture=0){
   const curve=samples.getPoint?samples:path(samples);
   let base,dx,dy,rad,tip;
   this.patch(n,sides,(u,v,i,j)=>{
     if(!j){
       base=curve.getPoint(u);const dir=curve.getTangent(u);
       if(!i)dx=abs(dir.x)<.85?V(1,0,0):V(0,1,0);
       dy=V().crossVectors(dir,dx).normalize();dx=V().crossVectors(dy,dir).normalize();
       rad=typeof r==='function'?r(u):r;
       tip=typeof c==='function'?c(u):c
     }
     const w=rad*(1+texture*(.057*sin(26*u+v*TAU*3)+.068*cos(3*u+v*TAU*4)));
     const p=base.clone().addScaledVector(dx,w*cos(v*TAU)).addScaledVector(dy,w*sin(v*TAU));
     return [p,tip,1.+texture*.071*cos(6.28*v+u*12),mask]
   })
 }
 mesh(name,kind='coral',roughness=.8){
   const geo=new T.BufferGeometry();
   for(const [key,val,n]of [['position',this.xyz,3],['color',this.ink,3],['winterTrim',this.tags,1]])geo.setAttribute(key,new T.Float32BufferAttribute(val,n));
   geo.setIndex(this.cells);geo.computeVertexNormals();geo.computeBoundingSphere();
   const m=new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide});
   m.customProgramCacheKey=()=>('holiday-'+kind);
   m.onBeforeCompile=shader=>{
     const pearl=kind==='pearl';
     const body=pearl?`
       if(lampID>-.5){
         vec2 k=lampLight(lampID,position.y);
         lustre*=.92*k.x+.86*k.y;
       }else if(lampID>-1.5){
         vec2 k=starLight();
         transformed=starPose(position);
         lustre*=.72*k.x+.23*k.y;
       }
     `:'';
     shader.vertexShader=(pearl?garland+'attribute float lampID;\n':'')+
       'attribute float winterTrim;varying float lustre;varying vec3 pattern;\n'+
       shader.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         lustre=winterTrim;pattern=position;
         ${body}
       `);
     shader.fragmentShader='varying float lustre;varying vec3 pattern;\n'+shader.fragmentShader;
     if(kind==='knit')shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 uv=vec2(atan(pattern.z,pattern.x)*8.4,pattern.y*87.);
       float ribs=abs(fract(uv.x)-.5);
       float cord=fract(uv.y-.72*ribs);
       float stitch=sin(6.283*cord)*smoothstep(.0,.074,ribs)*(1.-smoothstep(.41,.5,ribs));
       float grain=hash(floor(vec2(pattern.x+.7*pattern.z,pattern.y)*1240.));
       float detailed=1.-smoothstep(.46,1.2,length(fwidth(uv)));
       diffuseColor.rgb*=1.+detailed*(.282*stitch-.16*smoothstep(.414,.49,ribs)+.236*(grain-.5));
     `);
     if(kind==='coral')shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 etch=pattern.xy+vec2(pattern.z*.467,pattern.z*.826);
       vec4 surfaceGrain=texture2D(wind,etch*.98);
       float pore=smoothstep(.68,.94,surfaceGrain.g);
       diffuseColor.rgb*=.813+.38*surfaceGrain.r+.26*pore;
     `);
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       float sheen=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
       outgoingLight+=.124*sheen*sheen*sqrt(max(diffuseColor.rgb,vec3(.0001)));
       float glow=${pearl?'1.':'.92+.084*sin(pattern.y*3.13+1.67*clockTime+pattern.x)'};
       outgoingLight+=max(0.,lustre)*diffuseColor.rgb*glow;
       #include <opaque_fragment>
     `);
   };
   const obj=new T.Mesh(geo,m);
   obj.name=name;obj.castShadow=true;obj.receiveShadow=true;
   return obj
 }
}
