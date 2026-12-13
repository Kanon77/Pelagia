// One local instrumental and three links to NetEase. Create one player
// only after a gesture. Ambient surf always has its own AudioContext.
export const recordShelf=[
 {local:'assets/noel/snowbox.m4a',title:'Jingle Bells',artist:'雪港八音盒 · 轻柔纯音乐',time:'1:23'},
 {id:'36731197',title:'Last Christmas',artist:'Wham!',time:'4:29'},
 {id:'2652594677',title:'All I Want for Christmas Is You',artist:'Mariah Carey',time:'4:01'},
 {id:'572440536',title:'Jingle Bells',artist:'Frank Sinatra',time:'2:06'}
];
const host='https://music.163.com/';
const svg=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const icons={
 pause:svg('<path d="M7 5h3v14H7zm7 0h3v14h-3z" fill="currentColor"/>'),
 sound:svg('<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>'),
 mute:svg('<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M22 9l-6 6"/>'),
 close:svg('<path d="M6 6l12 12M6 18 18 6"/>'),
 up:svg('<path d="M6 18 18 6M7 6h11v11"/>'),
 play:svg('<path d="M7 5v14l12-7Z" fill="currentColor" stroke="none"/>'),
 before:svg('<path d="M6 5v14M18 6 9 12l9 6Z" fill="currentColor"/>'),
 after:svg('<path d="M18 5v14M6 6l9 6-9 6Z" fill="currentColor"/>'),
 stop:svg('<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/>'),
 bars:svg('<path d="M4 10v4m4-8v12m4-14v16m4-12v8m4-7v6" stroke-width="2.2"/>')
};
// Accept only the content type and ID from NetEase. No redirects,
// affiliate parameters, account information or tracking codes are copied.
export function parseCloudLink(value){
 let data=value.trim();
 if(/^\d{1,19}$/.test(data))return {id:data,kind:'playlist'};
 const start=data.match(/https?:\/\/(?:y\.)?music\.163\.com\/[^\s]+/i);
 if(!start)return null;
 try{
   const link=new URL(start[0]);
   const page=link.hash.startsWith('#/')?new URL(link.hash.slice(1),host):link;
   const id=page.searchParams.get('id');
   const kind=page.pathname.replace(/^\/(?:m\/)?/,'').replace(/\/$/,'');
   if(!['playlist','song'].includes(kind)||!/^\d{1,19}$/.test(id))return null;
   return {id,kind};
 }catch{return null}
}
const defaultLevel=25;
const displayTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const cap=(n,limit=100)=>Math.max(0,Math.min(limit,n));
export function snowRadio($,dismiss){
 const panel=$('radio'),btn=$('music');
 panel.innerHTML=`
 <div class="recordTitle">
   <div><small>PELAGIA &nbsp; / &nbsp; NOËL</small><h2>雪港唱片店</h2></div>
   <button type="button" id="foldPlayer" title="收起歌单" aria-label="收起歌单">${icons.close}</button>
 </div>
 <div id="shelf" aria-label="圣诞选曲"></div>
 <div id="receiver" hidden>
   <div id="onAir" hidden></div>
   <div id="songLine">
     <span id="played">0:00</span>
     <input id="songSeek" type="range" min="0" max="1" value="0" step="0.1" aria-label="歌曲播放进度" disabled>
     <span id="total">–:––</span>
   </div>
   <div class="tuning">
     <button type="button" id="lastRecord" title="上一首" aria-label="上一首">${icons.before}</button>
     <button type="button" id="playRecord" title="播放" aria-label="播放">${icons.play}</button>
     <button type="button" id="nextRecord" title="下一首" aria-label="下一首">${icons.after}</button>
     <button type="button" id="stopRecord" title="停止音乐并关闭连接" aria-label="停止音乐">${icons.stop}停止</button>
     <button type="button" id="repeatRecord" aria-pressed="true" hidden>单曲循环</button>
     <a id="cloudPage" target="_blank" rel="noopener noreferrer">网易云播放${icons.up}</a>
   </div>
 </div>
 <div id="musicMixer">
   <div class="volumeTitle">
     <label for="musicVolume">音乐音量</label><output id="musicAmount" for="musicVolume">25%</output>
     <button type="button" id="resetMusicVolume">恢复默认</button>
   </div>
   <div class="musicFader">
     <button type="button" id="muteMusic" aria-label="音乐静音" aria-pressed="false">${icons.sound}</button>
     <input id="musicVolume" type="range" min="0" max="100" value="25" step="1" aria-label="音乐音量">
   </div>
 </div>
 <details id="personal">
   <summary>用自己的网易云歌单</summary>
   <form id="addCloud">
    <div><input id="cloudLink" aria-label="网易云音乐链接" placeholder="粘贴歌单或单曲链接" spellcheck="false" autocomplete="off" maxlength="2048" inputmode="url"><button type="submit">载入</button></div>
   </form>
 </details>
 <p id="radioNote" role="status"></p>`;
 const shelf=$('shelf'),receiver=$('receiver'),player=$('onAir'),notice=$('radioNote');
 const mixer=$('musicMixer'),volume=$('musicVolume'),mute=$('muteMusic');
 const seek=$('songSeek'),toggle=$('playRecord');
 const repeat=$('repeatRecord');
 const copy='第一首可离线听，其他歌曲由网易云音乐提供。';
 const ready='由网易云音乐提供，收起歌单后继续播放。';
 const unavailable='暂时无法播放，点播放重试或在网易云打开。';
 const localMessage='雪港八音盒 · 离线播放，收起歌单后继续。';
 const errorMessage=()=>selected?.local?'八音盒未能加载，轻点播放重试。':unavailable;
 const fixed='当前浏览器接管了音量，可单独将音乐静音。';
 const handheld=()=>matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
 let active=-1,selected=null,track=null,level=defaultLevel,previous=defaultLevel;
 let suppress=false,readonly=false,timeout=0;
 const rows=recordShelf.map(({title,artist,time},idx)=>{
   const row=document.createElement('button');row.type='button';
   row.innerHTML='<span class="recordPlay">'+icons.play+'</span><span class="recordInfo"><b>'+title+'</b><small>'+artist+'</small></span><span class="duration">'+time+'</span>';
   row.setAttribute('aria-label','播放 '+title+' · '+artist);
   row.ariaPressed='false';row.onclick=()=>active===idx&&track?toggle.click():tune(idx);
   shelf.append(row);return row
 });
 function face(run){
   const action=run?'暂停':'播放';
   toggle.innerHTML=run?icons.pause:icons.play;
   toggle.title=action;toggle.setAttribute('aria-label',action+'音乐');
   for(const [i,row]of rows.entries()){
     const chosen=i===active;
     row.ariaPressed=String(chosen);
     row.firstElementChild.innerHTML=chosen&&run?icons.bars:icons.play;
     row.setAttribute('aria-label',(chosen?action:'播放')+' '+recordShelf[i].title+' · '+recordShelf[i].artist);
   }
   btn.classList.toggle('linked',!!selected);
   btn.classList.toggle('quiet',!run&&!!track);
 }
 function setLevel(n){
   level=cap(Math.round(n));
   if(level>0)previous=level;
   const silent=level===0;
   if(track){
     // A gain node would require the external CDN to grant Web Audio CORS.
     // Use the element's independent playback volume and native mute.
     track.muted=silent;
     try{
       track.volume=level/100;
       readonly=Math.abs(track.volume-level/100)>.005;
     }catch{readonly=true}
   }
   const amount=readonly&&!silent?'系统':level+'%';
   volume.value=String(level);volume.disabled=readonly;
   volume.style.setProperty('--value',level+'%');
   volume.setAttribute('aria-valuetext',amount);
   $('musicAmount').textContent=amount;
   mute.innerHTML=silent?icons.mute:icons.sound;
   mute.ariaPressed=String(silent);mute.title=silent?'恢复音乐音量':'音乐静音';
   mute.setAttribute('aria-label',mute.title);
   $('resetMusicVolume').hidden=readonly;
 }
 function progress(force=false){
   if(suppress&&!force)return;
   const t=track?.currentTime||0,len=track?.duration;
   const ok=Number.isFinite(len)&&len>0;
   seek.max=String(ok?len:1);seek.disabled=!ok;seek.value=String(ok?t:0);
   seek.style.setProperty('--value',(ok?cap(100*t/len):0)+'%');
   $('played').textContent=displayTime(t);
   $('total').textContent=ok?displayTime(Math.round(len)):selected?.time||'–:––';
   seek.setAttribute('aria-valuetext',$('played').textContent+' / '+$('total').textContent);
 }
 volume.oninput=()=>setLevel(+volume.value);
 mute.onclick=()=>setLevel(level?0:previous);
 $('resetMusicVolume').onclick=()=>setLevel(defaultLevel);
 function adjust(e){
   if(!['ArrowUp','ArrowDown'].includes(e.key)||mixer.hidden||readonly)return;
   e.preventDefault();
   if(panel.hidden)open();
   setLevel(level+(e.key==='ArrowUp'?5:-5));
 }
 btn.addEventListener('keydown',adjust);mute.addEventListener('keydown',adjust);
 seek.oninput=()=>{
   if(!track||seek.disabled)return;
   suppress=true;
   $('played').textContent=displayTime(+seek.value);
   seek.style.setProperty('--value',cap(100*seek.value/seek.max)+'%');
   seek.setAttribute('aria-valuetext',$('played').textContent+' / '+$('total').textContent);
 };
 seek.onchange=()=>{
   suppress=false;if(!track||seek.disabled)return;
   try{track.currentTime=+seek.value}catch{notice.textContent='这首歌暂时无法快进。'}
   progress()
 };
 seek.onpointercancel=seek.onblur=()=>{suppress=false;progress()};
 function disconnect(){
   clearTimeout(timeout);suppress=false;
   const old=track;track=null;
   if(old){old.pause();old.removeAttribute('src');old.load();old.remove()}
   player.replaceChildren();player.hidden=true;
   receiver.classList.remove('externalList');
   $('cloudPage').innerHTML='网易云播放'+icons.up;
   $('stopRecord').innerHTML=icons.stop+'停止';$('stopRecord').setAttribute('aria-label','停止音乐');
   $('stopRecord').title='停止音乐并关闭连接';
 }
 function stop(){
   disconnect();active=-1;selected=null;readonly=false;
   receiver.hidden=true;mixer.hidden=false;notice.textContent=copy;
   btn.title='雪港唱片店 (M)';btn.setAttribute('aria-label','雪港唱片店');
   face(false);setLevel(level);progress(true)
 }
 function requestPlay(m){
   if(!m||m!==track)return;
   notice.textContent=selected.local?'正在打开八音盒…':'正在连接网易云音乐…';
   clearTimeout(timeout);
   timeout=setTimeout(()=>{if(m===track&&m.readyState<3)notice.textContent=selected.local?errorMessage():'加载较慢，可以在网易云打开。'},8400);
   m.play().catch(err=>{
     if(m!==track||err.name==='AbortError')return;
     clearTimeout(timeout);face(false);
     notice.textContent=err.name==='NotAllowedError'?'轻点播放按钮，继续收听。':errorMessage();
   })
 }
 function stream(item){
   const m=track=new Audio();
   m.id='nowPlaying';m.preload='none';m.hidden=true;
   m.title=item.title||'网易云单曲';receiver.append(m);
   const listen=(key,run)=>m.addEventListener(key,()=>{if(m===track)run()});
   for(const key of ['durationchange','loadedmetadata','timeupdate','seeked'])listen(key,()=>progress());
   listen('play',()=>face(true));
   listen('playing',()=>{clearTimeout(timeout);notice.textContent=readonly?fixed:item.local?localMessage:ready;face(true)});
   listen('pause',()=>{if(!m.error&&!m.ended){face(false);notice.textContent='音乐已暂停。'}});
   listen('error',()=>{clearTimeout(timeout);face(false);notice.textContent=errorMessage()});
   listen('ended',()=>{
     if(active>=0&&!item.local)tune(active+1===recordShelf.length?recordShelf.findIndex(s=>!s.local):active+1);
     else{face(false);notice.textContent='歌曲播放结束。'}
   });
   if(item.local){
     m.loop=repeat.ariaPressed==='true';
     m.src=window.pelagiaSnowbox||item.local;
   }else m.src=host+'song/media/outer/url?id='+item.id+'.mp3';
   setLevel(level);progress(true);requestPlay(m);
 }
 function tune(idx,custom=null){
   const item=custom||recordShelf[idx],list=item.kind==='playlist';
   const title=custom?(list?'我的网易云歌单':'网易云单曲'):item.title+' · '+item.artist;
   disconnect();active=idx;selected=item;face(false);
   $('personal').open=false;
   repeat.hidden=!item.local;
   $('cloudPage').hidden=!!item.local;
   if(item.local)$('cloudPage').removeAttribute('href');
   else $('cloudPage').href=host+(list?'playlist':'song')+'?id='+item.id;
   receiver.hidden=false;$('songLine').hidden=toggle.hidden=mixer.hidden=list;
   btn.title='歌单 · '+title+' (M)';btn.setAttribute('aria-label',btn.title);
   if(list)mountList();else stream(item);
   if(!panel.hidden&&panel.scrollHeight>panel.clientHeight)receiver.scrollIntoView({block:'nearest'});
 }
 // NetEase supplies an opaque, fixed-size widget for whole playlists.
 // On dense mobile displays it can clip the transport even when the outer
 // frame fits. Offer the full playlist page there, without autoplaying it.
 function mountList(){
   if(handheld()&&(devicePixelRatio>1.55||panel.clientWidth<333)){
     receiver.classList.add('externalList');
     $('cloudPage').innerHTML='在网易云打开歌单'+icons.up;
     $('stopRecord').innerHTML=icons.close+'返回';
     $('stopRecord').title='返回圣诞选曲';$('stopRecord').setAttribute('aria-label','返回圣诞选曲');
     notice.textContent='整张歌单在网易云打开。想在这里调音量，可以粘贴单曲链接。';
     return;
   }
   const net=document.createElement('iframe');
   net.title='我的歌单 · 网易云音乐播放器';net.referrerPolicy='no-referrer';
   net.src=host+'outchain/player?type=0&id='+selected.id+'&auto=0&height=260';
   player.hidden=false;player.append(net);sizePlayer();
   notice.textContent='整张歌单使用网易云播放器，独立调音仅适用于单曲。';
 }
 function sizePlayer(){
   const net=player.firstElementChild;
   if(!net||player.hidden||panel.hidden)return;
   const ratio=handheld()?Math.max(1,devicePixelRatio):1;
   net.width=Math.ceil(player.clientWidth*ratio);net.height=Math.ceil(280*ratio);
 }
 new ResizeObserver(sizePlayer).observe(player);
 window.addEventListener('resize',sizePlayer);
 $('addCloud').onsubmit=e=>{
   e.preventDefault();
   const entry=parseCloudLink($('cloudLink').value);
   if(!entry){notice.textContent='请使用完整的网易云歌单或单曲链接，也可以填写歌单 ID。';$('cloudLink').focus();return}
   const idx=entry.kind==='song'?recordShelf.findIndex(s=>s.id===entry.id):-1;
   tune(idx,idx<0?entry:null);$('cloudLink').value='';
 };
 repeat.onclick=()=>{
   if(!track||!selected?.local)return;
   track.loop=!track.loop;repeat.ariaPressed=String(track.loop);
   repeat.textContent=track.loop?'单曲循环':'播放一次';
 };
 toggle.onclick=()=>{
   if(!track)return;
   if(track.error)tune(active,active===-1?selected:null);
   else if(track.paused)requestPlay(track);else track.pause();
 };
 $('lastRecord').onclick=()=>tune(active<0?recordShelf.length-1:(active+recordShelf.length-1)%recordShelf.length);
 $('nextRecord').onclick=()=>tune((active+1)%recordShelf.length);
 $('stopRecord').onclick=stop;
 function hide(){panel.hidden=true;btn.ariaExpanded='false'}
 function open(){dismiss();panel.hidden=false;btn.ariaExpanded='true';sizePlayer()}
 $('foldPlayer').onclick=()=>{hide();btn.focus()};
 btn.onclick=()=>panel.hidden?open():hide();
 document.addEventListener('pointerdown',e=>{
   if(!panel.hidden&&!e.target.closest('#radio,#music'))hide();
 });
 window.addEventListener('pagehide',stop);
 stop();
 return {hide,stop,get selected(){return selected}};
}
