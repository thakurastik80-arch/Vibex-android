const audioA=document.getElementById("audio");
const audioB=new Audio();
audioB.preload="auto";
let audio=audioA;
const audioO=new Audio();
const isOnline=()=>audio===audioO||audio===audioY;
class YTAudio extends EventTarget{
 constructor(){super();this.p=null;this._paused=true;this._t=0}
 get paused(){return this._paused}
 get duration(){try{return this.p?this.p.getDuration()||0:0}catch(e){return 0}}
 get currentTime(){try{return this.p?this.p.getCurrentTime()||0:0}catch(e){return 0}}
 set currentTime(v){try{this.p&&this.p.seekTo(v,true)}catch(e){}}
 play(){try{this.p&&this.p.playVideo()}catch(e){}return Promise.resolve()}
 pause(){try{this.p&&this.p.pauseVideo()}catch(e){}}
 emit(n){this.dispatchEvent(new Event(n))}
 stop(){
  clearInterval(this._t);this._paused=true;
  try{this.p&&this.p.pauseVideo()}catch(e){}
  const b=document.getElementById("ytBox");if(b)b.classList.remove("show");
 }
}
const audioY=new YTAudio();
function stopOnline(){audioO.pause();audioO.removeAttribute("src");try{audioO.load()}catch(e){}audioY.stop()}
const fileInput=document.getElementById("fileInput");
const playlist=document.getElementById("playlist");
const playBtn=document.getElementById("play");
const seek=document.getElementById("seek");

let searchType="songs",olFilter="all",lowFx=false,gapT=0,resSeq=0,gaplessOn=jget0("v2_gapless",true);
function jget0(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
let songs=[];
let index=-1;
let liked=new Set();
let recent=[];
let currentView="home";
let shuffle=false;
let repeat=false;
let plist=new Set();
const ld=k=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch{return[]}};
liked=new Set(ld("a_liked"));plist=new Set(ld("a_plist"));recent=ld("a_recent");
function saveState(){try{
 localStorage.setItem("a_liked",JSON.stringify([...liked]));
 localStorage.setItem("a_plist",JSON.stringify([...plist]));
 localStorage.setItem("a_recent",JSON.stringify(recent));
}catch(e){}}
const dbp=new Promise(r=>{try{
 const q=indexedDB.open("aastik",1);
 q.onupgradeneeded=()=>q.result.createObjectStore("s",{autoIncrement:true});
 q.onsuccess=()=>r(q.result);q.onerror=()=>r(null);
}catch(e){r(null)}});
function dbRun(mode,fn){return dbp.then(d=>d?new Promise(res=>{
 const t=d.transaction("s",mode),o=fn(t.objectStore("s"));
 t.oncomplete=()=>res(o&&o.result);t.onerror=t.onabort=()=>res(null);
}):null)}
async function restoreSongs(){
 const d=await dbp;if(!d)return;
 const keys=await dbRun("readonly",s=>s.getAllKeys())||[];
 const blobs=await dbRun("readonly",s=>s.getAll())||[];
 blobs.forEach((b,i)=>songs.push(mkSong(b,keys[i])));
 recent=recent.filter(x=>songs[x]);
 render();
 let changed=false;
 for(let i=0;i<blobs.length;i++){
  if(blobs[i].meta)continue;
  const t=await readTags(blobs[i].blob);
  Object.assign(blobs[i],t,{meta:1});
  await dbRun("readwrite",s=>s.put(blobs[i],keys[i]));
  applyMeta(songs[i],blobs[i]);changed=true;
 }
 if(changed)render();
}
function removeSong(i){
 if(!confirm("Remove this song from the app?"))return;
 const s=songs[i];
 if(i===index){audio.pause();audio.removeAttribute("src");index=-1;stopFade();
  setArt(document.querySelector(".player-art"),"");setArt(document.querySelector(".big-cover"),"");
  document.getElementById("fullSongName").textContent="No Song Playing";
  document.getElementById("songName").textContent="No Song Playing";
  document.getElementById("artist").textContent="Add music from your phone";
  document.getElementById("likeBtn").textContent="♡";}
 else if(i<index)index--;
 dbRun("readwrite",st=>st.delete(s.key));
 if(s._u)URL.revokeObjectURL(s._u);if(s.coverUrl)URL.revokeObjectURL(s.coverUrl);delete plays[s.key];jset("a_plays",plays);
 songs.splice(i,1);
 if(typeof VQ!=="undefined"){VQ.keys=VQ.keys.filter(k=>k!==s.key);VQ.pending=null;qSave()}
 const fix=a=>a.filter(x=>x!==i).map(x=>x>i?x-1:x);
 liked=new Set(fix([...liked]));plist=new Set(fix([...plist]));recent=fix(recent);
 saveState();render();
}

/* ================= v3: sound, look, library ================= */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const dn=s=>s.title||s.name;
let restored=Promise.resolve();
function onAudio(ev,fn){[audioA,audioB,audioO,audioY].forEach(el=>el.addEventListener(ev,e=>{if(el===audio)fn(e)}))}
let gains=[],analyser=null;
const jget=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let plays=jget("a_plays",{}),sortMode=jget("a_sort","added"),theme=jget("a_theme","amoled"),
    cfSec=jget("a_cf",0),eqVals=jget("a_eq",null),eqPreset=jget("a_eqp","Flat"),coverH=null;
if(!Array.isArray(eqVals)||eqVals.length!==10)eqVals=Array(10).fill(0);
const sortSel=document.getElementById("sortSel"),shareBtn=document.getElementById("shareBtn");
let toastT;
function toast(m){const t=document.getElementById("toast");t.textContent=m;t.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("show"),2400)}

/* ---- ID3 tags (title, artist, album, cover) ---- */
function decodeText(d){
 if(!d.length)return"";
 const enc=d[0];let b=d.subarray(1),label="windows-1252";
 if(enc===3)label="utf-8";
 else if(enc===1||enc===2){
  label=enc===2?"utf-16be":"utf-16le";
  if(b[0]===0xFE&&b[1]===0xFF){label="utf-16be";b=b.subarray(2)}
  else if(b[0]===0xFF&&b[1]===0xFE){label="utf-16le";b=b.subarray(2)}
 }
 try{return new TextDecoder(label).decode(b).split("\0")[0].trim()}catch(e){return""}
}
function parseApic(d){
 const enc=d[0];let i=1,mime="";
 while(i<d.length&&d[i]!==0)mime+=String.fromCharCode(d[i++]);
 i+=2;
 if(enc===1||enc===2){while(i+1<d.length&&!(d[i]===0&&d[i+1]===0))i+=2;i+=2}
 else{while(i<d.length&&d[i]!==0)i++;i++}
 const img=d.subarray(i);if(img.length<100)return null;
 let type=mime.toLowerCase();
 if(img[0]===0xFF&&img[1]===0xD8)type="image/jpeg";
 else if(img[0]===0x89&&img[1]===0x50)type="image/png";
 else if(!type.startsWith("image/"))return null;
 return new Blob([img],{type});
}
async function thumb(blob){
 try{
  const bm=await createImageBitmap(blob),k=Math.min(1,320/Math.max(bm.width,bm.height));
  const c=document.createElement("canvas");c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));
  c.getContext("2d").drawImage(bm,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(r,"image/jpeg",.85));
 }catch(e){return null}
}
const ID3G="Blues,Classic Rock,Country,Dance,Disco,Funk,Grunge,Hip-Hop,Jazz,Metal,New Age,Oldies,Other,Pop,R&B,Rap,Reggae,Rock,Techno,Industrial,Alternative,Ska,Death Metal,Pranks,Soundtrack,Euro-Techno,Ambient,Trip-Hop,Vocal,Jazz+Funk,Fusion,Trance,Classical,Instrumental,Acid,House,Game,Sound Clip,Gospel,Noise,AlternRock,Bass,Soul,Punk,Space,Meditative,Instrumental Pop,Instrumental Rock,Ethnic,Gothic,Darkwave,Techno-Industrial,Electronic,Pop-Folk,Eurodance,Dream,Southern Rock,Comedy,Cult,Gangsta,Top 40,Christian Rap,Pop/Funk,Jungle,Native American,Cabaret,New Wave,Psychadelic,Rave,Showtunes,Trailer,Lo-Fi,Tribal,Acid Punk,Acid Jazz,Polka,Retro,Musical,Rock & Roll,Hard Rock".split(",");
function cleanGenre(g){
 g=String(g||"").replace(/\0/g,"").trim();
 const m=g.match(/^\((\d{1,3})\)\s*(.*)$/)||g.match(/^(\d{1,3})$/);
 if(m){const n=+m[1],rest=(m[2]||"").trim();return(rest||ID3G[n]||"").slice(0,40)}
 return g.slice(0,40);
}
async function readTags(file){
 const out={g:1};
 try{
  const h=new Uint8Array(await file.slice(0,10).arrayBuffer());
  if(h[0]!==0x49||h[1]!==0x44||h[2]!==0x33||h[3]<3)return out;
  const ver=h[3],size=((h[6]&127)<<21)|((h[7]&127)<<14)|((h[8]&127)<<7)|(h[9]&127);
  if(size<=0||size>8e6)return out;
  const b=new Uint8Array(await file.slice(10,10+size).arrayBuffer()),dv=new DataView(b.buffer);
  let p=0;
  if(h[5]&0x40)p=ver===4?(((b[0]&127)<<21)|((b[1]&127)<<14)|((b[2]&127)<<7)|(b[3]&127)):dv.getUint32(0)+4;
  while(p+10<=b.length){
   const id=String.fromCharCode(b[p],b[p+1],b[p+2],b[p+3]);
   if(!/^[A-Z0-9]{4}$/.test(id))break;
   const fs=ver===4?(((b[p+4]&127)<<21)|((b[p+5]&127)<<14)|((b[p+6]&127)<<7)|(b[p+7]&127)):dv.getUint32(p+4);
   const d=b.subarray(p+10,p+10+fs);p+=10+fs;
   if(!fs)continue;
   if(id==="TIT2")out.title=decodeText(d);
   else if(id==="TPE1")out.artist=decodeText(d);
   else if(id==="TALB")out.album=decodeText(d);
   else if(id==="TCON")out.genre=cleanGenre(decodeText(d));
   else if(id==="APIC"&&!out.cover){const bl=parseApic(d);if(bl)out.cover=await thumb(bl)}
  }
 }catch(e){}
 if(!out.cover)delete out.cover;
 return out;
}
function applyMeta(s,r){
 s.title=r.title||"";s.artist=r.artist||"";s.album=r.album||"";s.lrc=r.lrc||"";s.genre=r.genre||"";s.g=r.g||0;
 if(r.cover&&!s.coverUrl)s.coverUrl=URL.createObjectURL(r.cover);
 return s;
}
const artIO="IntersectionObserver" in window?new IntersectionObserver(es=>es.forEach(e=>{
 if(!e.isIntersecting)return;
 const el=e.target;artIO.unobserve(el);const u=el.dataset.art;if(u){delete el.dataset.art;setArt(el,u)}
}),{rootMargin:"300px"}):null;
function lazyArt(el,url){if(!url)return;if(!artIO){setArt(el,url);return}el.dataset.art=url;artIO.observe(el)}
const mkSong=(r,key)=>{
 const s=applyMeta({name:r.name,blob:r.blob,key},r);
 Object.defineProperty(s,"url",{get(){return this._u||(this._u=URL.createObjectURL(this.blob))},configurable:true});
 return s;
};
function releaseUrls(){
 const live=new Set([audioA.src,audioB.src]);
 songs.forEach(s=>{if(s._u&&!live.has(s._u)){URL.revokeObjectURL(s._u);s._u=null}});
}
function setArt(el,url){
 if(!el)return;
 if(url){el.style.backgroundImage='url("'+url+'")';el.classList.add("hasart")}
 else{el.style.backgroundImage="";el.classList.remove("hasart")}
 const fp=document.getElementById("fullPlayer");
 if(fp&&el.classList.contains("big-cover")){
  fp.style.setProperty("--cover",url?'url("'+url+'")':"none");
  if(url)coverHue(url).then(h=>{if(h!=null)fp.style.setProperty("--ph",h)});else fp.style.removeProperty("--ph");
 }
}
function coverHue(url){return new Promise(res=>{
 if(!url)return res(null);
 const im=new Image();
 im.onload=()=>{try{
  const c=document.createElement("canvas");c.width=c.height=24;
  const x=c.getContext("2d");x.drawImage(im,0,0,24,24);
  const d=x.getImageData(0,0,24,24).data,bins=new Array(36).fill(0);
  for(let i=0;i<d.length;i+=4){
   const r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),df=mx-mn;
   if(mx<.2||df/mx<.25)continue;
   let hu=mx===r?((g-b)/df)%6:mx===g?(b-r)/df+2:(r-g)/df+4;
   hu=(hu*60+360)%360;bins[Math.floor(hu/10)%36]+=(df/mx)*mx;
  }
  let bi=0;bins.forEach((v,i)=>{if(v>bins[bi])bi=i});
  res(bins[bi]>0?bi*10+5:null);
 }catch(e){res(null)}};
 im.onerror=()=>res(null);im.src=url;
})}

/* ---- themes ---- */
const THEMES={purple:{hs:0},blue:{hs:-55},ocean:{hs:-80},green:{hs:-125},sunset:{hs:120},rose:{hs:65},amoled:{hs:0,bm:0,lm:0},midnight:{hs:-40,bm:1.1,lm:.5},aurora:{hs:-135,bm:.6,lm:.45},custom:{hs:0,bm:0,lm:0},auto:{hs:0}};
const THEME_ITEMS=[["amoled","🖤 AMOLED Black"],["blue","💙 Neon Blue"],["purple","👑 Royal Purple"],["aurora","🌌 Aurora"],["midnight","🌃 Midnight"],["custom","🎨 Custom accent"],["ocean","🩵 Ocean"],["green","💚 Green"],["sunset","🧡 Sunset"],["rose","❤️ Rose"],["auto","🖼️ Cover art"]];
function pickTheme(v){
 theme=v;jset("a_theme",v);
 if(v==="auto"&&index>=0&&songs[index])coverHue(songs[index].coverUrl).then(hu=>{coverH=hu;applyTheme()});
 else{coverH=null;applyTheme()}
}
function applyTheme(){
 let t=THEMES[theme]||THEMES.purple;const r=document.documentElement.style;
 if(theme==="custom")t={hs:(Number(jget("v3_accent",268))||268)-268,bm:0,lm:0};
 document.documentElement.dataset.theme=theme;
 let hs=t.hs;if(theme==="auto"&&coverH!=null)hs=coverH-270;
 r.setProperty("--hs",hs);r.setProperty("--bm",t.bm??1);r.setProperty("--lm",t.lm??1);
 const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=theme==="amoled"?"#000000":"#090710";
}

/* ---- sorting ---- */
function sortList(list){
 if(sortMode==="az")list.sort((a,b)=>dn(songs[a]).localeCompare(dn(songs[b])));
 else if(sortMode==="new")list.reverse();
 else if(sortMode==="played")list.sort((a,b)=>(plays[songs[b].key]||0)-(plays[songs[a].key]||0));
}

/* ---- master volume (user volume x duck x sleep fade) ---- */
let userVol=jget("v2_vol",1),duckF=1,sleepF=1,masterG=null;
function applyVol(){
 const v=Math.max(0,Math.min(1,userVol*duckF*sleepF));
 if(masterG)masterG.gain.value=v;else{audioA.volume=v;audioB.volume=v}
 audioO.volume=v;
 try{ytPlayer&&ytPlayer.setVolume&&ytPlayer.setVolume(Math.round(v*100))}catch(e){}
 document.querySelectorAll(".vol-range").forEach(r=>{r.value=Math.round(userVol*100)});
}
function setMasterVolume(v){userVol=Math.max(0,Math.min(1,v));jset("v2_vol",userVol);applyVol()}
function duckVolume(on){duckF=on?.3:1;applyVol()}
function setSleepFade(f){sleepF=f;applyVol()}

/* ---- crossfade + gapless (two audio players overlap) ---- */
let fadeTimer=null,fadeOld=null;
function setVol(el,v){
 if(gains.length){const g=gains[el===audioA?0:1].gain;try{g.cancelScheduledValues(eqContext.currentTime)}catch(e){}g.value=v}
 else el.volume=v;
}
function rampVol(el,from,to,sec){
 const g=gains[el===audioA?0:1].gain,t=eqContext.currentTime;
 g.cancelScheduledValues(t);g.setValueAtTime(from,t);g.linearRampToValueAtTime(to,t+sec);
}
function stopFade(){
 if(fadeTimer){clearInterval(fadeTimer);fadeTimer=null}
 if(fadeOld){fadeOld.pause();fadeOld=null}
 setVol(audioA,1);setVol(audioB,1);
}
function checkCrossfade(){
 if(isOnline()||fadeTimer||repeat||songs.length<2||audio.paused||!audio.duration)return;
 const left=audio.duration-audio.currentTime;
 if(cfSec){
  if(audio.duration<cfSec*2+2||left>cfSec||left<=.2)return;
  startCrossfade(cfSec);return;
 }
 if(!gaplessOn)return;
 if(left<20&&left>1.2&&typeof peekNext==="function"){
  const nx=peekNext(),other=audio===audioA?audioB:audioA,u=songs[nx]&&songs[nx].url;
  if(u&&other.src!==u){other.src=u;other.preload="auto";other.load()}
 }
 if(left<=1.2&&!gapT){
  gapT=setTimeout(()=>{gapT=0;
   if(!audio.paused&&!fadeTimer&&!isOnline()&&audio.duration&&audio.duration-audio.currentTime<1.6)startCrossfade(.04);
  },Math.max(0,(left-.06)*1000/(audio.playbackRate||1)));
 }
}
function startCrossfade(sec){
 setupEQ();
 const old=audio,neu=old===audioA?audioB:audioA;
 index=consumeNext();
 const u=songs[index].url;if(neu.src!==u)neu.src=u;
 setVol(neu,0);
 audio=neu;nowPlaying();neu.play().catch(()=>{});
 fadeOld=old;
 if(gains.length&&eqContext){
  rampVol(old,1,0,sec);rampVol(neu,0,1,sec);
  fadeTimer=setInterval(()=>{if(old.paused||(audio===neu&&neu.currentTime>sec+.6)){clearInterval(fadeTimer);fadeTimer=null}},500);
  setTimeout(()=>{if(fadeOld===old){old.pause();fadeOld=null;setVol(old,1)}},sec*1000+150);
  return;
 }
 const t0=performance.now(),ms=sec*1000;
 fadeTimer=setInterval(()=>{
  const p=Math.min(1,(performance.now()-t0)/ms);
  setVol(old,1-p);setVol(neu,p);
  if(p>=1){clearInterval(fadeTimer);fadeTimer=null;old.pause();fadeOld=null;setVol(old,1)}
 },80);
}

/* ---- now playing ---- */
function nowPlaying(){
 const s=songs[index];
 document.getElementById("songName").textContent=dn(s);
 document.getElementById("artist").textContent=s.artist||"Playing from your phone";
 document.getElementById("fullSongName").textContent=dn(s);
 document.getElementById("fullArtist").textContent=[s.artist,s.album].filter(Boolean).join(" • ")||"Playing from your phone";
 document.getElementById("likeBtn").textContent=liked.has(index)?"♥":"♡";
 setArt(document.querySelector(".player-art"),s.coverUrl);
 setArt(document.querySelector(".big-cover"),s.coverUrl);
 recent=[index,...recent.filter(x=>x!==index)].slice(0,20);
 plays[s.key]=(plays[s.key]||0)+1;jset("a_plays",plays);
 saveState();setLyrics(s);
 if(typeof logPlay==="function")logPlay({k:s.key,title:dn(s),artist:s.artist||"",src:"local"});
 setTimeout(releaseUrls,2500);
 if("mediaSession" in navigator){
  navigator.mediaSession.metadata=new MediaMetadata({title:dn(s),artist:s.artist||"VIBEX",album:s.album||"",
   artwork:[{src:s.coverUrl||"/assets/icon-512.png",sizes:"512x512",type:s.coverUrl?"image/jpeg":"image/png"}]});
 }
 if(theme==="auto")coverHue(s.coverUrl).then(hu=>{coverH=hu;applyTheme()});
 render();
}
function loadSong(i){
 if(!songs.length)return;
 stopFade();clearTimeout(gapT);gapT=0;resSeq++;
 if(isOnline()){stopOnline();audio=audioA}
 index=(i+songs.length)%songs.length;
 if(typeof VQ!=="undefined"){VQ.pending=null;VQ.pendingQ=false}
 const other=audio===audioA?audioB:audioA;
 if(other.paused&&other.getAttribute("src")){other.removeAttribute("src");other.load()}
 if(cfSec>0||gaplessOn||eqVals.some(v=>v!==0))setupEQ();
 audio.src=songs[index].url;
 nowPlaying();
 audio.play().catch(()=>playBtn.textContent="▶");
}

/* ---- lyrics (.lrc synced or plain text) ---- */
let lrcLines=[],lyrK=-2,lyrOff=0;
function setLyrics(s){
 const el=document.getElementById("lyrics");lrcLines=[];lyrK=-2;lyrOff=0;el.classList.remove("plain");el.scrollTop=0;
 if(!s||!s.lrc){el.innerHTML='<p class="lyr-empty">No lyrics yet — tap “Find online” or add a .lrc file.</p>';return}
 const plain=[];
 s.lrc.split(/\r?\n/).forEach(line=>{
  const ts=[...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],text=line.replace(/\[[^\]]*\]/g,"").trim();
  if(ts.length)ts.forEach(m=>lrcLines.push({t:Number(m[1])*60+Number(m[2]),s:text}));
  else if(text&&!/^\s*\[/.test(line))plain.push(text);
 });
 lrcLines.sort((a,b)=>a.t-b.t);
 if(!lrcLines.length){el.classList.add("plain");el.textContent=plain.join("\n")||"No lyrics found in this file.";return}
 const fr=document.createDocumentFragment();
 lrcLines.forEach((l,j)=>{const p=document.createElement("p");p.dataset.j=j;p.textContent=l.s||"♪";fr.append(p)});
 el.innerHTML="";el.append(fr);syncLyrics();
}
function syncLyrics(){
 if(!lrcLines.length||!fullPlayer.classList.contains("show"))return;
 const t=audio.currentTime+.2+lyrOff;let k=-1;
 for(let j=0;j<lrcLines.length;j++){if(lrcLines[j].t<=t)k=j;else break}
 if(k===lyrK)return;lyrK=k;
 const el=document.getElementById("lyrics"),old=el.querySelector(".cur");
 if(old)old.classList.remove("cur");
 const p=k>=0?el.children[k]:null;if(!p)return;
 p.classList.add("cur");
 el.scrollTo({top:p.offsetTop-el.clientHeight/2+p.clientHeight/2,behavior:lowFx?"auto":"smooth"});
}
document.getElementById("lyrics").addEventListener("click",e=>{
 const p=e.target.closest("p[data-j]");if(!p||!audio.duration)return;
 audio.currentTime=lrcLines[+p.dataset.j].t-lyrOff;
});

/* ---- share / backup ---- */
shareBtn.onclick=async()=>{
 const l=[...plist].filter(i=>songs[i]).map(i=>songs[i]);
 if(!l.length)return toast("Your playlist is empty");
 const text="🎧 My VIBEX playlist\n\n"+l.map((s,n)=>(n+1)+". "+dn(s)+(s.artist?" – "+s.artist:"")).join("\n");
 try{if(navigator.share){await navigator.share({title:"My playlist",text});return}}catch(e){if(e&&e.name==="AbortError")return}
 try{await navigator.clipboard.writeText(text);toast("Playlist copied")}catch(e){toast("Could not share")}
};
function exportBackup(){
 const nm=i=>songs[i]&&songs[i].name;
 const data={app:"vibex",v:3,liked:[...liked].map(nm).filter(Boolean),playlist:[...plist].map(nm).filter(Boolean),
  plays:Object.fromEntries(songs.filter(s=>plays[s.key]).map(s=>[s.name,plays[s.key]])),
  theme,crossfade:cfSec,eq:eqVals,eqPreset,sort:sortMode,
  v2:Object.fromEntries(["v2_hist","v2_favalb","v2_aipl","v2_ptheme","v2_consent","v2_gapless","v2_lowfx","v2_lyrsz","v2_qhist","v2_eqcustom","v2_vol","v2_sleepfade","v3_playlists","v3_profile","v3_accent","v3_radiofav","v3_tm","v3_histoff","v3_rooms"].map(k=>[k,jget(k,null)]).filter(x=>x[1]!==null))};
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:"application/json"}));
 a.download="vibex-backup.json";document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast("Backup saved to Downloads");
}
async function importBackup(file){
 try{
  const d=JSON.parse(await file.text());if(d.app!=="aastik"&&d.app!=="vibex")throw 0;
  const ix=n=>songs.findIndex(s=>s.name===n);
  liked=new Set((d.liked||[]).map(ix).filter(i=>i>=0));plist=new Set((d.playlist||[]).map(ix).filter(i=>i>=0));
  Object.entries(d.plays||{}).forEach(([n,c])=>{const i=ix(n);if(i>=0)plays[songs[i].key]=Number(c)||0});
  if(THEMES[d.theme])theme=d.theme;
  if(d.v2&&d.v2.v3_accent!=null)jset("v3_accent",d.v2.v3_accent);
  if([0,3,6,10].includes(d.crossfade))cfSec=d.crossfade;
  if(["added","az","new","played"].includes(d.sort))sortMode=d.sort;
  if(Array.isArray(d.eq)&&d.eq.length===10)eqVals=d.eq.map(Number);
  eqPreset=d.eqPreset||"";
  if(d.v2&&typeof d.v2==="object")Object.entries(d.v2).forEach(([k,v])=>{if(/^v[23]_[a-z]+$/.test(k))jset(k,v)});
  jset("a_plays",plays);jset("a_theme",theme);jset("a_cf",cfSec);jset("a_sort",sortMode);jset("a_eq",eqVals);jset("a_eqp",eqPreset);
  saveState();applyTheme();sortSel.value=sortMode;buildSettings();
  if(eqContext)eqFilters.forEach((f,i)=>f.gain.value=eqVals[i]);
  syncEQUI();render();toast("Backup restored");
  if(d.v2&&typeof vxReloadV2==="function")vxReloadV2();
 }catch(e){toast("This is not a valid backup file")}
}

function time(t){
 if(t===Infinity)return "LIVE";
 if(!isFinite(t))return "0:00";
 return Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
}

function render(){
 if(artIO)artIO.disconnect();
 playlist.innerHTML="";
 const sm=document.getElementById("searchMode"),sb=document.getElementById("searchBox");
 sm.style.display=currentView==="search"?"flex":"none";
 sm.querySelectorAll("[data-m]").forEach(b=>b.classList.toggle("on",b.dataset.m===searchMode));
 {const t1=document.getElementById("searchType"),t2=document.getElementById("olFilter");
  if(t1)t1.style.display=(currentView==="search"&&searchMode==="local")?"flex":"none";
  if(t2)t2.style.display=(currentView==="search"&&searchMode==="online")?"flex":"none";}
 sb.placeholder=(currentView==="search"&&searchMode==="online")?"Search any song or artist online…":"Search your songs...";
 if(currentView==="search"&&searchMode==="online"){renderOnline();return}
 let list=songs.map((s,i)=>i);

 if(currentView==="liked")list=list.filter(i=>liked.has(i));
 if(currentView==="recent")list=recent.filter(i=>songs[i]);
 if(currentView==="playlist")list=list.filter(i=>plist.has(i));
 if(currentView==="search"){
  const q=document.getElementById("searchBox").value.toLowerCase();
  list=list.filter(i=>(dn(songs[i])+" "+(songs[i].artist||"")+" "+(songs[i].album||"")+" "+songs[i].name).toLowerCase().includes(q));
 }

 if(currentView==="most")list=list.filter(i=>(plays[songs[i].key]||0)>0).sort((a,b)=>plays[songs[b].key]-plays[songs[a].key]);
 else if(currentView!=="recent")sortList(list);
 shareBtn.style.display=currentView==="playlist"?"":"none";
 sortSel.style.display=(currentView==="most"||currentView==="recent")?"none":"";

 document.getElementById("sectionTitle").textContent={
  home:"🔥 Your Music",
  liked:"♥ Liked Songs",
  playlist:"☷ My Playlist",
  recent:"◷ Recently Played",
  most:"🔥 Most Played",
  search:"⌕ Search Results"
 }[currentView];

 if(currentView==="search"&&searchType!=="songs"&&typeof renderGroups==="function"){renderGroups(document.getElementById("searchBox").value.toLowerCase());return}
 if(!list.length){
  playlist.innerHTML='<div class="empty">'+({most:"Play some songs and your favourites will show up here 🔥",liked:"Tap ♡ on a song to save it here ♥",playlist:"Tap ＋ on a song to add it to your playlist ☷",recent:"Songs you play will show up here ◷",search:"No songs match your search ⌕"}[currentView]||"No songs here yet. Add music from your phone 🎵")+'</div>';
  return;
 }

 list.forEach(i=>{
  const s=songs[i];
  const item=document.createElement("div");
  item.className="track"+(i===index?" active":"");

  const icon=document.createElement("div");
  icon.className="track-icon";
  icon.textContent="♫";
  lazyArt(icon,s.coverUrl);

  const info=document.createElement("div");
  info.className="track-info";
  const name=document.createElement("strong");
  name.textContent=dn(s);
  const small=document.createElement("small");
  small.textContent=i===index?"Now Playing":(s.artist||"Your Music");
  info.append(name,small);

  const like=document.createElement("button");
  like.textContent=liked.has(i)?"♥":"♡";
  like.onclick=()=>{
   liked.has(i)?liked.delete(i):liked.add(i);
   saveState();render();
   document.getElementById("likeBtn").textContent=liked.has(index)?"♥":"♡";
  };

  const play=document.createElement("button");
  play.textContent="▶";
  play.onclick=()=>loadSong(i);

  const more=document.createElement("button");
  more.textContent="⋯";more.title="More";more.setAttribute("aria-label","More options");
  more.onclick=()=>openTrackMenu(i);
  info.onclick=()=>loadSong(i);

  item.append(icon,info,like,play,more);
  playlist.appendChild(item);
 });
}

fileInput.addEventListener("change",async e=>{
 const files=Array.from(e.target.files);
 await restored;
 for(const file of files){
  const name=file.name.replace(/\.[^/.]+$/,"");
  const rec={name,blob:file,...(await readTags(file)),meta:1};
  const key=await dbRun("readwrite",s=>s.add(rec));
  songs.push(mkSong(rec,key));
 }
 if(files.length){
  currentView="home";
  loadSong(songs.length-files.length);
 }
 fileInput.value="";
});

document.getElementById("addButton").onclick=()=>fileInput.click();

playBtn.onclick=()=>{
 if(index<0&&!isOnline()){
  fileInput.click();
  return;
 }
 if(audio.paused)audio.play();
 else audio.pause();
};

document.getElementById("next").onclick=()=>{
 if(isOnline()){playOnline(shuffle?Math.floor(Math.random()*onlineList.length):onlineIdx+1);return}
 if(!songs.length)return;
 loadSong(consumeNext());
};
document.getElementById("prev").onclick=()=>{
 if(isOnline()){if(audio.currentTime>3)audio.currentTime=0;else playOnline(onlineIdx-1);return}
 if(!songs.length)return;
 if(audio.currentTime>3)audio.currentTime=0;
 else loadSong(index-1);
};

document.getElementById("shuffle").onclick=e=>{
 shuffle=!shuffle;
 e.currentTarget.style.color=shuffle?"var(--light)":"#ddd";
};
document.getElementById("repeat").onclick=e=>{
 repeat=!repeat;
 e.currentTarget.style.color=repeat?"var(--light)":"#ddd";
};

document.getElementById("likeBtn").onclick=()=>{
 if(index<0){if(isOnline())toast("Likes work for songs on your phone");return}
 liked.has(index)?liked.delete(index):liked.add(index);
 saveState();
 document.getElementById("likeBtn").textContent=liked.has(index)?"♥":"♡";
 render();
};

onAudio("play",()=>{playBtn.textContent="Ⅱ";if(eqContext&&eqContext.state==="suspended")eqContext.resume()});
onAudio("pause",()=>playBtn.textContent="▶");

onAudio("timeupdate",()=>{
 if(audio.duration&&isFinite(audio.duration)){
  seek.value=audio.currentTime/audio.duration*100;
  document.getElementById("current").textContent=time(audio.currentTime);
  document.getElementById("duration").textContent=time(audio.duration);
 }
});
seek.oninput=()=>{
 if(audio.duration&&isFinite(audio.duration))audio.currentTime=seek.value/100*audio.duration;
};

onAudio("ended",()=>{
 if(isOnline()&&!repeat){const cur=onlineList[onlineIdx];if(cur&&cur.src==="radio"&&typeof radioRetry==="function"&&radioRetry())return;playOnline(shuffle?Math.floor(Math.random()*onlineList.length):onlineIdx+1);return}
 if(repeat){audio.currentTime=0;audio.play()}
 else if(songs.length)loadSong(consumeNext());
});

document.querySelectorAll("[data-view]").forEach(btn=>{
 btn.onclick=()=>{
  currentView=btn.dataset.view;
  document.querySelectorAll(".nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===currentView));
  document.getElementById("suggestions").style.display=currentView==="home"?"block":"none";
  document.getElementById("vibeSection").style.display=currentView==="home"?"block":"none";
  document.getElementById("hero").style.display=currentView==="home"?"flex":"none";
  render();
  document.getElementById("musicSection").scrollIntoView({behavior:"smooth"});
 };
});

document.getElementById("searchBox").addEventListener("input",()=>{
 currentView="search";
 if(searchMode==="online"){
  ol.q=document.getElementById("searchBox").value.trim();ol.status="loading";
  clearTimeout(olTimer);olTimer=setTimeout(runOnline,450);
 }
 render();
});

/* ================= v4: online music =================
   Full songs: Audius (free, independent artists)   30-second previews: Apple iTunes Search
   Optional: paste a free Audius API key below if Audius ever asks for one. */
const AUDIUS_BASES=["https://api.audius.co/v1","https://discoveryprovider.audius.co/v1"],APP_NAME="VIBEX",AUDIUS_API_KEY="";
let audiusBase=AUDIUS_BASES[0],searchMode="local",onlineList=[],onlineIdx=-1,olNow="",olTimer=0,olSeq=0,olFails=0;
let ol={q:"",status:"idle",err:"",groups:[]};
document.getElementById("searchMode").onclick=e=>{const b=e.target.closest("[data-m]");if(!b)return;searchMode=b.dataset.m;render()};
document.getElementById("openOnline").onclick=()=>{searchMode="online";document.querySelector('.nav [data-view="search"]').click()};

async function audiusGet(path){
 let last;
 for(const base of [audiusBase,...AUDIUS_BASES.filter(b=>b!==audiusBase)]){
  try{
   const r=await fetch(base+path+(path.includes("?")?"&":"?")+"app_name="+APP_NAME,{headers:AUDIUS_API_KEY?{Authorization:"Bearer "+AUDIUS_API_KEY}:undefined});
   if(!r.ok){last=new Error("Audius returned HTTP "+r.status);continue}
   audiusBase=base;return (await r.json()).data||[];
  }catch(e){last=e}
 }
 throw last||new Error("Audius could not be reached");
}
const aTrack=t=>({src:"audius",id:"a"+t.id,aid:t.id,title:t.title,artist:(t.user&&t.user.name)||"Unknown artist",art:(t.artwork&&(t.artwork["480x480"]||t.artwork["150x150"]))||""});
async function itunes(q){
 const r=await fetch("https://itunes.apple.com/search?media=music&entity=song&limit=20&term="+encodeURIComponent(q));
 if(!r.ok)throw new Error("Apple returned HTTP "+r.status);
 return ((await r.json()).results||[]).filter(x=>x.previewUrl).map(x=>({src:"apple",id:"i"+x.trackId,title:x.trackName,artist:x.artistName,art:(x.artworkUrl100||"").replace("100x100","300x300"),url:x.previewUrl}));
}
/* YouTube (official embedded player + Data API search) */
const YT_API_KEY="";
const ytKey=()=>{try{return localStorage.getItem("a_ytkey")||YT_API_KEY}catch(e){return YT_API_KEY}};
const decHtml=s=>{const t=document.createElement("textarea");t.innerHTML=s;return t.value};
async function ytSearch(q){
 let d=null;
 try{
  const r=await fetch("/.netlify/functions/yt-search?q="+encodeURIComponent(q||""));
  if(r.ok)d=await r.json();
  else if(r.status!==404&&r.status!==501)throw new Error((await r.json().catch(()=>({}))).error||"YouTube proxy HTTP "+r.status);
 }catch(e){if(e&&e.message&&!/fetch|Failed|Network/i.test(e.message))throw e}
 if(!d){
  const key=ytKey();if(!key)throw new Error("NO_KEY");
  const base="https://www.googleapis.com/youtube/v3/";
  const url=q?base+"search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&videoSyndicated=true&maxResults=20&q="+encodeURIComponent(q)+"&key="+encodeURIComponent(key)
   :base+"videos?part=snippet&chart=mostPopular&videoCategoryId=10&regionCode=IN&maxResults=20&key="+encodeURIComponent(key);
  const r=await fetch(url);d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error((d.error&&d.error.message)||"YouTube returned HTTP "+r.status);
 }
 return (d.items||[]).map(x=>{const vid=(x.id&&x.id.videoId)||x.id,s=x.snippet||{},th=s.thumbnails||{};
  return{src:"youtube",id:"y"+vid,vid,title:decHtml(s.title||""),artist:decHtml((s.channelTitle||"").replace(/ - Topic$/,"")),art:(th.medium||th.default||{}).url||""}});
}
let ytApi=null,ytPlayer=null;
function loadYTApi(){
 if(ytApi)return ytApi;
 ytApi=new Promise((res,rej)=>{
  if(window.YT&&window.YT.Player)return res();
  window.onYouTubeIframeAPIReady=res;
  const s=document.createElement("script");s.src="https://www.youtube.com/iframe_api";
  s.onerror=()=>{ytApi=null;rej(new Error("YouTube blocked"))};document.head.append(s);
 });
 return ytApi;
}
function ytState(e){
 const st=e.data;
 if(st===1){audioY._paused=false;clearInterval(audioY._t);audioY._t=setInterval(()=>audioY.emit("timeupdate"),500);audioY.emit("play");olFails=0}
 else if(st===2){audioY._paused=true;clearInterval(audioY._t);audioY.emit("pause")}
 else if(st===0){audioY._paused=true;clearInterval(audioY._t);audioY.emit("ended")}
}
function ytErr(){
 if(audio!==audioY)return;
 olFails++;
 if(olFails<=3){toast("This video can't be played here, skipping…",true);setTimeout(()=>{if(audio===audioY)playOnline(onlineIdx+1)},900)}
 else toast("Songs can't be played right now. Check your internet.",true);
}
async function startYT(vid){
 document.getElementById("ytBox").classList.add("show");
 try{await loadYTApi()}catch(e){toast("YouTube player could not load",true);return}
 if(audio!==audioY)return;
 if(ytPlayer){audioY.p=ytPlayer;ytPlayer.loadVideoById(vid);applyVol();return}
 ytPlayer=new YT.Player("ytPlayer",{width:"100%",height:"100%",videoId:vid,
  playerVars:{autoplay:1,playsinline:1,rel:0,origin:location.origin},
  events:{onReady:e=>{audioY.p=e.target;applyVol();try{e.target.playVideo()}catch(x){}},onStateChange:ytState,onError:ytErr}});
}
document.getElementById("ytClose").onclick=()=>{audioY.stop();audioY.emit("pause")};

async function runOnline(){
 const q=ol.q,seq=++olSeq;
 ol.status="loading";if(currentView==="search"&&searchMode==="online")renderOnline();
 if(!navigator.onLine){ol.status="err";ol.err="You are offline. Songs saved on your phone still play without internet.";renderOnline();return}
 const [yt,au,ap]=await Promise.allSettled([
  ytSearch(q),
  q?audiusGet("/tracks/search?limit=25&query="+encodeURIComponent(q)):audiusGet("/tracks/trending?limit=25"),
  q?itunes(q):Promise.reject(new Error("SKIP"))
 ]);
 if(seq!==olSeq)return;
 const groups=[];
 if(yt.status==="fulfilled"&&yt.value.length)groups.push({title:q?"Full songs · YouTube":"New & popular · YouTube",tag:"Full song",list:yt.value});
 if(au.status==="fulfilled"){const l=au.value.filter(t=>t.is_streamable!==false).map(aTrack);if(l.length)groups.push({title:q?"Full songs · Audius":"Trending on Audius",tag:"Full song",list:l})}
 if(ap.status==="fulfilled"&&ap.value.length)groups.push({title:"30-second previews · Apple",tag:"30s preview",list:ap.value});
 const ytNoKey=yt.status==="rejected"&&yt.reason&&yt.reason.message==="NO_KEY";
 ol.groups=groups;ol.noKey=ytNoKey;
 ol.ytErr=yt.status==="rejected"&&yt.reason&&yt.reason.message!=="NO_KEY"?yt.reason.message:"";
 const tried=[!ytNoKey&&yt,au,q&&ap].filter(Boolean);
 if(groups.length)ol.status="ok";
 else if(tried.every(r=>r.status==="rejected")){ol.status="err";ol.err="Could not reach the music services. Check your internet and try again."}
 else ol.status="empty";
 if(currentView==="search"&&searchMode==="online")renderOnline();
}
function olNotes(){
 if(ol.noKey){const d=document.createElement("div");d.className="olnote";d.append("🔑 For new full songs, add a free YouTube key. ");const b=document.createElement("button");b.className="chip";b.textContent="Add key";b.onclick=()=>openSettings();d.append(b);playlist.append(d)}
 if(ol.ytErr){const d=document.createElement("div");d.className="olnote";d.textContent="YouTube: "+ol.ytErr;playlist.append(d)}
}
function renderOnline(){
 if(artIO)artIO.disconnect();
 document.getElementById("sectionTitle").textContent="🌐 Online Music";
 sortSel.style.display="none";shareBtn.style.display="none";
 playlist.innerHTML="";
 if(ol.status==="idle"){runOnline();return}
 if(ol.status==="loading"){playlist.innerHTML='<div class="skel-list">'+'<div class="skel"><i></i><div><b></b><b></b></div></div>'.repeat(7)+'</div>';return}
 if(ol.status==="err"){
  playlist.innerHTML='<div class="empty"></div>';const d=playlist.firstChild;d.textContent=ol.err+" ";
  const b=document.createElement("button");b.className="chip";b.textContent="↻ Try again";b.onclick=runOnline;d.append(document.createElement("br"),b);return;
 }
 if(ol.status==="empty"){olNotes();const d=document.createElement("div");d.className="empty";d.textContent="No songs found for “"+ol.q+"”. Try another song or artist name.";playlist.append(d);return}
 olNotes();
 ol.groups.forEach(g=>{
  if(olFilter!=="all"&&!g.title.includes(olFilter))return;
  const hd=document.createElement("div");hd.className="olh";hd.textContent=g.title;playlist.append(hd);
  g.list.forEach((t,n)=>{
   const item=document.createElement("div");item.className="track"+(t.id===olNow?" active":"");
   const icon=document.createElement("div");icon.className="track-icon";icon.textContent="♫";lazyArt(icon,t.art);
   const info=document.createElement("div");info.className="track-info";
   const nm=document.createElement("strong");nm.textContent=t.title;
   const sm=document.createElement("small");sm.textContent=t.id===olNow?"Now Playing":t.artist+" · "+g.tag;
   info.append(nm,sm);
   const play=document.createElement("button");play.textContent="▶";
   const go=()=>{onlineList=g.list;playOnline(n)};
   play.onclick=go;info.onclick=go;
   const add=document.createElement("button");add.textContent="＋";add.title="Add to playlist";add.setAttribute("aria-label","Add to playlist");
   add.onclick=()=>{if(typeof openPlaylistPicker==="function")openPlaylistPicker(plTrackFromOnline(t))};
   item.append(icon,info,add,play);playlist.append(item);
  });
 });
 const note=document.createElement("p");note.className="olnote";
 note.textContent="YouTube songs play in a small YouTube player (it stops when the screen locks). Audius has independent artists. Apple previews last 30 seconds.";
 playlist.append(note);
}
function setNowInfo(t,by){
 document.getElementById("songName").textContent=t.title;
 document.getElementById("artist").textContent=by;
 document.getElementById("fullSongName").textContent=t.title;
 document.getElementById("fullArtist").textContent=by;
 document.getElementById("likeBtn").textContent="♡";
 setArt(document.querySelector(".player-art"),t.art);setArt(document.querySelector(".big-cover"),t.art);
 setLyrics(null);
 if("mediaSession" in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,artwork:t.art?[{src:t.art,sizes:"512x512"}]:[]});
}
function playOnline(i){
 if(!onlineList.length)return;
 stopFade();clearTimeout(gapT);gapT=0;
 onlineIdx=(i+onlineList.length)%onlineList.length;
 const t=onlineList[onlineIdx];
 audioA.pause();audioB.pause();
 index=-1;olNow=t.id;
 if(t.src==="resolve"&&typeof resolveTrack==="function"){
  const seq=++resSeq;stopOnline();audio=audioO;
  setNowInfo(t,t.artist+" · finding full song…");
  if(currentView==="search"&&searchMode==="online")renderOnline();
  resolveTrack(t).then(r=>{
   if(seq!==resSeq)return;
   if(!r){
    if(++olFails>3){toast("Songs can't be played right now.");return}
    toast("Couldn't play “"+t.title+"”, skipping…");setTimeout(()=>{if(seq===resSeq)playOnline(onlineIdx+1)},700);return;
   }
   onlineList[onlineIdx]=Object.assign({},r,{id:t.id});playOnline(onlineIdx);
  });
  return;
 }
 resSeq++;
 if(t.src==="youtube"){audioO.pause();audioO.removeAttribute("src");audio=audioY;startYT(t.vid)}
 else{audioY.stop();audio=audioO;audioO.src=t.url||(audiusBase+"/tracks/"+t.aid+"/stream?app_name="+APP_NAME)}
 const by=t.artist+(t.src==="apple"?" · 30s preview":t.src==="youtube"?" · YouTube":t.src==="radio"?" · Live radio":"");
 setNowInfo(t,by);applyVol();
 if(typeof logPlay==="function")logPlay({title:t.title,artist:t.artist,art:t.art,src:t.src,id:t.id,tr:{src:t.src,id:t.id,vid:t.vid,aid:t.aid,url:t.url,title:t.title,artist:t.artist,art:t.art}});
 if(currentView==="search"&&searchMode==="online")renderOnline();
 if(t.src!=="youtube")audioO.play().catch(()=>{});
}
audioO.addEventListener("playing",()=>olFails=0);
audioO.addEventListener("error",()=>{
 if(audio!==audioO||!audioO.getAttribute("src"))return;
 if(onlineList[onlineIdx]&&onlineList[onlineIdx].src==="radio"&&typeof radioRetry==="function"&&radioRetry())return;
 olFails++;
 if(olFails<=3){toast("This song can't be played, skipping…",true);setTimeout(()=>{if(audio===audioO)playOnline(onlineIdx+1)},900)}
 else toast("Songs can't be played right now. Check your internet.",true);
});
addEventListener("offline",()=>toast("You're offline. Your own songs still play."));
addEventListener("online",()=>toast("Back online"));

const fullPlayer=document.getElementById("fullPlayer");
const fullPlay=document.getElementById("fullPlay");
const fullSeek=document.getElementById("fullSeek");
const visualizer=document.getElementById("visualizer");

function openFullPlayer(){
 fullPlayer.classList.add("show");
 document.getElementById("fullSongName").textContent=
  index>=0?dn(songs[index]):"No Song Playing";
 syncFullPlayer();
 setupEQ();
 lyrK=-2;syncLyrics();
 if(!vizRAF)vizLoop();
}

function syncFullPlayer(){
 fullPlay.textContent=audio.paused?"▶":"Ⅱ";
 visualizer.classList.toggle("playing",!audio.paused);
 if(audio.duration&&isFinite(audio.duration)){
  fullSeek.value=audio.currentTime/audio.duration*100;
  document.getElementById("fullCurrent").textContent=time(audio.currentTime);
  document.getElementById("fullDuration").textContent=time(audio.duration);
 }
}

document.querySelector(".player-art").onclick=openFullPlayer;
document.getElementById("songName").onclick=openFullPlayer;

document.getElementById("closeFull").onclick=()=>{
 fullPlayer.classList.remove("show");
};

fullPlay.onclick=()=>{
 if(index<0&&!isOnline())return;
 if(audio.paused)audio.play();
 else audio.pause();
};

document.getElementById("fullPrev").onclick=()=>{
 document.getElementById("prev").onclick();
};

document.getElementById("fullNext").onclick=()=>{
 document.getElementById("next").onclick();
};

fullSeek.oninput=()=>{
 if(audio.duration&&isFinite(audio.duration)){
  audio.currentTime=fullSeek.value/100*audio.duration;
 }
};

onAudio("timeupdate",syncFullPlayer);
onAudio("play",syncFullPlayer);
onAudio("pause",syncFullPlayer);


const eqPanel=document.getElementById("eqPanel");
const eqSliders=document.getElementById("eqSliders");

let eqContext=null;
let eqSource=null;
let eqFilters=[];
let bassEnabled=false;

const frequencies=[
 31,62,125,250,500,1000,2000,4000,8000,16000
];

function setupEQ(){
 if(eqContext)return;
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)return;
 try{
  eqContext=new AC();
  eqContext.resume&&eqContext.resume();
  const mix=eqContext.createGain();
  gains=[audioA,audioB].map(el=>{
   const src=eqContext.createMediaElementSource(el),g=eqContext.createGain();
   src.connect(g);g.connect(mix);return g;
  });
  let previous=mix;
  frequencies.forEach((freq,i)=>{
   const f=eqContext.createBiquadFilter();
   f.type="peaking";f.frequency.value=freq;f.Q.value=1;f.gain.value=eqVals[i]||0;
   previous.connect(f);previous=f;eqFilters.push(f);
  });
  eqContext.onstatechange=wakeCtx;
  analyser=eqContext.createAnalyser();analyser.fftSize=128;analyser.smoothingTimeConstant=.8;
  masterG=eqContext.createGain();
  const lim=eqContext.createDynamicsCompressor();
  lim.threshold.value=-3;lim.knee.value=6;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.2;
  previous.connect(masterG);masterG.connect(lim);lim.connect(analyser);analyser.connect(eqContext.destination);
  audioA.volume=1;audioB.volume=1;applyVol();
 }catch(e){eqContext=null;gains=[];analyser=null;eqFilters=[]}
}

function wakeCtx(){if(eqContext&&eqContext.state!=="running"&&!audio.paused)eqContext.resume().catch(()=>{})}
document.addEventListener("visibilitychange",wakeCtx);
addEventListener("pageshow",wakeCtx);
function buildEQ(){
 eqSliders.innerHTML="";

 frequencies.forEach((freq,i)=>{
  const band=document.createElement("div");
  band.className="eq-band";

  const label=freq>=1000?(freq/1000)+"k":" "+freq;

  band.innerHTML=`
   <span>0 dB</span>
   <input type="range" min="-12" max="12" value="0" step="1">
   <small>${label} Hz</small>
  `;

  const slider=band.querySelector("input");
  const value=band.querySelector("span");

  slider.addEventListener("input",()=>{
   setupEQ();
   if(eqContext&&eqFilters[i]){
    eqFilters[i].gain.value=Number(slider.value);
   }
   value.textContent=slider.value+" dB";
   eqVals[i]=Number(slider.value);eqPreset="";jset("a_eq",eqVals);jset("a_eqp","");
   document.querySelectorAll("#eqPresets .chip").forEach(c=>c.classList.remove("on"));
  });

  eqSliders.appendChild(band);
 });
}

buildEQ();

const PRESETS={Flat:[0,0,0,0,0,0,0,0,0,0],Bass:[7,6,4,2,0,0,0,0,0,0],Pop:[-1,2,4,5,3,0,-1,-1,-2,-2],
 Rock:[5,4,2,-1,-2,-1,2,4,5,5],Vocal:[-3,-3,-2,1,4,5,4,2,0,-1],Treble:[-2,-1,0,0,0,1,3,5,6,7],
 Classical:[0,0,0,0,0,0,-3,-3,-3,-5],Electronic:[5,4,1,0,-2,2,1,2,4,5],
 "Hip-Hop":[6,5,2,3,-1,-1,2,0,3,3],Jazz:[3,2,1,2,-2,-2,0,2,3,4],Acoustic:[4,4,3,1,1,1,2,3,3,2],Dance:[6,5,3,0,0,-2,-2,0,3,1],
 Lounge:[-3,-2,-1,1,3,2,0,-1,2,1],Bollywood:[3,3,1,0,1,3,4,3,2,2],Loudness:[6,4,0,0,-1,0,-1,0,4,5],
 Speech:[-6,-5,-3,0,3,5,5,3,0,-3],"Small Speaker":[-4,-2,2,4,4,3,2,1,0,0],"Late Night":[2,2,1,0,-2,-3,-3,-2,0,0]};
function syncEQUI(){
 const sl=eqSliders.querySelectorAll("input"),sp=eqSliders.querySelectorAll("span");
 eqVals.forEach((v,i)=>{if(sl[i]){sl[i].value=v;sp[i].textContent=v+" dB"}});
 document.querySelectorAll("#eqPresets .chip").forEach(c=>c.classList.toggle("on",c.dataset.p===eqPreset));
}
function setPreset(name){
 eqVals=PRESETS[name].slice();eqPreset=name;jset("a_eq",eqVals);jset("a_eqp",name);
 setupEQ();eqFilters.forEach((f,i)=>f.gain.value=eqVals[i]);
 bassEnabled=false;
 const b=document.getElementById("bassBoost");b.textContent="🔊 BASS BOOST: OFF";b.classList.remove("on");
 syncEQUI();
}
Object.keys(PRESETS).forEach(n=>{
 const b=document.createElement("button");b.className="chip";b.dataset.p=n;b.textContent=n;
 b.onclick=()=>setPreset(n);document.getElementById("eqPresets").appendChild(b);
});
syncEQUI();

/* real visualizer */
let vizRAF=0,vizTick0=false;
const bars=[...visualizer.children];
function vizLoop(){
 vizRAF=0;
 if(!fullPlayer.classList.contains("show")||document.hidden)return;
 if(lowFx&&(vizTick0=!vizTick0))return vizRAF=requestAnimationFrame(vizLoop);
 if(analyser&&!audio.paused){
  const d=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(d);
  visualizer.classList.add("live");
  bars.forEach((b,i)=>{const v=d[Math.min(d.length-1,Math.floor(i*1.2)+1)]/255;b.style.height=(8+v*52)+"px"});
 }else{visualizer.classList.remove("live");bars.forEach(b=>b.style.height="")}
 vizRAF=requestAnimationFrame(vizLoop);
}

/* crossfade + lyrics follow playback */
onAudio("timeupdate",()=>{checkCrossfade();syncLyrics()});
onAudio("pause",()=>{if(fadeTimer)stopFade()});

/* lyrics file */
const lrcFile=document.getElementById("lrcFile");
document.getElementById("addLyrics").onclick=()=>index<0?toast("Play a song first"):lrcFile.click();
lrcFile.onchange=async e=>{
 const f=e.target.files[0];e.target.value="";
 if(!f||index<0)return;
 const text=await f.text(),s=songs[index],key=s.key;
 s.lrc=text;
 dbRun("readwrite",st=>{const q=st.get(key);q.onsuccess=()=>{if(q.result){q.result.lrc=text;st.put(q.result,key)}};return q});
 setLyrics(s);lyrK=-2;syncLyrics();toast("Lyrics added");
};

/* settings sheet */
const settings=document.getElementById("settings");
function chips(id,items,isOn,pick){
 const box=document.getElementById(id);box.innerHTML="";
 items.forEach(([val,label])=>{
  const b=document.createElement("button");b.className="chip"+(isOn(val)?" on":"");b.textContent=label;
  b.onclick=()=>{pick(val);chips(id,items,isOn,pick)};box.appendChild(b);
 });
}
function buildSettings(){
 chips("themeChips",THEME_ITEMS,v=>v===theme,pickTheme);
 chips("cfChips",[[0,"Off"],[3,"3 s"],[6,"6 s"],[10,"10 s"]],v=>v===cfSec,v=>{cfSec=v;jset("a_cf",v);if(v>0)setupEQ()});
 if(typeof buildSettings2==="function")buildSettings2();
}
const openSettings=()=>{buildSettings();document.getElementById("ytKeyIn").value=localStorage.getItem("a_ytkey")||"";settings.classList.add("show")};
document.getElementById("openSettings").onclick=openSettings;
document.querySelector(".profile").onclick=openSettings;
document.getElementById("closeSettings").onclick=()=>settings.classList.remove("show");
settings.onclick=e=>{if(e.target===settings)settings.classList.remove("show")};
document.getElementById("exportBtn").onclick=exportBackup;
document.getElementById("ytKeySave").onclick=()=>{
 const v=document.getElementById("ytKeyIn").value.trim();
 try{v?localStorage.setItem("a_ytkey",v):localStorage.removeItem("a_ytkey")}catch(e){}
 ol.status="idle";toast(v?"YouTube key saved":"YouTube key removed");
};
const importFile=document.getElementById("importFile");
document.getElementById("importBtn").onclick=()=>importFile.click();
importFile.onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)importBackup(f)};
sortSel.value=sortMode;
sortSel.onchange=()=>{sortMode=sortSel.value;jset("a_sort",sortMode);render()};
applyTheme();

document.getElementById("openEQ").onclick=()=>{
 eqPanel.classList.add("show");
};

document.getElementById("closeEQ").onclick=()=>{
 eqPanel.classList.remove("show");
};

document.getElementById("bassBoost").onclick=()=>{
 setupEQ();
 if(!eqContext)return;

 bassEnabled=!bassEnabled;

 if(eqFilters.length){
  eqFilters[0].gain.value=bassEnabled?8:
   Number(eqSliders.querySelectorAll("input")[0].value);

  eqFilters[1].gain.value=bassEnabled?6:
   Number(eqSliders.querySelectorAll("input")[1].value);
 }

 const btn=document.getElementById("bassBoost");
 btn.textContent="🔊 BASS BOOST: "+(bassEnabled?"ON":"OFF");
 btn.classList.toggle("on",bassEnabled);
};

document.getElementById("resetEQ").onclick=()=>{
 setupEQ();
 bassEnabled=false;

 eqSliders.querySelectorAll("input").forEach((slider,i)=>{
  slider.value=0;
  slider.parentElement.querySelector("span").textContent="0 dB";
  if(eqFilters[i])eqFilters[i].gain.value=0;
 });

 const btn=document.getElementById("bassBoost");
 btn.textContent="🔊 BASS BOOST: OFF";
 btn.classList.remove("on");
 eqVals=Array(10).fill(0);eqPreset="Flat";jset("a_eq",eqVals);jset("a_eqp",eqPreset);syncEQUI();
};

