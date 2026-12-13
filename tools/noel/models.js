// Right-handed Y up. Stage these small models orthographically to keep the offline player lightweight.
(() => {
 const view = new THREE.WebGLRenderer({alpha:true, antialias:true, preserveDrawingBuffer:true,powerPreference:'high-performance'});
 const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1.55,1.55,1.55,-1.55,.1,55);
 const {PI,sin,cos,sqrt,abs,pow}=Math,TAU=PI*2, rad=PI/180;
 const vec = (...p)=>new THREE.Vector3(...p);
 const matLib=new Map();
 function mat(color){
   if (color.isMaterial)return color;
   if(!matLib.has(color))matLib.set(color,new THREE.MeshStandardMaterial({color,roughness:.73,metalness:.012,side:THREE.DoubleSide}));
   return matLib.get(color);
 }
 const shiny=(color,emissive,k=.12,metal=.23)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:k,metalness:metal,roughness:.34,side:THREE.DoubleSide});
 const gold=shiny(0xf6b849,0xffbc4a,.18,.34), gleam=shiny(0xffe3a2,0xffcd64,.67,.18),gear=shiny(0x93553a,0xa35312,.075),leather=0x421c1c;
 const white=0xfff4d9,red=0xc70818,ruby=0x8a001d,darkRed=0x60051e,amber=0x79311e,eye=shiny(0x130c17,0x120807),fur=0xc3b195;
 const glow=shiny(0xffdd83,0xffa930,2.1,0),nose=shiny(0xcf141d,0x9e040a,.28,0);
 const unitSphere=new THREE.SphereGeometry(1,22,15), block=new THREE.BoxGeometry(1,1,1);
 function group(o,x=0,y=0,z=0){const a=new THREE.Group();o.add(a);a.position.set(x,y,z);return a}
 function mesh(o,geo,color,x=0,y=0,z=0,rz=0){
   const m=new THREE.Mesh(geo,mat(color));o.add(m);m.position.set(x,y,z);m.rotation.z=rz;return m
 }
 function ell(o,c,x,y,z,a,b=a,d=a,angle=0){const e=mesh(o,unitSphere,c,x,y,z,angle);e.scale.set(a,b,d);return e}
 function box(o,c,x,y,z,a,b,d,angle=0){const e=mesh(o,block,c,x,y,z,angle);e.scale.set(a,b,d);return e}
 function pipe(o,c,r,...pts){
   const curve=new THREE.CatmullRomCurve3(pts.map(k=>vec(...k)),false,'centripetal');
   return mesh(o,new THREE.TubeGeometry(curve,Math.max(6,pts.length*4),r,8,false),c)
 }
 function span(o,c,a,b,r0,r1=r0){
   const v=vec(...a),w=vec(...b),u=w.clone().sub(v);const e=mesh(o,new THREE.CylinderGeometry(r1,r0,u.length(),12),c);
   e.position.copy(v).lerp(w,.5);e.quaternion.setFromUnitVectors(vec(0,1,0),u.normalize());return e
 }
 function taper(o,c,...pts){
   for(let i=1;i<pts.length;i++){let a=pts[i-1],b=pts[i];span(o,c,a.slice(0,3),b.slice(0,3),a[3],b[3]);if(i<pts.length-1)ell(o,c,...b)}
 }
 function profile(o,c,t,z,depth=.018,bevel=.01){
   const path=new THREE.Shape();
   for(const [tag,...k] of t)path[tag](...k);
   const g=new THREE.ExtrudeGeometry(path,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:15});
   return mesh(o,g,c,0,0,z-depth/2)
 }
 const light=(x,y,z,c,w)=>{const d=new THREE.DirectionalLight(c,w);d.position.set(x,y,z);scene.add(d)};
 scene.add(new THREE.HemisphereLight(0xb4d7ff,0x9d624c,1.35));light(-4,5,-3,0xaeebff,3.8);light(4,4,2,0xffe0b9,1.25);light(1,-1,2,0xffc070,.38);light(-4,2,5,0xa7c8ff,.46);
 const root=group(scene);
 function jingle(o,x,y,z,s){
   const g=group(o,x,y,z);
   ell(g,gold,0,0,0,s,s*1.11,s);ell(g,amber,0,-s*.57,s*.83,s*.16,s*.21,s*.12);
   ell(g,gleam,0,-.075*s,0,1.06*s,.12*s,1.06*s);
 }
 function leg(o,front,side,base){
   const a=group(o,front?.405:-.49,front?.01:.025,.145*side);
   const la=front?.308:.352,lb=front?.377:.435,lc=.345;
   const b=group(a,0,-la,0),c=group(b,0,-lb,0),d=group(c,0,-lc,0);
   const strut=(g,C,r,R,L)=>{span(g,C,[0,0,0],[0,-L,0],r,R);ell(g,C,0,-L,0,R*1.02,R*1.04,R*1.02)};
   strut(a,base,front?.115:.132,.074,la);
   ell(a,base,0,-la*.27,0,front?.141:.169,la*.58,.122);
   strut(b,base,.08,.042,lb);
   ell(b,base,0,-.095,0,.087,.17,.085);
   strut(c,base,.041,.032,lc);
   span(c,fur,[0,-lc+.157,0],[0,-lc+.065,0],.037,.041);
   ell(c,0x321b18,0,-lc+.028,0,.04,.049,.041);
   span(d,0x41221d,[0,0,0],[0,-.092,0],.037,.042);
   ell(d,0x24171b,.005,-.104,0,.054,.068,.047,.19);
   return (v)=>{
     const keys = front?
       [[6,51,70,114],[2,62,66,96],[-17,38,36,56],[-30,12,9,8],[-36,-8,-26,-45],[-44,-23,-59,-55],[-42,-5,-86,-96],[-27,36,-54,-81],[-14,66,-32,-79],[2,71,15,-2]]:
       [[26,-8,-22,-31],[23,-21,-40,-65],[2,-40,-57,-67],[-18,-64,-65,-93],[-28,-72,-63,-91],[-27,-64,-43,-70],[-4,-47,4,-35],[34,-18,36,22],[52,-6,56,29],[58,4,39,16]];
     const f=((v+(side<0?.19:0)+(front?0:.435))%1)*keys.length,i=Math.floor(f),u=f-i;
     function sample(k){
       const at=j=>keys[(j+keys.length)%keys.length][k],h=at(i-1),j=at(i),l=at(i+1),n=at(i+2);
       return rad*.5*(2*j+u*((l-h)+u*((2*h-5*j+4*l-n)+u*(-h+3*j-3*l+n))))
     }
     const A=sample(0),B=sample(1),C=sample(2),D=sample(3);
     a.rotation.z=A;b.rotation.z=B-A;c.rotation.z=C-B;d.rotation.z=D-C;
   }
 }
 function deer(o){
  const body=group(o,-.025,-.06,0),ch=0x9e5732,caramel=0xa55930,ash=0xd8b588,legs=[];
  ell(body,ash,-.03,-.034,0,.602,.237,.225,.02);
  ell(body,ch,-.048,.028,0,.726,.261,.259);
  ell(body,ch,-.49,.04,0,.304,.272,.255);
  ell(body,ch,.383,.013,0,.314,.307,.26,-.32);
  ell(body,ash,-.68,.008,0,.135,.224,.222,-.27);
  const tail=group(body,-.712,.097,0);ell(tail,white,-.122,.01,0,.159,.068,.074,-.38);ell(tail,ch,-.108,.047,0,.13,.052,.076,-.38);
  const neck=group(body,.407,.067,0);
  ell(neck,caramel,.141,.194,0,.192,.433,.194,-.545);
  ell(neck,ash,.232,.147,0,.17,.381,.177,-.496);
  for(let k=0;k<6;k++)ell(neck,ash,.272-k*.039,.045-k*.034,.053,.036,.147,.05,-.37);
  const head=group(neck,.36,.548,0);
  ell(head,caramel,0,0,0,.228,.177,.164,-.24);
  ell(head,caramel,.157,-.047,0,.206,.102,.12,-.254);
  ell(head,ash,.19,-.113,0,.167,.069,.117,-.04);
  ell(head,nose,.34,-.078,0,.063,.056,.093);
  for(const S of [-1,1]){
    legs.push(leg(body,true,S,S>0?ch:0x713621),leg(body,false,S,S>0?ch:0x713621));
    ell(head,ch,-.139,.105,.117*S,.143,.056,.071,-.44);
    ell(head,ash,-.139,.112,.153*S,.108,.034,.043,-.44);
    ell(head,eye,.092,.006,.145*S,.031,.037,.022);ell(head,white,.106,.016,.164*S,.009);
    pipe(head,ash,.012,[.057,.054,.146*S],[.092,.064,.145*S],[.134,.052,.134*S]);
    const horn=group(head,-.027,.12,S*.07);horn.rotation.y=S*.135;horn.rotation.x=S*.26;
    horn.rotation.z=S<0?-.162:.045;
    const bone=0xedcd8b, J=(x,y,z,w)=>[x,y,S*z,w];
    taper(horn,bone,J(.01,0,0,.04),J(-.09,.114,.064,.033),J(-.262,.244,.09,.027),J(-.302,.412,.118,.024),J(-.211,.576,.121,.019),J(-.08,.696,.097,.002));
    taper(horn,bone,J(-.296,.402,.116,.019),J(-.388,.482,.124,.017),J(-.401,.606,.16,.002));
    taper(horn,bone,J(-.237,.542,.113,.021),J(-.235,.645,.122,.015),J(-.179,.742,.12,.002));
    taper(horn,bone,J(-.14,.617,.114,.018),J(-.043,.624,.106,.01),J(.024,.683,.12,.002));
    taper(horn,bone,J(-.185,.189,.08,.023),J(-.084,.27,.123,.018),J(-.024,.394,.107,.002));
    taper(horn,bone,J(-.045,.078,.037,.029),J(.127,.182,.117,.021),J(.237,.296,.051,.004));
    taper(horn,bone,J(.135,.18,.108,.017),J(.132,.29,.12,.004));
    pipe(head,ruby,.016,[.268,-.13,.089*S],[.229,-.032,.117*S],[.217,.019,.071*S],[.208,.031,0]);
    pipe(head,leather,.014,[.247,-.105,.112*S],[.052,-.081,.139*S],[-.102,.013,.153*S],[-.136,.138,.03*S]);
    jingle(head,.238,-.092,S*.134,.026);
    pipe(body,leather,.045,[-.13,.285,0],[-.106,.227,.156*S],[-.06,.06,.263*S],[.034,-.175,.201*S],[.073,-.256,0]);
    pipe(body,gold,.01,[-.14,.315,0],[-.124,.24,.195*S],[-.05,.055,.301*S],[.017,-.171,.245*S],[.07,-.276,0]);
    pipe(body,ruby,.047,[.411,.51,-.01],[.474,.388,.183*S],[.6,.275,.22*S],[.766,.188,.161*S],[.814,.121,0]);
    for(let k=0;k<3;k++)jingle(body,.487+.111*k,.37-.081*k,.223*S,.034);
    for(let k=0;k<6;k++)ell(body,ash,-.548+k*.067,.075+.065*sin(k*1.3),S*.235,.019,.011,.012);
  }
  return (f)=>{
    const t=f*TAU;
    for(const fn of legs)fn(f);
    body.rotation.z=.083*sin(t+1.23);neck.rotation.z=.109*sin(t-.2)-.009;
    head.rotation.z=.071*sin(t-.94)-.081*sin(t+.1);
    tail.rotation.z=.27*sin(t+.2)-.18;
  };
 }
 function sleigh(o){
  const g=group(o,-.04,-.058,0);
  // Bentwood double runners and raised cradle, hand-painted side panels.
  const panels=[
   ['moveTo',-1.315,.037],['bezierCurveTo',-.953,-.086,-.888,-.05,-.62,-.351],
   ['bezierCurveTo',-.073,-.501,.434,-.492,.699,-.369],
   ['bezierCurveTo',.872,-.305,1.026,-.048,1.108,.034],
   ['bezierCurveTo',1.12,-.257,1.005,-.548,.741,-.655],
   ['bezierCurveTo',.006,-.745,-.501,-.749,-.943,-.654],
   ['bezierCurveTo',-1.174,-.585,-1.208,-.294,-1.315,.037]
  ];
  box(g,darkRed,-.085,-.577,0,1.82,.175,.79);
  box(g,ruby,-1,-.323,0,.16,.61,.775,.41);
  for(let side of [-1,1]){
    const z=side*.427,M=(x,y,d=.036)=>[x,y,z+d*side];
    profile(g,red,panels,z,.059,.022);
    pipe(g,gold,.037,M(-1.353,.068),M(-1.117,-.004),M(-.897,-.069),M(-.613,-.334),M(-.131,-.404),M(.459,-.416),M(.797,-.296),M(1.083,.04),M(1.172,.047),M(1.2,-.035),M(1.12,-.079));
    pipe(g,gold,.028,M(-1.298,-.01),M(-1.119,-.512),M(-.922,-.663),M(-.313,-.71),M(.732,-.661),M(1.01,-.445),M(1.113,.022));
    pipe(g,gold,.037,M(-1.31,-.994,0),M(-.267,-1.009,0),M(.844,-1.001,0),M(1.24,-.907,0),M(1.449,-.644,0),M(1.367,-.498,0),M(1.229,-.513,0),M(1.222,-.61,0),M(1.284,-.633,0));
    for(const x of [-.625,.505]){
      pipe(g,gold,.027,M(x-.22,-.686,0),M(x-.135,-.895,0),M(x,-.997,0),M(x+.166,-.96,0),M(x+.217,-.842,0),M(x+.144,-.79,0),M(x+.09,-.842,0));
      span(g,gear,M(x,-1,0),M(x+.235,-.666,0),.054,.035);
    }
    pipe(g,gold,.015,M(-1.059,-.343),M(-.967,-.315),M(-.927,-.42),M(-1.014,-.438),M(-1.071,-.39),M(-1.063,-.236),M(-.915,-.217),M(-.626,-.46),M(-.361,-.556),M(-.023,-.566),M(.77,-.5),M(.933,-.354));
    for(let i=0;i<7;i++)ell(g,gleam,...M(-.577+i*.207,-.56+.041*cos(i*1.06),.063),i===3?.046:.02);
    ell(g,gleam,...M(-1.317,.043),.061);
    // Lamp with little protective cap.
    span(g,leather,M(1.035,-.045),M(1.035,.22),.018,.011);
    ell(g,glow,...M(1.035,.168),.068,.094,.068);
    span(g,gold,M(1.035,.238),M(1.035,.303),.087,.015);ell(g,gear,...M(1.035,.095),.079,.034,.08);
    jingle(g,-1.28,-.136,z,.057)
  }
  // Bag, little presents with bows, peeking out over the stern.
  ell(g,0x81321d,-.846,.119,-.046,.471,.48,.43,-.31);
  ell(g,0x964022,-1.034,.254,-.107,.337,.45,.277,-.31);
  ell(g,gold,-.947,.656,-.075,.176,.032,.163,-.24);
  for(let i=0;i<5;i++)ell(g,0x8d3019,-.926+.134*cos(i*TAU/5),.721,-.09+.102*sin(i*TAU/5),.079,.116,.085,-.35*cos(i*TAU/5));
  function present(x,y,z,size,r,c,stripe){
    const d=group(g,x,y,z);d.scale.setScalar(size);d.rotation.z=r;d.rotation.y=r*.85;
    box(d,c,0,0,0,1,.91,.93);box(d,c,0,.37,0,1.08,.18,1.01);
    box(d,stripe,0,0,0,1.086,.133,1.02);box(d,stripe,0,.012,0,.162,.942,1.026);
    for(const k of [-1,1])pipe(d,stripe,.038,[0,.48,0],[k*.165,.713,0],[k*.336,.666,0],[k*.27,.541,0],[0,.48,0]);
  }
  present(-.701,.089,.262,.406,-.147,0x174842,gold);
  present(-.818,.378,.234,.261,.38,ruby,gleam);
  present(-1.11,.177,.18,.27,.227,0x274d6d,gold);
  present(-.558,.219,-.274,.446,-.314,0xb60018,gold);
  ell(g,leather,.362,-.278,-.04,.402,.19,.278);
  ell(g,red,.135,-.19,0,.43,.284,.384);
  const santa=group(g,-.058,-.108,0),skin=0xf3a178;
  ell(santa,red,-.02,.263,.004,.447,.489,.366,-.22);
  ell(santa,leather,-.017,.052,0,.459,.126,.371);
  box(santa,gold,.381,.061,.19,.087,.101,.167);
  ell(santa,white,.004,.598,-.017,.372,.136,.343);
  // Mittens and sleeves.
  pipe(santa,red,.128,[.008,.464,-.245],[.26,.196,-.365],[.629,.387,-.318]);
  ell(santa,white,.619,.384,-.318,.068,.156,.136,.42);
  ell(santa,0x143a35,.738,.426,-.318,.121,.098,.087,.318);
  const arm=group(santa,-.18,.43,.24);
  ell(arm,red,-.113,.059,.065,.141,.217,.149,-.85);
  const hand=group(arm,-.231,.163,.092);
  ell(hand,red,0,.137,0,.118,.235,.128);
  ell(hand,white,0,.292,.003,.142,.067,.139,.02);
  ell(hand,0x143a35,0,.422,.008,.106,.134,.064);ell(hand,0x163d33,.105,.397,.021,.047,.082,.043,-.561);
  const face=group(santa,.015,.794,.01);face.rotation.y=-.58;
  ell(face,skin,.018,.007,0,.265,.296,.274);
  ell(face,skin,-.032,-.008,.254,.073,.089,.045);
  ell(face,white,-.119,.008,0,.178,.241,.292);
  ell(face,white,.098,-.176,.007,.307,.202,.277,-.379);
  for(let k=0;k<9;k++)ell(face,white,.136+.151*sin(k*PI/8),-.15-.128*sin(k*PI/8),.225*cos(k*PI/8),.089,.159,.093,.594);
  for(let k of [-1,1]){
    ell(face,0xe26959,.209,-.009,.154*k,.059,.056,.046);
    ell(face,eye,.256,.067,.108*k,.022,.027,.021);
    ell(face,white,.27,.076,.112*k,.01);
    ell(face,white,.232,.122,.127*k,.033,.021,.075,-.003);
    ell(face,white,.282,-.064,k*.068,.072,.043,.119,.287);
    ell(face,white,.018,.034,k*.259,.112,.15,.044);
    const spec=mesh(face,new THREE.TorusGeometry(.059,.006,8,22),gold,.28,.044,k*.116);
    spec.rotation.y=PI*.5-k*.344;
  }
  ell(face,0xc94632,.32,-.106,.01,.033,.029,.067);ell(face,skin,.302,.015,.003,.067,.06,.079);
  const hat=group(face,-.053,.168,-.01);
  span(hat,red,[0,-.07,0],[-.209,.347,.003],.308,.135);
  ell(hat,red,-.186,.264,.005,.184,.153,.175,-.08);
  span(hat,red,[-.192,.283,.005],[-.51,.194,-.119],.135,.033);
  for(let i=0;i<19;i++)ell(hat,white,.283*cos(TAU*i/19),-.003,.269*sin(TAU*i/19),.082,.079,.076);
  ell(hat,white,-.521,.177,-.109,.101);
  return f=>{
    const t=f*TAU;
    santa.rotation.z=.027*sin(t);
    arm.rotation.z=.054*sin(t+.7)-.125;
    hand.rotation.z=.42*sin(t*2+.55)+.13;face.rotation.y=-.602+.138*cos(t);face.rotation.z=.086*sin(t+1.297);
  }
 }

 let update;
 window.mount=(type,dim)=>{
   root.clear();root.position.set(0,0,0);root.scale.setScalar(type==='deer'?1:.972);
   const props=type==='deer'?[1.64,.165,.14,1.48]:[1.645,.36,.16,.89];
   const [r,yaw,pitch,zoom]=props;
   cam.left=cam.bottom=-r;cam.right=cam.top=r;cam.position.set(yaw*10,pitch*10,12);cam.lookAt(0,0,0);cam.updateProjectionMatrix();
   view.setSize(dim,dim);update=(type==='deer'?deer:sleigh)(root);
 };
 window.render=(phase)=>{update(phase);view.render(scene,cam);return view.domElement.toDataURL('image/png').split(',')[1]};
})();
