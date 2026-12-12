import * as THREE from './vendor/three.module.js';

// Refract a pair of planar grids into two receiver planes, measuring the
// change in projected area. Folded rays accumulate additively. The upper
// plane is sampled by swimmers, the lower one mainly by the reef.
export function makeSunMap(renderer,u,waveCode,wakes){
 const size=616;
 const view=new THREE.Scene(),camera=new THREE.Camera();
 const target=new THREE.WebGLRenderTarget(size,size,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,depthBuffer:false});
 u.sunMap={value:target.texture};
 const mat=new THREE.ShaderMaterial({
   uniforms:u,
   vertexShader:waveCode+wakes+`
     varying vec2 initial,landed;
     flat varying float side;
     void main(){
       vec2 p=position.xy;
       float z=wave(p);
       vec2 g=(vec2(wave(p+vec2(.024,0.)),wave(p+vec2(0.,.024)))-z)/.024;
       vec3 w=wakeAt(p);
       float rough=.744/(1.+rain*.66);
       vec3 normal=normalize(vec3(-g.x*rough-w.y,1.,-g.y*rough-w.z));
       vec3 down=refract(-sunlight,normal,.7493);
       vec3 avg=refract(-sunlight,vec3(0.,1.,0.),.7493);
       side=float(gl_InstanceID);
       float depth=mix(1.64,4.737,side)+w.x+z;
       landed=p+depth*(down.xz/max(.4,-down.y)-avg.xz/max(.4,-avg.y));
       initial=p;
       wp=vec3(p.x,surface,p.y);
       gl_Position=vec4(landed/7.6,0.,1.);
     }`,
   fragmentShader:`
     varying vec2 initial,landed;
     flat varying float side;
     void main(){
       vec2 sx=dFdx(initial),sy=dFdy(initial);
       vec2 x=dFdx(landed),y=dFdy(landed);
       float source=abs(sx.x*sy.y-sx.y*sy.x);
       float projection=abs(x.x*y.y-x.y*y.x);
       float intensity=min(1.,.148*source/max(1.e-8,projection));
       gl_FragColor=vec4(intensity*(1.-side),intensity*side,0.,1.);
     }`,
   side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending
 });
 function pane(n){
   const plane=new THREE.PlaneGeometry(15.9,15.9,n,n);
   const geo=new THREE.InstancedBufferGeometry();
   geo.setAttribute('position',plane.getAttribute('position'));geo.setIndex(plane.index);geo.instanceCount=2;
   return geo;
 }
 const hi=pane(225),lo=pane(117);
 const grid=new THREE.Mesh(hi,mat);grid.frustumCulled=false;view.add(grid);
 let time=-1,x=-2;
 function illuminate(low,t){
   if(Math.abs(time-t)<(low?.042:.011)&&Math.abs(x-u.sunlight.value.x)<.002)return;
   time=t;x=u.sunlight.value.x;
   grid.geometry=low?lo:hi;
   renderer.setRenderTarget(target);renderer.render(view,camera);
 }
 return {target,illuminate};
}