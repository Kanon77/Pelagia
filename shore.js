import * as THREE from './vendor/three.module.js';

// Curled, paired leaves on arched coastal stems, close to the taking lens.
// This miniature foreground has its own focus plane and a very small buffer.
export function coast(renderer,uniforms){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,.5,-.5,.01,9);
  camera.position.z=3;
  const w=340;
  const target=new THREE.WebGLRenderTarget(w,192,{minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true});
  uniforms.fronds={value:target.texture};
  const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  const {sin,cos,PI,max,min}=Math;
  const pos=[],shade=[],bend=[],idx=[];
  let state=118310;
  const rnd=()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const between=(a,b)=>a+(b-a)*rnd();
  function point(p,colour,s,amt,seed){
    pos.push(p.x,p.y,p.z);shade.push(colour.r,colour.g,colour.b);bend.push(s,amt,seed);
    return pos.length/3-1;
  }
  function join(start,n){
    for(let j=0;j<n;j++){const k=start+j;idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
  }
  function blade(start,axis,size,width,side,tone,wave,tilt,amt,seed){
    const run=V().copy(axis).normalize(),surface=V(0,0,1);
    const lat=V().crossVectors(surface,run).normalize().applyAxisAngle(run,tilt);
    const normal=V().crossVectors(run,lat);
    const bands=10,span=24;
    for(let i=0;i<=span;i++){
      const t=i/span;
      const tip=sin(t*PI);
      const broad=width*Math.pow(max(0,tip),.746)*(1.19-.56*t);
      let k;
      for(let j=0;j<=bands;j++){
        const e=2*j/bands-1,d=Math.abs(e);
        const crimp=.053*wave*sin(24*t+2.4*e+.7*seed);
        const p=start.clone().addScaledVector(run,t*size);
        p.addScaledVector(lat,broad*e*(1.+crimp)+sin(2.6*t)*t*size*.093*wave);
        p.addScaledVector(normal,(.21*tip-.055*t*t)*size-broad*(d*.38-.175*e*e)+.098*size*t*t*wave*e);
        p.y-=.132*size*t*t;
        const col=tone.clone().multiplyScalar(.71+.38*t+.113*sin(28*t-2.9*d)+.111*e+.22*Math.pow(d,9));
        if(!e)col.lerp(new THREE.Color(0xb1b452),.21);
        k=point(p,col,side,amt+.61*t,seed);
      }
      if(i>0)join(k-bands*2-1,bands);
    }
  }
  function spray(side,root,end,palm,scale,near){
    const path=new THREE.CatmullRomCurve3([root,root.clone().lerp(end,.27).add(V(.035*side,.031,.045)),root.clone().lerp(end,.78).add(V(-.012*side,.024,.094)),end]);
    const seed=rnd()*12;
    const stem=new THREE.Color(0x475b2a);
    for(let j=0;j<=29;j++){
      const t=j/29,p=path.getPoint(t),r=.008*(1.-t*.91);
      let k;
      for(let i=0;i<=6;i++){
        const angle=2*PI*i/6;
        k=point(p.clone().add(V(sin(angle)*r,cos(angle)*r,.36*r*cos(angle))),stem,side,t,seed);
      }
      if(j)join(k-13,6);
    }
    const count=palm?12:6;
    for(let k=0;k<count;k++){
      const f=(k+1)/count;
      for(const sign of [-1,1]){
        const u=min(.999,.083+f*.887+rnd()*.037);
        const p=path.getPoint(u);
        const tangent=path.getTangent(u);
        const axis=tangent.clone().applyAxisAngle(V(0,0,1),sign*(between(.86,1.48)-.42*f));
        axis.z+=between(-.49,.38);
        const length=scale*(1.18-.51*f*f)*between(.78,1.21);
        const c=new THREE.Color(near?0x1b3a27:0x395923).lerp(new THREE.Color(0x98b255),rnd()**2*.73+.11*u);
        c.multiplyScalar((sign===side?.59:1.03)*(.71+.28*f));
        blade(p,axis,length,length*(palm?.081:.226),side,c,between(-1.,1.),between(-1.1,.94),u,seed);
      }
    }
  }
  spray(1,V(-.16,-.521,.03),V(.181,-.256,.125),false,.181,false);
  spray(1,V(-.145,-.348,.18),V(.033,-.063,.211),true,.183,true);
  spray(1,V(.012,-.65,.343),V(.259,-.406,.494),false,.17,true);
  spray(-1,V(.142,-.61,.1),V(-.101,-.234,.018),false,.164,false);
  spray(-1,V(.09,-.523,.144),V(-.265,-.413,.223),true,.144,true);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(shade,3));
  geo.setAttribute('current',new THREE.Float32BufferAttribute(bend,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mat=new THREE.ShaderMaterial({
    vertexColors:true,side:THREE.DoubleSide,uniforms,
    vertexShader:`
      uniform float clockTime,aspect,rain,snow;
      uniform mat3 cameraBasis;
      attribute vec3 current;
      varying vec3 world,base,n;
      void main(){
        float t=clockTime*(.59+rain*.29),s=current.x,a=current.y;
        float drift=sin(t+current.z+.9*a);
        vec3 p=position;
        float crop=smoothstep(.42,1.69,aspect)*.66+.34;
        p.x=p.x*crop-s*aspect*.5;
        p.x+=crop*(.015*a*drift+.013*a*cos(t*1.51+current.z)+.072*cameraBasis[2].x);
        p.y+=.007*a*drift+.096*(cameraBasis[2].y-.205)-.17*(1.-crop);
        base=color;world=p;n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      uniform vec3 cycle;uniform float dark,dusk,cloud,snow;varying vec3 world,base,n;
      void main(){
        vec3 nor=normalize(n);
        vec3 key=normalize(vec3(1.-dusk*2.,1.02,.57));
        float lumen=abs(dot(nor,key));
        float sheen=pow(max(0.,abs(dot(nor,normalize(key+vec3(0.,0.,1.))))),14.);
        vec3 leaf=base*(.23+1.02*lumen+.76*sheen)+vec3(.118,.142,.087)*sheen;
        vec3 dye=mix(vec3(.83,1.,.98),vec3(1.2,.843,.531),dusk);
        dye*=mix(vec3(1.),vec3(1.024,1.25,.853),cycle.x);
        leaf=mix(leaf,leaf.g*vec3(1.336,.604,.151),cycle.y*.821);
        leaf=mix(leaf,leaf.g*vec3(.815,.999,1.067),cycle.z*.832);
        leaf=pow(max(vec3(.001),leaf*dye),vec3(.58));
        leaf=mix(leaf,vec3(.692,.769,.823),snow*smoothstep(-.34,.27,nor.y)*.84);
        leaf*=1.-dark*.77-cloud*.089;
        gl_FragColor=vec4(leaf,1.);
      }
    `
  });
  const o=new THREE.Mesh(geo,mat);o.frustumCulled=false;scene.add(o);
  const draw=(aspect)=>{
    const x=Math.ceil(Math.max(.34,Math.min(3.5,aspect))*194),y=194;
    target.setSize(x,y);camera.left=-.5*aspect;camera.right=.5*aspect;camera.updateProjectionMatrix();
    renderer.setRenderTarget(target);renderer.render(scene,camera);
  };
  return {draw,target};
}
