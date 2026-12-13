import * as THREE from './vendor/three.module.js';

// Generate the tactile outer coat in short chunks during the approach.
// Geometry is in bind space, so it can be rebound to another member of
// the same school. Keep at most two coats (one on touch devices).
const coats=new Map();
const handheld=typeof window!=='undefined'&&window.matchMedia?.('(pointer:coarse)').matches;
const capacity=handheld?1:2;
function remember(key,entry){
  coats.delete(key);
  coats.set(key,entry);
  while(coats.size>capacity){
    const oldest=coats.keys().next().value;
    for(const {coat} of coats.get(oldest)){
      coat.removeFromParent();coat.geometry.dispose();coat.material.dispose();
    }
    coats.delete(oldest);
  }
}
export function makeFur(pivot,kind){
  if(kind==='jelly')return null;
  const skins=[];
  pivot.traverse(o=>{
    if(o.isSkinnedMesh&&!o.userData.isFur&&!o.material.transparent)skins.push(o);
  });
  if(!skins.length)return null;
  const key=kind+'-'+skins.map(o=>o.geometry.attributes.position.count+'-'+o.geometry.hasAttribute('indirect')).join('-');
  let entry=coats.get(key),pending=!entry;
  function* construct(){
    const ready=[];
    for(let i=0;i<skins.length;i++){
      const coat=yield* velvet(skins[i],kind);
      if(coat)ready.push({i,coat});
    }
    return ready;
  }
  let iter=pending?construct():null;
  let mounted=false,idle=null;
  function cancelSlice(){
    if(idle!==null){cancelIdleCallback(idle);idle=null}
  }
  // Slow GPU frames leave too few animation callbacks to finish the pile
  // during an approach. Use small idle slices for CPU work only. Rebinding
  // and mounting always happen in the next render on the active subject.
  function stitch(budget){
    const end=performance.now()+budget;
    do{
      const state=iter.next();
      if(state.done){entry=state.value;pending=false;iter=null;return}
    }while(performance.now()<end);
  }
  function scheduleSlice(){
    if(!pending||idle!==null||typeof requestIdleCallback!=='function')return;
    idle=requestIdleCallback(deadline=>{
      idle=null;
      if(!pending||document.hidden)return;
      const available=deadline.didTimeout?3.5:Math.min(5,deadline.timeRemaining()-1);
      if(available>.4)stitch(available);
      scheduleSlice();
    },{timeout:42});
  }
  function detach(){
    cancelSlice();
    if(iter){iter.return();iter=null}
    pending=false;
    if(mounted){
      entry.forEach(({coat})=>coat.removeFromParent());
      mounted=false;
    }
  }
  detach.update=budget=>{
    if(mounted)return false;
    if(pending)stitch(budget);
    if(pending){scheduleSlice();return false}
    cancelSlice();
    remember(key,entry);
    for(const {i,coat} of entry){
      const skin=skins[i];
      coat.bindMode=skin.bindMode;
      coat.bind(skin.skeleton,skin.bindMatrix);
      coat.material.map=skin.material.map||null;
      skin.add(coat);
    }
    mounted=true;
    return true;
  };
  detach.waiting=()=>!mounted;
  return detach;
}

function* velvet(skin, kind) {
  const mesh = skin.geometry;
  const { position, normal, uv, color, skinIndex, skinWeight, finish } = mesh.attributes;
  const triangles = mesh.index?.array;
  if (!triangles || !position || !normal || !skinIndex || !skinWeight) return null;
  let state = 0x7d13cc91 ^ position.count;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state * 2.3283064365386963e-10;
  };

  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  const delta = a.clone(), axis = a.clone(), face = a.clone();
  const origin = a.clone(), n = a.clone(), across = a.clone(), lean = a.clone();
  const tip = a.clone(), root = a.clone();
  const readFace = k => {
    a.fromBufferAttribute(position, triangles[k]);
    b.fromBufferAttribute(position, triangles[k + 1]);
    c.fromBufferAttribute(position, triangles[k + 2]);
    face.crossVectors(delta.subVectors(b, a), axis.subVectors(c, a));
  };
  // Stratification by surface area keeps the density consistent across sparse
  // belly patches and the highly subdivided muzzle, joint and fin details.
  const cumulative = new Float64Array(triangles.length / 3);
  let area = 0;
  for (let k = 0; k < triangles.length; k += 3) {
    if((k&4095)===0)yield;
    readFace(k);
    if(!finish||finish.getX(triangles[k])<.5)area+=face.length()*.5;
    cumulative[k / 3] = area;
  }
  if (!(area > 0)) return null;

  const mobile = handheld;
  const count = Math.min(mobile ? 44000 : 130000, Math.max(22000, Math.ceil(area * (mobile ? 47000 : 106000))));
  const vertices = count * 3;
  const sourceLight=mesh.attributes.indirect?.array;
  const lighting=sourceLight?new Uint8Array(vertices*4):null, bounce=new Float32Array(4);
  const xyz = new Float32Array(vertices * 3);
  const norms = new Int16Array(vertices * 3);
  const tex = new Float32Array(vertices * 2);
  const dye = new Float32Array(vertices * 3);
  const bones = new Uint16Array(vertices * 4);
  const weights = new Float32Array(vertices * 4);
  const mass = new Float32Array(skin.skeleton.bones.length);
  const touched = new Uint16Array(12);
  const ids = new Uint16Array(4), amounts = new Float32Array(4);
  const bary = new Float32Array(3);
  const octo = kind === 'octo'||kind==='berry';
  const baseLength = ({shark:.0058, turtle:.0063, ray:.0051, clown:.0068, tang:.0066, octo:.0082, berry:.0106})[kind] || .006;
  const width = mobile ? .00151 : .00131;
  let written = 0;
  // Each lock shares one skinning transform from the barycentric blend of the
  // three source vertices. Combine duplicate joints before taking the top four.
  function skinAt(k) {
    let used = 0;
    for (let vertex = 0; vertex < 3; vertex++) {
      const src = triangles[k + vertex] * 4;
      for (let i = 0; i < 4; i++) {
        const w = skinWeight.array[src + i] * bary[vertex];
        if (w <= 1e-8) continue;
        const id = skinIndex.array[src + i];
        if (!mass[id]) touched[used++] = id;
        mass[id] += w;
      }
    }
    amounts.fill(0);
    ids.fill(0);
    for (let i = 0; i < used; i++) {
      const id = touched[i], w = mass[id];
      mass[id] = 0;
      if (amounts[3] >= w) continue;
      let s = 3;
      while (s && amounts[s - 1] < w) {
        amounts[s] = amounts[s - 1];
        ids[s] = ids[s - 1];
        s--;
      }
      amounts[s] = w;
      ids[s] = id;
    }
    const sum = amounts[0] + amounts[1] + amounts[2] + amounts[3];
    for (let i = 0; i < 4; i++) amounts[i] /= sum || 1;
  }
  let u, v, red, green, blue;
  function emit(point, scale) {
    const t = written * 3;
    xyz[t] = point.x; xyz[t + 1] = point.y; xyz[t + 2] = point.z;
    norms[t] = n.x * 32767; norms[t + 1] = n.y * 32767; norms[t + 2] = n.z * 32767;
    dye[t] = red * scale; dye[t + 1] = green * scale; dye[t + 2] = blue * scale;
    tex[written * 2] = u; tex[written * 2 + 1] = v;
    if(lighting)lighting.set(bounce,written*4);
    bones.set(ids, written * 4);
    weights.set(amounts, written * 4);
    written++;
  }

  let previous = -1;
  for (let i = 0, f = 0; i < count; i++) {
    if((i&511)===0)yield;
    const sample = area * (i + rand()) / count;
    while (f + 1 < cumulative.length && cumulative[f] <= sample) f++;
    const k = f * 3;
    if (f !== previous) {
      previous = f;
      readFace(k);
      face.normalize();
    }
    const r = Math.sqrt(rand()), s = rand();
    bary[0] = 1 - r; bary[1] = r * (1 - s); bary[2] = r * s;
    n.set(0, 0, 0);
    u = v = red = green = blue = 0;
    if(sourceLight)bounce.fill(0);
    for (let j = 0; j < 3; j++) {
      const idx = triangles[k + j], w = bary[j];
      n.addScaledVector(delta.fromBufferAttribute(normal, idx), w);
      if (uv) { u += uv.getX(idx) * w; v += uv.getY(idx) * w; }
      if(sourceLight)for(let c=0;c<4;c++)bounce[c]+=sourceLight[idx*4+c]*w;
      if (color) {
        red += color.getX(idx) * w;
        green += color.getY(idx) * w;
        blue += color.getZ(idx) * w;
      }
    }
    if (!color) red = green = blue = 1;
    // Leave dark embroidery and the small button eyes unobstructed.
    const luminance = .27 * red + .62 * green + .11 * blue;
    if (luminance < .035) continue;
    if (n.lengthSq() < 1e-6) n.copy(face);
    n.normalize();
    origin.copy(a).multiplyScalar(bary[0]).addScaledVector(b, bary[1]).addScaledVector(c, bary[2]);
    if (kind==='shark' && Math.hypot((origin.x-.377)*.82,origin.y-.0035)<.0187 && Math.abs(origin.z)>.135) continue;
    skinAt(k);

    // Slightly combed nap with a low-frequency change in direction along the
    // body. Individual strands diverge enough to avoid a hard uniform halo.
    const flow = Math.sin(origin.x * 23 + origin.z * 17 + origin.y * 33);
    if (octo) lean.set(origin.x * .58, -.64, origin.z * .58);
    else lean.set(-.986, -.079 + flow * .24, .25 * origin.z);
    lean.x += (rand() - .5) * .68;
    lean.y += (rand() - .5) * .68;
    lean.z += (rand() - .5) * .68;
    lean.addScaledVector(n, -lean.dot(n));
    // The small ivory felt pieces use a shorter nap than the snout.
    const pile = finish?.getX(triangles[k]) || 1;
    const length = baseLength * pile * (.48 + .70 * rand() + .42 * rand() ** 10) * (1 + flow * .084);
    axis.set(rand() - .5, rand() - .5, rand() - .5);
    across.crossVectors(n, axis).normalize().multiplyScalar(width * Math.sqrt(pile) * (.67 + .68 * rand()));
    tip.copy(origin).addScaledVector(n, length).addScaledVector(lean, length);
    root.copy(origin).addScaledVector(n, -.00046);
    n.addScaledVector(lean, .17).normalize();
    const shade = .68 + rand() * .497 + .071*flow;
    emit(delta.copy(root).sub(across), shade * .82);
    emit(delta.copy(root).add(across), shade * .85);
    emit(tip, shade * 1.23);
  }
  if (!written) return null;
  const geometry = new THREE.BufferGeometry();
  function buffer(name, array, size, normalized = false) {
    geometry.setAttribute(name, new THREE.BufferAttribute(array.subarray(0, written * size), size, normalized));
  }
  if(lighting)buffer('indirect',lighting,4,true);
  buffer('position', xyz, 3);
  buffer('normal', norms, 3, true);
  buffer('uv', tex, 2);
  buffer('color', dye, 3);
  buffer('skinIndex', bones, 4);
  buffer('skinWeight', weights, 4);
  const material=fleeceMaterial(skin);
  const coat = new THREE.SkinnedMesh(geometry, material);
  coat.name = 'Velvet';
  coat.userData.isFur = true;
  coat.bindMode = skin.bindMode;
  coat.bind(skin.skeleton, skin.bindMatrix);
  // Transparent sorting also asks for this bound with culling disabled.
  // A conservative rest-space bound saves skinning 390k vertices on the CPU.
  coat.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1.03);
  coat.frustumCulled = false;
  coat.raycast = () => {};
  coat.receiveShadow = skin.receiveShadow;
  coat.castShadow = false;
  return coat;
}
function fleeceMaterial(skin){
  const material = new THREE.MeshStandardMaterial({
    map: skin.material.map || null, color: skin.material.color, roughness: .96,
    metalness: 0, vertexColors: true, side: THREE.DoubleSide
  });
  // Both faces of a blade must shade with the outward skin normal. The default
  // double-sided lighting would otherwise turn half the fibres black.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <opaque_fragment>', `
        float velvet = pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
        outgoingLight += (.17 * sqrt(diffuseColor.rgb) + vec3(.037)) * velvet;
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey = () => 'pelagia-fibre-v1:' + (material.userData.underwater ? 'water' : 'air');
  return material;
}

// Have WebGL link both coat variants (printed and plain) while other
// habitat programs are linking. The first frame warms their uniforms and
// the program references stay alive even when an LRU coat is evicted.
export function primeCoats(animals){
 const out=[],keys=new Set();
 for(const a of animals){
   if(a.kind==='jelly')continue;
   const skin=a.pivot.children.find(m=>m.isSkinnedMesh);
   const key=(skin.material.map?'map':'flat')+Number(skin.geometry.hasAttribute('indirect'));
   if(keys.has(key))continue;
   keys.add(key);
   const g=new THREE.BufferGeometry();
   for(const [name,attr] of Object.entries(skin.geometry.attributes)){
     g.setAttribute(name,new THREE.BufferAttribute(attr.array.slice(0,3*attr.itemSize),attr.itemSize,attr.normalized));
   }
   // Skin dye includes opacity. Velvet uses RGB and packed normals.
   // Matching the layout keeps the driver's shader binary and vertex state.
   g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(9).fill(1),3));
   g.setAttribute('normal',new THREE.BufferAttribute(new Int16Array(9).fill(18685),3,true));
   const o=new THREE.SkinnedMesh(g,fleeceMaterial(skin));
   o.bindMode=skin.bindMode;
   o.bind(skin.skeleton,skin.bindMatrix);o.frustumCulled=false;
   o.userData.isFur=true;o.receiveShadow=skin.receiveShadow;
   o.raycast=()=>{};
   skin.add(o);out.push(o);
 }
 return ()=>{for(const o of out)o.removeFromParent()};
}
