// All shots are continuous moves in the running simulation. Azimuth for
// a tracking shot is measured relative to the animal, in world space otherwise.
export const duration=38;
export const timeline=[
 {at:0,time:'noon',weather:'clear',to:null,span:1.85},
 {at:3.74,to:'shark',span:2.22},
 {at:7.55,time:'morning'},
 {at:8.57,to:null,span:2.52},
 {at:16.85,time:'dusk'},
 {at:19.58,to:'octo',span:2.47},
 {at:23.56,to:null,span:2.4},
 {at:24.14,time:'noon',weather:'snow'},
 {at:27.29,to:'turtle',span:2.46},
 {at:29.7,time:'morning',weather:'clear'},
 {at:31.03,to:null,span:2.45},
 {at:35.19,time:'noon'}
];
const path=[
 [0, .0,.217,1],[.9,.012,.213,.994],[3.74,.154,.238,1.074],
 [5.74,.408,.208,1.034],[8.57,.555,.192,1.115],
 [11.24,.657,.493,1.104],[13.96,.275,.705,1.139],
 [16.85,-.145,.422,1.064],[19.58,-.255,.174,1.001],
 [21.82,-.227,.456,1.02],[23.56,.081,.32,1.102],
 [26.23,.172,.197,.948],[27.29,.026,.244,1.029],
 [29.69,.745,.358,1.029],[31.03,1.04,.478,1.069],
 [34.34,.139,.233,1.008],[38,.002,.217,1.]
];
export function lensAt(t){
 let i=0;
 while(i<path.length-2&&t>path[i+1][0])i++;
 const a=path[i],b=path[i+1],x=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])));
 const k=x*x*(3-2*x);
 return [a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k,a[3]+(b[3]-a[3])*k];
}