import * as THREE from './vendor/three.module.js';
import {preload,useLighting} from './cache.js';
import {school,species as regular,visitors,deltaAngle} from './life.js';
import {present,advancePresent,clearPresent} from './presents.js';
import {ocean} from './ocean.js';
import {createReef} from './reef.js';
import {timeline,lensAt,duration} from './director.js';
import {soundscape,climate,seasons,defaultVolume} from './acoustics.js';
import {makeFur,primeCoats} from './fur.js';
import {solstice} from './holiday.js';
import {snowRadio} from './radio.js';
const query=new URLSearchParams(location.search);
const inspecting=query.has('inspect'),offlineCapture=inspecting&&query.has('film');
const hosted=location.protocol==='https:'||location.protocol==='http:';
if(hosted&&query.has('pure'))window.PURE_CODE=true;
const calendar=new Date(),festiveMonth=calendar.getMonth()===11||(calendar.getMonth()===0&&calendar.getDate()<=6);
const pinned=query.get('theme');
let festive=pinned==='christmas'||(!pinned&&location.hash==='#berry')||(!pinned&&!window.PURE_CODE&&(window.CHRISTMAS||festiveMonth));
document.body.classList.toggle('christmas',festive);
if(festive)document.getElementById('loadTitle').textContent='正在点亮雪港';
const loadingModels=preload();
const perf={};
let checkpoint=performance.now();
function mark(stage){const current=performance.now();perf[stage]=+(current-checkpoint).toFixed(1);checkpoint=current}
const $=id=>document.getElementById(id);
const canvas=$('ocean');
const svg={
 present:'<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C10 2 6 1 6 4c0 2 2 3 6 3s6-1 6-3c0-3-4-2-6 3Z"/>',
 tree:'<path d="M12 2 6 9h3l-5 6h4l-5 5h18l-5-5h4l-5-6h3Z"/><path d="M12 20v2"/>',
 auto:'<path d="M4 8a8.5 8.5 0 0 1 15-1l1 2M20 5v4h-4M20 16a8.5 8.5 0 0 1-15 1l-1-2M4 19v-4h4"/><path d="M12 9v6m-3-3h6"/>',
 spring:'<path d="M12 21v-7C12 8 15 4 22 4c0 6-3 10-10 10zm0 2C6 16 3 13 2 8c7 0 10 3 10 8Z"/>',
 summer:'<path d="M20 3C9 3 5 7 5 13a6 6 0 0 0 6 6c6 0 10-7 9-16ZM3 21 15 9"/>',
 autumn:'<path d="m12 2 3 6 5-2-1 6 3 2-7 3v2l-3-1-3 1v-2l-7-3 3-2-1-6 5 2ZM12 10v12"/>',
 winter:'<path d="M12 2v20M3 7l18 10M3 17l18-10M9 3l3 3 3-3M9 21l3-3 3 3M3 10.5 7 9 6 5M21 13.5 17 15 18 19M3 13.5 7 15 6 19M21 10.5 17 9 18 5"/>',
 film:'<circle cx="12" cy="12" r="9.5"/><path d="m10 8 6 4-6 4z" fill="currentColor"/>',
 eye:'<path d="M1.7 12c5.6-9.3 15-9.3 20.6 0-5.6 9.3-15 9.3-20.6 0Z"/><circle cx="12" cy="12" r="3.2"/>',
 eyeOff:'<path d="M3 3l18 18M8 6.5c5.3-2.8 11.1.6 14 5.5a16 16 0 0 1-3.2 3.8M15.6 18C10 20.2 4.8 16.6 2 12c.8-1.4 1.9-2.7 3.4-4m4.1 2a3.2 3.2 0 0 0 4.5 4.6"/>',
 morning:'<path d="M2 17h20M6 21h12M6 14a6 6 0 0112 0M12 6V1m0 0L9 4m3-3 3 3M3 8l2 2m14 0 2-2"/>',
 snow:'<path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 3l3 3 3-3M9 21l3-3 3 3M3 10.5l4-1.4-.9-4.2M21 13.5l-4 1.4.9 4.2M3 13.5l4 1.4-.9 4.2M21 10.5l-4-1.4.9-4.2"/>',
 noon:'<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
 clear:'<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.5 4.5l1 1m13 13 1 1m0-15-1 1m-13 13-1 1"/>',
 dusk:'<path d="M2 17h20M6 21h12M6 14a6 6 0 0112 0M12 1v3M3 5l2 2m14 0 2-2M1 13h2m18 0h2"/>',
 night:'<path d="M20.9 13A9 9 0 1111 3a7 7 0 009.9 10z"/><path d="M18 2v6m-3-3h6"/>',
 cloud:'<path d="M7 18a5.5 5.5 0 115.5-8A4.3 4.3 0 1117 18Z"/>',
 rain:'<path d="M5 15a5 5 0 117-6 4.5 4.5 0 017 6M8 16l-1 4m6-4-1 4m6-4-1 4"/>',
 down:'<path d="M5 9l7 7 7-7"/>',left:'<path d="M14 5l-7 7 7 7"/>',right:'<path d="M10 5l7 7-7 7"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="3.2"/>',play:'<path d="M6 4l13 8L6 20z" fill="currentColor"/>',plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
 reset:'<path d="M4 10a8.3 8.3 0 111.7 7M4 4v6h6"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3ZM17 10l5 5m0-5-5 5"/>',
 volume:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 010 8M19 5a10 10 0 010 14"/>',
 expand:'<path d="M4 9V4h5m6 0h5v5M9 20H4v-5m16 0v5h-5"/>',collapse:'<path d="M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5"/>',
 close:'<path d="M5 5l14 14m0-14L5 19"/>',
 book:'<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-5-2-10 1v14"/>',
 mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 check:'<path d="M5 12l5 5L20 6"/>'
};
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg[k]+'</svg>';
function setBtn(id,ic,title){const el=$(id);el.innerHTML=icon(ic);if(title)el.title=title;if(el.title)el.setAttribute('aria-label',el.title)}
for(const id of ['reset','pause','plus','minus','close','mouse','book'])setBtn(id,id);
$('book').innerHTML+='图鉴';setBtn('sound','mute');setBtn('full','expand');setBtn('prev','left');setBtn('next','right');
const fail=()=>{
 const screen=$('load');
 screen.classList.add('webgl-error');
 screen.innerHTML='<b>海晶球需要 WebGL 2</b><span>请在浏览器中开启图形加速后重新打开。</span>';
 if(hosted)screen.insertAdjacentHTML('beforeend','<a href="showcase.html#films">观看海晶球短片 →</a>');
};
if(hosted){
 const title=document.querySelector('.brand h1').parentElement;
 const link=document.createElement('a');link.href='showcase.html';
 link.className='home-link';link.title='作品页 · 短片、设定集与分享';
 link.setAttribute('aria-label','浮游屿作品页，观看短片和翻阅设定集');
 title.replaceWith(link);link.append(...title.childNodes);
}
let renderer;
try{
 renderer=new THREE.WebGLRenderer({canvas,antialias:devicePixelRatio<=1.25&&innerWidth>=900,alpha:true,powerPreference:'high-performance'});
}catch(e){fail();throw e}
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(42,1,.04,90);
const {min,max,cos,sin,PI,exp}=Math, clamp=THREE.MathUtils.clamp;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
mark('context');const sea=ocean(scene,renderer);mark('optics');
const changeSky=code=>{
 $('photo').ariaPressed=String(!code);$('code').ariaPressed=String(code);sea.setSky(code);
};
if(window.PURE_CODE)$('compare').hidden=true;
$('photo').onclick=()=>changeSky(false);
$('code').onclick=()=>changeSky(true);
const reef=createReef();scene.add(reef.group);
const prebuilt=await loadingModels;
if(!prebuilt&&!window.PURE_CODE){$('compare').hidden=true;sea.setSky(true)}
useLighting(reef,[]);
sea.immerse(reef.group);
function warmUp(){
 renderer.setRenderTarget(sea.optics.image);
 renderer.compile(scene,cam);
 renderer.setRenderTarget(null);
}
warmUp();
mark('reef');const {animals,step,invite,poseFriends,residents}=school(scene,reef,festive);
const peach=animals.find(a=>a.kind==='octo');
let berry=festive?invite():undefined;
const octopuses=berry?[peach,berry]:[peach];
useLighting(reef,animals);mark('wildlife');
const species={...regular,...visitors};
const kinds=Object.keys(festive?species:regular);
const octopus=a=>a&&(a===berry||a===peach);
const canOffer=a=>festive&&octopus(a);
const names={shark:'鲸鲨',clown:'小丑鱼',turtle:'海龟',tang:'黄刺尾鱼',jelly:'水母',ray:'蝠鲼',octo:'章鱼',berry:'莓莓'};
let chosen=null,paused=false,t=0,yaw=0,pitch=.217,distance=17.6,az=0,el=.217,scale=1,offset=0,yoff=0;
const center=new THREE.Vector3(),zero=new THREE.Vector3();
const world={noel:+festive,dark:0,dusk:0,cloud:0,rain:0,snow:0,morning:0,spring:0,autumn:0,winter:0},target={...world};
const times={noon:'白昼',dusk:'黄昏',night:'夜晚',morning:'清晨'},skies={clear:'晴天',cloud:'多云',rain:'小雨',snow:'初雪'};
const classic={time:'noon',weather:'clear',season:'auto'},evening={time:'night',weather:'snow',season:'auto'};
let defaults=festive?evening:classic;
const presets={christmas:{...evening},classic:{...classic}};
const mode={...defaults};
let shareReady=false;
function syncAddress(){
 if(!shareReady||cruise)return;
 const url=new URL(location.href);
 url.searchParams.delete('tour');
 url.searchParams.set('theme',festive?'christmas':'classic');
 for(const key of Object.keys(defaults)){
   if(mode[key]===defaults[key])url.searchParams.delete(key);
   else url.searchParams.set(key,mode[key]);
 }
 url.hash=chosen?.kind||'';
 if(url.href!==location.href){
   try{history.replaceState(null,'',url)}catch{ /* embedded browsers may deny history changes */ }
 }
}
const labels={time:times,weather:skies,season:seasons};
const moods={spring:'春日 · 轻快浅浪',summer:'盛夏 · 缓缓拍岸',autumn:'深秋 · 舒缓长潮',winter:'初冬 · 远岸微浪'};
const choices=$('choices');
function hideMixer(){$('mixer').hidden=true;$('sound').ariaExpanded='false'}
function dismiss(){choices.hidden=true;hideMixer();for(const k of Object.keys(mode))$(k).ariaExpanded='false'}
function change(key,value){
 mode[key]=value;
 if(key!=='season'){
   const label=labels[key][value];
   $(key).innerHTML=icon(value)+label+icon('down');
   $(key).title=label;
 }
 const phase=climate(mode);
 target.spring=+(phase==='spring');target.autumn=+(phase==='autumn');target.winter=+(phase==='winter');
 $('season').innerHTML=icon(phase)+seasons[phase]+icon('down');
 $('season').dataset.season=phase;
 $('season').title=(mode.season==='auto'?'随景 · ':'')+seasons[phase]+'，切换季节';
 $('season').ariaLabel=$('season').title;
 $('soundMood').textContent=moods[phase];
 target.dark=+(mode.time==='night');target.dusk=+(mode.time==='dusk');target.rain=+(mode.weather==='rain');target.snow=+(mode.weather==='snow');target.morning=+(mode.time==='morning');
 target.cloud=target.rain?.91:target.snow?.737:mode.weather==='cloud'?.63:0;
 document.body.classList.toggle('night',!!target.dark);
 dismiss();syncAddress();
}
for(const key of Object.keys(mode)){
 const param=query.get(key);
 change(key,param&&Object.hasOwn(labels[key],param)?param:mode[key]);
 $(key).onclick=()=>{
  const was=$(key).ariaExpanded==='true';dismiss();if(was)return;
  $(key).ariaExpanded='true';choices.innerHTML='';choices.hidden=false;
  choices.dataset.menu=key;
  for(const [k,text] of Object.entries(labels[key])){
   const btn=document.createElement('button');
   btn.innerHTML=icon(k)+text;
   if(key==='season')btn.title=k==='auto'?'随时间和天气切换季节':moods[k];
   if(mode[key]===k){btn.className='selected';btn.innerHTML+='<span>'+icon('check')+'</span>'}
   btn.onclick=()=>change(key,k);choices.append(btn);
  }
  const b=$(key).getBoundingClientRect();
  choices.style.right=Math.max(0,innerWidth-b.x-b.width/2-choices.offsetWidth/2-parseFloat(getComputedStyle(document.querySelector('header')).right))+'px';
 };
}
if(festive)Object.assign(world,target);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.climate,#choices,#mixer,#sound'))dismiss()});
let clearFur=null;
let transit=null,autoPivot=null;
function manualOrbit(){autoPivot=null}
function greet(a,delay=0){
 if(!canOffer(a))return;
 present(a,delay,reduceMotion);
 invalidate()
}
function actionLabel(){
 const offer=$('offer');
 offer.hidden=!canOffer(chosen);
 if(offer.hidden)return;
 const label=chosen===berry?'举礼物':'开贝壳';
 offer.innerHTML=icon('present')+label;
 offer.title=offer.ariaLabel=chosen===berry?'让莓莓举起礼物':'让桃桃打开贝壳';
 $('bio').textContent=chosen===berry?species.berry[3]:'桃桃正在用吸盘托着一只扇贝。轻点它，看看贝壳里藏着什么。';
}
$('offer').onclick=()=>greet(chosen);
function focus(a,span){
 if(canOffer(a)&&!cruise){
   const repeat=chosen===a;
   const wait=repeat||reduceMotion?0:Math.max(.18,(span??(chosen?2.08:1.52))-.64);
   greet(a,wait);
   if(repeat)return;
 }
 if((a||null)!==chosen){
   const descent=chosen&&a?1.268:1.52;
   const seabed=festive&&chosen&&(octopus(chosen)||octopus(a));
   transit={age:0,span:span??(reduceMotion?.28:seabed?2.08:descent),start:center.clone(),depart:a?null:chosen,goal:(a?a.pos:zero).clone(),distance,offset,yoff,pitch,gate,macro:closeView};
 }
 if(chosen!==a){
 if(chosen?.kind==='jelly')chosen.pivot.traverse(o=>{if(o.isMesh)o.material.depthWrite=false});
 if(a&&clearFur){clearFur();clearFur=null}
 if(a?.kind==='jelly')a.pivot.traverse(o=>{if(o.isMesh)o.material.depthWrite=true});
 if(a)clearFur=makeFur(a.pivot,a.kind);
 }
 chosen=a||null;scale=1;az=0;el=chosen?.205:festive?.174:.217;$('tip').hidden=true;
 document.body.classList.toggle('following',!!a);
 syncAddress();
 for(const btn of $('icons').children){const hit=btn.dataset.kind===a?.kind;btn.classList.toggle('chosen',hit);btn.ariaPressed=String(hit)}
 $('info').hidden=!a;
 if(!a){autoPivot=null;return;}
 const [name,type,motion,bio,habitat,food]=species[a.kind];
 $('number').textContent='· '+motion;
 $('who').innerHTML=name+'<small>'+type+'</small>';$('bio').textContent=bio;
 $('habitat').textContent=habitat;$('food').textContent=food;actionLabel();
 const from=deltaAngle(yaw+a.heading);
 az=a.kind==='jelly'?from:(Math.abs(from)<PI/2?.478:PI-.478);
 if(a.kind==='shark'){az=Math.abs(from)<PI/2?.658:PI-.658;el=.116}
 if(a.kind==='ray'){az=Math.abs(from)<PI/2?1.102:PI-1.102;el=.734}
 if(a.kind==='turtle'){el=.507;az=Math.abs(from)<PI/2?.639:PI-.639}
 if(a===peach){az=festive?.048:.2;el=festive?.304:.38}
 if(a===berry){az=.02;el=.347}
 if(a.kind==='jelly')az=deltaAngle(yaw);
 if(a.kind==='clown'||a.kind==='tang')az=deltaAngle(az-a.heading);
 autoPivot=null;
 if(a.kind==='clown'||a.kind==='tang'){
   el=.212;
   const lead=a.heading+.594*a.turn;
   const angle=deltaAngle(yaw+lead);
   const side=Math.cos(angle)>0?1:-1;
   az=deltaAngle((side>0?.53:PI-.53)-lead);
   autoPivot={subject:a,angle:az};
 }
}
function pickKind(kind,span){
 const same=animals.filter(a=>a.kind===kind);
 if(chosen?.kind===kind)focus(same[(same.indexOf(chosen)+1)%same.length],span);
 else focus(same.sort((a,b)=>a.pos.distanceToSquared(cam.position)-b.pos.distanceToSquared(cam.position))[0],span);
}
$('prev').onclick=()=>pickKind(kinds[(kinds.indexOf(chosen.kind)+kinds.length-1)%kinds.length]);
$('next').onclick=()=>pickKind(kinds[(kinds.indexOf(chosen.kind)+1)%kinds.length]);
$('reset').onclick=$('exit').onclick=$('close').onclick=()=>focus(null);
$('book').onclick=()=>{const hide=!$('icons').hidden;$('icons').hidden=hide;$('dock').querySelector('i').hidden=hide;$('book').ariaExpanded=String(!hide);$('book').title=hide?'展开生物图鉴':'收起生物图鉴';$('book').ariaLabel=$('book').title};
function zoom(v){scale=clamp(scale*v,.72,chosen?2.16:2.73)}
$('minus').onclick=()=>zoom(.83);$('plus').onclick=()=>zoom(1.2);
// Discreet viewing controls. A tour never resets the animals' positions.
let cruise=null,hideTimer=0;
const isClean=()=>document.body.classList.contains('clean');
function showControls(){
 if(!isClean()||offlineCapture)return;
 $('restore').classList.remove('faded');
 clearTimeout(hideTimer);
 hideTimer=setTimeout(()=>$('restore').classList.add('faded'),2350);
}
function clean(value){
 radio.hide();
 dismiss();$('tip').hidden=true;
 document.body.classList.toggle('clean',value);
 document.body.classList.toggle('touring',!!cruise);
 for(const node of document.querySelectorAll('header,footer,aside'))node.inert=value;
 $('restore').hidden=!value||offlineCapture;
 $('hold').hidden=!cruise;
 const title=cruise?'退出巡游':'显示界面';
 setBtn('reveal',cruise?'close':'eye',title+' (Esc)');$('reveal').append(title);
 if(value){showControls();canvas.style.cursor='grab';if(!offlineCapture)canvas.focus({preventScroll:true})}
 invalidate();
}
function startTour(){
 if(cruise)return;
 cruise={elapsed:0,cue:0,old:{time:mode.time,weather:mode.weather,season:mode.season,paused,chosen,az,el,scale,hidden:isClean()}};
 change('season','auto');
 setPaused(false);
 clean(true);
}
function endTour(){
 if(!cruise)return;
 const {old}=cruise;cruise=null;
 change('time',old.time);change('weather',old.weather);change('season',old.season);
 focus(old.chosen,1.59);az=old.az;el=old.el;scale=old.scale;
 setPaused(old.paused);
 clean(old.hidden);invalidate();
}
function direct(dt){
 if(!cruise||paused)return;
 cruise.elapsed+=dt;
 const s=cruise.elapsed;
 while(timeline[cruise.cue]&&s>=timeline[cruise.cue].at){
    let key=timeline[cruise.cue++];
    if(festive&&key.at===0)key={...key,time:'night',weather:'snow'};
    if(festive&&key.at===35.19)key={...key,time:'night',weather:'snow'};
    if(key.time)change('time',key.time);
    if(key.weather)change('weather',key.weather);
    if('to' in key){
      focus(animals.find(a=>a.kind===key.to)||null,key.span);
      cruise.reverse=!!chosen&&['shark','turtle','ray'].includes(chosen.kind)&&Math.cos(yaw+chosen.heading)<-.18;
    }
 }
 const [bearing,elevation,zoom]=lensAt(s);
 az=cruise.reverse?PI-bearing:bearing;el=elevation;scale=zoom;
 if(s>=duration)endTour();
}
function setPaused(flag){
 paused=flag;
 setBtn('pause',paused?'play':'pause',paused?'继续游动':'暂停');
 $('pause').ariaPressed=String(paused);
 setBtn('hold',paused?'play':'pause',paused?'继续巡游':'暂停巡游');
}
setBtn('hide','eyeOff','隐藏界面 (H)');
$('launchIcon').innerHTML=icon('film');
$('hide').onclick=()=>clean(true);
$('tour').onclick=()=>startTour();
$('reveal').onclick=()=>cruise?endTour():clean(false);
$('pause').onclick=$('hold').onclick=()=>{setPaused(!paused);showControls()};
window.addEventListener('pointermove',showControls,{passive:true});
window.addEventListener('pointerdown',showControls,{passive:true});
$('restore').addEventListener('focusin',showControls);

$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}};
document.addEventListener('fullscreenchange',()=>setBtn('full',document.fullscreenElement?'collapse':'expand',document.fullscreenElement?'退出全屏':'全屏'));
const soundButton=$('sound'),surfKey='pelagia.surf.v1';
const hasSurf=!!window.AudioContext&&!window.NO_SOUND&&!offlineCapture;
let audio,ambience,on=false,starting=false,attempt=0,mixerTimer=0;
let enabled=hasSurf,volume=defaultVolume;
try{
 const saved=JSON.parse(localStorage.getItem(surfKey));
 if(saved?.enabled===false)enabled=false;
 if(saved?.volume>0&&saved.volume<=1&&Number.isFinite(saved.volume))volume=saved.volume;
}catch{ /* Storage may be unavailable in a private tab or a local file. */ }
function rememberSurf(){
 try{localStorage.setItem(surfKey,JSON.stringify({enabled:enabled&&volume>0,volume}))}catch{}
}
function updateVolume(value,remember=true){
 const level=clamp(Math.round(value*100),0,100);
 volume=level/100;
 $('volume').value=String(level);$('amount').value=level+'%';
 $('volume').style.setProperty('--value',level+'%');
 $('volume').setAttribute('aria-valuetext',level+'%');
 ambience?.adjust(volume);
 if(remember)rememberSurf();
}
function mixer(){
 if(!on||isClean())return;
 dismiss();$('mixer').hidden=false;$('sound').ariaExpanded='true';
 clearTimeout(mixerTimer);
 mixerTimer=setTimeout(()=>{
   if(!$('mixer').matches(':focus-within,:hover'))hideMixer();
 },4650);
}
function showSound(error=false){
 const pressed=on||starting;
 const title=error?'海浪声暂时不可用，轻点重试':pressed?'轻点静音，长按或按上下方向键调整海浪音量':enabled?'轻触画面播放海浪声':'开启海浪声';
 setBtn('sound',pressed?'volume':'mute',title);
 soundButton.ariaPressed=String(pressed);
}
function stopSurf(){
 attempt++;on=starting=false;
 ambience?.switch(false);
 showSound();
}
async function startSurf(gesture=false,open=false){
 if(!enabled||on||starting||document.hidden)return;
 const ticket=++attempt;
 try{
   audio??=new AudioContext();
   // An unactivated page may not resume audio. Wait for a real gesture
   // instead of downloading the recording or blocking the scene on resume.
   if(!gesture&&!ambience&&audio.state!=='running'){showSound();return}
   ambience??=soundscape(audio);
   starting=true;showSound();
   ambience.adjust(volume);
   await ambience.play();
   if(ticket!==attempt)return;
   starting=false;on=true;
   ambience.move(closeView,world);ambience.switch(true);
   showSound();
   if(open)mixer();
 }catch(error){
   if(ticket!==attempt)return;
   stopSurf();
   if(error.name==='NotAllowedError')return;
   enabled=false;
   ambience?.dispose();
   audio?.close().catch(()=>{});
   audio=ambience=null;
   showSound(true);
 }
}
function unlockSurf(event){
 if(!enabled||on||starting||!event.isTrusted||soundButton.contains(event.target))return;
 // Touch and pen input activate media at release, not at the start of a swipe.
 if(event.type==='pointerdown'&&event.pointerType!=='mouse')return;
 if(event.type==='keydown'&&(event.repeat||event.metaKey||event.ctrlKey||event.altKey||event.key==='Escape'))return;
 startSurf(true);
}
soundButton.hidden=!hasSurf;
updateVolume(volume,false);
soundButton.onclick=()=>{
 if(on||starting){
   enabled=false;stopSurf();dismiss();
 }else{
   enabled=true;
   if(volume===0)updateVolume(defaultVolume,false);
   startSurf(true,true);
 }
 rememberSurf();
};
$('sound').addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')mixer()});
$('sound').addEventListener('keydown',e=>{
 if(!on||!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();mixer();
 updateVolume(volume+(e.key==='ArrowUp'?.05:-.05));
});
$('sound').addEventListener('contextmenu',e=>{if(on)e.preventDefault()});
$('volume').oninput=e=>updateVolume(+e.target.value/100);
$('resetVolume').onclick=()=>updateVolume(defaultVolume);
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),hitMeshes=[];
for(const a of animals)a.pivot.traverse(m=>{if(m.isMesh&&m.userData.body)hitMeshes.push(m)});
function pick(x,y){
 ndc.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(ndc,cam);
 ray.near=cam.near;
 const hit=ray.intersectObjects(hitMeshes.filter(m=>m.visible&&m.userData.body.pivot.visible&&(!m.userData.holiday||festive)&&(m.userData.body!==berry||festive)),false)[0];
 if(hit)return hit.object.userData.body;
 const p=new THREE.Vector3();
 let nearest,dist=Infinity;
 for(const a of animals){
  if(!a.pivot.visible||(!festive&&a===berry))continue;p.copy(a.pos).project(cam);if(p.z>1||p.z< -1)continue;
  const d=Math.hypot((p.x-ndc.x)*innerWidth/2,(p.y-ndc.y)*innerHeight/2);
  if(d<min(dist,17)){dist=d;nearest=a}
 }
 return nearest;
}
function respond(x,y){
 if(paused)return;
 ndc.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(ndc,cam);
 const water=new THREE.Plane(new THREE.Vector3(0,1,0),-2.05);
 const p=new THREE.Vector3();
 if(!ray.ray.intersectPlane(water,p)||Math.hypot(p.x,p.z)>4.57) {
   if(!ray.ray.intersectSphere(new THREE.Sphere(zero,4.95),p))return;
 }
 const scale=4.29/Math.max(4.29,Math.hypot(p.x,p.z));
 sea.optics.wake(p.x*scale,p.z*scale,t,1.23);
 for(const a of animals){
   const d=a.pos.distanceTo(p);
   const d2=Math.hypot(a.pos.x-p.x,a.pos.z-p.z);
   const k=Math.max(0,1-Math.min(d/3.75,d2/2.54));
   if(k<=0)continue;
   a.alert=Math.max(a.alert||0,k);
   (a.source||=new THREE.Vector3()).copy(p);
 }
}
// Some touch browsers suppress their synthesized click just after a pinch.
// Activate only a stationary one-finger tap that still ends on its button.
let tapping=null,longTap=0;
function cancelTap(){clearTimeout(longTap);tapping=null}
document.addEventListener('touchstart',event=>{
 cancelTap();
 const b=event.target.closest('button'),p=event.touches[0];
 if(!b||event.touches.length!==1)return;
 tapping={b,x:p.clientX,y:p.clientY,held:false};
 if(b===$('sound')&&on)longTap=setTimeout(()=>{
   tapping.held=true;mixer();
 },430);
},{passive:true});
document.addEventListener('touchmove',event=>{
 const p=event.touches[0];
 if(tapping&&(!p||Math.hypot(p.clientX-tapping.x,p.clientY-tapping.y)>10))cancelTap();
},{passive:true});
document.addEventListener('touchcancel',cancelTap,{passive:true});
document.addEventListener('touchend',event=>{
 const start=tapping;cancelTap();
 if(!start||!event.cancelable||event.touches.length!==0)return;
 const p=event.changedTouches[0];
 if(!p||Math.hypot(p.clientX-start.x,p.clientY-start.y)>10)return;
 if(document.elementFromPoint(p.clientX,p.clientY)?.closest('button')!==start.b)return;
 event.preventDefault();if(!start.held)start.b.click();
},{passive:false});
let pointers=new Map(),moving=false,pinch=0,hoverTime=0;
const separation=()=>{const [a,b]=Array.from(pointers.values());return Math.hypot(a.x-b.x,a.y-b.y)};
canvas.onpointerdown=e=>{
 if(e.button!==0)return;
 if(cruise){showControls();return}
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
 moving=pointers.size>1;if(moving)pinch=separation();
 $('tip').hidden=true;canvas.style.cursor='grabbing';
};
canvas.onpointermove=e=>{
 if(cruise)return;
 const p=pointers.get(e.pointerId),x=e.clientX,y=e.clientY;
 if(p){
  invalidate();
  const dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;
  if(pointers.size===2){const gap=separation();if(pinch>1)zoom(gap/pinch);pinch=gap;return}
  if(Math.hypot(p.startX-x,p.startY-y)>5)moving=true;
  if(moving){manualOrbit();az-=dx*.007;el=clamp(el+dy*.005,chosen?-.24:-.39,1.14)}
 }else if(!isClean()&&e.pointerType==='mouse'&&performance.now()-hoverTime>72){
  hoverTime=performance.now();
  const bell=festive&&festival.hit(x,y);
  if(bell||(festive&&festival.starHit(x,y))){
    canvas.style.cursor='pointer';$('tip').hidden=false;
    $('tip').textContent=bell?'轻敲金铃 · 召唤雪橇':'轻点海星 · 点亮树灯';
    $('tip').style.left=max(4,min(innerWidth-$('tip').offsetWidth-6,x+15))+'px';$('tip').style.top=min(innerHeight-44,y+15)+'px';return
  }
  const body=pick(x,y);
  canvas.style.cursor=body?'pointer':'grab';$('tip').hidden=!body;
  if(body){$('tip').textContent=species[body.kind][0]+' · '+(canOffer(body)?(body===berry?'举起礼物':'打开贝壳'):names[body.kind]);$('tip').style.left=min(innerWidth-140,x+15)+'px';$('tip').style.top=min(innerHeight-44,y+15)+'px'}
 }
};
canvas.onpointerup=e=>{
 if(pointers.has(e.pointerId)&&!moving&&pointers.size===1){
    if(festive&&festival.hit(e.clientX,e.clientY))festival.ringBell(t);
    else if(festive&&festival.starHit(e.clientX,e.clientY,e.pointerType==='touch'))festival.lightStar();
    else{const a=pick(e.clientX,e.clientY);if(a||chosen)focus(a);else respond(e.clientX,e.clientY)}
 }
 pointers.delete(e.pointerId);canvas.style.cursor='grab'
};
canvas.onpointerleave=()=>{$('tip').hidden=true};
canvas.onpointercancel=e=>pointers.delete(e.pointerId);
canvas.addEventListener('wheel',e=>{e.preventDefault();if(cruise)return;zoom(exp(-.001*clamp(e.deltaY,-150,150)))},{passive:false});
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape'){
   if(!$('radio').hidden){radio.hide();$('music').focus()}
   else if(cruise)endTour();else if(isClean())clean(false);
   else if(choices.hidden&&$('mixer').hidden)focus(null);
   else{if($('mixer').contains(e.target))$('sound').focus();dismiss()}
   return;
 }
 if(e.target.matches('input,textarea,select'))return;
 if(e.code==='KeyL'&&festive&&!e.repeat&&!cruise){festival.lightStar();return}
 if(e.code==='KeyB'&&festive&&!e.repeat&&!cruise){festival.ringBell(t);return}
 if(e.code==='KeyM'&&!e.repeat&&!isClean()){$('music').click();return}
 if(e.code==='KeyT'&&!e.repeat){cruise?endTour():startTour();return}
 if(e.code==='KeyH'&&!e.repeat){if(cruise)endTour();else clean(!isClean());return}
 if(cruise){
   if(e.code==='Space'&&!e.repeat){e.preventDefault();$('hold').click()}
   return;
 }
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();$('pause').click()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')manualOrbit();
 if(e.key==='ArrowRight')az+=.21;if(e.key==='ArrowLeft')az-=.21;
 if(e.key==='+'||e.key==='=')zoom(1.2);if(e.key==='-')zoom(.83);
 if(Number(e.key)>0&&kinds[e.key-1])pickKind(kinds[e.key-1]);
});

// Portraits use the same animated meshes and camera as the underwater view.
function portraits(list=kinds){
 renderer.setSize(180,140,false);
 const studio=new THREE.Scene(),lens=new THREE.OrthographicCamera(-.65,.65,.505,-.505,.1,9);
 const key=new THREE.DirectionalLight(0xfff9e9,2.4);key.position.set(-2,4,3);
 studio.add(key,new THREE.HemisphereLight(0xffffff,0xc0e2f5,1.98));
 for(const k of list){
  const a=animals.find(q=>q.kind===k),model=a.pivot,s=model.scale.x,pt=model.position.clone(),visible=model.visible;
  model.visible=true;
  model.position.set(0,0,0);model.scale.setScalar(k==='jelly'?.87:k==='octo'?.98:k==='berry'?.746:1.13);
  studio.add(model);lens.position.set(k==='ray'||k==='octo'?2.66:.83,k==='ray'?3.69:k==='turtle'?1.92:.51,3);
  if(k==='berry')lens.position.set(3.8,1.31,.46);
  lens.lookAt(zero);
  a.model.animate(1,.9);renderer.render(studio,lens);
  const el=document.createElement('button');el.dataset.kind=k;el.title=k==='berry'?'跟随莓莓，举起礼物':'跟随'+species[k][1];el.setAttribute('aria-label',el.title);
  el.innerHTML='<img draggable="false" alt="" src="'+canvas.toDataURL()+'">'+names[k];el.onclick=()=>pickKind(k);
  $('icons').append(el);
  model.position.copy(pt);model.scale.setScalar(s);model.visible=visible;scene.add(model);
 }
}
portraits();mark('portraits');
let berryIcon=$('icons').querySelector('[data-kind=berry]');
let discardWarmup=primeCoats(animals);
for(const a of animals)sea.immerse(a.pivot);
warmUp();mark('skin programs');
let fit,gate=1,lowDetail=false,slow=0,last,closeView=0;
function resize(){
 const w=innerWidth,h=innerHeight;
 renderer.setPixelRatio(min(devicePixelRatio,lowDetail?1:1.8,Math.sqrt((lowDetail?1150000:2850000)/(w*h))));
 renderer.setSize(w,h,false);
 cam.aspect=w/h;
 const fraction=max(.28,min(festive?.782:.747,(festive?.844:.887)*w/h,1.-147/h));
 fit=Math.sqrt(25+(5/(Math.tan(42*PI/360)*fraction))**2);
 cam.updateProjectionMatrix();
}
window.addEventListener('resize',resize);resize();distance=fit;
// Start already framed. There is no need to animate an entrance behind the loader.
yoff=innerHeight*(festive?(innerHeight<=570?.005:.026):innerWidth>innerHeight&&innerHeight<=570?.011:.056);
const cameraOffset=new THREE.Vector3(),eye=new THREE.Vector3(),delta=new THREE.Vector3();
// The URL is parsed before the optional model download.
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const festival=solstice({scene,cam,renderer,sea,animals,invalidate,reduced:reduceMotion});
const radio=snowRadio($,dismiss);
function markChristmas(){
 $('theme').innerHTML=icon('tree')+'<span>圣诞</span>';
 $('theme').ariaPressed=String(festive);$('theme').title=festive?'切换回四季海景':'装扮圣诞海晶球';
 $('theme').ariaLabel=$('theme').title;
 document.body.classList.toggle('christmas',festive);
 target.noel=+festive;
 if(festive){
   if(!berry){
     // Build the seasonal rig once, the first time this tab visits Snow Harbour.
     berry=invite();octopuses.push(berry);kinds.push('berry');
     portraits(['berry']);berryIcon=$('icons').lastElementChild;
     sea.immerse(berry.pivot);
   }else if(!berryIcon.isConnected){
     $('icons').append(berryIcon);kinds.push('berry');
   }
 }else{
   festival.stopLights();for(const a of octopuses)clearPresent(a);
   if(chosen===berry)focus(null);
   if(berryIcon?.isConnected){berryIcon.remove();kinds.splice(kinds.indexOf('berry'),1)}
 }
 if(chosen===peach){$('bio').textContent=species.octo[3];actionLabel()}
 if(festive){
   festival.install(t);
   for(const a of animals)a.pivot.traverse(m=>{
     if(m.isMesh&&m.userData.body&&!hitMeshes.includes(m))hitMeshes.push(m)
   })
 }
}
$('theme').onclick=()=>{
 const old=festive?'christmas':'classic';
 Object.assign(presets[old],mode);
 festive=!festive;defaults=festive?evening:classic;
 markChristmas();
 const state=presets[festive?'christmas':'classic'];
 Object.assign(mode,state);
 for(const k of Object.keys(mode))change(k,state[k]);
 if(!chosen)el=festive?.174:.217;
 resize();invalidate()
};
if(festive)pitch=el=.174;
markChristmas();
let task=0,draws=0,lastChange=0,turnRate=0,nearFade=0,elapsedTime=0;
const blend=(a,b,q)=>a+(b-a)*q;
const prompt=()=>{if(!task&&!document.hidden&&!offlineCapture)task=requestAnimationFrame(frame)};
function invalidate(){
 if(!task){last=undefined;prompt()}
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)stopSurf();else startSurf();
 if(document.hidden){if(task)cancelAnimationFrame(task);task=0;last=undefined}
 else invalidate();
});
for(const e of ['pointerdown','pointerup','wheel','click','keydown','resize','fullscreenchange']){
 window.addEventListener(e,invalidate,{passive:true,capture:true});
}
const isStill=()=>paused&&(!!cruise||(!festival.lighting&&!berry?.greeting&&!peach.greeting&&!transit&&Math.abs(lastChange)<.00042));
function frame(now,interval=0,draw=true){
 task=0;
 let elapsed=interval||(last?(now-last)*.001:.016);
 last=now;
 let dt=min(.078,Math.max(.00001,elapsed));
 direct(dt);
 if(cruise&&paused)dt=0;
 for(const a of octopuses){
   advancePresent(a,dt);
   a.presentation=(a.presentation||0)+((chosen===a?1:0)-(a.presentation||0))*(1.-exp(-dt*2.52));
 }
 if(!paused){
  const sub=Math.ceil(dt/.017);
  for(let i=0;i<sub;i++){t+=dt/sub;step(dt/sub,t,world)}
  reef.animate(t,world.noel>.006?animals:residents,world);
  // Waves originate under the highest fin or bell rather than the pivot.
  for(const a of animals){
    const top=a.pos.y+a.top;
    if(top<1.726||t-(a.wakeTime??-2)<(a.kind==='jelly'?1.37:.96))continue;
    let cap=a.parts[0];
    for(const limb of a.parts)if(limb.d.y+limb.r>cap.d.y+cap.r)cap=limb;
    const force=THREE.MathUtils.smoothstep(top,1.71,2.012)*min(.53,.152+a.size*.138);
    sea.optics.wake(a.pos.x+cap.d.x,a.pos.z+cap.d.z,t,force);
    a.wakeTime=t;
  }
 }
 if(paused&&world.noel>.00001){
   poseFriends(world.noel,t);
   reef.animate(t,animals,world);
 }
 if(!lowDetail&&!offlineCapture&&t>1&&!paused)slow=elapsed>.047?slow+1:max(0,slow-.47);
 if(!lowDetail&&slow>28){lowDetail=true;resize()}
 lastChange=0;
 for(const k of Object.keys(world)){
  world[k]+=(target[k]-world[k])*(1.-exp(-dt*2.39));
  lastChange=max(lastChange,Math.abs(target[k]-world[k]));
 }
 const portrait=(innerWidth<=760&&innerHeight>570)||(innerWidth<=1024&&innerWidth<=innerHeight);
 const short=!portrait&&innerHeight<=570;
 const ease=1.-exp(-dt*(reduceMotion?12:4.43));
 const goal=chosen?chosen.pos:zero;
 const trackSpeed=chosen?clamp(8.8/chosen.size,7.86,16.3):7.86;
 const minimal=isClean();
 // Use the area actually left between the open sheet and controls.
 const panel=chosen&&!minimal?$('info').getBoundingClientRect():null;
 const margin=panel&&!portrait?panel.right+10:0;
 const mobileTop=panel&&portrait?Math.min(panel.top-10,innerWidth<=760?106:86):0;
 const extra=chosen===peach&&festive&&portrait?.031*innerWidth*cos(az):0;
 const screenSide=-.5*margin+extra;
 // Aim slightly higher so a fully opened scallop clears the top edge.
 const lift=chosen===peach&&festive?(panel&&portrait?.011:short&&!minimal?.012:.042):0;
 const screenTop=chosen?(panel&&portrait?.5*(innerHeight-panel.top-mobileTop):innerHeight*(short&&!minimal?.009:.026))-lift*innerHeight:
   innerHeight*(festive?(minimal?.009:short?.005:.026):minimal?.046:short?.011:.056);
 const lengthFactor=chosen?(chosen.kind==='jelly'?2.36:chosen===berry?2.33:chosen.kind==='octo'?(festive?2.284:2.19):chosen.kind==='ray'?1.746:1.714):1;
 const widthRatio=innerHeight/max(100,innerWidth-margin);
 const heightRatio=panel&&portrait?innerHeight/max(80,panel.top-mobileTop):1;
 const room=chosen===berry?2.648:chosen===peach&&festive?2.634:minimal?1.85:portrait?1.72:short?1.88:1.86;
 const stature=chosen?.kind==='jelly'?1.87:chosen===berry?1.67:chosen===peach&&festive?1.694:chosen?.kind==='octo'?1.51:chosen?.kind==='ray'?1.32:1.12;
 // Wider vertical gate for a tall screen. Backing a portrait camera
 // far outside the sphere would put the surface between it and the face.
 let required=chosen?max(lengthFactor,room*widthRatio,stature*heightRatio):1;
 const lensTarget=chosen?clamp(required/lengthFactor,1,2.04):1;
 let followDist=chosen?chosen.size*required/lensTarget:fit;
 const locked=chosen&&['shark','turtle','ray'].includes(chosen.kind);
 // Hold a stable horizon on quick turns. Drift around a foraging fish
 // while it swims away, yielding immediately to any manual orbit.
 if(autoPivot&&autoPivot.subject===chosen&&!paused){
    const heading=chosen.heading+.24*chosen.turn;
    const rel=deltaAngle(autoPivot.angle+heading);
    const side=cos(rel)>0?1:-1;
    const goalYaw=(side>0?.473:PI-.473)-heading;
    const turn=deltaAngle(goalYaw-autoPivot.angle);
    autoPivot.angle+=dt*clamp(1.67*turn,-1.025,1.025);
    az=autoPivot.angle;
 }
 const desiredYaw=az-(locked?chosen.heading:0);
 let seek=deltaAngle(desiredYaw-yaw);
 let speed=cruise?.677:chosen?1.41:1.15;
 turnRate+=(clamp(seek*4.29,-speed,speed)-turnRate)*(1.-exp(-dt*10.09));
 yaw+=turnRate*dt;
 if(transit){
   const fly=transit;
   fly.age+=dt;
   const a=min(1,fly.age/fly.span),k=a*a*a*(10+a*(6*a-15));
   fly.goal.lerp(goal,1.-exp(-dt*trackSpeed));
   // Ease the aim point before the optical zoom, reversing that order
   // when backing away. Keep escorting the swimmer through the dolly-out.
   const centreAt=fly.macro<.12&&chosen?1.-Math.pow(1.-k,1.78):
     fly.macro>.86&&!chosen?Math.pow(k,1.78):k;
   if(fly.depart)fly.start.lerp(fly.depart.pos,1.-exp(-dt*clamp(8.8/fly.depart.size,7.86,16.3)));
   center.lerpVectors(fly.start,fly.goal,centreAt);
   gate=exp(blend(Math.log(fly.gate),Math.log(lensTarget),k));
   distance=exp(blend(Math.log(fly.distance),Math.log(followDist/scale),k));
   pitch=blend(fly.pitch,el,k);offset=blend(fly.offset,screenSide,k);yoff=blend(fly.yoff,screenTop,k);
   closeView=blend(fly.macro,chosen?1:0,k);
   if(a>=1)transit=null;
 }else{
   gate+=(lensTarget-gate)*ease;
   pitch+=(el-pitch)*ease;
   offset+=(screenSide-offset)*ease;
   yoff+=(screenTop-yoff)*ease;
   center.lerp(goal,chosen?1.-exp(-dt*trackSpeed):ease);
   distance+=(followDist/scale-distance)*ease;
   closeView+=((chosen?1:0)-closeView)*ease;
 }
 if(clearFur&&!chosen&&closeView<.68){clearFur();clearFur=null}
 if(chosen&&clearFur?.waiting()&&(!cruise||!paused)){
   const budget=offlineCapture?Infinity:clamp(dt*204.,1.65,dt>.041?8.4:5.8);
   if(clearFur.update(budget))sea.immerse(chosen.pivot);
   else lastChange=1;
 }
 cameraOffset.set(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
 eye.copy(center).addScaledVector(cameraOffset,distance);
 if(closeView>.02)eye.y=max(eye.y,-2.56);
 cam.position.copy(eye);cam.lookAt(center);
 const subject=chosen||transit?.depart;
 const framing=subject?clamp(1.-center.distanceTo(subject.pos)/subject.size,0,1):0;
 const depth=eye.distanceTo(center);
 const justBehind=subject?max(0.,depth-.77*subject.size)*THREE.MathUtils.smoothstep(framing,.09,.88)*THREE.MathUtils.smoothstep(closeView,.53,.956):0.;
 nearFade+=(justBehind-nearFade)*(1.-exp(-dt*7.8));
 const u=sea.optics.uniforms;
 u.iris.value=1.+(subject?.kind==='jelly'?.38:.095)*closeView;
 u.cutDistance.value=nearFade;
 u.treeClip.value=subject&&world.noel>.006?
     (depth+subject.size*.04)*THREE.MathUtils.smoothstep(framing,.12,.91)*THREE.MathUtils.smoothstep(closeView,.35,.888):0;
 u.macro.value=closeView;
 cam.near=.039;
 cam.fov=360/PI*Math.atan(Math.tan(42*PI/360)*gate);
 for(const a of animals){
  if(a===berry&&world.noel<.001){a.pivot.visible=false;continue}
  let vis=1,haze=0;
  if(subject&&a!==subject&&framing>.12&&closeView>.396){
    delta.subVectors(a.pos,center);
    const ahead=delta.dot(cameraOffset),side=Math.sqrt(max(0,delta.lengthSq()-ahead*ahead));
    const projectedSize=clamp(1-ahead/Math.max(depth,.25),.14,1.24);
    const r=a.size*.396+subject.size*.364*projectedSize;
    if(ahead<0.){
       const crowd=(1.-THREE.MathUtils.smoothstep(side/r,.38,1.684))*THREE.MathUtils.smoothstep(-ahead,.13,.712);
       haze=crowd*THREE.MathUtils.smoothstep(framing,.26,.956)*(subject.kind==='jelly'?.85:subject.kind==='turtle'?.65:.38);
    }
    const obscured=(1.-THREE.MathUtils.smoothstep(side/r,.66,1.15))*THREE.MathUtils.smoothstep(ahead/Math.max(.2,subject.size),.012,.35)*THREE.MathUtils.smoothstep(framing,.14,.82);
    vis=1.-obscured;
    if(ahead>depth-.28*a.size)vis=1.-THREE.MathUtils.smoothstep(framing,.24,.91);
  }
  if(vis<1)vis=blend(1,vis,THREE.MathUtils.smoothstep(closeView,.396,.852));
  a.vis??=1;a.vis+=(vis-a.vis)*(1.-exp(-dt*8.7));
  const opacity=a.vis*(a===berry?THREE.MathUtils.smoothstep(world.noel,.02,.69):1);
  a.pivot.visible=opacity>.002;
  a.haze??=0;a.haze+=(haze-a.haze)*(1.-exp(-dt*7.1));
  a.pivot.traverse(o=>{
    const u=o.userData;
    if(!u.filmFade)return;
    u.filmFade.value=opacity;
    u.inFocus.value=+(a===subject);
    u.defocus.value=a.haze;
    if(a.kind==='jelly'){
      o.material.emissiveIntensity=.186+.074*sin(a.beat*2.7)+(.304+.163*sin(a.beat*2.7))*world.dark;
    }
  });
  lastChange=max(lastChange,Math.abs(a.haze-haze));
  lastChange=max(lastChange,Math.abs(a.vis-vis));
 }
 lastChange=max(lastChange,Math.abs(gate-lensTarget),Math.abs(nearFade-justBehind),Math.abs(turnRate),Math.abs(seek),Math.abs(pitch-el),
  Math.abs(screenSide-offset)*.008,Math.abs(screenTop-yoff)*.008,center.distanceTo(goal),Math.abs(followDist/scale-distance),Math.abs(+!!chosen-closeView));
 cam.setViewOffset(innerWidth,innerHeight,offset,yoff,innerWidth,innerHeight);
 festival.advance(dt);
 if(!draw)return;
 if(on)ambience.move(closeView,world);
 sea.update(t,world,fit/distance*min(1,cam.aspect*1.1));
 festival.update(t,world,closeView,lowDetail);
 sea.optics.draw(cam,depth,closeView,lowDetail,t);
 festival.draw(t,closeView,yaw,fit/distance,world.noel);
 draws++;
 if(discardWarmup){discardWarmup();discardWarmup=null}
 if(!$('load').style.opacity){mark('first frame');$('load').style.opacity='0';setTimeout(()=>{$('load').hidden=true},540)}
 if(!isStill())prompt();
}
if(inspecting)window.inspectSea={perf,festival,get festive(){return festive},prebuilt,cam,scene,animals,renderer,world,mode,focus:(a,span)=>{focus(a,span);invalidate()},reef,sea,respond,
  get time(){return t},get mix(){return {season:climate(mode),on,enabled,volume,position:ambience?.position||0,duration:ambience?.duration||0,targets:ambience?.targets}},get waitingForFur(){return !!clearFur?.waiting()},get paused(){return paused},get draws(){return draws},get selected(){return chosen},
  get camera(){return {yaw,pitch,el,az,scale,distance,offset,yoff,closeView}},get lowDetail(){return lowDetail},
  manual(){return offlineCapture},
  lightStar(){if(festive)festival.lightStar()},
  greet(){greet(chosen)},
  get touring(){return !!cruise},tour(flag=true){flag?startTour():endTour()},
  clean:flag=>clean(flag),
  choose(kind,span){pickKind(kind,span);invalidate()},
  change(k,value){change(k,value);invalidate()},
  orbit(angle,height,s){manualOrbit();az=angle;el=height;scale=s;invalidate()},
  advance(dt,draw=true){if(!offlineCapture)throw new Error('Use ?inspect&film for a fixed clock');frame(0,dt,draw);return t}
};
// Local links from the exhibition can open directly on a resident.
// Keep the normal wide view for unknown fragments and all film captures.
function linkedResident(){
 const kind=location.hash.slice(1);
 if(offlineCapture)return;
 if(!kind&&shareReady&&chosen&&!cruise){focus(null);invalidate();return}
 if(!kinds.includes(kind))return;
 if(cruise)endTour();
 if(chosen?.kind!==kind)pickKind(kind);
 invalidate();
}
shareReady=hosted&&!inspecting;
window.addEventListener('hashchange',linkedResident);
if(query.has('tour')&&!offlineCapture)startTour();
else{
 if(query.has('clean'))clean(true);
 if(location.hash)linkedResident();
}
if(offlineCapture)frame(0,.0001);else prompt();
if(hasSurf){
 for(const type of ['pointerdown','pointerup','touchend','click','keydown']){
   document.addEventListener(type,unlockSurf,{capture:true,passive:true});
 }
 showSound();startSurf();
}
