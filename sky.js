// Procedural atmosphere and distant water. Sky noise comes from the same
// seeded data texture as the caustic field. There are no raster inputs.
export const atmosphere=`
float noise2(vec2 p) {
 vec2 cell=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
 return textureLod(ripple,(cell+.5+f)/384.,0.).b;
}
float cumulus(vec2 p){
 mat2 wind=mat2(1.81,-1.15,1.15,1.81);
 float a=.53;
 float n=0.;
 for(int i=0;i<6;i++){
  n+=a*noise2(p);a*=.49;p=wind*p+7.13;
 }
 return n;
}
vec3 skyShader(vec2 uv) {
 float hz=.255;
 float d=uv.y-hz;
 float x=(uv.x-.5)*aspect;
 float xx=uv.x-.5;
 float h=clamp(d/.80,0.,1.);
 vec3 cobalt=mix(vec3(.945,.989,1.),vec3(.195,.625,.919),pow(h,.68));
 vec3 amber=mix(vec3(1.,.823,.602),vec3(.345,.326,.574),pow(h,.76));
 amber+=vec3(.148,.02,.062)*exp(-9.*abs(d-.18));
 vec3 indigo=mix(vec3(.193,.393,.581),vec3(.009,.025,.094),pow(h,.48));
 vec3 skyBase=mix(mix(cobalt,amber,dusk),indigo,dark);
 float lum=1.-.78*dark;
 skyBase=mix(skyBase,vec3(.60,.727,.82)*(.88+.21*lum-.28*h)*lum,cloud*.84);
 vec2 sunuv=vec2((xx+.352)*aspect,d-(.54-dusk*.454-dark*.075));
 float r=length(sunuv);
 vec3 sunColor=mix(vec3(1.,.974,.853),vec3(1.,.752,.36),dusk);
 sunColor=mix(sunColor,vec3(.72,.877,1.),dark);
 float intensity=1.-cloud*.97;
 float size=.035+dusk*.009-dark*.011;
 vec3 result=skyBase;
 if(d>=0.){
   float glow=.34*exp(-r*4.8)+.53*exp(-r*31.)+.19*exp(-r*13.);
   result+=sunColor*glow*intensity*(1.-dark*.43);
   vec2 path=vec2(x*2.7,d*4.9)/(max(d,.0)+.38);
   path-=vec2(clockTime*.005,clockTime*.0013);
   float n=cumulus(path+vec2(12.,1.02));
   float shadow=noise2(path*2.+7.)-.5;
   float coverage=.59-.125*cloud+.155*h-.061*exp(-abs(d-.125)*16.);
   float body=smoothstep(coverage-.088,coverage+.075,n)*smoothstep(0.,.065,d);
   float glowEdge=smoothstep(coverage-.12,coverage,n)*(1.-smoothstep(coverage,coverage+.06,n));
   vec3 cotton=mix(vec3(1.,1.,1.),vec3(.68,.855,.977),clamp(.05+(n-.65)*1.7+.26*shadow,0.,.85));
   cotton=mix(cotton,vec3(1.,.706,.625)*(.91+.22*shadow),dusk);
   cotton=mix(cotton,vec3(.17,.279,.44)*(.79+.67*shadow),dark);
   cotton=mix(cotton,vec3(.6,.678,.755)*(.86+.4*shadow)*lum,cloud*.88);
   result=mix(result,cotton,body*.94)+glowEdge*.102*sunColor*intensity*(1.-dark*.83);
   float orb=1.-smoothstep(size-.0012,size+.0012,r);
   float lunar=(.86+.14*noise2(sunuv*240.));
   result=mix(result,mix(vec3(1.,1.,.94),vec3(.91,.967,1.)*lunar,dark),orb*intensity*(1.-.84*body));
   float shore=cumulus(vec2(x*6.+4.,6.))*.109-.045;
   shore*=smoothstep(.31,.77,abs(xx)*1.54);
   float land=(1.-smoothstep(shore-.002,shore+.001,d))*smoothstep(.003,.018,shore);
   result=mix(result,vec3(.3,.575,.686)*lum,land*.35);
 }else{
   float depth=-d/hz;
   vec2 q=vec2(x*12.,1.)/(.048+depth);
   q.y*=6.6;
   float t=clockTime*.37;
   float tide=noise2(q*.65+vec2(-.37,t*.55));
   float slope=.6*noise2(q*vec2(1.12,2.77)+vec2(t,tide-t));
   slope+=.28*noise2(q*vec2(2.6,5.3)-vec2(t,-t*.83));
   slope+=.12*noise2(q*vec2(7.7,9.3)+vec2(t,-t*1.9));
   float edge=smoothstep(.002,.062,depth);
   vec3 blue=mix(vec3(.229,.69,.848),vec3(.394,.885,.857),sqrt(depth));
   blue=mix(blue,vec3(.475,.436,.599),dusk);
   blue=mix(blue,vec3(.013,.079,.161),dark);
   vec3 water=mix(blue,skyBase,clamp((slope-.25)*.99+pow(1.-depth,6.)*.56,.0,1.));
   water=mix(water,skyBase,.41*cloud);
   float sunband=exp(-abs(sunuv.x+(tide-.5)*.069)/(depth*.13+.034));
   float glitters=smoothstep(.736-.26*sunband,.80-.22*sunband,slope);
   water+=intensity*sunColor*(.3*sunband+glitters*(.34+sunband*.91))*(1.-dark*.43);
   water+=.055*lum*(slope-.5)*edge;
   result=mix(skyBase,water,.86+edge*.14);
 }
 return result;
}
`;