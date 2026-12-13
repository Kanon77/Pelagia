import {makeOptics} from './optics.js';
import * as THREE from './vendor/three.module.js';

import {atmosphere} from './sky.js';
// Search the directional depth map for the occluding surface. A short gap
// casts a fine shadow. A swimming animal casts a wide penumbra on the sand.
const softer=THREE.ShaderChunk.shadowmap_pars_fragment.replace(
 /#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/,
 `#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT )
       vec2 texel=vec2(1.)/shadowMapSize;
       float phase=6.283185*fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
       vec2 v=vec2(cos(phase),sin(phase));
       const mat2 rotateDisk=mat2(-.73737,.67549,-.67549,-.73737);
       float cover=0.,blocks=0.;
       for(int k=0;k<8;k++){
         vec2 st=shadowCoord.xy+texel*v*(.52+float(k)*2.14);
         float fragment=unpackRGBAToDepth(texture2D(shadowMap,st));
         float gap=shadowCoord.z-fragment;
         float hit=step(.00167,gap);
         cover+=gap*hit;blocks+=hit;
         v=rotateDisk*v;
       }
       float radius=clamp(1.41+(cover/max(1.,blocks))*shadowMapSize.x*(.144+.09*cloud),1.32,22.);
       float z=shadowCoord.z;
       float sumLight=0.;
       for(int k=0;k<20;k++){
         float len=radius*sqrt((.31+float(k))*.05);
         vec2 offset=texel*v*len;
         sumLight+=texture2DCompare(shadowMap,shadowCoord.xy+offset,z-.000072*len);
         v=rotateDisk*v;
       }
       shadow=sumLight*.05;
   #elif defined( SHADOWMAP_TYPE_VSM )`);
// Pigments over the coarse geometry. Noise is anchored in habitat space so
// a rotating camera never makes the mineral veins drift over the surface.
function dyeReef(fragment,name){
  if(!name)return fragment;
  let colour='';
  if(name==='礁石'||name==='含贝屑砂岩层'||name==='贝屑与卵石'){
    colour=`
      vec2 st=vec2(wp.x-.67*wp.z,wp.y+.432*wp.x+.26*wp.z);
      vec4 ridges=texture2D(wind,st*.11);
      vec4 stain=texture2D(wind,.13*wp.yz-.044*wp.xy+.017*ridges.gb);
      vec4 fine=texture2D(wind,.752*st+stain.rg*.018);
      float ledge=wp.y+.107*wp.x-.063*wp.z+.096*ridges.r+.024*stain.r;
      float vein=smoothstep(.76,.988,cos(ledge*61.+3.4*ridges.r+.84*fine.r));
      float shearing=pow(max(0.,sin(27.7*ledge+1.8*stain.r)),6.);
      float patch=smoothstep(.35,.74,.67*stain.r+.33*ridges.r+.24*(fine.r-.5));
      vec3 cap=vec3(.176,.203,.061)*(.47+.68*stain.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,cap,.64*patch);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.264,.086,.074),.52*smoothstep(.57,.81,fine.b+.169*(stain.g-.5)));
      diffuseColor.rgb*=.514+.53*ridges.b+.34*fine.g+.116*stain.r-.245*shearing;
      diffuseColor.rgb+=vec3(.043,.034,.021)*vein*(.7+stain.b);
    `.replaceAll('patch','algae');
  }else if(name==='潮纹细沙'){
    colour=`
      vec2 xz=wp.xz;
      vec4 map0=texture2D(wind,.116*xz);
      vec4 grains=texture2D(wind,xz*1.55+map0.rg*.06);
      float groove=sin(37.*wp.x+7.6*wp.z+map0.r*4.61);
      diffuseColor.rgb*=.652+.314*map0.r+.31*grains.r+.068*groove;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.184,.125,.068),smoothstep(.84,.982,grains.g)*.76);
    `;
  }else if(name==='鹿角珊瑚与海扇'||name==='珊瑚盘与海绵'||name==='潮间带生物'){
    colour=`
      vec2 st=vec2(wp.x*.8+wp.z*.58,wp.y+.42*wp.z);
      vec4 pores=texture2D(wind,st*1.168);
      vec4 tide=texture2D(wind,st*.269+.016*pores.rb);
      float cups=dot(pores.gb-.5,pores.gb-.5);
      diffuseColor.rgb*=.717+.318*pores.r+.198*tide.r;
      diffuseColor.rgb+=vec3(.111,.099,.076)*(1.-smoothstep(.001,.013,cups))*tide.r;
    `;
  }
  return fragment.replace('#include <color_fragment>','#include <color_fragment>\n'+colour);
}
// A seamless, two-channel texture for the light focused by ripples.
function lattice(){
 const n=384, k=8, d=new Uint8Array(n*n*4);
 let seed=45933; const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const sites=Array.from({length:k*k},()=>[rnd()*.92+.04,rnd()*.92+.04]);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=i*k/n,v=j*k/n,x=u+.21*Math.sin(v*Math.PI/2)+.09*Math.cos((2*u+v)*Math.PI/2),
   y=v+.17*Math.cos(x*Math.PI/2)+.07*Math.sin((x-2*v)*Math.PI/2);
   let a=20,b=20;
   for(let p=Math.floor(y)-1;p<=Math.floor(y)+1;p++)for(let q=Math.floor(x)-1;q<=Math.floor(x)+1;q++){
     const [sx,sy]=sites[(p+k)%k*k+(q+k)%k];
     let dist=(p+sy-y)**2+(q+sx-x)**2;
     if(dist<a){b=a;a=dist}else b=Math.min(b,dist);
   }
   const z=(j*n+i)*4,e=Math.sqrt(b)-Math.sqrt(a);
   d[z]=255*Math.exp(-15*e);d[z+1]=Math.min(255,300*Math.sqrt(a));d[z+2]=rnd()*255;d[z+3]=255;
 }
 const tex=new THREE.DataTexture(d,n,n);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
const waveCode=`
uniform vec3 cycle;
uniform float noel, procedural, clockTime, dusk, dark, cloud, rain, snow, morning, aspect, zoom;
uniform vec3 sunlight;
uniform sampler2D sky, ripple, sunMap;
uniform vec2 viewport;
varying vec3 wp;
const float surface=2.05;
float hash(vec2 p) {return fract(sin(dot(mod(p,1000.),vec2(123.4,345.6)))*4578.35);}
float wave(vec2 p) {
 float t=clockTime;
 vec2 q=p+0.12*vec2(sin(2.6*p.y+t*.7),cos(p.x*3.1+t*.9));
 return (sin(q.x*4.+q.y*2.+t*1.3)*.016+sin(q.y*7.3-q.x*3.1-t*1.8)*.011+
 sin(q.y*4.+q.x*9.2+t*2.7)*.006+sin(q.y*18.-q.x*12.+t*1.8)*.004+sin(q.x*29.+t*3.)*.0025)*(1.+rain*.9);
}
`;
const common=waveCode+`${atmosphere}
vec3 skyColor(vec2 uv) {
 vec3 result=vec3(0.);
 if(procedural>.5){result=skyShader(uv);}else{
 vec2 crop=min(vec2(1.),vec2(aspect/1.7778,1.7778/aspect));
 vec2 st=(uv-.5)*crop+.5;
 vec3 c=textureLod(sky,clamp(st,.002,.998),0.).rgb;
 float l=dot(c,vec3(.27,.64,.09));
 float horizon=1.-smoothstep(.0,.56,abs(uv.y-.36));
 vec3 amber=mix(vec3(.55,.53,.74),vec3(1.,.71,.47),horizon);
 c=mix(c, (l*.74+.28)*amber+vec3(.10,.003,.026),dusk);
 c=mix(c,vec3(.026,.06,.135)+vec3(.094,.207,.35)*l*l*(.32+.68*horizon),dark);
 c=mix(c,vec3(.6,.72,.81)*(.14+.8*l)*(1.-dark*.73),cloud*.72);
 result=c;
 }
 return result;
}
float caustic(vec2 p) {
 vec2 uv=.5+p/15.2;
 return max(0.,textureLod(sunMap,uv,.9).r*5.47-.47);
}
float focusLight(vec3 pt) {
 vec3 toward=-refract(-sunlight,vec3(0.,1.,0.),.7493);
 float h=max(0.,surface-pt.y);
 vec2 st=pt.xz+h*toward.xz/max(toward.y,.44);
 vec2 uv=.5+st/15.2;
 float lod=max(.63,min(2.06,log2(max(1.,length(fwidth(st))*40.6))));
 vec2 k=textureLod(sunMap,uv,lod).rg;
 float area=mix(k.x,k.y,smoothstep(1.55,4.58,h));
 float edge=1.-smoothstep(6.24,7.49,max(abs(st.x),abs(st.y)));
 return clamp((area-.145)*6.32,-.76,3.52)*edge*smoothstep(.0,.73,h);
}
float beam(vec3 p){
 vec3 tilt=-refract(-sunlight,vec3(0.,1.,0.),.7493);
 float u=p.x-tilt.x*p.y/max(.39,tilt.y)-.21*p.z;
 float x=u*.077+clockTime*.009;
 return pow(texture2D(ripple,vec2(x,.035+clockTime*.013)).g,2.)*.65+texture2D(ripple,vec2(x*1.8,.18+clockTime*.009)).r*.35;
}
vec3 waterColor(float y){
 float h=clamp((y+3.4)/5.45,0.,1.);
 vec3 col=mix(vec3(.021,.118,.182),vec3(.023,.398,.464),sqrt(h));
 col=mix(col,vec3(.408,.794,.767),pow(h,3.78));
 col=mix(col,col*vec3(.88,.77,.71)+vec3(.22,.047,.03)*h,dusk);
 col=mix(col,vec3(.21,.467,.538)*(.61+.69*h),snow*.74);
 col=mix(col,vec3(.043,.394,.367)*(.63+1.30*h),morning*.79);
 col=mix(col,col*vec3(.96,1.063,.91),cycle.x);
 col=mix(col,col*vec3(1.07,.96,.936)+vec3(.034,.014,.002)*h,cycle.y);
 col=mix(col,col*vec3(1.04,.968,1.097)+vec3(.031,.018,.028)*h,cycle.z*(1.-snow));
 col*=1.-dark*.49-cloud*.15;
 if(noel>.001){
   vec3 bay=mix(vec3(.002,.081,.167),vec3(.008,.404,.43),h);
   bay+=vec3(.046,.269,.248)*h*h*h;
   col=mix(col,bay+col*.07,noel*(.41+.58*dark));
 }
 return col;
}
`;
const vert=`varying vec3 wp;
void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
export function ocean(scene,renderer){
 const sky=window.PURE_CODE?null:new THREE.TextureLoader().load('assets/lagoon.jpg');
 // Background and glass shaders operate in display space, scene meshes in linear space.
 const u={noel:{value:0},cycle:{value:new THREE.Vector3()},procedural:{value:+!!window.PURE_CODE},clockTime:{value:0},dark:{value:0},dusk:{value:0},cloud:{value:0},rain:{value:0},snow:{value:0},morning:{value:0},aspect:{value:1},zoom:{value:1},
  treeLight:{value:new THREE.Vector4(0,-10,0,0)},treeClip:{value:0},cutDistance:{value:0},sky:{value:sky},ripple:{value:lattice()},sunlight:{value:new THREE.Vector3(-.44,.83,.33)},viewport:{value:new THREE.Vector2()}};
 function mesh(geo,frag,opts={},order=0,vs=vert){
  const o=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:common+frag,...opts}));
  o.renderOrder=order;scene.add(o);return o;
 }
 const optics=makeOptics(scene,renderer,u,common,waveCode);
 const sphere=new THREE.SphereGeometry(5,144,96);
 mesh(sphere,`
 void main(){
  vec3 n=normalize(wp),v=normalize(cameraPosition-wp);
  float f=1.-abs(dot(v,n));
  vec2 uv=gl_FragCoord.xy/viewport;
  vec2 ref=(viewMatrix*vec4(n,0.)).xy;
  vec3 skycol=skyColor(uv-ref*vec2(.21/aspect,.21)*(.34+.68*f));
  float h=surface+.61*wave(wp.xz)-wp.y;
  float border=smoothstep(-.024,.024,h);
  vec3 c=mix(skycol,vec3(.34,.75,.86)*(1.-dark*.78),.09+.19*pow(f,2.));
  if(h>-.025){
    vec3 col=waterColor(wp.y);
    float bright=max(.33,1.-cloud*.52-dark*.55)+.23*noel;
    float b=beam(wp)*.4+beam(wp-v*1.2)*.24;
    col+=vec3(.56,1.,1.)*(.019+.151*b)*bright*smoothstep(-3.,2.,wp.y);
    col+=vec3(.36,.76,.82)*caustic(wp.xz*.78+wp.y*.15)*.18*exp(-h*1.6)*bright;
    col=mix(col,skycol,.085+.15*pow(f,4.));
    col+=vec3(.34,.89,.92)*.26*exp(-h*24.)*bright;
    c=mix(c,col,border);
  }
  float a=mix(.217+.31*pow(f,4.),1.,border);
  if(noel>.001){
    // Light travelling through a short chord at the lip is almost unattenuated.
    float chord=2.*sqrt(max(0.,25.-dot(wp-v*dot(wp,v),wp-v*dot(wp,v))));
    float transmission=exp(-.072*chord);
    float wet=mix(.361,.889,1.-transmission);
    float coat=mix(.019+.087*pow(f,5.),wet,border);
    a=mix(a,coat,noel);
    c=mix(c,c*vec3(.59,1.014,.952),noel*border);
  }
  gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.17))*a,a);
 }`,{side:THREE.BackSide},-12);

 // Plankton and buoyant bubbles. A ring and two highlights are shaded for each droplet.
 const dust=new THREE.BufferGeometry(),pts=[],props=[];
 let seed=582;
 function rnd(){return (seed=(seed*16807)%2147483647)/2147483647;}
 for(let i=0;i<560;i++){
  const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*3.76,isAir=i<90;
  pts.push(isAir?[-2.8,2.4,-1.7][i%3]+rnd()*.45:r*Math.cos(a),rnd(),isAir?[.35,1.08,-1.1][i%3]+rnd()*.36:r*Math.sin(a));
  props.push(isAir?.03+rnd()**2*.095:.014+rnd()*.023,isAir?.045+rnd()*.074:.005+rnd()*.012,rnd()*12);
 }
 dust.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));dust.setAttribute('prop',new THREE.Float32BufferAttribute(props,3));
 const specks=new THREE.Points(dust,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
 vertexShader:`
 uniform float clockTime;uniform vec2 viewport;
 attribute vec3 prop;
 varying vec2 k;
 void main(){
   float life=fract(position.y+clockTime*prop.y);
   vec3 p=vec3(position.x+.118*sin(life*12.+prop.z)+.094*cos(life*29.+prop.z),-2.74+4.78*life,position.z);
   vec4 m=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*m;
   gl_PointSize=clamp(.5*viewport.y*projectionMatrix[1][1]*prop.x/max(.15,-m.z),1.,48.);
   k=vec2(smoothstep(0.,.1,life)*(1.-smoothstep(.963,1.,life)),step(.03,prop.y));
 }`,
 fragmentShader:`
 varying vec2 k;
 void main(){
   vec2 p=gl_PointCoord*2.-1.;float d=length(p);
   float a=exp(-abs(d-.74)*9.)*.68+1.5*exp(-length(p+vec2(.31,.38))*5.);
   gl_FragColor=vec4(.89,1.,1.,mix(.58*(1.-d),a,k.y)*k.x*(1.-smoothstep(.8,1.,d)));
 }`}));
 specks.renderOrder=4;scene.add(specks);
 const hemi=new THREE.HemisphereLight(0xdbf8ff,0xa9d9e8,1.8);
 const sun=new THREE.DirectionalLight(0xfff8de,3.05);
 sun.position.set(-5,9,4);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-5.5,right:5.5,top:5.5,bottom:-5.5,near:.1,far:23});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.012;sun.shadow.bias=-.00024;sun.shadow.radius=2;
 const fill=new THREE.DirectionalLight(0x82eafc,1.22);fill.position.set(-2.3,2,-4.9);
 scene.add(hemi,sun,fill);

 // Feed the moving caustic field and the length of the water path into every lit mesh.
 function immerse(group){
  const done=new Set();
  group.traverse(o=>{
   if(!o.isMesh)return;
   for(const mat of [o.material].flat()){
    if(done.has(mat)||mat.userData?.underwater||mat.isShaderMaterial)continue;
    done.add(mat);mat.userData.underwater=true;
    const prev=mat.onBeforeCompile;
    const fade=o.userData.filmFade={value:1};
    const focus=o.userData.inFocus={value:0};
    const behind=o.userData.defocus={value:0};
    const baked=o.geometry.hasAttribute('indirect');
    const key=mat.customProgramCacheKey()+(mat.userData.reef||'')+(baked?'-baked':'-fresh');
    mat.customProgramCacheKey=()=>'sea-v2:'+key;
    mat.onBeforeCompile=function(shader,renderer){
      prev.call(this,shader,renderer);
      if(baked){
        shader.vertexShader='attribute vec4 indirect; varying vec4 occlusion;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n occlusion=indirect;');
        shader.fragmentShader='varying vec4 occlusion;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          // The short-term bounce comes from the arrangement of adjacent
          // cloth and stone. Daylight and caustics still move in real time.
          float cover=clamp(occlusion.x,0.,1.)*(1.-procedural);
          vec3 bounce=clamp(occlusion.yzw,vec3(0.),vec3(1.))*(1.-procedural);
          reflectedLight.indirectDiffuse*=vec3(1.-cover*.813)+.422*bounce;
          reflectedLight.indirectSpecular*=1.-.717*cover;
          reflectedLight.directDiffuse*=1.-.203*cover;
        `);
      }
      shader.fragmentShader='uniform sampler2D wind;\n'+dyeReef(shader.fragmentShader,mat.userData.reef);
      // With multisampling, pixel centres can be outside tiny triangles at
      // embroidery edges. Keep yarn colours inside the interpolation domain.
      for(const stage of ['vertex','fragment']){
        const key='color_pars_'+stage;
        shader[stage+'Shader']=shader[stage+'Shader'].replace('#include <'+key+'>',THREE.ShaderChunk[key].replaceAll('varying ', 'centroid varying '));
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',softer).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=clamp(diffuseColor.rgb,vec3(0.),vec3(4.));').replaceAll('sqrt(diffuseColor.rgb)','sqrt(max(vec3(0.),diffuseColor.rgb))');
      Object.assign(shader.uniforms,u);
      shader.uniforms.treeClip=o.userData.bough?u.treeClip:{value:0};
      shader.uniforms.filmFade=fade;shader.uniforms.inFocus=focus;shader.uniforms.defocus=behind;
      shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 surfacePt=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        surfacePt=instanceMatrix*surfacePt;
        #endif
        wp=(modelMatrix*surfacePt).xyz;
      `);
      shader.fragmentShader=common+'uniform vec4 treeLight;uniform float treeClip,cutDistance,filmFade,inFocus,defocus;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
         #include <clipping_planes_fragment>
         if(cutDistance>.018||treeClip>.018||filmFade<.997){
          float keep=filmFade*mix(smoothstep(cutDistance-.287,cutDistance+.14,length(vViewPosition)),1.,inFocus);
          // A nearby branch must clear the focus plane, including the fins
          // on either side, before the camera locks onto the swimmer.
          if(treeClip>.018)keep*=smoothstep(treeClip-.07,treeClip+.31,vViewPosition.z);
          if(keep<.998) {
            float blendKey=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
            if(keep<blendKey)discard;
          }
         }
      `).replace('#include <opaque_fragment>',`
         vec2 projected=wp.xz-wp.y*sunlight.xz/max(sunlight.y,.32);
         float lightField=focusLight(wp);
         float shade=clamp((2.1-wp.y)*.18,0.,1.);
         float falloff=max(.24,(1.-cloud*.58)*(1.-dark*.54))+.35*noel;
         outgoingLight*=vec3(.99-.14*shade,1.,1.+.06*shade)*(1.012+lightField*falloff*(.144+.118*shade));
         outgoingLight+=max(0.,lightField)*vec3(.006,.013,.012)*falloff;
         if(noel>.001){
           vec3 source=vec3(1.24,clamp(wp.y+.83,-1.61,3.73),-1.24);
           vec3 lamp=source-wp;
           float d2=dot(lamp,lamp);
           float cosine=clamp(dot(normal,normalize((viewMatrix*vec4(lamp,0.)).xyz)),.0,1.);
           float glint=.90+.127*treeLight.w*cos(treeLight.x*1.88+3.83*wp.y);
           if(treeLight.z>.0){
             // Follow the accelerating length of wire at the lower tiers.
             float h=clamp((3.42-wp.y)*.184,0.,1.);
             float offset=treeLight.y-(.31+h*(1.87+.43*h));
             float wave=1.-smoothstep(.0,.52,abs(offset));
             glint+=treeLight.z*mix(.46,.116+.82*wave,treeLight.w);
           }
           float lux=(1.39+2.53*dark)*glint/(1.2+1.054*d2);
           outgoingLight+=noel*(diffuseColor.rgb*(.16+.96*cosine)*vec3(1.1,.586,.204)*lux
             +vec3(.016,.007,.003)*lux);
           float sand=1.-smoothstep(-2.45,-1.44,wp.y);
           outgoingLight+=noel*sand*vec3(1.,.574,.263)*diffuseColor.rgb*max(0.,lightField)*.412;
         }
         vec3 rayDir=normalize(cameraPosition-wp);
         float f=dot(wp,rayDir);
         float dist=min(length(wp-cameraPosition),sqrt(max(0.,f*f+25.-dot(wp,wp)))-f);
         if(rayDir.y>.01)dist=min(dist,max(0.,(surface-wp.y)/rayDir.y));
         vec3 fogCol=pow(max(waterColor(wp.y),vec3(0.)),vec3(2.2));
         float haze=1.-exp(-(.011*dist*dist+.018*dist)*(1.-noel*.65));
         outgoingLight=mix(max(outgoingLight,vec3(0.)),fogCol,haze*(.83-.44*noel));
         outgoingLight+=vec3(.34,.85,1.)*beam(wp+rayDir*.45)*.0076*dist*falloff*(1.-.74*noel);
         outgoingLight=mix(outgoingLight,fogCol,defocus);
         #include <opaque_fragment>
      `);
    };
   }
  });
 }
 function update(t,world,zoom){
  renderer.getDrawingBufferSize(u.viewport.value);u.aspect.value=u.viewport.value.x/u.viewport.value.y;
  u.clockTime.value=t;u.zoom.value=zoom;
  const {dark,dusk,rain,cloud,snow=0}=world;
  u.snow.value=snow;u.morning.value=world.morning||0;
  u.cycle.value.set(world.spring||0,world.autumn||0,world.winter||0);
  u.noel.value=world.noel||0;
  u.dark.value=dark;u.dusk.value=dusk;u.rain.value=rain;u.cloud.value=cloud;

  sun.position.set(6.9-dusk*14,8.8-dusk*4.7-u.morning.value*2.31,2.4+dark*2);u.sunlight.value.copy(sun.position).normalize();
  const light=u.sunlight.value;
  sun.position.set(light.x*.7493,Math.sqrt(1.-.7493**2*(1.-light.y**2)),light.z*.7493).multiplyScalar(11.73);
  sun.color.set(0xfff1d2).lerp(new THREE.Color(0xffa05f),dusk).lerp(new THREE.Color(0x93caff),dark).lerp(new THREE.Color(0xd5ebff),snow*.84);
  sun.color.r*=1.+.044*u.cycle.value.y-.043*u.cycle.value.z;
  sun.color.b*=1.-.079*u.cycle.value.y+.052*u.cycle.value.z;
  sun.shadow.intensity=.934-.17*cloud;
  sun.intensity=4.16*(1.-cloud*.71)*(1.-dark*.61);
  hemi.color.set(0xdffaff).lerp(new THREE.Color(0xffedd6),dusk).lerp(new THREE.Color(0x729ed9),dark);
  hemi.intensity=.916+cloud*.29-dark*.32+snow*.282;
  fill.intensity=.768+dark*.462-cloud*.31;
  const christmas=dark*u.noel.value;
  if(christmas>.001){
    sun.intensity+=christmas*1.61;
    sun.color.lerp(new THREE.Color(0xffedcb),.88*christmas);
    hemi.intensity+=.238*christmas;
    hemi.color.lerp(new THREE.Color(0xaedffb),.72*christmas);
    fill.intensity+=.72*christmas;
  }
 }
 return {immerse,update,optics,setSky:flag=>u.procedural.value=+flag};
}
