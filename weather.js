// Lighting, the water-air boundary and precipitation. Positions in the
// interior are measured in habitat units, outside weather is projected on film.
export const wakes=`
uniform vec4 waveSources[6];
uniform float waveCount;
vec3 wakeAt(vec2 p) {
  vec3 result=vec3(0.);
  if(waveCount<.5)return result;
  for(int i=0;i<6;i++){
    vec4 event=waveSources[i];
    float age=clockTime-event.z;
    if(age<.0||age>3.2)continue;
    vec2 v=p-event.xy;
    float d=length(v);
    float x=d-1.46*age;
    float k=exp(-2.96*abs(x)-age*.84)*event.w*smoothstep(.0,.1,age)*(1.-smoothstep(2.38,3.18,age));
    result+=k*vec3(.051*sin(14.8*x),.327*cos(14.8*x)*v/max(.001,d));
  }
  return result;
}
`;
export const weather=`
// A short fixed-point solve along the actual camera ray. Refraction is
// sampled before the depth blur, so the silhouette can ripple at high angles.
vec4 boundaryHit(vec3 ray,float entry,float chordEnd,float depth,out vec2 warp,out float crease) {
  warp=vec2(0.);
  crease=0.;
  if(abs(ray.y)<.0007)return vec4(0.);
  float t=(surface-lensEye.y)/ray.y;
  float lo=max(.0,entry);
  if(t<lo-.96||t>chordEnd+.96)return vec4(0.);
  vec2 p=lensEye.xz+ray.xz*t;
  vec3 wake=wakeAt(p);
  float h=surface+wave(p)*.73+wake.x;
  t=(h-lensEye.y)/ray.y;
  p=lensEye.xz+ray.xz*t;
  wake=wakeAt(p);
  float mid=wave(p)*.73;
  float edge=length(p);
  h=surface+(mid+wake.x)*(1.-smoothstep(4.39,4.56,edge));
  t=mix(t,(h-lensEye.y)/ray.y,.57);
  float z=t*dot(-cameraBasis[2],ray);
  if(z>depth+.015||t<lo-.027||t>chordEnd+.032)return vec4(0.);
  // A lens crossing the water line focuses on the subject. Subpixel
  // ripples touching the lens should not flash over the entire view.
  float weight=smoothstep(lo-.027,lo+.013,t)*(1.-smoothstep(chordEnd-.012,chordEnd+.032,t));
  weight*=smoothstep(.018,.693,t);
  vec2 g=vec2(wave(p+vec2(.016,0.)),wave(p+vec2(0.,.016)));
  g=(g*.73-mid)/.016+wake.yz;
  g+=.27*slope(p*.09+clockTime*.0014,.42);
  if(rain>.01){
    vec2 uv=p*1.558;
    float splash=rainDrop(uv)+rainDrop(uv*1.467+46.);
    g+=rain*splash*normalize(fract(uv)-.5+vec2(.0001))*.45;
  }
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec3 r=reflect(ray,n);
  float cosA=clamp(abs(dot(-ray,n)),0.,1.);
  float fres=.024+.922*pow(1.-cosA,4.25);
  float spec=pow(max(.0,dot(r,sunlight)),139.);
  vec2 sc=(r*cameraBasis).xy;
  vec3 ref=skyColor(vec2(.47,.66)+sc*.317);
  ref=mix(ref,vec3(.682,.805,.847),snow*.66);
  if(noel>.001){
    float wick=exp(-pow(length((p-vec2(1.27,-1.34))*.71),2.));
    float warmth=clamp(.45+g.y*1.5+g.x*1.07,0.,1.);
    vec3 teal=mix(vec3(.021,.208,.31),vec3(.105,.72,.797),.517+g.y*.9+g.x*.55);
    vec3 candle=vec3(1.,.625,.176)*wick*(.42+.56*warmth);
    ref=mix(ref,teal+candle+vec3(.067,.42,.61)*smoothstep(.1,.25,g.y),.87*noel);
  }
  ref=mix(ref,vec3(.74,.898,.74),morning*.45);
  float light=(1.-cloud*.58)*(1.-dark*.59);
  vec3 body=waterColor(1.59);
  float rim=exp(-abs(edge-4.552)*43.);
  vec3 col=mix(body,ref,.313+.637*fres);
  col+=sunTone()*(spec*1.18+.067*caustic(p*1.63)+.087*sqrt(max(0.,g.x+g.y+.07))+.29*rim)*light;
  if(noel>.001){
    vec3 star=vec3(1.215,3.79,-1.16);
    vec3 toStar=normalize(star-vec3(p.x,h,p.y));
    float along=dot(r,toStar);
    float crest=smoothstep(.08,.34,g.y+.68*g.x);
    float shine=pow(max(0.,along),48.);
    float sunset=pow(max(0.,along),6.);
    float lit=cameraBasis[2].x*p.y-cameraBasis[2].z*p.x;
    vec3 tint=mix(vec3(.015,.21,.296),vec3(.167,.722,.793),smoothstep(-.24,.195,g.y+.48*g.x));
    vec3 waterGlint=vec3(.44,.917,.958)*crest+vec3(.058,.134,.14)*rim;
    float across=exp(-pow(abs(lit+1.13)/1.26,2.));
    float fire=across*(.19+.71*crest+.37*caustic(p*1.338));
    vec3 warm=vec3(1.,.636,.181)*(shine+sunset*.17+fire);
    col=mix(col,tint+waterGlint+warm,noel*.904);
  }
  float fromBelow=step(0.,ray.y);
  if(fromBelow>.5) {
    col=mix(body,ref,.145+.65*smoothstep(.55,.81,cosA));
    col+=sunTone()*light*(.058+.096*caustic(p)+.42*spec);
  }
  vec3 distortion=vec3(g.x,.41*g.y,g.y)*cameraBasis;
  warp=distortion.xy*vec2(.057/aspect,.042)*weight*(1.-smoothstep(4.12,4.52,edge));
  warp*=.65+.35*smoothstep(.0,1.,depth-z);
  crease=weight*rim;
  return vec4(col,weight*clamp(.107+.548*fres+.19*rim+spec+.093*fromBelow-.173*noel,.073,.93));
}
float dropGlass(vec2 p,float layer,out vec2 vec){
  p*=vec2(23.,15.)*layer;
  float drift=hash(vec2(floor(p.x),layer));
  p.y+=.097*clockTime+drift*42.+.442*sin(.7*clockTime+42.*drift);
  vec2 key=floor(p);
  float id=hash(key+18.*layer);
  vec2 offset=fract(p)-.5;
  offset+=vec2(.46*(hash(key+.06)-.5),.49*(hash(key+.46)-.5));
  offset.y*=1.244;
  float size=.04+.137*sq(id);
  float inside=length(offset)/size;
  float shape=(1.-smoothstep(.76,1.27,inside))*smoothstep(.46,.95,id);
  vec=shape*offset/size;
  return shape;
}
vec3 weatherLayer(vec3 sceneColor,vec2 uv,float visible,float edge,float fresh){
  if(visible<.0001||max(rain,snow)<.001)return sceneColor;
  vec2 pt=(uv-.5)*vec2(aspect,1.);
  float mist=0.;
  if(rain>.005){
    for(int i=0;i<3;i++){
      float k=float(i);
      vec2 p=(pt+vec2(-.184*pt.y,clockTime*(.876+.33*k)))*vec2(86.-17.*k,14.-1.67*k);
      p.y+=hash(vec2(floor(p.x),k))*78.;
      vec2 cell=floor(p);
      float r=hash(cell+16.73);
      vec2 local=fract(p)-.5;
      local.x-=.61*(r-.5);
      float horizontal=1.-smoothstep(.002,.049+.013*k,abs(local.x));
      float vertical=1.-smoothstep(.024,.198,abs(local.y));
      mist+=horizontal*vertical*step(.62,hash(cell+.87))*(.31+.55*r);
    }
    sceneColor+=vec3(.77,.886,1.)*rain*mist*visible*(.377-.267*edge)*(1.-dark*.45);
  }
  if(snow>.002) {
    float ice=0.;
    for(int i=0;i<4;i++){
      float k=float(i);
      float scale=27.-k*5.4;
      vec2 track=pt*scale+vec2(clockTime*(.31+.116*k),clockTime*(1.43-.127*k));
      track.x+=sin(floor(track.y)*.637+(.87-.082*k)*clockTime)*.33;
      vec2 tile=floor(track);
      float rnd=hash(tile+87.31),gate=hash(tile+.36);
      vec2 p=fract(track)-.5;
      p+=vec2(.32*sin(47.4*gate+.762*clockTime),.26*(gate-.5));
      float shape=length(p)/((.018+.035*rnd+.006*k)*(1.-.46*noel));
      ice+=step(.561,gate)*(1.-smoothstep(.12,1.46+float(i==3)*.57,shape))*(.5+.39*rnd);
    }
    sceneColor=mix(sceneColor,vec3(.944,.974,1.),min(.91,ice)*snow*visible*(1.-edge*(.63+.172*noel))*(1.-noel*.39));
    sceneColor=mix(sceneColor,vec3(.826,.91,.962),snow*visible*sq(fresh)*edge*.374*(1.-.961*noel));
  }
  return sceneColor;
}
`;
