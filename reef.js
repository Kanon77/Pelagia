import * as THREE from './vendor/three.module.js'

// All dimensions are local to the five-unit sphere. No network assets are used.
export function createReef() {
  const group = new THREE.Group(), obstacles = []
  group.name = '珊瑚礁 • Coral garden'
  const {sin, cos, sqrt, abs, pow, max, min, floor, hypot, PI} = Math
  const tau = PI * 2, R = 4.955
  const V = (x=0, y=0, z=0) => new THREE.Vector3(x, y, z)
  const C = hex => new THREE.Color(hex)
  const clamp = n => min(1, max(0, n))
  const mix = (a,b,t) => a+(b-a)*t
  const smooth = x => x*x*(3-2*x)
  let state = 0x7AC8D211
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  const rnd = (lo,hi) => mix(lo,hi,random())
  const one = a => a[floor(random()*a.length)]
  const field = Float32Array.from({length: 256*256}, () => random() - 0.5)
  const at = (x,y) => field[((y&255)<<8) | (x&255)]
  function noise(x,z) {
    const u=floor(x), v=floor(z), a=smooth(x-u), b=smooth(z-v)
    return mix(mix(at(u,v),at(u+1,v),a),mix(at(u,v+1),at(u+1,v+1),a),b)
  }
  function grain(stone) {
    const n=512, pixels=new Uint8Array(4*n*n)
    for (let j=0, k=0;j<n;j++) for(let i=0;i<n;i++) {
      const a=i/n, b=j/n
      let g = random()-.5
      if (stone) {
        const x=i*.5,y=j*.5,u=noise(x,y)
        const pit = sin(a*135*tau+u*1.6)+cos(b*108*tau+u*3)
        g=0.36*g+0.65*u-(pit>1.3?.5:0)
      } else {
        g=.63*g+(random()<.014?-.47:0)
      }
      const l = max(0,min(255,221+g*97))
      pixels[k++]=l; pixels[k++]=l; pixels[k++]=l; pixels[k++]=255
    }
    const t=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat)
    t.wrapS=t.wrapT=THREE.RepeatWrapping
    t.generateMipmaps=true
    t.minFilter=THREE.LinearMipmapLinearFilter
    t.magFilter=THREE.LinearFilter
    t.needsUpdate=true
    return t
  }
  // Fine, encrusted limestone. Each sample is periodic at the UV boundary.
  // RGB stores greyscale mineral deposits, the red channel drives the small pits.
  function porousSurface(){
    const n=512, pixels=new Uint8Array(4*n*n)
    let salt=473164
    const rand=()=>((salt=Math.imul(1664525,salt)+1013904223>>>0)/4294967296)
    const sites=Array.from({length:64*64},()=>[rand(),rand(),pow(rand(),1.8)])
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x*64/n,v=y*64/n
      let depth=0,light=0
      for(let i=floor(u)-1;i<=floor(u)+1;i++)for(let j=floor(v)-1;j<=floor(v)+1;j++){
        const [a,b,r]=sites[(i&63)+64*(j&63)]
        const d=((u-i-a)**2+(v-j-b)**2)/(.008+.157*r)
        depth=max(depth,pow(max(0,1-d),1.12)*(.47+.53*r))
        light=max(light,max(0,1-3*abs(d-.94))*.3)
      }
      const grain=noise(4*u,4*v)
      const t=noise(2*u+grain,2*v+depth)
      const p=clamp(.728+.24*t+.42*grain+.25*(rand()-.5)-.69*depth+.36*light)
      const k=4*(y*n+x)
      pixels[k]=255*p
      pixels[k+1]=255*clamp(.15+.843*p-.031*t)
      pixels[k+2]=255*clamp(.17+.82*p-.064*grain)
      pixels[k+3]=255
    }
    const t=new THREE.DataTexture(pixels,n,n)
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.anisotropy=4
    t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true
    return t
  }
  const limestone=porousSurface(), sandgrain=grain(false)


  // Merge like surfaces into single indexed meshes. A bend record represents
  // one entire ring or leaf section, keeping all vertices in the section rigid.
  function batch(name,params={},moving=false,shadows=true,limit=R) {
    const p=[],co=[],uv=[],idx=[],waves=[],nearby=[]
    function point(x,y,z,c,u=x*.6+z*.27,v=y*.84-z*.67) {
      const r2=x*x+y*y+z*z
      if(r2>limit*limit) { const s=limit/sqrt(r2); x*=s;y*=s;z*=s }
      p.push(x,y,z); co.push(c.r,c.g,c.b); uv.push(u,v)
      return p.length/3-1
    }
    function connect(a,b,count,flip=false,closed=true) {
      if(flip) [a,b]=[b,a]
      for(let j=0;j<(closed?count:count-1);j++) {
        const k=(j+1)%count
        idx.push(a+j,b+j,a+k, a+k,b+j,b+k)
      }
    }
    function bend(last,phase,amount,rate) {
      if(amount<=0) return
      let cap=amount
      for(let j=p.length-3*last;j<p.length;j+=3)
        cap=min(cap,max(0,(4.974-hypot(p[j],p[j+1],p[j+2]))*.79))
      waves.push([p.length-3*last,p.length,phase,cap,rate])
    }
    function finish() {
      const g=new THREE.BufferGeometry()
      const pos=new THREE.Float32BufferAttribute(p,3)
      g.setAttribute('position',pos)
      g.setAttribute('color',new THREE.Float32BufferAttribute(co,3))
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
      g.setIndex(idx)
      g.computeVertexNormals()
      g.computeBoundingSphere()
      const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({
        roughness:.88,vertexColors:true,...params
      }))
      mesh.name=name
      mesh.material.userData.reef=name
      mesh.receiveShadow=true
      mesh.castShadow=shadows
      group.add(mesh)
      co.length=0;uv.length=0
      if(moving) {
        pos.setUsage(THREE.DynamicDrawUsage)
        const rest=pos.array.slice()
        g.boundingSphere.radius+=.2
        // A ring remains rigid as a unit. Bin by rest centre once. Only
        // sections near a passing swimmer need a current calculation.
        const stride=20,bins=Array.from({length:stride*stride},()=>[])
        const marks=new Float32Array(waves.length*7)
        const cell=x=>max(0,min(stride-1,floor(x*2+10)))
        for(let i=0;i<waves.length;i++){
          const w=waves[i],id=7*i,n=(w[1]-w[0])/3
          for(let j=w[0];j<w[1];j+=3)for(let k=0;k<3;k++)marks[id+k]+=rest[j+k]/n
          bins[cell(marks[id])+stride*cell(marks[id+2])].push(id)
        }
        // A bow wave pushes sideways, followed by a short trailing current.
        function disturb(x,y,z,vx,vz,r,s){
          if(y-r>.53||y+r<-3.53)return
          const ir=1/r
          const x0=cell(x-r),x1=cell(x+r),z0=cell(z-r),z1=cell(z+r)
          for(let a=x0;a<=x1;a++)for(let b=z0;b<=z1;b++){
            const bin=bins[a+b*stride]
            for(let i=0;i<bin.length;i++){
              const id=bin[i]
              const dy=(marks[id+1]-y)*ir
              if(abs(dy)>=1)continue
              const dx=(marks[id]-x)*ir,dz=(marks[id+2]-z)*ir
              const d=1.-dx*dx-dy*dy-dz*dz
              if(d<=0)continue
              const q=s*d*d
              marks[id+3]+=q*(1.92*dx+vx*.73)
              marks[id+4]+=q*(1.92*dz+vz*.73)
            }
          }
        }
        // Fold the flexible blades brushed by a wrist out of the way.
        // Preserve the roots, cross sections and the length of each link.
        const contact=new THREE.Vector3()
        let bent=false
        function brush(animals,weight) {
          if(!nearby.length||(!weight&&!bent))return
          const points=pos.array
          for(const blade of nearby)blade.pressure=0
          if(weight)for(const a of animals){
            if(a.kind==='octo')contact.copy(a.model.giftPalm)
            else if(a.kind==='berry')contact.copy(a.model.parcels[1].position)
            else continue
            contact.multiplyScalar(a.size).applyQuaternion(a.pivot.quaternion).add(a.pos)
            for(const blade of nearby){
              const k=blade.start,dx=points[k]-contact.x,dz=points[k+2]-contact.z
              const above=max(0,contact.y-rest[blade.end+1]-.12)
              const d=dx*dx+dz*dz+above*above
              const strength=1.-THREE.MathUtils.smoothstep(d,.11,.4624)
              blade.pressure=max(blade.pressure,weight*strength)
            }
          }
          for(const {start,end,pressure} of nearby){
            const outward=Math.sign(rest[start])*.709
            let dx=0,dy=0,dz=0
            for(let j=start+9;j<=end;j+=9){
              const prev=j-9,t=(j-start)/(end-start)
              if(pressure>.001){
                const x=points[j]-points[prev]+dx,y=rest[j+1]-rest[prev+1],z=points[j+2]-points[prev+2]+dz
                const length=sqrt(x*x+y*y+z*z)
                const k=pressure*(.76+.218*t)
                const ex=x*(1-k)+k*length*outward,ey=y*(1-k)+k*length*(.175-.124*t)
                const ez=z*(1-k)-k*length*.678
                const r=length/max(.00001,sqrt(ex*ex+ey*ey+ez*ez))
                dx+=r*ex-x;dy+=r*ey-y;dz+=r*ez-z
              }
              for(let k=j-3;k<=j+3;k+=3){
                points[k]+=dx;points[k+1]=rest[k+1]+dy;points[k+2]+=dz
              }
            }
          }
          bent=!!weight
        }
        let then=-1,lastFlow=-1
        return function sway(t,animals=[],world) {
          const dt=then<0?.04:max(0,min(.14,t-then))
          then=t
          if(t-lastFlow>=.04||t<lastFlow){
            lastFlow=t
            for(let id=3;id<marks.length;id+=7)marks[id]=marks[id+1]=0
            for(const a of animals){
              const p=a.pos,v=a.vel
              const r=.365+a.size*.446
              disturb(p.x-.43*v.x,p.y,p.z-.43*v.z,v.x,v.z,r,min(1.,.32+a.size*.58))
              if(a.kind==='ray'||a.kind==='turtle'){
                for(const part of a.parts){
                  if(!part.m||abs(part.d.z)+abs(part.d.x)<a.size*.35)continue
                  disturb(p.x+part.d.x,p.y+part.d.y,p.z+part.d.z,
                    part.v.x+v.x,part.v.z+v.z,.437,.384)
                }
              }
            }
          }
          const response=1-Math.exp(-dt*6.25),weather=1.+(world?.rain||0)*.132
          let strongest=0
          for(let i=0;i<waves.length;i++) {
            const w=waves[i],a=t*w[4]+w[2],id=i*7
            const u=marks[id+5]+=(marks[id+3]-marks[id+5])*response
            const v=marks[id+6]+=(marks[id+4]-marks[id+6])*response
            let x=(sin(a)*.74+cos(1.72*a)*.26)*weather+u
            let z=.54*cos(a*.84)*weather+v
            const l2=x*x+z*z
            const power=l2>1.48?1.216/sqrt(l2):1.
            const dx=w[3]*x*power,dz=w[3]*z*power
            strongest=max(strongest,w[3]*w[3]*(u*u+v*v))
            for(let j=w[0];j<w[1];j+=3) {
              pos.array[j]=rest[j]+dx
              pos.array[j+2]=rest[j+2]+dz
            }
          }
          brush(animals,world?.noel||0)
          pos.needsUpdate=true
          return sqrt(strongest)
        }
      }
    }
    return {p,idx,point,connect,bend,finish,nearby}
  }
  const sand=batch('潮纹细沙',{map:sandgrain,bumpMap:sandgrain,bumpScale:.0047},false,false)
  const strata=batch('含贝屑砂岩层',{map:limestone,bumpMap:limestone,bumpScale:.009},false,false)
  // Keep the bottoms of the rocks inside the cutaway sediment shell.
  const cliffs=batch('礁石',{map:limestone,bumpMap:limestone,bumpScale:.0184},false,true,4.914)
  const rubble=batch('贝屑与卵石',{map:sandgrain},false,false,4.907)
  const coral=batch('鹿角珊瑚与海扇',{roughness:.72,bumpMap:limestone,bumpScale:.003})
  const cups=batch('珊瑚盘与海绵',{side:THREE.DoubleSide,roughness:.76,bumpMap:limestone,bumpScale:.0026})
  const leaves=batch('海草床',{side:THREE.DoubleSide,roughness:.66},true)
  const arms=batch('海葵',{roughness:.51},true)
  const detail=batch('潮间带生物',{roughness:.74,bumpMap:limestone,bumpScale:.0026})
  const ao=[]
  function sandY(x,z) {
    const q=(x*x+z*z)/16
    const w=sin(1.96*z+1.3*x)+1.4*noise(.95*x,.95*z)
    return -3.2+.34*q+.091*noise(x*1.12,z*1.12)+.026*w+
       .014*sin(x*24+5*w+z*4)+.007*noise(4*x,4*z)
  }
  function soil() {
    const n=198, layers=74, rim=[]
    for(let i=0;i<n;i++) {
      const a=i*tau/n, x=cos(a),z=sin(a)
      let r=4.02
      for(let j=0;j<4;j++) r=sqrt(R*R-sandY(r*x,r*z)**2)
      rim.push([x,z,r,Math.acos(-sandY(r*x,r*z)/R)])
    }
    for(let k=0;k<=layers;k++) {
      const base=sand.p.length/3
      for(const [u,v,r] of rim) {
        const x=u*r*k/layers,z=v*r*k/layers,h=sandY(x,z)
        const n1=noise(x*1.7,z*1.7), n2=noise(x*4.3,z*4.3)
        const path=abs(x-.42*sin(z*1.47)-.08)
        const c=C(0xffefd0).lerp(C(0x86c8bc),clamp(.24*path+.18*n1+.1*n2))
        let occ=0
        for(const [ox,oz,w,f] of ao) {
          const d=((x-ox)**2+(z-oz)**2)/(w*w)
          if(d<1) occ+=f*(1-d)*(1-d)
        }
        c.multiplyScalar((1.03+.18*n1+.10*n2+(.061*sin(24*x+5*sin(z*1.96+x*1.3)+4*z)))*
          (1-.76*clamp(occ)))
        sand.point(x,h,z,c,x*.62,z*.62)
      }
      if(k) sand.connect(base-n,base,n,true)
    }
    // Fine pale sediment above dark, irregular old limestone beds.
    const stops=[[0,0xe2d6ae],[.06,0xeeddb8],[.13,0xb5b392],[.22,0x829584],
      [.35,0x465f5c],[.42,0x496a62],[.48,0x284e51],[.64,0x57736a],[.77,0x274448],
      [.98,0x273b40],[1.18,0x425754],[1.5,0x182d33],[1.9,0x0d2930]]
    for(let k=0;k<=26;k++) {
      const base=strata.p.length/3
      for(const [u,v,r,theta] of rim) {
        const angle=theta*(1-pow(k/26,1.42))
        const x=R*sin(angle)*u,z=R*sin(angle)*v,h=-R*cos(angle)
        const raw=sandY(r*u,r*v)-h
        const d=raw+clamp(raw*4)*(.16*sin(2.23*x-1.42*z)+.27*noise(x*1.33,z*1.33)+.067*noise(x*6,z*6))
        let i=1
        while(i<stops.length-1 && d>stops[i][0]) i++
        const s0=stops[i-1],s1=stops[i]
        const c=C(s0[1]).lerp(C(s1[1]),clamp((d-s0[0])/(s1[0]-s0[0])))
        const seam=pow(max(0,cos(37*d+noise(x*3,z*3))),8)
        c.multiplyScalar(1+.26*noise(8*x,8*z)+.24*seam)
        strata.point(x,h,z,c,x*.66+z*.33,h-z*.36)
      }
      if(k) strata.connect(base-n,base,n,true)
    }
  }

  // The rock surfaces are also indexed in the xz plane. Colonies attach to
  // actual triangulated faces instead of floating above sphere approximations.
  const bins=new Map(), bin=(u,v)=>u*128+v
  function indexRocks() {
    const p=cliffs.p, id=cliffs.idx
    for(let i=0;i<id.length;i+=3) {
      const a=3*id[i], b=3*id[i+1], c=3*id[i+2]
      const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2]
      const u1=floor(4*max(ax,bx,cx)),v1=floor(4*max(az,bz,cz))
      for(let u=floor(4*min(ax,bx,cx));u<=u1;u++)
        for(let v=floor(4*min(az,bz,cz));v<=v1;v++) {
          const key=bin(u,v)
          if(!bins.has(key)) bins.set(key,[])
          bins.get(key).push(i)
        }
    }
  }
  function anchor(x,z,drop=.025) {
    let h=sandY(x,z)
    const p=cliffs.p, id=cliffs.idx
    const faces=bins.get(bin(floor(4*x),floor(4*z)))
    if(faces) for(const i of faces) {
      const a=3*id[i], b=3*id[i+1], c=3*id[i+2]
      const ax=p[a],az=p[a+2],bx=p[b]-ax,bz=p[b+2]-az,cx=p[c]-ax,cz=p[c+2]-az
      const det=bx*cz-bz*cx
      if(abs(det)<1e-8) continue
      const wx=x-ax,wz=z-az
      const s=(wx*cz-wz*cx)/det,t=(bx*wz-bz*wx)/det
      if(s>=0 && t>=0 && s+t<=1) h=max(h,p[a+1]*(1-s-t)+p[b+1]*s+p[c+1]*t)
    }
    return V(x,h-drop,z)
  }
  const signed=(x,p)=>Math.sign(x)*pow(abs(x),p)
  const rockPalette=[0x74736c,0x605853,0x958879,0x876f62,0x555a54,0x535255]
  function rock(x,y,z,rx,ry,rz,large) {
    const mesh=large?cliffs:rubble
    const n=large?44:11,m=large?29:6,alpha=rnd(0,tau),seed=rnd(0,180)
    const shade=C(one(rockPalette)), profile=large?rnd(.565,.85):rnd(.70,1.16)
    const slope=rnd(-.23,.23)
    if(large) obstacles.push({x,y,z,r:max(min(rx,rz),ry*.93)})
    ao.push([x,z,(rx+rz)*.924,.98])
    for(let k=0;k<=m;k++) {
      const base=mesh.p.length/3
      const b=PI*(k/m-.5),f=signed(cos(b),profile),g=signed(sin(b),profile)
      for(let j=0;j<n;j++) {
        const a=tau*j/n
        const u=f*signed(cos(a),profile),v=f*signed(sin(a),profile)
        const d=noise(u*2.35+v*1.57+seed,2.27*g-v*1.6)
        const e=noise(u*7.26-v*5.27+seed,g*6.28+.47*v)
        const q=noise(13.89*u-4.89*v+seed,16.71*g+9.46*v)
        const l=sin(32*(g+.07*u-.175*v+.047*d)+.6*e)
        const fracture=pow(max(0,l+.078*q),5)
        const width=1+.393*d+.196*e+.069*q-.046*fracture
        const dx=(u*rx*cos(alpha)-v*rz*sin(alpha))*width
        const dz=(v*rz*cos(alpha)+u*rx*sin(alpha))*width
        const dy=ry*(g*(1+.236*d+.112*e+.074*q-.027*fracture)+slope*u)
        const lichen=clamp(.678*g+.63*d+.87*e+.13*q+.111)
        const c=shade.clone().lerp(C(0x727c45),lichen)
        if(e>.21 && d<.1)c.lerp(C(0x9b5364),.34)
        if(e<-.28&&g>.77)c.lerp(C(0xc7b79b),.21)
        c.multiplyScalar((.84+.47*d+.44*e+.21*q-.19*fracture)*(.68+.56*g))
        mesh.point(x+dx,y+dy,z+dz,c)
      }
      if(k) mesh.connect(base-n,base,n)
    }
  }
  const formations=[
    [-3.35,-2.16,-.66,.75,1.18,.81],[-2.85,-2.29,-1.62,1,.97,.94],
    [-2.4,-2.45,-1,.87,.82,1],[-2.82,-1.98,-.5,.9,.42,.86],
    [-3.23,-2.55,.59,.79,.79,.86],[-2.59,-2.73,.92,.72,.56,.77],
    [-1.98,-2.86,1.24,.57,.45,.62],[-2.46,-2.91,2.12,.62,.48,.65],
    [2.78,-2.24,-1.64,.94,1.12,.92],[3.3,-2.32,-.57,.79,.97,.76],
    [2.48,-2.55,-.18,.94,.75,.91],[3.07,-2.65,.99,.78,.62,.81],
    [2.27,-2.79,1.03,.71,.62,.8],[1.6,-2.88,1.45,.62,.38,.53],
    [1.71,-2.65,-2.41,.84,.7,.86],[1.13,-2.59,-3.14,.86,.93,.72],
    [.04,-2.72,-3.35,.85,.67,.67],[-1.28,-2.56,-2.94,.76,.78,.92],
    [-1.71,-2.59,-2.22,.64,.59,.74],[-1.67,-2.96,2.84,.5,.31,.52],
    [2.04,-2.94,2.65,.6,.35,.55],[2.89,-2.83,1.99,.53,.45,.5]
  ]
  for(const a of formations) rock(...a,true)
  indexRocks()
  for(let i=0;i<102;i++) {
    const [x0,,z0,rx,,rz]=one(formations), a=rnd(0,tau)
    const x=x0+rx*1.13*cos(a),z=z0+rz*1.13*sin(a)
    if(hypot(x,z)>3.86) continue
    const r=rnd(.081,.26)
    rock(x,sandY(x,z)+.01,z,r,r*rnd(.54,1.14),r*rnd(.71,1.16),false)
  }

  function sweep(mesh,path,radii,colors,n=6,motion=null) {
    let ref
    for(let i=0;i<path.length;i++) {
      const base=mesh.p.length/3, p=path[i]
      const axis=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize()
      if(!ref) ref=abs(axis.x)<.9?V(1,0,0):V(0,0,1)
      const side=ref.clone().cross(axis).normalize()
      ref=axis.clone().cross(side).normalize()
      for(let j=0;j<n;j++) {
        const a=tau*j/n,r=radii[i]
        const v=p.clone().addScaledVector(ref,r*cos(a)).addScaledVector(side,r*sin(a))
        mesh.point(v.x,v.y,v.z,colors[i])
      }
      if(i) mesh.connect(base-n,base,n)
      if(motion) {
        const t=i/(path.length-1)
        mesh.bend(n,motion[0]+t*1.7,t*t*motion[1],motion[2])
      }
    }
  }
  function guard(p,w,h) {
    obstacles.push({x:p.x,y:p.y+h*.48,z:p.z,r:w})
  }
  // Shallow, undulating sea fans. Branches spread in the plane of the
  // current and turn back toward the light along the outer silhouette.
  function seaFan(x,z,h,yaw,root,tips) {
    const p=anchor(x,z,.07), c0=C(root),c1=C(tips), phi=rnd(0,tau)
    guard(p,h*.46,h)
    function map(u,v) {
      const w=.083*sin(4*u+phi)*v+.042*sin(7*v+u*5)
      return V(p.x+h*(cos(yaw)*u-sin(yaw)*w),p.y+h*v,p.z+h*(sin(yaw)*u+cos(yaw)*w))
    }
    function limb(u,v,a,len,width,depth) {
      const b=a+rnd(-.19,.19)-u*.38, l=len*rnd(.87,1.13)
      const x=u+sin(b)*l, y=v+cos(b)*l
      const from=map(u,v),mid=map((x+u)*.5+l*rnd(-.11,.11),(v+y)*.5),end=map(x,y)
      const r=h*width,c=c0.clone().lerp(c1,clamp(.05+.76*v))
      const e=c0.clone().lerp(c1,depth===0?1:clamp(y*.88))
      sweep(coral,[from,mid,end],[r,.81*r,(depth===0?.12:.69)*r],[c,c,e],depth<3?4:6)
      if(depth===0)return
      const d=rnd(.29,.64)
      limb(x,y,b*.85+d,len*.81,width*.76,depth-1)
      limb(x,y,b*.9-d,len*.84,width*.71,depth-1)
      if(depth>=3 && random()<.39) limb(x,y,b*.84,len*.82,width*.7,depth-2)
    }
    sweep(coral,[p,map(0,.07),map(0,.157)],[.051*h,.039*h,.025*h],[c0,c0,c0],7)
    for(let i=-2;i<=2;i++) limb(0,.144,i*.59,.246,.021,5)
  }
  seaFan(-3.2,-.54,1.48,-.19,0x972741,0xff7151)
  seaFan(3.21,-.57,1.44,.37,0x972557,0xff9680)
  seaFan(1.13,-3.15,1.22,-.38,0x6a2f72,0xe68cfc)
  seaFan(-1.64,-2.36,.98,.18,0xba492a,0xffc15d)

  function antlers(x,z,h,base,light) {
    const root=anchor(x,z,.082), a=C(base),b=C(light),rim=b.clone().lerp(C(0xffedc7),.724)
    function grow(start,angle,lean,len,w,d,c) {
      const step=V(sin(lean)*cos(angle),cos(lean),sin(lean)*sin(angle)).multiplyScalar(len)
      const mid=start.clone().addScaledVector(step,.517)
      mid.y-=len*.041;mid.x+=.083*len*sin(29*angle);mid.z+=.074*len*cos(41*lean)
      const end=start.clone().add(step)
      const c2=c.clone().lerp(b,.32)
      if(d) {
        const shoulder=mid.clone().lerp(end,.573)
        shoulder.z+=.17*w
        sweep(coral,[start,mid,shoulder,end],[w,w*.886,w*.744,w*.641],[c,c2,c2,c2],8)
        const n=d>1?3:2
        for(let i=0;i<n;i++) {
          const v=end.clone().lerp(mid,i===0?0:rnd(.18,.77))
          grow(v,angle+(i===0?0:i===1?1:-1)*rnd(.65,1.92),i===0?lean*.52:rnd(.39,.998),
            len*rnd(.51,.811),w*.694,d-1,c2)
        }
      } else {
        const tip=end.clone().addScaledVector(step,w*.66/len)
        const last=end.clone().lerp(tip,.58)
        sweep(coral,[start,mid,end,last,tip],[w,w*.956,w*.759,w*.56,w*.14],[c,b,b,rim,rim],7)
        if(sin(39*angle+lean)>.043){
          const spur=mid.clone().addScaledVector(step,.138)
          const fork=spur.clone().add(V(w*1.73*cos(angle+2.11),w*2.17,w*1.85*sin(angle+2.11)))
          sweep(coral,[spur,fork,fork.clone().add(V(0,w*.51,0))],[w*.71,w*.542,w*.126],[b,b,rim],5)
        }
      }
    }
    guard(root,h*.55,h)
    const n=7
    for(let i=0;i<n;i++) grow(root,tau*i/n+rnd(-.24,.24),i===0?.14:rnd(.54,1.16),
      h*rnd(.38,.55),h*rnd(.047,.069),2,a)
  }
  antlers(-2.31,-.58,1.04,0xc43254,0xd0966e)
  antlers(-3.38,.54,.79,0x6341af,0xb9a6c1)
  antlers(-2.13,1.25,.84,0x914553,0xff9465)
  antlers(-1.19,-2.85,.9,0x4f368c,0xb3827b)
  antlers(2.6,-1.7,1.06,0x6b44a4,0xeab5f4)
  antlers(2.12,-.4,.94,0x972045,0xff6c5e)
  antlers(3.16,1.14,.93,0xbf4f37,0xffad6a)
  antlers(1.66,1.41,.63,0x713aa2,0xbe8276)
  antlers(2.9,1.9,.63,0x9d3458,0xf19d85)
  antlers(-1.56,2.91,.37,0xbb5052,0xffaa66)

  function platter(x,z,r,base,rim) {
    const p=anchor(x,z,.056), n=56
    guard(p,r*.77,r*.55)
    for(let i=0;i<6;i++) {
      const a=i*2.4,h=rnd(.25,.39)*r,lean=i===5?0:.46
      const radius=r*rnd(.49,.72), c=C(base).multiplyScalar(rnd(.77,1.1))
      const q=p.clone().add(V(cos(a)*lean*r,i*.065*r,sin(a)*lean*r))
      const inner=p.clone().lerp(q,.53)
      for(let j=0;j<7;j++) {
        const t=[0,.24,.53,.78,.92,.969,1][j]
        const o=inner.clone().lerp(q,t)
        const start=cups.p.length/3
        for(let k=0;k<n;k++) {
          const phi=tau*k/n
          const frill=.092*sin(7*phi+a)+.051*cos(13*phi)+.13*cos(3*phi)
          const dist=t*radius*(1+frill*.65)
          const y=h*(.36*t+.64*t*t)+t*r*(.45*frill+.16*cos(phi-a)+.077*sin(4*phi))
          const color=c.clone().lerp(C(rim),j===6?.95:j===5?.58:.1*t)
          color.multiplyScalar((.57+.56*t)*(1+.09*sin(17*phi+a)))
          cups.point(o.x+cos(phi)*dist,o.y+y,o.z+sin(phi)*dist,color)
        }
        if(j) cups.connect(start-n,start,n,true)
      }
    }
    const up=p.clone();up.y+=.36*r
    sweep(coral,[p,up],[r*.24,r*.1],[C(base),C(base)],7)
  }
  platter(-2.85,.22,.59,0xb2623e,0xffd18a)
  platter(-2.61,1.54,.55,0xd66a48,0xffbfa5)
  platter(-1.89,-1.39,.51,0x4e9f8d,0xbcf9ad)
  platter(2.69,.2,.7,0xb64c57,0xffcb9a)
  platter(2.22,1.47,.55,0x30896c,0x9bebb7)
  platter(1.49,-2.37,.64,0xd38f56,0xffe6ae)
  platter(-.1,-3.29,.56,0xae6756,0xff9f79)

  function sponges(x,z,h,base,rim) {
    const p=anchor(x,z,.069), n=21
    for(let i=0;i<7;i++) {
      const a=2.4*i,r=rnd(.075,.143)*h, height=rnd(.57,1.04)*h
      const w=i===0?0:rnd(.24,.45)*h
      const c=C(base).multiplyScalar(rnd(.73,1.14))
      const profile=[[0,.56,.45],[.36,1.1,.75],[.69,1.06,.96],[.94,.97,1],
        [1.01,.92,1],[1,.64,1],[.84,.61,.43],[.37,.33,.083],[.36,0,.063]]
      for(let j=0;j<profile.length;j++) {
        const [t,s,b]=profile[j],start=cups.p.length/3
        for(let k=0;k<n;k++) {
          const phi=tau*k/n, f=1+.088*sin(phi*4+i+t)
          const col=c.clone().lerp(C(rim),j===4||j===5?.72:.041).multiplyScalar(b*f)
          cups.point(p.x+w*cos(a)*t+r*s*f*cos(phi),
            p.y+height*t+r*t*.27*sin(3*phi+t)-.17*w*cos(phi-a)*t,
            p.z+w*sin(a)*t+r*s*f*sin(phi),col)
        }
        if(j) cups.connect(start-n,start,n)
      }
    }
    guard(p,h*.4,h)
  }
  sponges(-3.37,-.07,.65,0xee802e,0xffd481)
  sponges(-2.55,.91,.6,0x6d4aac,0xcb9eff)
  sponges(-1.62,.92,.46,0xca732b,0xffce52)
  sponges(2.93,-.35,.78,0xe39230,0xffe494)
  sponges(2.93,.84,.6,0xaf466f,0xffb5cc)
  sponges(2.25,2.63,.43,0xe4802a,0xffd262)
  sponges(1.78,-1.76,.67,0x5ca59c,0xa8ffe0)

  function anemone(x,z,r,base,tip) {
    const p=anchor(x,z,.037), c=C(base), bright=C(tip)
    ao.push([x,z,.95*r,.87])
    for(let i=0;i<51;i++) {
      const t=sqrt((i+.5)/51)
      const a=i*2.3999, e=rnd(0,6), h=r*rnd(.59,1.16)*(1.36-.61*t),w=r*rnd(.047,.075)
      const path=[]
      for (const f of [0,.204,.427,.637,.759,.88,.933,.975,1]) {
        const d=r*t*(.39+.68*f+.058*sin(f*6+e))
        const twist=.23*sin(f*5+e)
        path.push(V(p.x+d*cos(a+twist),p.y+f*h,p.z+d*sin(a+twist)))
      }
      const body=c.clone().lerp(bright,rnd(.12,.6))
      sweep(arms,path,[1.08*w,1.08*w,w,.796*w,.791*w,1.14*w,1.25*w,.94*w,.15*w],
        [c,c,body,body,body,body,bright,bright,bright],8,[x+z+t+rnd(-.73,.73),r*.21,1.86+rnd(-.3,.3)])
    }
  }
  anemone(-1.37,1.83,.32,0xc7494b,0xffb494)
  anemone(-2.23,2.32,.37,0x346d5b,0xccf28e)
  anemone(1.17,1.29,.34,0x8d416b,0xf592b2)
  anemone(2.02,.47,.38,0x459590,0xbdfdaa)
  anemone(-1.8,-.52,.38,0xe37c26,0xffd85c)

  function grass(x,z,h,thick=false,root=anchor(x,z,.049),wall=false) {
    const tint=one(thick?[0x467558,0x446753,0x699759]:[0x52905e,0x99ae51,0x6e9a58,0x458569])
    const phase=rnd(0,tau), rate=rnd(.73,1.31)
    const count=thick?9:7,steps=thick?14:9
    ao.push([x,z,.24+h*.095,.69])
    for(let i=0;i<count;i++) {
      const a=i*2.4+phase, bend=i===0?.12:rnd(.17,thick?.43:.77)
      const h1=h*rnd(.64,1.11)*(1-bend*.41), w=(thick?.049:.049)*h*rnd(.69,1.35)
      if(z>1.16&&z<3.27&&abs(x)<2.22&&abs(x)>.61){
        const start=leaves.p.length+3
        leaves.nearby.push({start,end:start+9*steps,pressure:0})
      }
      const hi=C(tint).lerp(C(thick?0xa9d274:0xcded8b),rnd(.031,.48))
      const base=C(0x144e48), p=rnd(0,5),l=cos(a),k=sin(a)
      for(let j=0;j<=steps;j++) {
        const t=j/steps, angle=a+sin(5*t+p)*.62+1.6*t
        const d=h*(bend*t*t+.029*sin(p+t*7)+.031)
        let cx=root.x+d*l+.078*h*sin(t*5+phase)*t
        let cz=root.z+d*k+.056*h*cos(t*5+phase)*t
        if(wall) {
          const scale=(hypot(x,z)+min(.28,h*.4)*sqrt(t))/hypot(cx,cz)
          cx*=scale
          cz*=scale
        }
        const y=root.y+t*h1
        const width=w*(.28+sin(PI*t)*.72)*(thick?1+.24*sin(19*t+p):1)*(j===steps?.031:1)
        const c=base.clone().lerp(hi,sqrt(t))
        const index=leaves.p.length/3
        for(let side=-1;side<=1;side++) {
          const dx=width*side*cos(angle),dz=width*side*sin(angle)
          const ridge=side===0?.27*width:0
          leaves.point(cx+dx+ridge*sin(angle),y+abs(side)*width*.36,
            cz+dz-ridge*cos(angle),side===0?c.clone().multiplyScalar(1.28):c)
        }
        if(j) leaves.connect(index-3,index,3,false,false)
        leaves.bend(3,x*1.41+z*.65+p*.13+t*3,.127*h*t*t,rate)
      }
    }
  }
  for(const [x,z,h] of [
    [-3.76,-.8,1.46],[-3.54,-1.62,1.82],[-2.58,-2.36,1.95],[-2.02,-2.91,2.25],
    [-.59,-3.69,1.53],[.58,-3.39,1.39],[1.68,-3.22,1.46],[2.12,-2.96,2.02],
    [2.83,-2.19,1.81],[3.57,-1.61,1.93],[3.75,.02,1.48],[3.48,.67,1.32]
  ]) grass(x,z,h,true)
  for(let i=0;i<38;i++) {
    const a=PI*(1.015+i/38*1.93)-1.51
    const r=rnd(3.35,3.83)
    grass(cos(a)*r,sin(a)*r,rnd(.39,.91)*(1-.47*sin(a)))
  }
  for(let i=0;i<31;i++) {
    const z=rnd(-2.51,2.58), x=one([-1,1])*rnd(1.24,2.57)
    grass(x,z,rnd(.21,.64))
  }
  for(let i=0;i<23;i++) {
    const z=rnd(-2.38,3.44), x=.41*sin(1.47*z)+one([-1,1])*rnd(.66,1.23)
    grass(hypot(x-.197,z-2.735)<.487?x+.438:x,z,rnd(.09,.27))
  }

  function oval(mesh,p,rx,ry,rz,c,n=6,m=3) {
    for(let i=0;i<=m;i++) {
      const a=PI*(i/m-.5), base=mesh.p.length/3
      const color=c.clone().multiplyScalar(.84+.31*sin(a))
      for(let j=0;j<n;j++) {
        const phi=tau*j/n
        mesh.point(p.x+rx*cos(a)*cos(phi),p.y+ry*sin(a),p.z+rz*cos(a)*sin(phi),color)
      }
      if(i) mesh.connect(base-n,base,n)
    }
  }
  // A cushioned disk and slightly unequal rounded arms. Rows of tiny
  // calcified knobs follow the bent ridges rather than the radial grid.
  function star(x,z,r,tint,angle) {
    const n=210, steps=18, c=C(tint),warm=C(0xffc574),seam=C(0xf18c3e), top=C(0xffdc92)
    const bend=a=>.049*sin(3*a+.15)+.025*cos(4*a+angle)
    const radius=a=>{
      const f=pow(.5+.5*cos(5*a),4.48)
      return (.354+.622*f)*(1+.042*sin(2*a+angle)+.059*cos(3*a+angle))
    }
    const point=(t,a,level=0)=>{
      const l=radius(a),d=r*t*l,phi=a+angle+bend(a)*t*t
      const dx=d*cos(phi),dz=d*sin(phi)
      const p=V(x+dx,0,z+dz)
      const curl=.059*pow(t,5)*l*(1+.56*sin(3*a+angle))
      const w=.24*sqrt(max(0,1.-t*t))*(1.-.594*t*l)
      const bumps=.013*sin(52*t*l+a*3)*t*(1.-t)+.013*cos(5*a)*t
      p.y=sandY(p.x,p.z)+r*(.021+w+curl+bumps+level)
      return p
    }
    ao.push([x,z,r*.72,.94])
    for(let i=0;i<=steps+2;i++){
      const base=detail.p.length/3,t=sin(min(1,i/steps)*PI*.5)
      for(let j=0;j<n;j++){
        const a=tau*j/n,phi=5*a
        const p=point(t,a,i>steps?-.069*(i-steps):0)
        const fleck=sin(a*17+cos(31*t))+cos(j*8.1+i*1.324)
        const col=c.clone().lerp(seam,.368+.172*cos(phi)*t+.08*fleck)
        col.lerp(warm,smooth(clamp((i-steps+5)/5))*.903)
        col.multiplyScalar(.94+.089*sin(phi*4.17+i*2.71)+.077*fleck)
        detail.point(p.x,p.y,p.z,col)
      }
      if(i)detail.connect(base-n,base,n,true)
    }
    for(let i=0;i<5;i++) {
      const a=tau*i/5
      for(let j=0;j<10;j++){
        const t=.16+j*.082, p=point(t,a)
        const s=r*(.048-.0025*j)
        const cream=top.clone().lerp(warm,.34+.284*sin(i*13.72+j*4.41))
        p.y+=s*.11
        oval(detail,p,s,s*.708,s,cream,8,4)
        if(j%2===0)ao.push([p.x,p.z,r*(.372-.012*j),.51])
        for(const dir of [-1,1]){
          const q=point(t+.04,a+dir*(.216-.171*t))
          const size=s*.478
          oval(detail,q,size,size*.71,size,warm,6,3)
        }
      }
    }
    for(let i=0;i<19;i++){
      const a=tau*i/19,s=r*.0183
      const p=point(.217+.119*cos(5*a),a)
      oval(detail,p,s,s*.63,s,top,6,3)
    }
  }
  star(.197,2.735,.355,0xe95629,.42)
  star(-1.08,.46,.265,0xec6a37,1.18)
  star(1.25,2.99,.197,0xcf4154,2.53)
  function shell(x,z,r,yaw) {
    const p=anchor(x,z,.012), n=26, tint=C(one([0xe5bc98,0xe3d3bb,0xf6b9a2]))
    ao.push([x,z,r*1.38,.6])
    for(let i=0;i<=6;i++) {
      const t=i/6, base=detail.p.length/3
      for(let j=0;j<=n;j++) {
        const a=(j/n-.5)*1.95, edge=cos(a*1.43)
        const d=r*t*(1+.29*edge+.022*(j%2))
        const dx=d*cos(a+yaw),dz=d*sin(a+yaw)
        const h=(.46*edge+.08*(j%2))*r*sin(PI*t)
        const color=tint.clone().lerp(C(0xfff8d7),.1+.36*(j%2)+.18*edge)
        detail.point(p.x+dx,p.y+h,p.z+dz,color)
      }
      if(i) detail.connect(base-n-1,base,n+1,true,false)
    }
  }
  for(let i=0;i<13;i++) {
    const z=rnd(.1,3.42),x=rnd(-1.62,1.62)
    shell(x,z,rnd(.054,.14),rnd(0,tau))
  }
  const chips=[0xbba983,0x707b72,0x9ca78f,0xdaded1,0xefdfbe,0xecbb95,0xc0c787]
  for(let i=0;i<420;i++) {
    const a=rnd(0,tau),r=sqrt(random())*3.93
    const x=r*cos(a),z=r*sin(a)
    if(abs(x-.42*sin(z*1.47))<.56 && random()<.7)continue
    const w=rnd(.011,.026)+pow(random(),3)*.069,h=w*rnd(.34,.8)
    oval(rubble,V(x,sandY(x,z)-.1*h,z),w,h,w*rnd(.64,1.34),C(one(chips)),5,3)
    if(w>.046) ao.push([x,z,w*1.76,.66])
  }
  // Thin shelf corals attached to vertical rock faces. Cast horizontal rays
  // from the channel or the glass to find shelves on either side of the ridge.
  function ledge(angle,y,outer,r,shade,foliage=false) {
    const dir=V(cos(angle),0,sin(angle))
    const origin=dir.clone().multiplyScalar(outer?5.2:0);origin.y=y
    if(outer) dir.negate()
    const ray=new THREE.Ray(origin,dir), a=V(),b=V(),c=V(),hit=V()
    const p=cliffs.p,ids=cliffs.idx
    let best=6
    for(let i=0;i<ids.length;i+=3) {
      a.fromArray(p,3*ids[i])
      b.fromArray(p,3*ids[i+1])
      c.fromArray(p,3*ids[i+2])
      if(min(a.y,b.y,c.y)>y || max(a.y,b.y,c.y)<y)continue
      if(ray.intersectTriangle(a,b,c,false,hit)) best=min(best,origin.distanceTo(hit))
    }
    if(best>=5.2)return
    const root=ray.at(best+.062,V())
    if(foliage) {
      root.addScaledVector(dir,-.053)
      grass(root.x,root.z,r,false,root,true)
      return
    }
    if(outer) r=min(r,(sqrt(4.91**2-y*y)-hypot(root.x,root.z))*.88)
    if(r<.127)return
    const color=C(shade),edge=C(0xffedb5),n=11
    for(let j=0;j<3;j++) {
      const offset=1.09*(j-1),radius=r*(j===1?1:.7)
      const yaw=angle+(outer?0:PI)+offset*.66
      for(let i=0;i<=4;i++) {
        const start=cups.p.length/3, t=[0,.45,.82,.955,1][i]
        for(let k=0;k<=n;k++) {
          const phi=(k/n-.5)*1.87+ yaw
          const wave=.119*sin(phi*6)+.047*cos(phi*11)
          const d=radius*t*(1+.69*wave)
          const col=color.clone().lerp(edge,i===4?.94:i===3?.36:0).multiplyScalar(.49+t*.54+wave)
          cups.point(root.x+d*cos(phi),root.y+d*(.16+.23*offset+wave+.16*t),root.z+d*sin(phi),col)
        }
        if(i)cups.connect(start-n-1,start,n+1,true,false)
      }
    }
  }
  const hues=[0xd07358,0xb4915d,0x897099,0x449a8d,0x709a64]
  for(let i=0;i<18;i++) {
    const a=PI*(.89+i*.072)
    for(let j=0;j<2;j++) {
      const y=-2.56+.86*random()
      ledge(a,y,j===1,rnd(.18,.42),one(hues))
    }
  }
  for(let i=0;i<28;i++) {
    const a=PI*(.9+.045*i)+rnd(-.037,.037)
    ledge(a,rnd(-2.87,-1.69),true,rnd(.48,1.31),null,true)
  }
  // Moss, sea grapes and short branching hydroids grow from the topmost
  // triangle of each ledge. They form patches instead of a uniform blanket.
  function patches(){
    const save=state
    const chooseShade=()=>one([0x789243,0x4a834e,0x94a44e,0x678447,0x457e62,0x508371])
    const leaf=(p,dir,len,width,root,tip)=>{
      const s=sin(dir),c=cos(dir)
      const sway=rnd(.146,.68),yaw=rnd(-.57,.57)
      for(let k=0;k<=4;k++){
        const t=k/4,u=t*.42+t*t*.58,w=width*(.08+sin(PI*t))
        const side=dir+yaw*t, d=len*sway*u
        const col=root.clone().lerp(tip,t**.754)
        const i=leaves.p.length/3
        const x=p.x+d*c,z=p.z+d*s,y=p.y+len*(t-.16*u)
        leaves.point(x+w*sin(side),y,z-w*cos(side),col)
        leaves.point(x+w*.39*c,y+w*.173,z+w*.39*s,col.clone().multiplyScalar(1.14))
        leaves.point(x-w*sin(side),y,z+w*cos(side),col)
        if(k)leaves.connect(i-3,i,3,false,false)
      }
    }
    for(let i=0;i<108;i++){
      const [cx,,cz,rx,,rz]=one(formations)
      const a=rnd(0,tau),r=rnd(.37,1.12)
      const x=cx+r*rx*cos(a),z=cz+r*rz*sin(a);
      if(hypot(x,z)>4.03)continue
      const core=anchor(x,z,.005)
      const base=C(0x30452d),top=C(chooseShade())
      const h=rnd(.089,.182)
      for(let j=0;j<12;j++){
        const q=j*2.39997,d=rnd(.019,.218);
        const start=anchor(x+d*cos(q),z+d*sin(q),.009)
        if(abs(start.y-core.y)>.195)continue
        const shade=top.clone().lerp(C(0xc5ba62),rnd(.053,.337))
        for(let k=0;k<3;k++)leaf(start,q+2.19*k,h*rnd(.55,1.33),h*rnd(.086,.165),base,shade)
      }
      if(i%5===1){
        for(let j=0;j<3;j++){
          const depth=rnd(.094,.268),dir=rnd(0,6.28),q=V(cos(dir),0,sin(dir))
          const end=core.clone().addScaledVector(q,.432*depth);end.y+=depth
          const mid=core.clone().lerp(end,.483);mid.x+=.047*depth;
          sweep(coral,[core,mid,end],[.009,.007,.002],[base,top,top],5)
          for(let s=1;s<8;s++){
            const p=core.clone().lerp(end,s/8).add(V(.016*cos(2.4*s),0,.016*sin(2.4*s)))
            const r=.011+rnd(.004,.014)
            oval(detail,p,r,r*1.2,r,top.clone().lerp(C(0xccdd6f),s*.071),6,4)
          }
        }
      }
    }
    state=save
  }
  // A loose carpet of shell fragments trapped against the foot of the rock.
  function strandline(){
    const save=state
    for(let j=0;j<47;j++){
      const z=rnd(-1.76,3.45),base=(j%2?1:-1)*rnd(.81,1.865)+.391*sin(z*1.47)
      for(let i=0;i<26;i++){
        const x=base+rnd(-.196,.196),v=z+rnd(-.22,.22)
        if(hypot(x,v)>3.9)continue
        const p=anchor(x,v,.006),r=.007+rnd(0,.026)**1.04
        const ang=rnd(0,tau),k=rnd(.41,.87)
        p.y+=r*.17;
        oval(rubble,p,r,r*.53,r*k,C(one(chips)).multiplyScalar(rnd(.51,1.04)),5,2)
      }
    }
    state=save
  }
  patches()
  strandline()

  soil()
  sand.finish()
  strata.finish()
  cliffs.finish()
  rubble.finish()
  coral.finish()
  cups.finish()
  detail.finish()
  const fronds=leaves.finish(),tentacles=arms.finish()
  // Project the actual sand, rubble, starfish, shells and cliff triangles
  // into a small height grid used by the inverse kinematics on the seabed.
  // The spatial index is only built on demand for precise QA measurements.
  const span=385,scale=36,x0=192,z0=192, support=new Float32Array(span*span)
  for(let j=0;j<span;j++)for(let i=0;i<span;i++){
    support[j*span+i]=sandY((i-x0)/scale,(j-z0)/scale)
  }
  const solids=[cliffs,sand,rubble,detail]
  function rasterize({p,idx},bins,target=support){
    const step=bins?14:scale
    for(let i=0;i<idx.length;i+=3){
      const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
      const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2]
      const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
      if(abs(det)<1e-9)continue
      const x1=floor(max(ax,bx,cx)*step),z1=floor(max(az,bz,cz)*step)
      if(bins){
        const tri=[ax,az,p[a+1],(cz-az)/det,(ax-cx)/det,(az-bz)/det,(bx-ax)/det,p[b+1]-p[a+1],p[c+1]-p[a+1]]
        for(let v=floor(step*min(az,bz,cz));v<=z1;v++)for(let u=floor(step*min(ax,bx,cx));u<=x1;u++){
          const key=u*256+v
          if(!bins.has(key))bins.set(key,[])
          bins.get(key).push(tri)
        }
        continue
      }
      const x2=max(-x0,Math.ceil(min(ax,bx,cx)*step)),z2=max(-z0,Math.ceil(min(az,bz,cz)*step))
      for(let j=z2;j<=min(span-1-z0,z1);j++)for(let k=x2;k<=min(span-1-x0,x1);k++){
        const dx=k/step-ax,dz=j/step-az
        const u=((cz-az)*dx+(ax-cx)*dz)/det
        const v=((az-bz)*dx+(bx-ax)*dz)/det
        if(u<0||v<0||u+v>1)continue
        const id=(j+z0)*span+k+x0
        target[id]=max(target[id],(1-u-v)*p[a+1]+u*p[b+1]+v*p[c+1])
      }
    }
  }
  for(const mesh of solids)rasterize(mesh)
  // A rounded contact footprint anticipates the edge of a shell. A second,
  // longer ramp makes swimmers rise before reaching large changes of depth.
  const seat=support.slice(),rise=support.slice()
  for(let i=span+1;i<support.length-span-1;i++){
    for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++){
      const h=support[i+j*span+k],d=abs(k)+abs(j)
      seat[i]=max(seat[i],h-.006*d)
      rise[i]=max(rise[i],h-.001*d)
    }
  }
  for(const direction of [1,-1]){
    for(let j=1;j<span-1;j++)for(let i=1;i<span-1;i++){
      const n=direction===1?j*span+i:span*span-1-j*span-i
      rise[n]=max(rise[n],rise[n-direction]-.024,rise[n-direction*span]-.024,
          rise[n-direction*(span+1)]-.034,rise[n-direction*(span-1)]-.034)
    }
  }
  // Keep the height of branching hard corals separate from the walking
  // surface. The upper envelope includes thin tips between raster samples.
  // Two distance sweeps build a short ramp, so fins rise *before* a ledge.
  const canopy=new Float32Array(span*span).fill(-6)
  for(const mesh of [coral,cups]){
    rasterize(mesh,null,canopy)
    const p=mesh.p
    for(let i=0;i<p.length;i+=3){
      const x=Math.round(p[i]*scale)+x0, z=Math.round(p[i+2]*scale)+z0
      if(x<1||z<1||x>=span-1||z>=span-1)continue
      const id=z*span+x
      canopy[id]=max(canopy[id],p[i+1]+.046)
    }
  }
  for(const direction of [1,-1]){
    for(let j=1;j<span-1;j++)for(let i=1;i<span-1;i++){
      const n=direction===1?j*span+i:span*span-1-j*span-i
      canopy[n]=max(canopy[n],canopy[n-direction]-.043,canopy[n-direction*span]-.043,
          canopy[n-direction*(span+1)]-.0608,canopy[n-direction*(span-1)]-.0608)
    }
  }

  // The spatial QA index can read the same typed arrays as the GPU.
  // Do not hold on to another double-precision copy of the construction
  // buffers and all of the intermediate array capacity for the whole tab.
  for(const [index,b] of [sand,strata,cliffs,rubble,coral,cups,detail,leaves,arms].entries()){
    const g=group.children[index].geometry
    b.p.length=0;b.idx.length=0
    b.p=g.attributes.position.array
    b.idx=g.index.array
  }
  let precise,branches
  function terrain(x,z,corals=false){
    let bins
    if(corals){
      if(!branches){branches=new Map();for(const mesh of [coral,cups])rasterize(mesh,branches)}
      bins=branches
    }else{
      if(!precise){precise=new Map();for(const mesh of solids)rasterize(mesh,precise)}
      bins=precise
    }
    const faces=bins.get(floor(x*14)*256+floor(z*14))
    let h=-6
    if(faces)for(const q of faces){
      const dx=x-q[0],dz=z-q[1],u=dx*q[3]+dz*q[4],v=dx*q[5]+dz*q[6]
      if(u>=0&&v>=0&&u+v<=1)h=max(h,q[2]+u*q[7]+v*q[8])
    }
    return h
  }
  function sample(grid,x,z){
    const a=min(span-1.0001,max(0,x*scale+x0)),b=min(span-1.0001,max(0,z*scale+z0))
    const i=floor(a),j=floor(b),k=j*span+i,f=a-i
    return mix(mix(grid[k],grid[k+1],f),mix(grid[k+span],grid[k+span+1],f),b-j)
  }
  const bed=(x,z)=>sample(seat,x,z)
  bed.ceiling=(x,z)=>sample(rise,x,z)
  bed.canopy=(x,z)=>sample(canopy,x,z)+.058
  return {group,obstacles,bed,sandY,terrain,animate(t,animals,world) {
    return max(fronds(t,animals,world),tentacles(t,animals,world))
  }}
}
