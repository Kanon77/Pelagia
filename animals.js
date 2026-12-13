import {pattern,storedMap} from './cache.js';
import * as THREE from './vendor/three.module.js';

// All anatomy is modelled in body lengths. +X is rostral, +Y dorsal.
const {sin,cos,PI,abs,sqrt,pow,floor,max,min}=Math;
const TAU=2*PI, sat=x=>max(0,min(1,x)), lerp=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,t)=>{const u=sat((t-a)/(b-a));return u*u*(3-2*u)};
const rgb=c=>c?.isColor?c:new THREE.Color(c);
const mix=(c,d,t)=>rgb(c).clone().lerp(rgb(d),sat(t));
const tint=(c,t)=>rgb(c).clone().multiplyScalar(t);
const V=(...a)=>new THREE.Vector3(...a);
const sides=[-1,1];
const mapped=new Map();

// A reusable sRGB atlas for each species. Unmapped parts sample its white corner.
function skinMap(name,w,h,pixel){
  if(mapped.has(name)) return mapped.get(name);
  const pre=storedMap(name,w,h);
  const a=pre||new Uint8Array(w*h*4);
  let seed=3849;
  if(!pre)for(let j=0,k=0;j<h;j++) for(let i=0;i<w;i++,k+=4){
    const c=pixel(i/(w-1),j/(h-1));
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*8;
    for(let d=0;d<3;d++) a[k+d]=i<14&&j<14?255:min(255,max(0,c[d]+grain));
    a[k+3]=255;
  }
  const map=new THREE.DataTexture(a,w,h);
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter; map.magFilter=THREE.LinearFilter;
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4; map.needsUpdate=true;
  mapped.set(name,map);return map;
}
const dye=(a,b,f)=>{const t=sat(f);return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]};
const wash=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
function spline(p,t){
  const u=sat(t)*(p.length-1), i=floor(u),f=u-i;
  const a=p[max(0,i-1)], b=p[i], c=p[min(p.length-1,i+1)], d=p[min(p.length-1,i+2)];
  return b.map((v,k)=>v+.5*f*((c[k]-a[k])+f*(2*a[k]-5*v+4*c[k]-d[k]+f*(3*(v-c[k])+d[k]-a[k]))));
}
// Invert body stations to lay narrow contour details directly on the surface.
function onSkin(rows,x,y,s){
  let lo=0,hi=1;
  for(let i=0;i<13;i++){
    const u=(lo+hi)/2;
    if(spline(rows,u)[0]<x)lo=u;else hi=u;
  }
  const [,cy,h,w]=spline(rows,(lo+hi)*.5);
  return [x,y,s*w*sqrt(sat(1-((y-cy)/max(.0001,h))**2))];
}
const fixed=[0,0,0], bind=i=>[i,i,0];
function along(ids,t){
  const f=sat(t)*(ids.length-1),i=floor(f);
  return [ids[i],ids[min(ids.length-1,i+1)],f-i];
}

// A surface accumulator keeps each animal in one skinned draw, including the eyes,
// fin rays, gill slits and lips. All weights are assigned in rest space.
class Body{
  constructor(weight=()=>fixed,key=null){
    this.ready=key?pattern(key):null;
    this.weight=weight;
    this.pos=[];this.col=[];this.uv=[];this.tri=[];this.idx=[];this.wts=[];
    this.trim=0;this.finishMask=[];this.bones=[];this.joint(null,0,0,0);
  }
  joint(parent,x,y,z){
    const bone=new THREE.Bone();
    bone.position.set(x,y,z);
    if(parent!=null)this.bones[parent].add(bone);
    return this.bones.push(bone)-1;
  }
  patch(n,m,point,ring=false,flip=false){
    if(this.ready)return;
    // A patch may return a previous index at a shared edge or a pole.
    // Keep two rows of indices so caps need no loose vertices or zero-area fans.
    const stride=ring?m:m+1;
    let prev=new Uint32Array(stride),row=new Uint32Array(stride);
    for(let i=0;i<=n;i++){
      for(let j=0;j<stride;j++){
        const data=point(i/n,j/m,i,j);
        if(typeof data==='number'){row[j]=data;continue}
        row[j]=this.pos.length/3;
        const [x,y,z,paint,uv,skin,alpha=1,f=this.trim]=data;
        const c=rgb(paint),[a,b,t]=skin||this.weight(x,y,z);
        this.pos.push(x,y,z);this.col.push(c.r,c.g,c.b,alpha);
        this.finishMask.push(f);this.uv.push(...(uv||[0,0]));this.idx.push(a,b,0,0);this.wts.push(1-t,t,0,0);
      }
      if(i)for(let j=0;j<m;j++){
        const next=(j+1)%stride,p=prev[j],q=prev[next],r=row[j],s=row[next];
        if(p!==q&&p!==r&&q!==r)this.tri.push(p,flip?q:r,flip?r:q);
        if(q!==s&&q!==r&&s!==r)this.tri.push(q,flip?s:r,flip?r:s);
      }
      const swap=prev;prev=row;row=swap;
    }
  }
  oval(center,radii,c,skin,n=10,m=14){
    this.patch(n,m,(u,v)=>{
      const a=PI*u,b=TAU*v;
      return [center[0]-radii[0]*cos(a),center[1]+radii[1]*sin(a)*sin(b),center[2]+radii[2]*sin(a)*cos(b),
        typeof c==='function'?c(u,v):c,null,skin];
    },true);
  }
  // Body stations are [x, center height, half-height, half-width].
  fuselage(rows,n,m,paint){
    this.patch(n,m,(u,v)=>{
      const [x,y,h,w]=spline(rows,u), a=TAU*v-PI/2, f=sin(a),z=w*cos(a);
      return [x,y+h*f,z,...paint(x,f,z,u,v)];
    },true);
  }
  // Cross sections of paired appendages are [leading, trailing, y, z, thickness].
  foil(rows,axis,paint,n=20,m=14){
    const side=axis==='y'?Math.sign(rows.at(-1)[2]-rows[0][2]):-Math.sign(rows.at(-1)[3]-rows[0][3]);
    this.patch(n,m,(u,v)=>{
      const [lead,trail,y,z,h]=spline(rows,u),t=.5-.5*cos(v*TAU),x=lerp(lead,trail,t);
      const offset=side*sin(v*TAU)*h*(1.25-.65*t);
      return [x,y+(axis==='z'?offset:0),z+(axis==='y'?offset:0),...paint(u,t,x,y,z,offset)];
    },true);
  }
  strand(fn,r,paint,skin,n=14,m=6){
    let lastU=-1,p,tan,normal,binormal;
    this.patch(n,m,(u,v)=>{
      if(u!==lastU){
        lastU=u;p=V(...fn(u));tan=V(...fn(min(1,u+.001))).sub(V(...fn(max(0,u-.001)))).normalize();
        const guide=normal||((abs(tan.z)<.86)?V(0,0,1):V(0,1,0));
        binormal=V().crossVectors(tan,guide).normalize();normal=V().crossVectors(binormal,tan);
      }
      const rad=typeof r==='function'?r(u):r;
      const q=p.clone().addScaledVector(normal,rad*cos(TAU*v)).addScaledVector(binormal,rad*sin(TAU*v));
      return [q.x,q.y,q.z,typeof paint==='function'?paint(u,v):paint,null,typeof skin==='function'?skin(u):skin];
    },true,true);
  }
  pad(weight){
    for(let i=0;i<this.pos.length;i+=3){
      const [x,y,z]=weight(this.pos[i],this.pos[i+1],this.pos[i+2]);
      this.pos[i]=x;this.pos[i+1]=y;this.pos[i+2]=z;
    }
  }
  finish(props={},shadow=true){
    const geo=this.ready||new THREE.BufferGeometry();
    if(this.ready){
      if(geo.userData.joints!==this.bones.length)throw Error('Stored skeleton does not match the pattern');
    }else{
    function att(name,data,item){geo.setAttribute(name,new THREE.Float32BufferAttribute(data,item))}
    att('finish',this.finishMask,1);this.finishMask=null;
    att('position',this.pos,3);att('color',this.col,4);att('uv',this.uv,2);att('skinWeight',this.wts,4);
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.idx,4));
    geo.setIndex(this.tri);geo.computeVertexNormals();
    }
    const mesh=new THREE.SkinnedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.035,...props}));
    mesh.add(this.bones[0]);mesh.bind(new THREE.Skeleton(this.bones));
    mesh.castShadow=shadow;mesh.receiveShadow=shadow;
    // Include excursions of extremities in the raycast / frustum broad phase.
    mesh.boundingSphere=new THREE.Sphere(V(0,0,0),1.03);
    this.pos=this.col=this.tri=this.idx=this.wts=this.uv=null;
    return mesh;
  }
}

function eyes(b,x,y,z,r,iris,heading=.15,angle=.04,squash=1,rim=0x49362c,mount=null){
  // Recessed, thread-filled irises with a scalloped border and sewn catchlights.
  const old=b.trim;b.trim=1;
  for(const s of sides){
    const c=V(x,y,s*z), n=V(heading,angle,s).normalize(), u=V(s,0,-heading).normalize(), v=V().crossVectors(n,u).normalize();
    const outer=rgb(iris);
    const point=(a,h,l)=>{
      if(mount)return mount(s,s*a*r,h*r*squash,l*r);
      const p=c.clone().addScaledVector(n,l*r).addScaledVector(u,r*a).addScaledVector(v,r*h*squash);
      return [p.x,p.y,p.z];
    };
    b.patch(18,44,(f,t)=>{
      const p=PI*1.5*t,q=t*TAU,a=f*1.08;
      const height=.421-.295*a*a-.61*ss(.85,1.08,a)+.012*sin(53*q)*ss(.49,.77,a);
      const thread=.875+.088*sin(58*q)+.132*sin(q+.93);
      let paint=a<.63?tint(0x17161b,.85+.153*cos(76*a*sin(q))):a<.845?tint(outer,thread):a<.96?0x1f1919:rim;
      return [...point(a*cos(q),a*sin(q),height),paint];
    },true);
    for(const [dx,dy,sz] of [[.25,.32,.191],[-.31,.045,.072]]){
      b.patch(5,16,(f,t)=>{
        const q=TAU*t,a=dx*s+sz*f*cos(q),h=dy+sz*f*sin(q);
        return [...point(a,h,.454-.285*(a*a+h*h)+.025*(1.-f*f)),tint(0xfff9eb,.978+.143*sin(a*79))];
      },true);
    }
  }
  b.trim=old;
}

// The crown and the chin share the last body ring. Sweep from cheek to
// cheek instead of closing the snout to a point, leaving room for the gusset.
function sharkFace(b,at,uv){
  if(b.ready)return;
  const [x0,y0,h,w]=at,around=96,across=80;
  const corner=-PI/8;
  const arc=(a,upper)=>corner+(upper?.132:-.35)*pow(max(0,cos(a)),.94)
    -.056*sin(2*a)**2;
  const shell=(a,t,upper,hem=0)=>{
    const s=sin(a),c=max(0,cos(a)),f=sin(t),r=cos(t);
    const under=ss(.052,-.295,f);
    const spread=1+.062*s*s+(upper?-.103*under:.058*under);
    const edge=c*hem;
    const x=x0+c*(r*.184*spread-edge);
    const y=y0+h*f;
    const z=s*(w*pow(max(0,1-f*f),.491)*(1+.048*c*c)-edge);
    return [x,y,z];
  };
  const hem=(a,upper)=>shell(a,arc(a,upper),upper,.0043);
  // Index the shared neck and the two poles back into the body so the
  // normals, fibre directions and the baked lighting stay continuous.
  const end=b.pos.length/3-around,neck=i=>end+(i+around)%around;
  for(const upper of [true,false]){
    const bands=upper?30:18,sign=upper?1:-1;
    b.patch(across,bands,(u,v,i,j)=>{
      if(j===bands)return neck(upper?48:0);
      if(i===0)return neck(78-sign*j);
      if(i===across)return neck(18+sign*j);
      const a=(u-.5)*PI,t=lerp(arc(a,upper),sign*PI/2,v);
      const p=shell(a,t,upper,.0043*(1-ss(0,.066,v)));
      // Ease the ivory bib upwards over the muzzle, with an unbroken
      // blue/white seam above the opening, including at its two corners.
      const f=sin(t),remap=f-.241*cos(a)*(1-f*f);
      const shade=1-.157*cos(a)*(1-ss(0,.068,v));
      return [...p,tint(0xffffff,shade),uv(p[0],remap)];
    },false,upper);
  }
  // An inset lining between the two padded hems. The upper fold shades the
  // roof pink; the lower one catches the light. Keep long pile out of it.
  b.trim=1;
  b.patch(across,16,(u,v,i,j)=>{
    if(i===0||i===across){
      if(j)return b.pos.length/3-1;
      // The lining carries its own colour and normal, but shares the exact
      // corner position with the neck, including the pinched seam.
      const at=3*neck(i?18:78);
      return [...b.pos.slice(at,at+3),0xc67470];
    }
    const a=(u-.5)*PI,c=max(0,cos(a)),s=sin(a),p=hem(a,true),q=hem(a,false);
    const depth=.032*pow(c,.83)*pow(max(0,sin(PI*v)),.72);
    const shade=(.78+.22*sqrt(c))*(.97+.03*cos(47*a+3*v));
    const lining=mix(0xe88383,0xffbcb1,ss(.01,.82,v));
    return [lerp(p[0],q[0],v)-depth*c,lerp(p[1],q[1],v),
      lerp(p[2],q[2],v)-depth*s,tint(lining,shade)];
  });
  b.trim=.24; // quarter-length, closely sheared ivory pile
  // Cut small stuffed scallops at equal distances along each lip. Spacing
  // by arc length keeps them as wide at the cheeks as they are in front.
  for(const upper of [true,false]){
    const count=upper?17:15,limit=upper?1.31:1.26,dir=upper?-1:1;
    const angles=[],lengths=[];
    let prev,len=0;
    for(let i=0;i<=160;i++){
      const a=limit*(i/80-1),p=V(...hem(a,upper));
      if(prev)len+=p.distanceTo(prev);
      angles.push(a);lengths.push(len);prev=p;
    }
    const angleAt=d=>{
      let i=1;
      while(i<160&&lengths[i]<d)i++;
      return lerp(angles[i-1],angles[i],(d-lengths[i-1])/(lengths[i]-lengths[i-1]));
    };
    for(let j=0;j<count;j++){
      const centre=angleAt((j+.5)*len/count);
      const length=(upper?.0236:.0164)*(.28+.72*cos(centre))*(1+.058*sin(4.2*j));
      b.patch(10,12,(r,v,i,k)=>{
        const pole=i===0||i===10;
        if(pole&&k)return b.pos.length/3-1;
        const u=sin(PI*.5*max(0,(r*10-1)/9));
        const t=TAU*v,cut=pole?0:sqrt(max(0,1-pow(u,1.42)));
        const d=(j+.5+.501*cos(t)*cut+.065*sin(2.4*j)*u)*len/count;
        const a=angleAt(d),p=hem(a,upper),c=cos(a);
        const out=-.0039+.0046*ss(0,.56,u)+.0036*sin(t)*cut+.0014*u*u;
        const felt=tint(0xfff9ee,.808+.192*ss(.08,.62,u)+.034*sin(3.7*j));
        return [p[0]+out*c,p[1]+dir*(length*u-(i?.0035:.0044)),p[2]+out*sin(a),felt];
      },true,!upper);
    }
  }
  b.trim=0;
  // Project the embroidery onto the new cheek, following its curvature.
  return (x,y,side,raise)=>{
    const t=Math.asin((y-y0)/h);
    let lo=0,hi=PI/2;
    for(let i=0;i<13;i++){
      const a=(lo+hi)*.5;
      if(shell(a,t,true)[0]>x)lo=a;else hi=a;
    }
    const a=side*(lo+hi)*.5,p=shell(a,t,true);
    return [x+raise*cos(a),y,p[2]+raise*sin(a)];
  };
}

// Whale shark. Stations run from the caudal peduncle to a broad, padded snout.
// Each flipper and the five gill folds share the body's yarn and its bone chain.
function whaleShark(phase){
  const rows=[
   [-.382,.018,.012,.012],[-.354,.012,.036,.038],[-.306,.005,.044,.047],[-.256,.003,.053,.054],
   [-.179,.002,.071,.073],[-.071,.003,.101,.105],[.039,.002,.132,.134],[.144,.001,.149,.159],
   [.239,.001,.153,.172],[.316,.002,.143,.177],[.382,.001,.118,.165] // last point controls the tangent
  ];
  const chain=[0],group=new THREE.Group(),fins=[],base=.19,end=-.379;
  const b=new Body((x)=>along(chain,(base-x)/(base-end)),'shark');
  for(let i=1;i<=11;i++)chain.push(b.joint(chain.at(-1),(i===1?base:0)+(end-base)/11,0,0));
  const map=skinMap('indigo',1280,640,(u,v)=>{
    // Plain blue plush rolls into an ivory belly along the sewn edge.
    const x=(u-.038)/.952-.5;
    const lat=(v-.018)/.964*2.-1,t=sin(lat*PI*.5);
    const seam=-.39+.19*ss(.22,.496,x)-.062*sin(x*9+1.2)+.012*cos(44*x);
    const d=t-seam;
    let c=dye([75,143,157],[33,72,105],ss(-.46,.92,t));
    c=dye(c,[246,237,212],ss(.011,-.016,d));
    // Roll the fabric under, then catch the join with small running stitches.
    const stitches=ss(.016,.004,abs(d-.042))*ss(-.18,.5,cos(341*x+4*t));
    c=wash(c,1.-.245*ss(.034,.001,abs(d))+.085*ss(.034,.001,abs(d+.046)));
    c=dye(c,[227,220,187],stitches*.84*ss(.488,.427,x));
    const dart=x+.006+.046*t*t+.003*sin(13*t);
    c=wash(c,1-.203*ss(.0065,.0006,abs(dart))+.092*ss(.0044,.001,abs(dart+.006)));
    if(abs(dart-.008)<.0013&&sin(t*62)>.19)c=dye(c,[181,208,190],.84);
    return c;
  });
  const uv=(x,t)=>[.038+.952*(x+.5),.018+.964*(Math.asin(max(-1,min(1,t)))/PI+.5)];
  const makePoint=(u,f,s)=>{
    const [x,y,h,w]=spline(rows,u);
    const k=ss(.255,.49,x);
    const seam=-.39+.19*ss(.22,.496,x)-.062*sin(x*9+1.2)+.012*cos(44*x);
    const smooth=pow(max(0,1-f*f),.5-.09*k);
    const pinch=.00205*Math.exp(-(((f-seam)*27)**2))+.0019*Math.exp(-(((x+.006+.046*f*f)*163)**2));
    const wrinkle=(.0024*sin(201*x+3.1*f+1.7*sin(x*57))+.0016*sin(x*135+2.9*f))*ss(-.12,-.28,x)*ss(-.369,-.318,x);
    return [x,y+(h-pinch+wrinkle)*f,s*(w-pinch+wrinkle)*smooth];
  };
  const neck=rows.length-2;
  b.patch(66,96,(u,v)=>{
    const angle=TAU*v-PI*.5,t=sin(angle),p=makePoint(u*neck/(rows.length-1),t,cos(angle)<0?-1:1);
    return [...p,0xffffff,uv(p[0],t)];
  },true);
  const cheek=sharkFace(b,rows[neck],uv);
  const outer=0x275674,mid=0x42798b,tip=0x528899;
  const dyeFin=(u,t,x,y,z)=>{
    const edge=max(abs(t-.5)*2,u);
    const c=tint(mix(mid,outer,.49+.32*u),.85+.19*sin(PI*u)+.083*cos(t*8.-u*11.)+.09*ss(.85,1.,edge));
    return [c];
  };
  b.foil([[.089,-.11,.073,0,.028],[.071,-.107,.122,0,.038],[.032,-.086,.167,0,.029],[-.012,-.084,.208,0,.021],[-.051,-.094,.231,0,.014],[-.078,-.08,.238,0,0]],'y',dyeFin,31,26);
  b.foil([[-.183,-.274,.027,0,.015],[-.21,-.277,.059,0,.018],[-.251,-.278,.092,0,.012],[-.27,-.271,.098,0,0]],'y',dyeFin,16,18);
  b.foil([[-.292,-.404,-.021,0,.029],[-.321,-.414,.032,0,.042],[-.356,-.423,.086,0,.035],[-.403,-.458,.156,0,.026],[-.449,-.495,.2,0,.019],[-.477,-.493,.212,0,.009],[-.487,-.488,.213,0,0]],'y',dyeFin,32,23);
  b.foil([[-.288,-.409,.017,0,.023],[-.339,-.416,-.023,0,.035],[-.382,-.44,-.062,0,.025],[-.418,-.467,-.091,0,.02],[-.448,-.481,-.101,0,.014],[-.47,-.471,-.105,0,0]],'y',(u,t)=>[mix(mid,tip,t*.38+u*.54)],23,20);
  for(const s of sides){
    b.trim=0;
    const id=b.joint(0,.139,-.051,.116*s);
    const endId=b.joint(id,-.093,-.029,.124*s);
    fins.push([id,endId,s]);
    b.foil([[.205,.047,-.031,.089*s,.024],[.185,.026,-.051,.148*s,.036],[.145,-.013,-.07,.198*s,.032],
      [.073,-.058,-.088,.259*s,.026],[-.006,-.099,-.089,.309*s,.02],[-.08,-.117,-.08,.339*s,.013],[-.112,-.113,-.078,.345*s,0]],'z',
      (u,t,x,y,z,o)=>{
        const c=mix(0x35677e,0x5a95a0,.19+.49*u+.14*t);
        return [tint(mix(c,0xe5ddc2,ss(-.002,-.012,o)),.88+.12*sin(PI*u)),null,[id,endId,ss(.29,.86,u)]];
      },32,25);
    b.foil([[-.112,-.199,-.021,.046*s,.009],[-.151,-.224,-.047,.089*s,.016],[-.201,-.23,-.049,.112*s,.012],[-.223,-.224,-.051,.114*s,0]],
      'z',(u,t)=>[mix(0x81a6a5,mid,u)],15);
    b.trim=1;
    for(let j=0;j<5;j++){
      b.strand(u=>{
        const x=.163+j*.0195-.018*u+.009*sin(PI*u);
        const p=onSkin(rows,x,.039-.084*u-.003*j,s);p[2]+=s*.00155;return p;
      },u=>.00205*pow(max(0,sin(PI*u)),.42),u=>mix(0x183747,0x294a55,u),null,21,6);
    }
    b.trim=0;
    // A small fabric eye follows the broad cheek, with a pale stitched catchlight.
    const face=(dx,dy,raise)=>cheek(.377+dx,.0035+dy,s,raise);
    b.trim=1;
    b.patch(24,60,(u,v)=>{
      const a=TAU*v,m=.87+.14*sin(a*77);
      const c=u<.68?0x19191f:u<.83?tint(0x985039,m):u<.937?0x201f21:0x365765;
      return [...face(.0196*u*cos(a),.0156*u*sin(a),.00283+.00325*(1-u*u)+.00024*sin(58*a)*u),c];
    },true,s<0);
    for(const [x,y,r] of [[.0052,.0056,.0047],[-.005,-.0031,.00175]]){
      b.patch(5,14,(u,v)=>[...face(x+r*u*cos(v*TAU),y+r*u*sin(v*TAU),.00634+.0007*(1-u)),0xfff5df],true,s<0);
    }
  }
  b.trim=0;
  const mesh=b.finish({map});
  group.add(mesh);
  return {group,animate(t,speed=1,turn=0){
    const f=t*2.21+phase;
    for(let i=1;i<chain.length;i++){
      const u=i/(chain.length-1);
      b.bones[chain[i]].rotation.y=.062*(.63+.37*speed)*(.21+u*1.17)*sin(f-3.06*u)+.044*turn;
      b.bones[chain[i]].rotation.z=.007*sin(.71*f-2.71*u);
    }
    b.bones[0].rotation.y=-.041*sin(f-.39);
    b.bones[0].rotation.z=.012*sin(.56*f);
    for(const [id,tip,s] of fins){
      b.bones[id].rotation.x=s*(.083*sin(f*.53+s*.09)-.045*turn*s);
      b.bones[tip].rotation.x=s*.085*sin(f*.53-.95);
      b.bones[id].rotation.y=s*.033*cos(f*.62);
    }
  }};
}

function fishMap(kind){
  return skinMap(kind,768,256,(u,v)=>{
    const x=(u-.035)/.96-.5,t=(v-.03)/.94*2-1;
    const wave=sin(x*15+t*2)*.012+sin(x*43+t*3)*.008;
    const scale=1+.016*sin(x*666)*sin(t*244);
    if(kind==='clown'){
      const mid=x+.047+.064*(1-t*t)-.015*t;
      const border=min(abs(mid)-.041,abs(x-.228-.056*t-.015*t*t)-.042,abs(x+.276-.012*t)-.019);
      const c=dye([255,169,32],[245,70,6],ss(-1,.74,t+wave));
      const coat=dye(dye(c,[54,36,45],ss(.021,.012,border)),[255,246,217],ss(.004,-.003,border));
      const stitch=ss(.004,.001,abs(border-.011))*ss(.06,.33,sin(t*63));
      return wash(dye(coat,[255,224,163],.83*stitch),scale);
    }
    const c=dye([255,246,112],[249,172,3],ss(-1,1,t+.13*sin(8*x)));
    const seam=t+.25+.061*sin(15*x);
    const stitch=ss(.018,.004,abs(seam-.037))*ss(.06,.41,sin(x*307));
    let coat=dye(c,[251,232,44],.68*ss(.43,.025,abs(t+.025)));
    coat=dye(coat,[255,242,151],ss(.01,-.02,seam));
    coat=wash(coat,1-.28*ss(.025,.002,abs(seam)));
    for(let j=0;j<3;j++){
      const age=Math.hypot((x+.158-j*.057),.175*(t-.073-.064*j));
      coat=dye(coat,[247,137,19],ss(.022,.016,age));
      coat=dye(coat,[255,252,205],ss(.016,.011,age));
    }
    return wash(dye(coat,[224,126,16],.90*stitch),scale);
  });
}

function fish(kind,phase){
  const clown=kind==='clown';
  const base=.14,end=-.36;
  const b=new Body((x)=>along(chain,(base-x)/(base-end)),kind);
  const chain=[0], joints=7, step=(end-base)/joints;
  for(let i=1;i<=joints;i++)chain.push(b.joint(chain[i-1],i===1?base+step:step,0,0));
  const group=new THREE.Group(), fins=[];
  const shape=clown?[
    [-.364,.002,.018,.012],[-.329,0,.053,.033],[-.266,.002,.062,.041],[-.20,.005,.097,.050],
    [-.087,.015,.163,.087],[.04,.018,.20,.118],[.165,.01,.198,.126],[.273,.004,.175,.113],
    [.365,-.002,.135,.087],[.439,-.012,.080,.060],[.481,-.020,.038,.038],[.494,-.020,0,0]
  ]:[
    [-.342,.001,.025,.010],[-.304,.001,.055,.022],[-.24,.006,.079,.032],[-.164,.004,.143,.047],
    [-.087,.008,.193,.067],[.023,.007,.241,.083],[.149,.004,.244,.092],[.267,0,.206,.080],
    [.34,-.014,.146,.060],[.399,-.057,.068,.04],[.455,-.077,.041,.033],[.499,-.091,.002,.002]
  ];
  b.fuselage(shape,52,40,(x,f)=>[0xffffff,[.035+.96*(x+.5),.03+.94*(f*.5+.5)]]);
  const rays=(u,t)=>{
    if(!clown)return [tint(mix(0xfbbc06,0xffeb48,u),1+.135*sin(33*t+u*.14))];
    const edge=max(u,t*.94);
    const c=mix(mix(0xff800e,0x251a19,ss(.69,.78,edge)),0xff9323,ss(.92,.983,edge));
    return [tint(c,.95+.14*cos(34*t))];
  };
  {
    // Raised spinous dorsal and broad soft dorsal, with narrow fin-ray ridges.
    b.foil(clown?[[.229,-.267,.067,0,.018],[.199,-.269,.138,0,.018],[.172,-.235,.198,0,.013],
      [.131,-.186,.234,0,.009],[.092,-.088,.252,0,.006],[.011,.010,.257,0,0]]:
      [[.26,-.279,.068,0,.016],[.225,-.275,.183,0,.013],[.176,-.229,.286,0,.010],
      [.128,-.143,.358,0,.008],[.057,-.086,.389,0,.005],[-.04,-.042,.391,0,0]],'y',rays,28,40);
    b.foil(clown?[[-.005,-.236,-.07,0,.018],[-.044,-.243,-.13,0,.013],[-.111,-.218,-.173,0,.008],[-.163,-.165,-.18,0,0]]:
      [[.178,-.273,-.069,0,.016],[.129,-.261,-.188,0,.012],[.039,-.212,-.277,0,.008],[-.092,-.094,-.322,0,0]],'y',rays,20,36);
    // Tail flares directly along the posteriormost vertebrae.
    b.patch(28,48,(u,v)=>{
      const f=sin(TAU*v),arc=sqrt(1-sat((u-.66)/.34)**2);
      const h=clown?(.042+.088*sin(PI*u*.656))*arc:(.039+.161*u)*arc;
      const x=-.291-u*(clown?.205:.157+.057*f*f);
      const rim=clown?Math.hypot(abs(f)*arc*.98,sat((u-.57)/.43)):max(abs(f)*.96,u);
      const c=clown?mix(mix(0xff8a0f,0x1e1a1b,ss(.72,.80,rim)),0xff8e15,ss(.92,.97,rim)):mix(0xffca08,0xfff36f,rim);
      return [x,h*f,cos(TAU*v)*(.013*(1-u)+.011)*arc,tint(c,1+.07*cos(arc*f*29))];
    },true,true);
    for(const s of sides){
      const x=clown?.16:.208,z=s*(clown?.111:.084);
      const pivot=b.joint(0,x,-.036,z);fins.push([pivot,s]);
      b.foil([[x+.041,x-.05,-.03,z*.92,.012],[x+.011,x-.106,-.063,z*1.21,.012],
        [x-.06,x-.191,-.093,z*1.58,.008],[x-.145,x-.184,-.095,z*1.72,.005],
        [x-.175,x-.175,-.087,z*1.74,0]],'z',(u,t)=>[rays(u,t)[0],null,bind(pivot)],16,24);
      b.foil([[.151,.026,-.12,.036*s,.011],[.087,-.009,-.205,.072*s,.007],[-.043,-.043,-.241,.086*s,0]],
        'y',rays,10,20);
      b.trim=1;
      if(!clown)b.oval([-.244,.002,.032*s],[.038,.006,.004],0xfffeea,null,8,10);
      b.strand(u=>onSkin(shape,clown?.237+.05*u-.022*sin(PI*u):.229+.049*u-.024*sin(PI*u),.039-.123*u,s),
        u=>.00215*sin(PI*u),clown?0xbe5027:0xe9870c);
      b.strand(u=>onSkin(shape,(clown?.494:.499)-.077*u,(clown?-.020:-.091)-.009*sin(PI*u)+.019*u*u,s),
        u=>.0045*(1-.53*u),clown?0x5c2c19:0xaf650b);
      b.trim=0;
    }
    // Embroidery conforms to both sides of the face, even in a head-on shot.
    const ex=clown?.337:.291,ey=clown?.048:.066;
    eyes(b,ex,ey,0,clown?.0427:.0398,clown?0xb96327:0xbf751e,.26,.0,.956,0x4a3227,
      (s,dx,dy,h)=>{
        const p=onSkin(shape,ex+dx,ey+dy,s);
        p[2]+=s*(.00138+h*(clown?.32:.265));
        return p;
      });
    b.pad((x,y,z)=>[x,y*(clown?1.12:1.04),z*(clown?1.48:1.93)]);
  }
  const mesh=b.finish({map:fishMap(kind)});
  group.add(mesh);
  const freq=clown?6.6:5.4;
  return {group,animate(t,speed=1){
    const f=t*freq+phase;
    for(let j=1;j<=joints;j++){
      const q=j/joints;
      b.bones[chain[j]].rotation.y=.13*(.53+.47*speed)*(.26+q)*sin(f-q*2.85);
    }
    b.bones[0].rotation.y=-.065*sin(f-.4);
    for(const [i,s] of fins){
      b.bones[i].rotation.x=s*.33*sin(f*1.13);
      b.bones[i].rotation.y=s*.22*cos(f);
    }
  }};
}

const carapace=[[-.675,0],[-.342,0],[.006,0],[.349,0],[.671,0]];
for(const s of sides)for(const [x,z] of [[-.565,.40],[-.2,.565],[.193,.559],[.562,.428]])carapace.push([x,z*s]);
for(let i=0;i<24;i++)carapace.push([cos(i*TAU/24),sin(i*TAU/24)]);
function quilt(x,z,marks=carapace,shell=true){
  let id=0,dist=100,next=100;
  x+=.009*sin(z*14+x*21);z+=.006*sin(z*28-x*17);
  for(let i=0;i<marks.length;i++){
    const dx=(x-marks[i][0])*(shell?1.13:.43),dz=z-marks[i][1],q=dx*dx+dz*dz;
    if(q<dist){id=i;next=dist;dist=q}
    else if(q<next)next=q;
  }
  return [id,sqrt(dist),sqrt(next)-sqrt(dist),x-marks[id][0],z-marks[id][1]];
}
function turtleAtlas(){
  const cells=[];
  for(let i=0;i<=5;i++)for(let j=0;j<11;j++){
    cells.push([i*.21+.07*sin(i*3.2+j*25),j*.107+.027*cos(i*31+j*7)]);
  }
  return skinMap('turtle',1024,640,(u,v)=>{
    const shell=u<.677;
    let x=shell?(u-.35)/.31:(u-.692)/.297,z=shell?(v-.5)/.47:v;
    const r=sqrt(x*x+z*z);
    const [id,dist,gap,dx,dz]=quilt(x,z,shell?carapace:cells,shell);
    if(!shell){
      const c=dye([114,153,85],[173,191,112],.64+.189*sin(id*51)+.117*sin(23*x+7*z));
      return dye(c,[214,223,148],ss(.008,.0015,gap)*.277);
    }
    const a=Math.atan2(dz,dx),lines=sin(6*a+dist*21)+.53*cos(13*a+dist*7);
    const gold=.558+.225*sin(id*19)+.038*lines+.062*cos(gap*27);
    let c=dye([52,104,72],[160,181,92],gold);
    c=dye(c,[194,203,133],ss(.068,.021,gap)*.44);
    c=dye(c,[46,55,39],ss(.032,.009,gap));
    const stitch=ss(.009,.001,abs(gap-.048))*ss(.01,.46,sin(18*a+3.3*dist));
    c=dye(c,[241,232,157],stitch*.707);
    if(r>.78)c=dye(c,[165,185,107],ss(.82,.977,r)*.59);
    return c;
  });
}

function turtle(phase){
  const b=new Body(undefined,'turtle'),group=new THREE.Group(),limbs=[];
  const neck=b.joint(0,.214,-.025,0);
  const shellPoint=(dx,dz,top)=>{
    const theta=Math.atan2(dz,dx),r=sqrt(dx*dx+dz*dz);
    const edge=pow(r,12),rim=1+.0075*edge*sin(24*theta),f=sqrt(max(0,1-r*r));
    const gap=top?quilt(dx,dz)[2]:0;
    const puff=top?(.017*ss(.003,.126,gap)-.009*Math.exp(-((gap/.026)**2)))*ss(1.,.91,r):0;
    const h=top?.196*f+puff-.012*Math.exp(-(((r-.935)/.021)**2)):-.092*sqrt(f);
    return [-.077+.365*dx*rim,h+.016*dx-.019+.006*edge*sin(theta*2),.282*dz*(1+.101*dx)*rim];
  };
  for(const top of [true,false]){
    b.patch(top?74:26,top?198:80,(u,v)=>{
      const theta=v*TAU,r=sin(.5*PI*u),dx=r*cos(theta),dz=r*sin(theta);
      const uv=top?[.35+.31*dx,.5+.47*dz]:null;
      const c=top?0xffffff:mix(0xffedbd,0xb9b572,.22+.31*r**5+.178*cos(24*theta)*r**9);
      return [...shellPoint(dx,dz,top),c,uv];
    },true,top);
  }
  // Roll the perimeter over the two panels. Use the same seam for the binding.
  const edge=(v,k=.992,height=.0)=>{
    const p=shellPoint(cos(TAU*v)*k,sin(TAU*v)*k,true);
    p[1]+=height;return p;
  };
  b.strand(v=>edge(v,.997,-.004),v=>.019+.002*cos(24*TAU*v),v=>mix(0x9baf62,0xc8d98b,.43+.28*sin(v*34)),null,162,12);
  b.trim=1;
  b.strand(v=>edge(v,.997,-.021),.00268,0x657147,null,162,5);
  for(let j=0;j<94;j++)b.strand(v=>edge((j+.56*v)/94,.991,.009),.00187,0xf6dfa4,null,3,5);
  b.strand(v=>shellPoint(lerp(-.89,.89,v),.007*sin(23*v),false),.0021,0xb59361,null,44,5);
  for(const s of sides){
    for(let i=0;i<5;i++){
      const x=-.565+.278*i;
      b.strand(v=>shellPoint(x-.115*v+.041*sin(PI*v),s*.74*sqrt(1-x*x)*v,false),v=>.0022*(1-.59*v),0xb1955b,null,23,5);
    }
    b.strand(v=>shellPoint(.817*cos(PI*v),s*.732*sin(PI*v),false),.0022,0xb6a467,null,43,5);
  }
  b.trim=0;
  const skin=[[-.497,-.041,0,0],[-.46,-.05,.014,.017],[-.378,-.048,.033,.031],
    [-.083,-.048,.049,.18],[.128,-.035,.056,.148],[.224,-.021,.071,.116],[.274,-.014,.067,.082],
    [.318,-.002,.082,.092],[.378,.009,.094,.106],[.423,.008,.088,.101],[.461,.003,.07,.081],
    [.486,-.007,.049,.055],[.498,-.011,.026,.033],[.502,-.014,.0,0]];
  b.fuselage(skin,83,62,(x,f,z,u,v)=>{
    const right=x>.219&&f>-.449;
    const uv=right?[.692+.297*sat((x-.205)/.30),.1+.77*(f+1)*.5]:null;
    return [right?tint(0xffffff,.864+.144*ss(.24,.34,x)):mix(0xf5e7ba,0xb2b067,ss(-.8,.46,f)),uv,[0,neck,ss(.206,.334,x)]];
  });
  b.weight=()=>bind(neck);
  eyes(b,.429,.021,.097,.0247,0x624a2b,.39,.17,.987);
  b.trim=1;
  for(const s of sides){
    b.oval(onSkin(skin,.489,.015,s),[.0042,.0062,.0035],0x4b402b,null,7,10);
    b.strand(v=>onSkin(skin,.5018-.081*v*v,-.018-.009*sin(PI*v)+.008*v*v,s),
      v=>.00272*(1.-.51*v),0x59472f,null,33,6);
  }
  b.strand(v=>{
    const [x,y,h]=spline(skin,.472+.514*v);return [x,y+h+.0002,0];
  },v=>.00117+.0004*sin(PI*v),0x7a9056,null,54,5);
  b.trim=0;b.weight=()=>fixed;
  for(const s of sides){
    const front=b.joint(0,.168,-.019,.146*s),elbow=b.joint(front,-.012,.004,.204*s);
    const rear=b.joint(0,-.262,-.043,.121*s);
    limbs.push([s,front,elbow,rear]);
    const pigment=(u,t,x,y,z,o)=>{
      const uv=[.696+.28*t,.035+.933*u];
      const joints=along([0,front,front,elbow,elbow],u);
      return o<-.004?[0xe4d399,null,joints]:[tint(0xffffff,.947+.047*sin(u*27+2*t)),uv,joints];
    };
    b.foil([[.245,.094,-.03,.101*s,.039],[.271,.109,-.032,.215*s,.049],
      [.263,.094,-.043,.302*s,.044],[.213,.036,-.037,.379*s,.036],
      [.124,-.036,-.021,.448*s,.032],[.021,-.088,.001,.473*s,.024],[-.045,-.046,.011,.489*s,0]],
      'z',pigment,36,34);
    b.foil([[-.198,-.331,-.046,.102*s,.031],[-.241,-.418,-.061,.177*s,.032],
      [-.313,-.465,-.064,.239*s,.026],[-.396,-.46,-.07,.264*s,.015],[-.438,-.439,-.072,.272*s,0]],
      'z',(u,t,x,y,z,o)=>[o<-.002?0xe0d394:0xffffff,o<-.002?null:[.693+t*.278,.046+u*.536],bind(rear)],21,23);
  }
  b.pad((x,y,z)=>{
    const head=ss(.258,.369,x);
    return [x,y*(1+.109*head)+.006*head,z*(1+.031*head)];
  });
  group.add(b.finish({map:turtleAtlas(),roughness:.94}));
  return {group,animate(t,speed=1,bank=0){
    const a=phase+t*1.77,cycle=a-.49*sin(a+.22);
    b.bones[0].rotation.z=.028*sin(cycle+.84);
    b.bones[neck].rotation.y=.128*sin(.59*t+phase)-.102*bank;
    b.bones[neck].rotation.z=.058*cos(cycle);
    for(const [s,p,e,r] of limbs){
      b.bones[p].rotation.x=s*(.595*sin(cycle)*(.67+.31*speed)+.016)+.095*bank;
      b.bones[p].rotation.y=s*(.21*cos(cycle)-.107);
      b.bones[p].rotation.z=-.236*cos(cycle+.62);
      b.bones[e].rotation.x=.281*s*sin(cycle-.862);
      b.bones[e].rotation.z=-.146*cos(cycle+.08);
      b.bones[r].rotation.x=s*.148*cos(a+.39);
      b.bones[r].rotation.y=s*.119*sin(.57*a);
    }
  }};
}

function ray(phase){
  const b=new Body(undefined,'ray'),group=new THREE.Group(),wings=[];
  const tail=[0];
  for(let j=0;j<5;j++)tail.push(b.joint(tail.at(-1),j?-.063:-.172,0,0));
  b.weight=x=>along(tail,(-x-.11)/.32);
  b.strand(u=>[-.12-.342*u,.004-.039*u+.008*sin(u*5),0],u=>.016*pow(1-u,1.3)+.0045,0x243b6b,null,32,8);
  b.oval([-.462,-.043,0],[.008,.006,.006],0x293f74,null,6,9);
  b.foil([[-.092,-.18,.007,0,.012],[-.13,-.177,.038,0,.008],[-.168,-.19,.052,0,.003],[-.193,-.194,.052,0,0]],
    'y',u=>[mix(0x26384b,0x16212f,u)],12);
  b.weight=()=>fixed;
  for(const s of sides){
    const arm=[0];wings.push([arm,s]);
    for(let j=0;j<7;j++)arm.push(b.joint(arm.at(-1),0,0,s*(j?.0625:.087)));
    const wing=[[.226,-.169,.002,0,.064],[.218,-.148,.002,.068*s,.06],
      [.188,-.094,.005,.117*s,.048],[.15,-.069,0,.178*s,.038],
      [.087,-.079,-.008,.268*s,.031],[.005,-.112,-.013,.371*s,.025],
      [-.056,-.137,-.004,.457*s,.019],[-.096,-.141,.007,.489*s,.011],[-.12,-.121,.012,.50*s,0]];
    b.foil(wing,'z',(u,t,x,y,z,o)=>{
        const a=abs(z),chest=ss(.05,.085,a)*ss(.27,.12,a)*ss(.208,.145,x)*ss(.03,.13,x+sin(32*a)*.029);
        const nacre=ss(.034,.009,abs(x-.20+1.013*a))*ss(.158,.083,a)*ss(.016,.047,a);
        let c=mix(0x203250,0x4f79a2,.40+.22*cos(t*13)*cos(u*5));
        c=mix(c,0xbce7ed,max(chest,nacre*.69));
        if(o<0)c=mix(0xffefd7,0x354b7a,max(ss(.28,.47,a),ss(.72,.941,t)));
        return [c,null,along(arm,(a-.037)/.435)];
      },42,42);
    // Rolled cephalic fins either side of the open filter-feeding mouth.
    const lobe=(t,v)=>{
      const a=TAU*v,run=sin(PI*t),oval=sqrt(max(0,1.-t**5));
      const curve=.007-.035*t+.025*t*t+.0013*cos(a*3);
      const dy=cos(a)*oval*(.026-.012*t+.004*run);
      const dz=sin(a)*oval*(.019-.011*t+.001*run)-.0046*cos(a*2)*oval;
      const roll=.48*t-.37*t*t+.47;
      const z=(.076-.024*t+.0084*run+dz*cos(roll)-dy*sin(roll))*s;
      const y=curve+dy*cos(roll)+dz*sin(roll);
      return [.169+.122*t+.007*run*dy/.019,y,z];
    };
    b.patch(28,32,(t,v)=>{
      const col=mix(0x213e61,0xe1e8de,ss(.17,-.042,sin(v*TAU)+.05*sin(t*17)));
      return [...lobe(t,v),col];
    },true,s>0);
    b.oval([.18,.004,.083*s],[.046,.04,.035],(u,v)=>mix(0x2e5174,0x93b9cc,ss(.22,-.83,sin(TAU*v))*.36),null,20,36);
    const under=(span,chord,dir=-1)=>{
      const [lead,trail,y,z,h]=spline(wing,span);
      return [lerp(lead,trail,chord),y+dir*h*sqrt(4*chord*(1-chord))*(1.25-.65*chord),z];
    };
    b.trim=1;
    for(let j=0;j<5;j++){
      b.strand(u=>under(.039+.096*u,.161+.052*j+.029*sin(PI*u)),
        u=>.0025*sin(PI*u),0x3e5565,u=>along(arm,(.026+.047*u-.037)/.435),12,5);
    }
    for(let j=0;j<14;j++){
      const span=.04+.105*abs(sin(j*11.3)),c=.486+.339*abs(cos(j*41));
      const o=under(span,c),size=.0012+.0031*abs(sin(j*19));
      b.oval(o,[size,size*.6,size],0x526576,along(arm,(abs(o[2])-.037)/.435),4,6);
    }
    for(let j=0;j<23;j++){
      const u=.082+.694*abs(sin(j*11.3)),v=.367+.48*abs(cos(j*41));
      const o=under(u,v,1),size=.0027+.0042*abs(sin(j*19));
      b.oval(o,[size,size*.37,size],0x9de3f7,along(arm,(abs(o[2])-.037)/.435),4,7);
    }
    b.strand(t=>{
      const p=under(.137+.692*t,.895,1);
      p[1]+=.00089;return p;
    },.00119,0x1e3c56,t=>along(arm,(abs(under(.137+.692*t,.895,1)[2])-.037)/.435),42,6);
    for(let j=0;j<25;j++){
      const c=.158+j*.025;
      b.strand(v=>under(c+.012*v,.216,1),.0014,0xc0e7f1,
        v=>along(arm,(abs(under(c+.012*v,.216,1)[2])-.037)/.435),2,5);
    }
    b.trim=0;
  }
  b.trim=1;
  eyes(b,.204,.009,.112,.0154,0x547897,.51,.15,.903,0x243552);
  const lip=(t,v)=>{
    const a=t*PI-PI*.5,z=.067*sin(a),k=cos(a);
    const y=.001-.0048*k+(.0099*k+.0017)*(1.-v*2.);
    return [.218+.0112*k*k+.00061*sin(PI*v),y,z];
  };
  b.patch(44,8,(t,v)=>[...lip(t,v),mix(0x101d32,0x392539,v*v)],false,false);
  b.strand(t=>lip(t,1.),.00323,0xf5e6d2);
  b.strand(t=>lip(t,0.),.00207,0x2e5276);
  b.pad((x,y,z)=>[x,y*(1.48+.17*ss(.093,.21,x)),z]);
  group.add(b.finish({roughness:.71}));
  return {group,animate(t,speed=1){
    const a=t*2.27+phase;
    for(const [arm,s] of wings)for(let j=1;j<arm.length;j++){
      const u=j/(arm.length-1);
      b.bones[arm[j]].rotation.x=s*(.193-.072*u)*sin(a-2.37*u)*(.81+.19*speed);
      b.bones[arm[j]].rotation.z=.032*cos(a-1.42*u);
    }
    for(let j=1;j<tail.length;j++){
      b.bones[tail[j]].rotation.y=.071*cos(a*.82-j*.72);
      b.bones[tail[j]].rotation.z=.037*sin(a-j*.53);
    }
  }};
}

function jelly(phase){
  const group=new THREE.Group(),bell=new Body(undefined,'bell'),b=new Body(undefined,'strands');
  const cap=(u,v)=>{
    const a=TAU*v,theta=u*1.796,fringe=u**8;
    const r=.274*sin(theta)*(1+fringe*(.023*cos(24*a)+.026*sin(8*a)));
    return [r*cos(a),.22+.235*cos(theta)+fringe*(.010*cos(24*a)+.006*sin(8*a)),r*sin(a)];
  };
  bell.patch(33,112,(u,v)=>{
    const a=TAU*v,lobe=sin(8*a+u*.44)**8,edge=ss(.82,.99,u);
    let col=mix(0xf4c6ff,0xd466b7,.55*u+edge*.21);
    col=mix(col,0xffedf5,lobe*.48+edge*.77);
    return [...cap(u,v),col,null,null,.408+.243*lobe+.21*edge+.074*cos(4*a)];
  },true,true);
  for(let i=0;i<16;i++){
    bell.strand(u=>cap(.20+.798*u,i/16-.008*u),u=>.00144+.00198*u,0xffedfb,null,16,5);
  }
  bell.strand(u=>cap(.997,u),.0032,0xfeddfd,null,144,6);
  for(let j=0;j<64;j++){
    const v=(j+.27)/64;
    bell.strand(s=>cap(.915+.012*sin(s*PI),v+s*.0088),.00148,0xfff3ee,null,3,5);
  }
  const canopy=bell.finish({side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.81,roughness:.27,emissive:0xb84d98,emissiveIntensity:.25},false);
  canopy.material.forceSinglePass=true;
  group.add(canopy);
  for(let j=0;j<4;j++){
    const angle=j*PI*.5;
    b.strand(v=>{
      const a=TAU*v,r=.064+.045*cos(a),s=.044*sin(a);
      return [r*cos(angle)+s*sin(angle),.290+.034*cos(a),r*sin(angle)-s*cos(angle)];
    },.011,0xffb6ea,null,28,8);
  }
  const arms=[];
  for(let j=0;j<6;j++){
    const line=[0];arms.push(line);
    for(let i=0;i<7;i++)line.push(b.joint(line.at(-1),0,i?-.10:.152,0));
  }
  for(let i=0;i<18;i++){
    const angle=TAU*i/18;
    b.strand(u=>{
      const r=.218*(1-.35*u)+.021*sin(10*u+6*angle)*u;
      const a=angle+.13*sin(15*u+angle*7)*u;
      return [r*cos(a),.187-(.46+.189*sin(i*11))*u,r*sin(a)];
    },u=>.0043*(1-.73*u),u=>mix(0xffc7ec,0xffecf6,u),u=>along(arms[i%6],u*(.78+.22*sin(i*11))),25,5);
  }
  for(let i=0;i<6;i++){
    const angle=TAU*i/6;
    b.patch(42,8,(u,v)=>{
      const ripple=12*u+2*angle,a=angle+u*5.2+.22*cos(ripple);
      const width=.063*(.68+.29*sin(45*u+i))*(1-u**2),edge=v*2-1;
      const y=.269-u*(.755+.056*cos(4*i))+.014*edge*sin(65*u+i);
      const r=.055+.031*cos(ripple)+edge*width;
      return [r*cos(a),y,r*sin(a),mix(0xd05eaf,0xffdaee,abs(edge)),null,along(arms[i],u),.94-.25*u];
    });
  }
  const strands=b.finish({side:THREE.DoubleSide,roughness:.36,transparent:true,depthWrite:false,opacity:.83,emissive:0xc0649f,emissiveIntensity:.33},false);
  strands.material.forceSinglePass=true;
  strands.renderOrder=1;canopy.renderOrder=2;
  group.add(strands);
  return {group,animate(t,speed=1){
    const f=t*2.7+phase,squeeze=ss(-.74,.96,sin(f+.29*cos(f)));
    canopy.scale.set(1-.17*squeeze,.88+.17*squeeze,1-.17*squeeze);
    canopy.position.y=.019+.011*sin(f-.92);
    strands.scale.set(1-.154*squeeze,.98+.066*squeeze,1-.154*squeeze);
    for(let i=0;i<arms.length;i++)for(let j=1;j<arms[i].length;j++){
      const bone=b.bones[arms[i][j]];
      bone.rotation.x=.114*sin(f-j*.88+i*1.84);
      bone.rotation.z=.094*cos(.82*f-j*.84+i*2.05)-.057*speed;
    }
  }};
}

export function createAnimal(kind,seed=1){
  const phase=Number.isFinite(seed)?seed*2.39996323:0;
  let model;
  switch(kind){
    case 'shark':model=whaleShark(phase);break;
    case 'clown':case 'tang':model=fish(kind,phase);break;
    case 'ray':model=ray(phase);break;
    case 'turtle':model=turtle(phase);break;
    case 'jelly':model=jelly(phase);break;
    default:throw new Error('Unknown marine animal '+kind);
  }
  model.group.name=kind;
  return model;
}

export { Body, eyes, along, bind };
