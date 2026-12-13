import * as THREE from './vendor/three.module.js';
import {Batch,V,PI,TAU,sin,cos,pigment} from './snow-geometry.js';

// Both residents can greet you while swimming is paused. A repeat tap
// continues from the current pose instead of snapping back to the rest pose.
export function present(a,delay=0,reduced=false){
 if(!a||!['berry','octo'].includes(a.kind))return;
 a.greeting={age:-delay,from:a.offering||0,reduced};
}
export function advancePresent(a,dt){
 const g=a.greeting;
 if(!g)return;
 g.age+=dt;
 if(g.age<0)return;
 const t=g.age,ease=THREE.MathUtils.smoothstep;
 const lift=ease(t,0,g.reduced?.46:.84);
 const pose=g.from+(1.-g.from)*lift;
 const down=ease(t,g.reduced?1.8:2.76,g.reduced?2.3:3.73);
 const bounce=g.reduced?0:.045*ease(t,.58,.85)*(1.-ease(t,.85,1.24));
 a.offering=(pose+bounce)*(1.-down);
 if(down===1){a.greeting=null;a.offering=0}
}
export function clearPresent(a){a.greeting=null;a.offering=0}

// Both fluted valves share the hinge along X. Each has a peach, ridged
// outside and a concave nacre lining. The bow is sewn onto the moving lid.
export function makeShell(){
 const group=new THREE.Group();
 group.name='桃桃的珍珠贝';
 const edge=0xffd6a2,ivory=0xfff7d7,red=0xba0928;
 function valve(sign){
   const b=new Batch();
   const surface=(r,v,inner=false)=>{
     const theta=(v-.5)*2.70;
     const flute=.5+.5*cos(v*TAU*13);
     const scale=(.345+.016*flute)*r;
     const w=Math.pow(Math.max(0,sin(r*PI)),.74)*Math.pow(Math.max(0,sin(PI*v)),.44);
     const rise=(inner?.056:.073)+flute*(inner?.0034:.009);
     return V(scale*sin(theta)*.704,sign*(.002+w*rise+(inner?0:.007)),scale*cos(theta))
   };
   for(const inner of [false,true])b.patch(28,130,(u,v)=>{
     const flute=.5+.5*cos(v*TAU*13),r=.004+.996*u;
     let c=inner?pigment(0xffbbcf,0xfff8eb,.45+.26*sin(6*u+5*v)+.16*flute):
       pigment(0xe2885b,0xffedc4,.13+.47*flute+.31*u);
     return [surface(r,v,inner),c,.82+.18*u,inner?.164:.074];
   },false);
   b.patch(2,130,(u,v)=>[surface(1,v,true).lerp(surface(1,v),u),edge,1,.22],false);
   for(const v of [0,1])b.patch(2,20,(k,t)=>[surface(t,v,true).lerp(surface(t,v),k),edge,1,.15],false);
   for(let i=0;i<=13;i++){
     const v=i/13;
     b.branch(Array.from({length:9},(_,j)=>surface(.069+.93*j/8,v)),.00285,ivory,18,5,.156);
   }
   b.branch(Array.from({length:105},(_,i)=>surface(1,i/104)),.005,ivory,105,6,.2);
   for(let i=0;i<=26;i++)b.bead(surface(.948,i/26,true),.0047,ivory,.24,4);
   if(sign>0){
     const ribbon=0xee2144;
     for(const k of [-1,0,1])b.branch(Array.from({length:16},(_,i)=>{
       const p=surface(.078+.904*i/15,.5);
       p.x+=k*.007;p.y+=.004;return p
     }),.0058,k===1?ribbon:red,34,6,.12);
     const c=surface(.52,.5);c.y+=.014;
     for(const s of [1,-1]){
       const p=(x,y,z)=>V(x*s,y,z).add(c);
       b.branch([c,p(.046,.034,.029),p(.087,.034,.013),p(.081,.024,-.019),p(.051,.011,-.025),c],.0117,red,24,9,.134);
       b.branch([c,p(.022,.012,.033),p(.056,.002,.071),p(.083,-.017,.086)],.009,ribbon,16,6,.124);
     }
     b.bead(c,.022,red,.18,9);
   }
   const mesh=b.mesh(sign>0?'丝带与上壳':'珠母贝下壳','nacre',.35);
   mesh.castShadow=false;
   return mesh
 }
 const base=valve(-1),lid=valve(1),bead=new Batch();
 bead.ell(V(),.071,.071,.071,0xfff6eb,0,25,42,.27);
 bead.bead(V(-.021,.044,.051),.0095,0xfffeee,1.78,9);
 bead.bead(V(-.004,.049,.05),.0041,0xffffff,1.27,7);
 const pearl=bead.mesh('桃桃的月光珍珠','moon-pearl',.17);
 pearl.castShadow=false;
 const material=pearl.material,compile=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float side=dot(normal,normalize(vViewPosition));
     vec3 tint=.5+.5*cos(vec3(.46,2.57,4.68)+side*8.34+normal.y*2.1);
     float gleam=smoothstep(-.91,.69,normal.y);
     outgoingLight=outgoingLight*(.71+.18*tint)*(.57+.42*gleam)
       +vec3(.082,.076,.068)+.174*tint;
     #include <opaque_fragment>
   `);
 };
 group.add(base,lid,pearl);
 function pose(open=0){
   const show=THREE.MathUtils.smoothstep(open,.25,.92);
   lid.rotation.x=-open*1.51;
   pearl.visible=show>.002;
   pearl.scale.setScalar(.53+.47*show);
   pearl.position.set(0,-.012+show*.045,.178+.019*show);
 }
 pose();
 return {group,lid,pearl,pose}
}
