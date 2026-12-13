import {makeSunMap} from './sun.js';
import {weather,wakes} from './weather.js';
import {coast} from './shore.js';
import * as THREE from './vendor/three.module.js';

// A tile of value noise, its two analytic derivatives and a high-frequency
// component. The wind field reuses the same samples for shading and reflection.
function waterField(){
  const side=384,n=32,a=new Uint8Array(side*side*4),corners=new Float32Array(n*n);
  let seed=663182;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<corners.length;i++)corners[i]=random();
  const read=(x,y)=>corners[(y%n)*n+x%n],lerp=(a,b,t)=>a+(b-a)*t;
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=i*n/side,y=j*n/side,l=Math.floor(x),k=Math.floor(y),s=x-l,t=y-k;
    const r=s*s*(3-2*s),q=t*t*(3-2*t);
    const A=read(l,k),B=read(l+1,k),C=read(l,k+1),D=read(l+1,k+1);
    const b=(j*side+i)*4;
    a[b]=Math.round(255*lerp(lerp(A,B,r),lerp(C,D,r),q));
    a[b+1]=Math.round(127.5+84*6*s*(1-s)*lerp(B-A,D-C,q));
    a[b+2]=Math.round(127.5+84*6*t*(1-t)*lerp(C-A,D-B,r));
    a[b+3]=random()*255;
  }
  const map=new THREE.DataTexture(a,side,side);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

const film=`
uniform sampler2D fronds,current,depthImage,mirror,wind;
uniform vec3 lensEye;
uniform mat3 cameraBasis;
uniform vec2 clipDist,framing;
uniform float reach, focalDepth, macro, quality, useMirror, air, iris;
const float level=-3.476;
vec2 pixel;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
vec3 viewRay(vec2 uv){
 return normalize(cameraBasis*vec3((2.*uv-1.+framing)*vec2(aspect,1.)*reach,-1.));
}
float depthAt(vec2 uv){
 float z=texture2D(depthImage,uv).r;
 return clipDist.x*clipDist.y/(clipDist.y-z*(clipDist.y-clipDist.x));
}
// Highlight roll-off leaves room for the pin reflections along the glass.
vec3 printColor(vec3 light){
 vec3 c=max(light*1.085,vec3(0.));
 vec3 excess=max(c-vec3(.56),vec3(0.));
 c=min(c,vec3(.56))+.465*(1.-exp(-2.15*excess));
 c=pow(max(vec3(.00001),c),vec3(.465));
 return c*(1.018+.050*c)-.032;
}
vec2 slope(vec2 uv,float lod){return textureLod(wind,uv,lod).gb-.5;}
float field(vec2 uv,float lod){return textureLod(wind,uv,lod).r;}
const mat2 spin=mat2(.823,.568,-.568,.823);
vec2 waterNormal(vec2 p,float defocus){
 float t=clockTime*.0101;
 vec2 q=p*vec2(.45,.77);
 vec2 a=slope(q*.19+vec2(t*.098,t*.021),0.);
 vec2 b=slope(spin*q*.42-vec2(t*.53,t*.24)+a*.018,.4+defocus*.5);
 vec2 c=slope(q*vec2(.97,1.59)+.010*a+.013*b-vec2(t*1.05,t*.1),defocus);
 vec2 d=slope(q*vec2(2.5,4.8)+.009*c+.006*b+vec2(t*.89,t*.43),.62+defocus);
 vec2 e=slope(spin*q*vec2(5.2,8.4)-vec2(t*1.37,t*.6)+.008*(b+d),1.15+defocus);
 return (.42*a+.38*b+.48*c+.29*d+.22*e)*(1.16+rain*.46-snow*.24);
}
float rainDrop(vec2 p){
 vec2 f=fract(p)-.5;
 float phase=hash(floor(p)),age=fract(phase+clockTime*(.87+.46*phase));
 float d=length(f)-(age-.02)*.48;
 return smoothstep(.3,.62,phase)*exp(-abs(d)*35.)*sin(d*97.+1.)*sq(1.-age);
}
vec3 sunTone(){
 return mix(mix(vec3(1.,.973,.876),vec3(1.,.695,.318),dusk),vec3(.59,.78,1.),dark);
}
vec3 rippledMirror(vec2 uv,vec2 grad,float spread){
 vec2 tc=vec2(uv.x,1.-uv.y)+grad*vec2(.064,.161)*(.57+spread);
 vec2 stepX=vec2(.0037/aspect,0.)*(.55+spread);
 vec2 stepY=vec2(0.,.0059)*(.7+spread*2.);
 vec4 q=texture2D(mirror,tc)*.31;
 q+=(texture2D(mirror,tc+stepY)+texture2D(mirror,tc-stepY))*.185;
 q+=(texture2D(mirror,tc+stepX)+texture2D(mirror,tc-stepX))*.16;
 q+=(texture2D(mirror,tc+stepX*1.4+stepY*1.7)+texture2D(mirror,tc-stepX*1.4-stepY*1.7))*.098;
 return printColor(q.rgb*.823)*vec3(.856,.908,.973);
}
// The background glints are projected as softly defocused aperture discs.
float lightsOnWater(vec2 uv,vec2 grad){
  float value=0.;
  for(int i=0;i<3;i++){
    float k=float(i);
    vec2 p=uv*vec2(23.,29.)*(1.-.21*k)+8.*k+vec2(.088*clockTime,.013*clockTime);
    vec2 cell=floor(p);
    float rnd=hash(cell+vec2(85.+k,4.));
    vec2 dc=fract(p)-.5-vec2(.56*rnd-.28,.42*hash(cell)-.21);
    dc+=.03*grad;
    float r=.04+.119*rnd*rnd;
    float angle=length(dc)/r;
    float brightness=pow(max(0.,sin(clockTime*(.84+rnd*.88)+83.49*rnd)),5.);
    value+=(1.-smoothstep(.62,1.21,angle))*brightness*smoothstep(.57,.91,rnd)*.82;
  }
  return value;
}
vec4 softShore(vec2 uv){
 float focus=1.267;
 vec2 stepUv=vec2(1.)/vec2(textureSize(fronds,0));
 vec4 col=textureLod(fronds,uv,focus)*.132;
 vec2 vec=vec2(1.,0.);
 for(int i=0;i<9;i++){
   float t=sqrt(.43+float(i)*.812);
   vec=mat2(-.73737,.67549,-.67549,-.73737)*vec;
   col+=.09644*textureLod(fronds,uv+vec*stepUv*t*.986,focus);
 }
 return col;
}
// A separate, sky-only projection for the distant harbour. The outside
// water keeps the lens' physical contact and mirror passes in all themes.
uniform sampler2D port, fleet;
uniform float portLoaded, verticalPort, inFlight, signal;
vec3 harbourLight(vec2 uv, vec2 n, float warp){
 float portrait=1.-smoothstep(.52,1.28,aspect);
 float vertical=clamp(1.77683/aspect,.83,3.);
 float span=mix(1.,.75,portrait);
 float slope=1.+(vertical-1.)*span;
 float height=.537+portrait*.073;
 vec2 coast=vec2(uv.x,(uv.y-height)*slope+.57);
 float side=sign(uv.x-.5);
 float scaled=(.5-abs(uv.x-.5))*span;
 coast.x=mix(uv.x,.5+side*(.5-scaled),smoothstep(.012,.199,abs(uv.x-.5)));
 coast.x+=cameraBasis[2].x*.028;
 float extra=.038*(1.-portrait)*smoothstep(.56,.91,coast.y);
 coast.y+=extra;
 float skyLine=coast.y;
 if(coast.y<.55)coast.y=mix(coast.y,uv.y*.55/(height-.02),smoothstep(0.,.18,.55-coast.y));
 float turnDown=1.-smoothstep(.902,1.038,coast.y);
 if(verticalPort>.5){
   // Preserve the full vertical shoreline. Frame the moon as a true circle.
   float dy=uv.y-.784;
   coast=uv;
   coast.y+=dy*(.4734/aspect-1.)*(1.-smoothstep(.038,.218,abs(dy)));
   coast.x+=cameraBasis[2].x*.011;
   skyLine=coast.y;
   turnDown=1.;
 }
 vec3 photo=textureLod(port,clamp(coast,.001,.999),.15).rgb;
 float shade=dot(photo,vec3(.21,.71,.08));
 float lightSource=smoothstep(.225,.96,photo.r)*(.83+.17*sin(clockTime*1.4+coast.x*270.));
 vec3 upperSky=vec3(.011,.073,.132)+.018*(field(uv*.25+.012,1.)-.5);
 photo=mix(upperSky,photo,turnDown);
 float edge=1.-smoothstep(.47,.564,coast.y);
 float spruce=smoothstep(.23,.46,abs(coast.x-.5))*(1.-smoothstep(.058,.335,coast.y));
 float mirrorGlow=smoothstep(.12,.8,photo.r);
 float oceanic=edge*(1.-spruce);
 // The small points of reflected lamplight are independently reprojected
 // onto each ripple. Stable details of the distant village stay in place.
 float glint=field(coast*vec2(.38,1.9)+clockTime*vec2(.001,-.007)+n*.019,.61);
 float strip=textureLod(port,vec2(coast.x+.01*n.x,clamp(.622+.048*n.y,.57,.67)),2.).r;
 float lux=glint+warp*.42;
 photo*=1.+oceanic*(.31*(glint-.51)+.81*n.y+(.47*n.x+.13)*mirrorGlow);
 photo+=oceanic*vec3(1.,.61,.169)*(.6*strip+.47*mirrorGlow)*smoothstep(.47,.89,lux);
 photo+=oceanic*vec3(.063,.14,.19)*(.212+n.y*.95+warp*.063);
 photo+=vec3(.98,.476,.18)*lightSource*lightSource*.18;
 float dawn=sat(1.-dark);
 vec3 tint=mix(vec3(.58,.803,.943),vec3(.98,.517,.283),dusk);
 tint=mix(tint,vec3(.674,.89,.947),morning);
 float skyMask=smoothstep(.53,.794,skyLine);
 vec3 day=mix(tint*.091+photo*vec3(.715,.984,1.01)+.231*vec3(.714,.88,1.),tint*(1.03-.33*smoothstep(.61,1.1,skyLine))+.2*photo,skyMask);
 day+=tint*.18*smoothstep(.1,.58,shade);
 day=mix(day,photo*vec3(.94,.73,.71)+vec3(.073,.082,.11),.37*lightSource);
 day=mix(day,.47*photo+vec3(.13,.132,.21)+vec3(.583,.197,.069)*exp(-sq((skyLine-.641)/.26)),dusk*.93);
 photo*=.896-.132*lightSource+.104*skyMask;
 photo=mix(photo,day,dawn*.93);
 photo=mix(photo,vec3(.34,.45,.58)*(1.-dark*.69)+photo*.41,.39*rain+.21*cloud*(1.-snow));
 if(inFlight>.5){
   float mobile=1.-smoothstep(.68,1.5,aspect);

   float skyTop=(height+(.895-.57-.038*(1.-portrait))/slope);
   float row=(skyTop-uv.y)*vertical+.107;
   float width=mix(1.,.663,mobile);
   if(verticalPort>.5){skyTop=.784;row=(skyTop-uv.y)*vertical+.107;}
   row=(row-.107)*width*(1.777/aspect)/vertical+.107;
   if(row>=0.&&row<.3445){
      vec2 tex=vec2(.5+(uv.x-.5)*width,1.-row/.3445);
      vec4 ride=texture2D(fleet,tex);
      vec3 light=ride.rgb+.026*photo;
      photo=mix(photo,light,ride.a*(.91-.23*cloud*(1.-snow)));
   }
 }
 return photo;
}
vec3 lagoon(vec2 uv,vec2 basin,float contact,out float chop){
 // An inclined optical plane fills the image, including the water behind the globe.
 vec2 d=(uv-.5)*vec2(aspect,1.);
 vec2 cam=vec2(cameraBasis[2].x,cameraBasis[2].z);
 float fade=clamp(1.-.92*d.y,.42,1.68);
 vec2 p=vec2(d.x,.86*d.y)/fade+cam*vec2(.077,.021);
 float defocus=.105+1.95*smoothstep(.095,.59,abs(d.y))+.31*(1.-quality);
 vec2 n=waterNormal(p,defocus);
 if(rain>.005){
   vec2 plan=p*vec2(14.,22.);
   float r=rainDrop(plan)+.82*rainDrop(plan*1.43+83.25);
   n+=vec2(.36,1.)*r*rain;
 }
 // Intersect this camera ray with the pool, in the same coordinates as
 // the reflected camera. The meniscus and the wave fronts keep their place
 // when the lens moves or the user orbits around the vessel.
 float shore=length(basin)-sqrt(25.-level*level);
 float facing=dot(normalize(basin+vec2(.0001)),normalize(lensEye.xz+vec2(.0001)));
 vec2 radial=vec2(dot(cameraBasis[0].xz,normalize(basin+vec2(.0001))),facing);
 float proximity=smoothstep(-.61,-.08,shore)*(1.-smoothstep(.63,3.46,shore));
 float tug=field(.153*basin-.005*clockTime,.34);
 float rippleGate=field(.073*basin+.82*n*.018+.017*clockTime,1.2);
 float roughness=field(.59*basin+clockTime*.039,.51);
 float breakup=.39*tug+.36*roughness+.25*rippleGate;
 float idle=.5+.5*cos(.83*clockTime+.93*radial.x+4.*rippleGate);
 float screenScale=abs(fwidth(shore));
 float phase=shore*11.42-1.758*clockTime+.74*sin(shore*3.71+clockTime*.53)+1.583*n.x+.73*n.y;
 phase+=(2.146+1.19*shore)*(breakup-.5)+.648*sin(2.*basin.y+.82*clockTime)+.191*sin(10.47*basin.x);
 float roll=(.084*sin(phase)+.067*cos(1.53*phase)+.017*sin(3.04*phase))*(.57+.58*idle);
 float wake=roll*proximity*(1.-smoothstep(.088,.233,screenScale));
 n+=radial*vec2(.87,1.11)*wake*(.73+.38*rain);
 float wet=shore+n.y*.115+n.x*.122;
 float band=max(.014,.69*screenScale);
 float contactSpec=(1.-smoothstep(.01,.018+band,abs(wet-.057)));
 float filmSpec=exp(-abs(wet-.129)*13.);
 float grazing=pow(max(.0,cos(phase-.82)),5.)*proximity;
 grazing*=smoothstep(.31,.67,breakup)*(.24+.8*idle);
 n+=radial*.49*exp(-abs(wet)*6.6);
 n+=.022*proximity*vec2(tug+roughness-.986,roughness-.52);
 float t=.0021*clockTime;
 float banks=field(.057*p+vec2(.12+t,.47),1.25);
 float streak=field(.119*p+vec2(.52,.74-t)-.0018*n,.8);
 float mist=field(.079*p+vec2(.004,.17)+.002*n,.3);
 float aspectFog=smoothstep(-.39,.56,d.y+.14*(streak-.5));
 float skyshine=sat(.145+.81*aspectFog+.32*(mist-.5)+.11*(streak-.5)+n.y*.091);
 vec3 deep=vec3(.031,.142,.228),glaze=vec3(.199,.426,.61);
 vec3 light=vec3(.41,.702,.798);
 deep=mix(deep,vec3(.026,.185,.207),cycle.x);
 glaze=mix(glaze,vec3(.208,.483,.503),cycle.x);
 light=mix(light,vec3(.669,.831,.68),cycle.x);
 glaze=mix(glaze,vec3(.435,.487,.498),cycle.y);
 light=mix(light,vec3(.992,.777,.484),cycle.y);
 deep=mix(deep,vec3(.143,.24,.313),cycle.z);
 glaze=mix(glaze,vec3(.455,.614,.725),cycle.z);
 light=mix(light,vec3(.784,.878,.984),cycle.z);
 deep=mix(deep,vec3(.099,.219,.204),dusk);
 glaze=mix(glaze,vec3(.585,.486,.34),dusk);
 light=mix(light,vec3(1.,.797,.478),dusk);
 deep=mix(deep,vec3(.036,.218,.235),morning);
 glaze=mix(glaze,vec3(.19,.546,.492),morning);
 light=mix(light,vec3(.82,.923,.724),morning);
 deep=mix(deep,vec3(.256,.393,.469),snow);
 glaze=mix(glaze,vec3(.674,.797,.869),snow);
 light=mix(light,vec3(.913,.95,.966),snow);
 deep=mix(deep,vec3(.012,.046,.089),dark);
 glaze=mix(glaze,vec3(.042,.102,.192),dark);
 light=mix(light,vec3(.19,.337,.498),dark);
 vec3 c=mix(deep,glaze,skyshine);
 c+=vec3(.012,.094,.055)*(banks-.44)*(1.-dark);
 float surge=field(p*vec2(.08,.179)+n*.006-vec2(1.11,clockTime*.003),.6);
 c*=1.+(.136*(surge-.543)+.097*(mist-.39))*(1.-.55*cloud);
 c+=vec3(.002,.021,.026)*n.y;
 float sunX=.51-1.01*dusk+.025*sin(cam.x*4.);
 float shine=exp(-sq((d.x-sunX-.11*(streak-.5))/.26)-sq((d.y-.298)/.46));
 float glimmer=shine*(.37+.4*mist+.84*n.y);
 float warp=.65*n.x+.81*n.y;
 c=mix(c,light,(.374+.74*dusk)*glimmer*(1.-cloud*.76));
 c+=sunTone()*(.049*n.y+.021*n.x+.019*streak+.088*sq(warp));
 c=mix(c,vec3(.481,.592,.663)*(.56+.51*skyshine)*(1.-.76*dark),cloud*(.49-snow*.42));
 // A few high-energy glints break up the reflection away from the focus plane.
 float sparkle=smoothstep(.173,.449,warp+.024*banks)*pow(max(shine,0.),.86);
 if(shine>.028)c+=lightsOnWater(d,n)*sunTone()*shine*(1.-cloud*.94)*(.54+.42*skyshine);
 c+=sparkle*(1.-cloud*.91)*sunTone()*(.86+2.22*warp);
 c+=sunTone()*smoothstep(.31,.597,abs(n.y+.42*n.x))*(.096+.53*shine)*(1.-cloud*.77);
 float lensLight=exp(-sq((d.x-sunX)/.51)-sq((d.y-.47)/.49));
 c+=lensLight*sunTone()*.073*(1.-cloud*.81);
 if(noel>.001&&portLoaded>.5){
   vec3 town=harbourLight(uv,n,warp);
   c=mix(c,town,noel*(1.-smoothstep(.18,.977,macro)));
 }
 float contactShadow=1.-smoothstep(-.6,.81,wet);
 float shade=.59*exp(-sq((d.x+.164-.27*dusk)/.365)-sq((d.y-contact+.021+.014*n.y)/.128));
 float pool=exp(-sq(wet/.45))*.235;
 c*=1.-air*min(.83,(shade+pool)*(1.-cloud*.36)+contactShadow*.17);
 chop=.045*n.y+.033*n.x+.062*exp(-abs(wet)*11.);
 if(useMirror>.1&&uv.y<.628){
   float spread=clamp((shore+.04)*.218,0.,1.25);
   float mask=1.-smoothstep(contact+.047,contact+.18,d.y+.082*n.y);
   vec2 tc=vec2(uv.x,1.-uv.y)+n*vec2(.064,.161)*(.57+spread);
   float a=texture2D(mirror,tc).a;
   vec3 reflected=rippledMirror(uv,n,spread);
   float refl=mask*(.834-.475*spread)*air*smoothstep(.045,.86,a);
   float foamBlue=smoothstep(.047,.275,reflected.b-reflected.r);
   float choppy=clamp(.31*foamBlue+.08*spread,.038,.56);
   reflected=mix(reflected,c,choppy);
   reflected+=glaze*(.034+.166*max(0.,n.y));
   c=mix(c,reflected,refl);
 }
 float spray=(.059+.126*max(0.,warp+.27))*grazing*(.49+.592*mist);
 float litEdge=(.09+.18*mist+.17*abs(radial.x)+.16*max(0.,n.y));
 vec3 foam=mix(glaze,vec3(.782,.932,1.),.56)*sunTone();
 c+=air*(1.-dark*.67)*(spray*foam+litEdge*(contactSpec+.492*filmSpec)*foam);
 return c;
}
`;
const focusPass=`
// Depth-based circle of confusion in sensor pixels. The crystalline rim and
// foreground shoreline are composited after the subject is brought into focus.
vec4 resolve(vec2 uv,float d){
 vec4 col=texture2D(current,uv);
 float amount=clamp(abs(d-focalDepth)/max(.3,d),0.,2.);
 float blur=mix(max(0.,amount-.066)*4.25,max(0.,amount-.077)*9.5,macro);
 blur*=1.-.57*noel*(1.-macro);
 blur=min(7.45,blur)*(viewport.y/950.)*iris;
 float contactShade=0.;
 float sampleWeight=1.;
 vec4 accum=col;
 float radius=.165*viewport.y/(max(1.,d)*reach*2.);
 vec2 unit=vec2(.743,.669);
 float scale=radius>6.?1.:.76;
 for(int i=0;i<12;i++){
    if(i==6&&quality<.5)break;
    float k=sqrt((float(i)+.5)*.083333);
    unit=mat2(-.73737,.67549,-.67549,-.73737)*unit;
    vec2 offset=unit*pixel*k;
    if(quality>.4&&i<8){
      float zd=depthAt(uv+offset*radius);
      float delta=d-zd;
      contactShade+=smoothstep(.004,.078,delta)*(1.-smoothstep(.078,.45,delta));
    }
    if(blur>.38){
      vec2 v=uv+offset*max(0.,blur);
      float z=depthAt(v);
      float f=1.-.86*smoothstep(.08,.58,d-z);
      vec4 s=texture2D(current,v);
      float w=f*(.85+min(1.,.88*max(max(s.r,s.g),s.b)));
      accum+=w*s;sampleWeight+=w;
    }
 }
 if(blur>.38)col=mix(col,accum/sampleWeight,smoothstep(.38,1.29,blur));
 col.rgb*=1.-min(.36,contactShade*.059)*(.95-.21*cloud)*scale;
 return col;
}

vec3 crystal(vec3 c,vec3 hit,vec3 v,float eta,float fres,float windowCover){
 vec3 n=normalize(hit);
 vec3 r=reflect(-v,n);
 vec3 q=r*cameraBasis;
 float water=surface+wave(hit.xz);
 float under=smoothstep(-.025,.027,water-hit.y);
 float line=exp(-abs(water-hit.y)*45.);
 float boundary=exp(-abs(water-hit.y-.034)*51.);
 vec3 makeBlue=mix(vec3(.60,.79,.868),vec3(.43,.748,.746),under);
 vec3 env=mix(vec3(.025,.143,.182),makeBlue,smoothstep(-.287,.70,q.y));
 env=mix(env,vec3(1.,.787,.491)*(.42+.58*q.y),dusk*.74);
 env=mix(env,vec3(.047,.117,.186)*(.63+.37*q.y),dark);
 vec3 white=mix(sunTone(),vec3(.914,.96,1.),.6);
 float sun=pow(max(0.,dot(r,sunlight)),388.);
 float halo=pow(max(0.,dot(r,sunlight)),34.);
 float high=pow(max(0.,dot(q,normalize(vec3(-.76,.51,-.45)))),19.);
 vec2 st=mat2(.798,-.603,.603,.798)*(q.xy-vec2(-.689,.566));
 float stamp=exp(-sq(st.x/.18)-sq(st.y/.077))*smoothstep(-.49,.12,q.z);
 // Two large softbox reflections with curved, tapered edges.
 vec3 b=normalize(vec3(-.74,.47,-.48));
 float across=dot(q,normalize(vec3(.48,.83,.075)));
 float edge=dot(q,cross(b,normalize(vec3(.48,.83,.075))));
 float window= smoothstep(.87,.945,dot(b,q))*(1.-smoothstep(.22,.34,abs(across)))*(1.-smoothstep(.029,.072,abs(edge+.02)));
 float arc=pow(max(dot(q,normalize(vec3(.692,.563,-.45))),0.),9.);
 float edgeLight=pow(fres,3.6);
 float edging=exp(-abs(eta-.137)*72.)+.23*exp(-abs(eta-.211)*76.);
 float polarity=smoothstep(.13,.33,eta);
 float far=pow(max(0.,dot(q,normalize(vec3(-.35,.78,.52)))),29.);
 float sunlightEnergy=(1.-cloud*.65)*(1.-dark*.58);
 float smallSpec=(.64*sun+.087*halo+.117*high+.085*far+.21*window+.196*stamp)*sunlightEnergy;
 float structure=1.-smoothstep(.095,.182,eta);
 c=mix(c,env,(.021+.24*fres*fres+.34*edgeLight)*(1.-.58*noel));
 c*=1.-structure*(.317+.153*under+.183*max(0.,-q.x));
 c+=vec3(.006,.115,.174)*under*edgeLight;
 c=mix(c,white,min(.89,(.61+.26*high)*edging+.24*edgeLight+.16*arc*smoothstep(.68,.88,fres))*(1.-.52*dark));
 c+=white*smallSpec;
 if(noel>.001){
   // Hard highlights belong to the cut rim, not the front window.
   vec3 pane=n*cameraBasis;
   float angle=atan(pane.y,pane.x);
   float blue=pow(max(0.,cos(angle-1.36)),11.)+.731*pow(max(0.,cos(angle-2.68)),19.);
   float copper=pow(max(0.,cos(angle-.42)),7.)+.6*pow(max(0.,cos(angle+2.26)),16.);
   float lens=exp(-abs(eta-.102)*62.)+.115*exp(-abs(eta-.213)*62.);
   vec3 envRim=vec3(.4,.827,1.)*blue+vec3(.99,.576,.17)*copper;
   c+=noel*envRim*(.88*lens+.34*edging+.067*pow(fres,4.));
   float spec=pow(max(0.,dot(q,normalize(vec3(.837,.446,-.47)))),126.);
   c+=noel*vec3(1.,.798,.443)*(.386*spec+.069*arc)*fres;
   float crystalArc=(.39*window+.119*far+.137*stamp+.031*high)*(.69+.41*dark);
   vec3 aurora=vec3(.116,.409,.588)*(.47+.59*max(q.y,0.));
   c+=noel*(white*crystalArc+aurora*(.13*high+.29*edging+.211*edgeLight)
     +vec3(1.,.557,.196)*(.116*arc+.07*pow(max(q.x,0.),8.))*pow(fres,2.));
 }
 c+=white*(.1+.34*max(.0,q.x*.62+q.y))*(.648*structure+.32*pow(fres,4.))*(1.-.51*dark);
 float seam=abs(eta-.202);
 c*=1.-.218*exp(-seam*69.);
 c+=white*.092*exp(-abs(eta-.38)*25.)*high;
 if(snow>.005){
   // The first crystals stay on the cold outer skin and the windward lip.
   vec2 uvw=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)))*2.31;
   float patches=field(uvw*.192,.68);
   float fine=field(uvw*.631+patches*.033,.54);
   float needle=field(spin*uvw*vec2(.62,2.47)+fine*.052,.74);
   float flake=textureLod(wind,uvw*.49,0.).a;
   float fringe=smoothstep(.58,1.,fres)*(.65+.79*max(.0,n.y));
   float chilly=.92*fringe+.41*line+.2*smoothstep(.55,.88,n.y);
   float cover=chilly*(.24+.31*patches+.37*fine+.26*needle);
   float frost=.69*smoothstep(.34,.95,cover+.243*(flake-.49));
   c=mix(c,vec3(.906,.957,.986)*(.934+.09*needle)*(1.-dark*.43),snow*frost*(1.-.96*noel));
 }
 if(rain>.01){
   vec2 filmCoord=vec2(atan(n.x,n.z)*1.7,n.y)*vec2(.75,.143);
   float track=field(filmCoord+vec2(.0,.012*clockTime),.16);
   float coat=field(.21*filmCoord+vec2(.0,.009*clockTime),.4);
   c+=vec3(.146,.188,.196)*rain*(.4+fres)*smoothstep(.62,.824,track)*coat;
 }
 c=c*(1.-.208*boundary)+white*line*(.29+.17*eta)*(1.-dark*.49+noel*.43);
 return c;
}
void main(){
 vec2 uv=gl_FragCoord.xy/viewport;
 pixel=1./viewport;
 vec3 ray=viewRay(uv);
 float b=dot(lensEye,ray);
 float g=b*b-dot(lensEye,lensEye)+25.;
 float eta=sqrt(max(0.,g))*.2;
 float first=-b-eta*5.;
 vec3 hit=lensEye+ray*first;
 float edge=smoothstep(-.79,.79,g/max(.00001,fwidth(g)))*step(0.,-b+eta*5.);
 if(dot(lensEye,lensEye)<25.)edge=1.;
 else edge*=mix(1.,smoothstep(.003,.29,eta),smoothstep(.32,.91,macro));
 float fres=1.-min(1.,eta);
 float damp=clamp(air*edge,0.,1.);
 // Keep the image radius monotonic on the clear pane. An excessive
 // shoulder would fold the star and other bright points back onto the rim.
 float edgeRadius=max(0.,1.-eta*eta);
 float clearBend=.006+.014*sq(edgeRadius)+.045*pow(edgeRadius,8.);
 float bend=mix(.009+.076*fres*fres+.263*pow(fres,6.),clearBend,noel)*damp;
 vec2 opticalCenter=.5-.5*framing;
 vec2 screenUV=mix(uv,opticalCenter,bend);
 float z=depthAt(screenUV);
 vec2 refraction=vec2(0.);float rim=0.;
 vec4 glassWater=vec4(0.);
 float beads=0.;vec2 tilt=vec2(0.);
 if(edge>.0001){
   if(rain>.01&&air>.001){
     vec2 g1,g2;vec2 place=vec2(atan(hit.x,hit.z)*1.81,hit.y)*.226;
     beads=max(dropGlass(place,1.,g1),.71*dropGlass(place,1.96,g2))*air*rain;
     tilt=(g1+.44*g2)*vec2(1./aspect,1.);
     screenUV+=tilt*.031*rain*air;
   }
   glassWater=boundaryHit(ray,first,-b+eta*5.,z,refraction,rim);
   screenUV+=refraction;
   z=depthAt(screenUV);
 }

 float contact=-.5*framing.y+.5*level*cameraBasis[1].y/(reach*(focalDepth-level*cameraBasis[2].y));
 float chop=0.;
 vec3 exterior=vec3(.06,.21,.28);
 vec4 opt=texture2D(current,screenUV);
 if(edge<.999||opt.a<.999||hit.y<level+.23){
   vec2 basin=lensEye.xz+ray.xz*(level-lensEye.y)/min(-.002,ray.y);
   float curve=smoothstep(level+.32,level+2.,hit.y);
   exterior=lagoon(uv-vec2(.28,.32)*(hit.xy*.078)*edge*edge*air*curve,basin,contact,chop);
 }
 if(first>0.){
   float waterEntry=smoothstep(level-.026,level+.028,hit.y-chop);
   edge*=mix(1.,waterEntry,smoothstep(.51,.957,air));
 }
 vec3 col=exterior;
 if(edge>.0){
   vec4 sampleColor=resolve(screenUV,z);
   float opacity=sampleColor.a;
   vec3 c=printColor(sampleColor.rgb/max(opacity,.12));
   c=mix(exterior,c,clamp(opacity,0.,1.));
   c=mix(c,glassWater.rgb,glassWater.a);
   if(beads>0.)c=mix(c,vec3(.88,.955,1.),beads*(.076+1.36*max(0.,dot(tilt,vec2(.63,.69)))));
   if(air>.01&&first>0.){
     vec3 wet=crystal(c,hit,-ray,eta,fres,air);
     c=mix(c,wet,air);
     float meniscus=abs(hit.y-level-chop);
     c+=vec3(.412,.603,.624)*(exp(-meniscus*53.)+.132*exp(-meniscus*7.))*air;
   }
   if(noel>.001){
     float lum=dot(c,vec3(.225,.713,.062));
     vec3 vivid=mix(vec3(lum),c,1.081);
     vivid=1.106*vivid-.039;
     c=mix(c,vivid,noel*(1.-.38*macro));
   }
   col=mix(exterior,c,edge);
 }
 if(noel*portLoaded<.998&&air>.004&&uv.y<.63&&(min(uv.x,1.-uv.x)*aspect<.58)){
    vec4 veg=softShore(uv)*(1.-noel*portLoaded);
    col=col*(1.-veg.a*air)+veg.rgb*air;
 }
 col=weatherLayer(col,uv,max(air,1.-macro),edge,fres);
 float vignette=smoothstep(.15,1.194,length((uv-.5)*vec2(min(aspect,1.67),1.)));
 col*=1.-(.245-.16*noel)*vignette;
 col=mix(col,vec3(dot(col,vec3(.27,.64,.09))),(.035+cloud*.049)*(1.-.809*noel));
 col+=.009*(textureLod(wind,gl_FragCoord.xy/384.,0.).a-.5);
 gl_FragColor=vec4(col,1.);
}`;
const screen=`varying vec3 wp;void main(){wp=position;gl_Position=vec4(position.xy,.5,1.);}`;

export function makeOptics(scene,renderer,u,common,waveCode){
 const gl=renderer.getContext();
 const hdr=!!gl.getExtension('EXT_color_buffer_float');
 const maxSamples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)?.[0]||0;
 const samples=Math.min(4,maxSamples);
 const image=new THREE.WebGLRenderTarget(1,1,{type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,samples,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)});
 const reflection=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,type:THREE.UnsignedByteType});
 const other=new THREE.PerspectiveCamera(),pass=new THREE.Scene(),camera=new THREE.Camera();
 const vec=new THREE.Vector3(),sim=new THREE.Vector2();
 Object.assign(u,{
   port:{value:null},verticalPort:{value:0},fleet:{value:null},inFlight:{value:0},portLoaded:{value:0},signal:{value:-200},
   waveSources:{value:Array.from({length:6},()=>new THREE.Vector4(0,0,-90,0))},waveCount:{value:0},current:{value:image.texture},depthImage:{value:image.depthTexture},mirror:{value:reflection.texture},wind:{value:waterField()},
   lensEye:{value:vec},cameraBasis:{value:new THREE.Matrix3()},clipDist:{value:new THREE.Vector2()},framing:{value:new THREE.Vector2()},
   reach:{value:1},focalDepth:{value:17},macro:{value:0},quality:{value:1},useMirror:{value:0},air:{value:1},iris:{value:1}
 });
 const shore=coast(renderer,u),caustics=makeSunMap(renderer,u,waveCode,wakes);
 const lens=new THREE.ShaderMaterial({uniforms:u,vertexShader:screen,fragmentShader:common+film+wakes+weather+focusPass,depthTest:false,depthWrite:false});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),lens);quad.frustumCulled=false;pass.add(quad);
 renderer.info.autoReset=false;
 // Queue the expensive optical composite while the CPU generates cloth.
 renderer.compile(pass,camera);
 const ground=-3.476;
 let lastMirror=-2,lastLight=-10,lastWidth=0,lastHeight=0,previousMode=-1;
 function draw(cam,focus,close,compact,simTime){
   renderer.info.reset();
   renderer.getDrawingBufferSize(sim);
   if(sim.x!==lastWidth||sim.y!==lastHeight||previousMode!==compact){
     previousMode=compact;lastWidth=sim.x;lastHeight=sim.y;
     image.samples=compact?Math.min(2,samples):samples;
     image.setSize(sim.x,sim.y);
     reflection.setSize(Math.ceil(sim.x*.397),Math.ceil(sim.y*.397));
     lastMirror=-2;
   }
   u.viewport.value.copy(sim);
   cam.updateMatrixWorld();
   const dist=cam.position.length();
   u.lensEye.value.copy(cam.position);u.cameraBasis.value.setFromMatrix4(cam.matrixWorld);
   u.framing.value.set(cam.projectionMatrix.elements[8],cam.projectionMatrix.elements[9]);
   u.clipDist.value.set(cam.near,cam.far);
   u.reach.value=1./cam.projectionMatrix.elements[5];u.focalDepth.value=focus;
   u.macro.value=close;u.quality.value=+!compact;
   if(u.waveCount.value>0&&!u.waveSources.value.some(r=>r.z>simTime-3.21))u.waveCount.value=0;
   u.air.value=THREE.MathUtils.smoothstep(dist,6.4,13.45)*(1.-close);
   const reflect=u.air.value>.05;
   u.useMirror.value=+reflect;
   caustics.illuminate(compact,simTime);
   renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
   renderer.setRenderTarget(image);
   renderer.render(scene,cam);
   // A tap still lights the tree when animal time is paused. Sample its
   // separate clock at the compact mirror's usual rate, including fade-out.
   const lightTime=u.treeLight.value.y;
   if(reflect&&(!compact||Math.abs(simTime-lastMirror)>.059||Math.abs(lightTime-lastLight)>.059)){
     lastMirror=simTime;lastLight=lightTime;
     other.copy(cam);other.near=.08;other.far=72;
     other.position.y=2*ground-cam.position.y;
     other.lookAt(0,2*ground,0);
     other.setViewOffset(cam.view.fullWidth,cam.view.fullHeight,cam.view.offsetX,-cam.view.offsetY,cam.view.width,cam.view.height);
     u.viewport.value.set(reflection.width,reflection.height);
     renderer.setRenderTarget(reflection);renderer.render(scene,other);
     u.viewport.value.copy(sim);
   }
   if(u.air.value>.002&&u.noel.value*u.portLoaded.value<.998)shore.draw(cam.aspect);
   renderer.setRenderTarget(null);
   renderer.render(pass,camera);
 }
 let ring=0;
 function wake(x,z,age,strength=1){
   u.waveSources.value[ring].set(x,z,age,strength);
   ring=(ring+1)%6;u.waveCount.value=1;
 }
 return {draw,wake,uniforms:u,image,reflection,shore,caustics};
}
