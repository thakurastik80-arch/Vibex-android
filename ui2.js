/* VIBEX 2.0 UI layer: navigation, mini/full player extras, gestures, themes, home rows, albums, playlists, search suggestions */
const $=id=>document.getElementById(id);
const on=(el,ev,fn,o)=>el&&el.addEventListener(ev,fn,o);
const enc=encodeURIComponent;

/* ---------- performance mode ---------- */
let batLow=false;
function perfMode(){
 const v=jget("v2_lowfx","auto");
 return v==="auto"?((navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4||batLow):v==="on";
}
try{if(navigator.getBattery)navigator.getBattery().then(b=>{const f=()=>{const n=!b.charging&&b.level<=.2;if(n!==batLow){batLow=n;applyPerf()}};b.addEventListener("levelchange",f);b.addEventListener("chargingchange",f);f()}).catch(()=>{})}catch(e){}
function applyPerf(){lowFx=perfMode();document.documentElement.classList.toggle("lowfx",lowFx)}
applyPerf();

/* one-time: new default look is AMOLED black (only if the user never left the old default) */
if(!jget("v2_migrated",false)){
 if(theme==="purple"){theme="amoled";jset("a_theme",theme);applyTheme()}
 jset("v2_migrated",true);
}

/* ---------- small helpers ---------- */
const favAlbums=()=>{const v=jget("v2_favalb",[]);return Array.isArray(v)?v:[]};
function toggleFavAlbum(n){
 const a=favAlbums(),i=a.indexOf(n);i>=0?a.splice(i,1):a.push(n);
 jset("v2_favalb",a);renderAlbums();renderHome();toast(i>=0?"Removed from favorite albums":"Added to favorite albums 💿");
}
function albumsList(){
 const m=new Map();
 songs.forEach((s,i)=>{
  const n=(s.album||"").trim();if(!n)return;
  if(!m.has(n))m.set(n,{name:n,idxs:[],cover:"",artist:s.artist||""});
  const a=m.get(n);a.idxs.push(i);if(!a.cover&&s.coverUrl)a.cover=s.coverUrl;
 });
 return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function playAlbum(a){loadSong(a.idxs[0]);qSetFromIndexes(a.idxs.slice(1))}
function mkCard(art,title,sub,fn){
 const c=document.createElement("button");c.className="mcard";
 const a=document.createElement("div");a.className="mcard-art";a.textContent="♫";if(art)setArt(a,art);
 const t=document.createElement("strong");t.textContent=title;
 const s=document.createElement("small");s.textContent=sub||"";
 c.append(a,t,s);c.onclick=fn;return c;
}
function noteCard(title,sub,btnText,fn){
 const d=document.createElement("div");d.className="notecard";
 const b=document.createElement("b");b.textContent=title;const p=document.createElement("p");p.textContent=sub;
 d.append(b,p);
 if(btnText){const x=document.createElement("button");x.className="chip on";x.textContent=btnText;x.onclick=fn;d.append(x)}
 return d;
}

/* ---------- opening sheets / screens ---------- */
function vxOpen(name){
 if(TouchGuard.isLocked()){toast("Touch Guard is on — hold the unlock button first");return false}
 const m={
  ai:()=>VXAI.open(),library:()=>vxSheet("librarySheet",true),queue:openQueue,history:openHistory,
  albums:openAlbums,playlists:openPlaylists,settings:()=>$("openSettings").click(),stats:()=>$("openStats").click(),
  eq:()=>{openFullPlayer();$("eqPanel").classList.add("show");updateEqNote()},
  mood:()=>openMood(),rooms:()=>openRooms(),profile:openProfile,wrapped:openWrapped,radio:()=>VXRadio.open(),smart:()=>openPlaylists("smart")
 };
 if(!m[name])return false;
 m[name]();return true;
}
document.addEventListener("click",e=>{
 const o=e.target.closest("[data-open]");
 if(o){vxOpen(o.dataset.open);return}
});
$("aiFab").onclick=()=>vxOpen("ai");
$("topAI").onclick=()=>vxOpen("ai");
$("miniQueue").onclick=()=>vxOpen("queue");

/* ---------- bottom navigation state + page transitions ---------- */
function setNav(key){document.querySelectorAll("#bottomNav [data-nav]").forEach(b=>b.classList.toggle("active",b.dataset.nav===key))}
function viewIn(){
 ["hero","homeExtras","vibeSection","musicSection","suggestions"].forEach(id=>{
  const e=$(id);if(!e||e.style.display==="none")return;
  e.classList.remove("view-in");void e.offsetWidth;e.classList.add("view-in");
 });
}
document.addEventListener("click",e=>{
 const v=e.target.closest("[data-view]");
 if(!v)return;
 if(typeof VXAI!=="undefined")VXAI.close();
 $("homeExtras").style.display=currentView==="home"?"block":"none";
 setNav(currentView==="home"?"home":currentView==="search"?"search":"lib");
 if(currentView==="home")scrollTo({top:0,behavior:"smooth"});
 viewIn();renderHome();
});
on($("openOnline"),"click",()=>{if(typeof VXAI!=="undefined")VXAI.close();setNav("search")});
on($("searchBox"),"focus",()=>{if(typeof VXAI!=="undefined")VXAI.close()});

/* ---------- library sheet ---------- */
(()=>{
 const tiles=[
  ["♥","Liked songs",()=>document.querySelector('.nav [data-view="liked"]').click()],
  ["☷","My Playlist",()=>document.querySelector('.nav [data-view="playlist"]').click()],
  ["◷","Recently played",()=>document.querySelector('.nav [data-view="recent"]').click()],
  ["🔥","Most played",()=>document.querySelector('[data-view="most"]').click()],
  ["💿","Albums",()=>vxOpen("albums")],["🎼","Playlists",()=>vxOpen("playlists")],
  ["☰","Queue",()=>vxOpen("queue")],["📜","History",()=>vxOpen("history")],
  ["📻","Radio",()=>vxOpen("radio")],["🎁","Time Machine",()=>vxOpen("wrapped")],["🧠","Mood AI",()=>vxOpen("mood")],["🎧","Rooms",()=>vxOpen("rooms")],["✨","Smart playlists",()=>vxOpen("smart")],["👤","Profile",()=>vxOpen("profile")],
  ["📊","My Vibe",()=>vxOpen("stats")],["＋","Add music",()=>$("fileInput").click()]];
 const g=$("libGrid");
 tiles.forEach(([e,t,fn])=>{
  const b=document.createElement("button");b.className="lib-tile";
  const i=document.createElement("b");i.textContent=e;b.append(i,t);
  b.onclick=()=>{vxSheet("librarySheet",false);fn()};g.append(b);
 });
})();

/* ---------- albums + playlists sheets ---------- */
function renderAlbums(){
 const box=$("albBody");if(!$("albumsSheet").classList.contains("show"))return;
 box.innerHTML="";
 const list=albumsList();
 if(!list.length){const d=document.createElement("div");d.className="empty";d.textContent="Albums appear here when your songs have album tags 💿";box.append(d);return}
 const fav=favAlbums();
 list.sort((a,b)=>(fav.includes(b.name)-fav.includes(a.name))||a.name.localeCompare(b.name)).forEach(a=>{
  box.append(qRow(a.cover,a.name,a.idxs.length+" song"+(a.idxs.length>1?"s":"")+(a.artist?" · "+a.artist:""),
   [[fav.includes(a.name)?"♥":"♡",()=>toggleFavAlbum(a.name),"Favorite album"],["▶",()=>{vxSheet("albumsSheet",false);playAlbum(a)},"Play album"]],
   ()=>{vxSheet("albumsSheet",false);playAlbum(a)}));
 });
}
function openAlbums(){vxSheet("albumsSheet",true);renderAlbums()}


/* ---------- home rows: jump back in, made for you, favorite albums ---------- */
let fy={key:"",t:0,list:[],busy:false};
function rowOf(id,wrapId,cards){
 const row=$(id);row.innerHTML="";
 cards.forEach(c=>row.append(c));
 $(wrapId).style.display=cards.length?"":"none";
}
function recentCards(){
 const seen=new Set(),out=[];
 for(const h of VQ.hist){
  const k=h.k!=null?"k"+h.k:h.id;if(seen.has(k))continue;seen.add(k);
  let art=h.art;
  if(h.k!=null){const s=songs.find(x=>x.key===h.k);if(!s)continue;art=s.coverUrl}
  out.push(mkCard(art,h.title,h.artist||(h.src==="local"?"Your music":""),()=>playHist(h)));
  if(out.length>=10)break;
 }
 return out;
}
function albumCards(){
 const fav=favAlbums(),all=albumsList();
 return all.filter(a=>fav.includes(a.name)).map(a=>mkCard(a.cover,a.name,a.idxs.length+" songs",()=>playAlbum(a)));
}
async function drawForYou(){
 const row=$("forYou");
 $("forYouWrap").style.display="";
 const msg=(t,s,b,f)=>{row.innerHTML="";row.append(noteCard(t,s,b,f))};
 if(!hasConsent())return msg("Personalized picks are off","Allow VIBEX to use your listening history on this phone to suggest songs.","Turn on",()=>setConsent(true));
 const arts=histTopArtists(3);
 if(!arts.length)return msg("Learning your taste…","Play a few songs and your picks will appear here.");
 if(!navigator.onLine&&!fy.list.length)return msg("You're offline","Picks need internet. Your own songs still play.");
 const key=arts.join("|");
 if(fy.key===key&&Date.now()-fy.t<30*60000&&fy.list.length)return drawFy();
 if(fy.busy)return;fy.busy=true;
 row.innerHTML='<div class="skel-row">'+'<div class="skel-card"></div>'.repeat(4)+'</div>';
 try{
  const rs=await Promise.allSettled(arts.map(a=>itunes(a)));
  const seen=new Set(VQ.hist.map(h=>(h.title||"").toLowerCase())),pick=[],ids=new Set();
  rs.forEach((r,n)=>{
   if(r.status!=="fulfilled")return;
   const tok=arts[n].toLowerCase().split(/\s+/)[0];let c=0;
   r.value.forEach(t=>{
    if(c>=4||!t.artist.toLowerCase().includes(tok)||seen.has(t.title.toLowerCase())||ids.has(t.id))return;
    ids.add(t.id);c++;pick.push({src:"resolve",id:t.id,title:t.title,artist:t.artist,art:t.art,url:t.url});
   });
  });
  fy={key,t:Date.now(),list:pick,busy:false};
  if(!pick.length)return msg("No new picks yet","Play more songs and check back.");
  drawFy();
 }catch(e){fy.busy=false;msg("Couldn't load picks","Check your internet connection.","Retry",()=>{fy.key="";drawFy2()})}
}
const drawFy2=()=>drawForYou();
function drawFy(){
 fy.busy=false;
 rowOf("forYou","forYouWrap",fy.list.map((t,n)=>mkCard(t.art,t.title,t.artist,()=>{onlineList=fy.list.map(x=>Object.assign({},x));playOnline(n)})));
}
function renderHome(){
 if(currentView!=="home")return;
 rowOf("recentRow","recentWrap",recentCards());
 rowOf("albumRow","albumWrap",albumCards());
 drawForYou();
}
let homeT=0;
const homeSoon=()=>{clearTimeout(homeT);homeT=setTimeout(renderHome,600)};
["vx-history","vx-consent","vx-reload"].forEach(ev=>document.addEventListener(ev,()=>{if(ev==="vx-consent"||ev==="vx-reload")fy.key="";homeSoon()}));
restored.then(()=>{homeSoon()});

/* ---------- suggestion cards on home now do real things ---------- */
document.querySelectorAll("#suggestions [data-act]").forEach(c=>{
 c.onclick=()=>{
  const a=c.dataset.act;
  if(a==="collection"){currentView="home";document.querySelector('.nav [data-view="home"]').click();$("musicSection").scrollIntoView({behavior:"smooth"})}
  else if(a==="liked")document.querySelector('.nav [data-view="liked"]').click();
  else if(a==="night"||a==="chill")window.__applyVibe(window.__VIBES.find(v=>v.id===a));
 };
});

/* ---------- search suggestions ---------- */
(()=>{
 const sb=$("searchBox"),box=$("sugBox");let saveT=0;
 const qh=()=>{const a=jget("v2_qhist",[]);return Array.isArray(a)?a:[]};
 const saveQ=q=>{q=(q||"").trim();if(q.length<2)return;jset("v2_qhist",[q,...qh().filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,12))};
 const hide=()=>{box.classList.remove("show");box.innerHTML=""};
 function run(q,online){sb.value=q;saveQ(q);if(online)searchMode="online";hide();sb.dispatchEvent(new Event("input"));sb.blur()}
 function items(){
  const q=sb.value.trim(),ql=q.toLowerCase(),out=[];
  if(!q){
   qh().slice(0,6).forEach(x=>out.push({ic:"◷",t:x,fn:()=>run(x)}));
   if(hasConsent())histTopArtists(3).forEach(a=>out.push({ic:"✦",t:a,s:"Because you listen",fn:()=>run(a,true)}));
   if(!out.length)["Hindi chill","Punjabi hits","English pop","Lofi beats","Workout songs"].forEach(x=>out.push({ic:"🔍",t:x,s:"Try",fn:()=>run(x,true)}));
  }else{
   qh().filter(x=>x.toLowerCase().includes(ql)&&x.toLowerCase()!==ql).slice(0,3).forEach(x=>out.push({ic:"◷",t:x,fn:()=>run(x)}));
   let n=0;
   songs.forEach((s,i)=>{if(n<4&&(dn(s)+" "+(s.artist||"")).toLowerCase().includes(ql)){n++;out.push({ic:"♫",t:dn(s),s:"On your phone"+(s.artist?" · "+s.artist:""),fn:()=>{hide();sb.blur();loadSong(i)}})}});
   out.push({ic:"🌐",t:"Search online for “"+q+"”",fn:()=>run(q,true)});
  }
  return out;
 }
 function show(){
  const list=items();box.innerHTML="";
  if(!list.length)return hide();
  list.forEach(it=>{
   const b=document.createElement("button");b.className="sug-item";
   const i=document.createElement("span");i.textContent=it.ic;
   const t=document.createElement("div");const a=document.createElement("b");a.textContent=it.t;t.append(a);
   if(it.s){const s=document.createElement("small");s.textContent=it.s;t.append(s)}
   b.append(i,t);b.onclick=it.fn;box.append(b);
  });
  box.classList.add("show");
 }
 on(sb,"focus",show);
 on(sb,"input",()=>{show();clearTimeout(saveT);saveT=setTimeout(()=>{if(sb.value.trim().length>=3)saveQ(sb.value)},1800)});
 on(sb,"keydown",e=>{if(e.key==="Enter"){saveQ(sb.value);hide();sb.blur()}if(e.key==="Escape"){hide();sb.blur()}});
 on(sb,"blur",()=>setTimeout(hide,160));
 on(box,"pointerdown",e=>e.preventDefault());
 on($("clearQHist"),"click",()=>{jset("v2_qhist",[]);toast("Search history cleared")});
})();

/* ---------- network + buffering indicators ---------- */
(()=>{
 const bar=$("netBar");let t=0;
 function upd(first){
  clearTimeout(t);
  if(!navigator.onLine){bar.textContent="You're offline — songs saved on your phone still play";bar.className="show off"}
  else if(!first){bar.textContent="Back online";bar.className="show on";t=setTimeout(()=>bar.className="",2200)}
 }
 addEventListener("offline",()=>upd());addEventListener("online",()=>upd());
 if(!navigator.onLine)upd(true);
 const bufOn=()=>{playBtn.classList.add("buffering");$("fullPlay").classList.add("buffering")};
 const bufOff=()=>{playBtn.classList.remove("buffering");$("fullPlay").classList.remove("buffering")};
 onAudio("waiting",bufOn);onAudio("stalled",bufOn);
 ["playing","canplay","pause","ended","error","emptied"].forEach(ev=>onAudio(ev,bufOff));
 /* playing glow on mini + full player */
 const sync=()=>{const p=!audio.paused;$("fullPlayer").classList.toggle("is-playing",p);document.querySelector(".player").classList.toggle("playing",p)};
 onAudio("play",sync);onAudio("pause",sync);onAudio("ended",sync);
})();

/* ---------- full-player extras ---------- */
(()=>{
 const fp=$("fullPlayer");
 /* like / shuffle / repeat mirrors */
 const syncLike=()=>{const t=$("likeBtn").textContent;$("fpLike").textContent=t;$("fpLike").classList.toggle("on",t==="♥")};
 new MutationObserver(syncLike).observe($("likeBtn"),{childList:true,characterData:true,subtree:true});syncLike();
 $("fpLike").onclick=()=>$("likeBtn").click();
 const syncTg=()=>{$("fpShuffle").classList.toggle("on",shuffle);$("fpRepeat").classList.toggle("on",repeat)};
 $("fpShuffle").onclick=()=>{$("shuffle").click()};
 $("fpRepeat").onclick=()=>{$("repeat").click()};
 $("shuffle").addEventListener("click",()=>{qInvalidate();syncTg();toast(shuffle?"Smart shuffle on 🔀":"Shuffle off")});
 $("repeat").addEventListener("click",()=>{syncTg();toast(repeat?"Repeat song on 🔁":"Repeat off")});
 $("fpQueue").onclick=()=>vxOpen("queue");
 /* volume */
 document.querySelectorAll(".vol-range").forEach(r=>{r.value=Math.round(userVol*100);r.oninput=()=>setMasterVolume(r.value/100)});
 /* player themes */
 const PT=["aurora","cover","grid","black"];
 function applyPT(){const v=jget("v2_ptheme","aurora");PT.forEach(x=>fp.classList.remove("pt-"+x));fp.classList.add("pt-"+(PT.includes(v)?v:"aurora"))}
 applyPT();window.applyPT=applyPT;
 /* lyrics tools */
 const sz=jget("v2_lyrsz",18);
 const setSz=n=>{n=Math.max(14,Math.min(30,n));fp.style.setProperty("--lyr-sz",n+"px");jset("v2_lyrsz",n);return n};
 let cur=setSz(sz);
 $("lyrSmall").onclick=()=>{cur=setSz(cur-2)};$("lyrBig").onclick=()=>{cur=setSz(cur+2)};
 const off=d=>{lyrOff+=d;lyrK=-2;syncLyrics();toast("Lyrics "+(lyrOff>=0?"+":"")+lyrOff.toFixed(1)+"s")};
 $("lyrBack").onclick=()=>off(-.5);$("lyrFwd").onclick=()=>off(.5);
 $("lyrFind").onclick=async()=>{
  const b=$("lyrFind");
  let title="",artist="",s=null;
  if(index>=0&&songs[index]){s=songs[index];title=s.title||s.name;artist=s.artist||""}
  else if(isOnline()&&onlineList[onlineIdx]){title=onlineList[onlineIdx].title;artist=onlineList[onlineIdx].artist}
  else return toast("Play a song first");
  if(!navigator.onLine)return toast("You're offline");
  title=title.replace(/\(.*?\)|\[.*?\]/g,"").replace(/official|video|audio|lyrics?/ig,"").trim();
  b.disabled=true;b.textContent="Searching…";
  try{
   const c=new AbortController(),tm=setTimeout(()=>c.abort(),12000);
   const r=await fetch("https://lrclib.net/api/search?track_name="+enc(title)+(artist?"&artist_name="+enc(artist):""),{signal:c.signal});
   clearTimeout(tm);
   if(!r.ok)throw new Error("HTTP "+r.status);
   const a=await r.json();
   const hit=(Array.isArray(a)?a:[]).find(x=>x.syncedLyrics)||(Array.isArray(a)?a:[]).find(x=>x.plainLyrics);
   if(!hit){toast("No lyrics found for this song");return}
   const text=hit.syncedLyrics||hit.plainLyrics;
   if(s){
    s.lrc=text;const key=s.key;
    dbRun("readwrite",st=>{const q=st.get(key);q.onsuccess=()=>{if(q.result){q.result.lrc=text;st.put(q.result,key)}};return q});
    setLyrics(s);
   }else setLyrics({lrc:text});
   lyrK=-2;syncLyrics();toast(hit.syncedLyrics?"Synced lyrics added ✓":"Lyrics added (not time-synced)");
  }catch(e){toast("Couldn't fetch lyrics — try again later")}
  finally{b.disabled=false;b.textContent="🔎 Find online"}
 };
 /* custom EQ presets */
 const eqc=()=>{const o=jget("v2_eqcustom",{});return o&&typeof o==="object"&&!Array.isArray(o)?o:{}};
 function buildCustom(){
  document.querySelectorAll("#eqPresets .cust").forEach(e=>e.remove());
  const o=eqc();
  Object.keys(o).forEach(n=>{
   PRESETS[n]=o[n];
   const b=document.createElement("button");b.className="chip cust";b.dataset.p=n;b.textContent="★ "+n;b.onclick=()=>setPreset(n);
   const x=document.createElement("button");x.className="chip cust";x.textContent="✕";x.setAttribute("aria-label","Delete preset "+n);
   x.onclick=()=>{const c=eqc();delete c[n];delete PRESETS[n];jset("v2_eqcustom",c);buildCustom()};
   $("eqPresets").append(b,x);
  });
  syncEQUI();
 }
 buildCustom();window.buildCustomEQ=buildCustom;
 $("eqSave").onclick=()=>{
  const n=(prompt("Name your preset")||"").trim().slice(0,18);if(!n)return;
  if(Object.keys(PRESETS).includes(n)&&!eqc()[n])return toast("That name is a built-in preset");
  const c=eqc();if(Object.keys(c).length>=6&&!c[n])return toast("You can save up to 6 presets");
  c[n]=eqVals.slice();jset("v2_eqcustom",c);buildCustom();setPreset(n);toast("Preset saved ★");
 };
})();

/* ---------- gestures ---------- */
function swipe(el,h){
 let x0=0,y0=0,t0=0,id=null,moved=false;
 on(el,"pointerdown",e=>{if(id!==null)return;id=e.pointerId;x0=e.clientX;y0=e.clientY;t0=Date.now();moved=false});
 on(el,"pointerup",e=>{
  if(e.pointerId!==id)return;id=null;
  const dx=e.clientX-x0,dy=e.clientY-y0,ax=Math.abs(dx),ay=Math.abs(dy);
  if(Date.now()-t0<800&&Math.max(ax,ay)>46){
   moved=true;
   if(ax>ay*1.2){(dx<0?h.left:h.right)&&(dx<0?h.left:h.right)()}
   else if(ay>ax*1.2){(dy<0?h.up:h.down)&&(dy<0?h.up:h.down)()}
  }
 });
 on(el,"pointercancel",()=>{id=null});
 on(el,"click",e=>{if(moved){moved=false;e.stopImmediatePropagation();e.preventDefault()}},true);
}
(()=>{
 const flash=t=>{const f=$("gestFlash");f.textContent=t;f.classList.remove("go");void f.offsetWidth;f.classList.add("go")};
 const hasTrack=()=>index>=0||isOnline();
 swipe(document.querySelector(".player-song"),{
  left:()=>hasTrack()&&$("next").onclick(),right:()=>hasTrack()&&$("prev").onclick(),up:()=>openFullPlayer()});
 const col=$("fpArt");
 swipe(col,{left:()=>{if(hasTrack()){$("next").onclick();flash("⏭")}},right:()=>{if(hasTrack()){$("prev").onclick();flash("⏮")}},down:()=>$("closeFull").click()});
 let last=0;
 on(col,"click",e=>{
  const now=Date.now();
  if(now-last>300){last=now;return}
  last=0;
  const r=col.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
  if(!hasTrack())return;
  if(x<.33||x>.67){
   if(audio.duration){audio.currentTime=Math.max(0,Math.min(audio.duration,audio.currentTime+(x<.33?-10:10)));flash(x<.33?"⏪ 10s":"10s ⏩")}
  }else{$("likeBtn").click();flash($("likeBtn").textContent==="♥"?"♥ Liked":"♡")}
 });
})();

/* ---------- settings additions ---------- */
function buildSettings2(){
 chips("ptChips",[["aurora","🌌 Aurora"],["cover","🖼️ Cover blur"],["grid","🟦 Neon grid"],["black","🖤 Pure black"]],
  v=>jget("v2_ptheme","aurora")===v,v=>{jset("v2_ptheme",v);window.applyPT()});
 chips("gapChips",[[true,"On"],[false,"Off"]],v=>v===gaplessOn,v=>{gaplessOn=v;jset("v2_gapless",v);if(v&&songs.length>1)setupEQ();toast(v?"Gapless playback on":"Gapless playback off")});
 chips("perfChips",[["auto","Auto"],["on","Battery saver"],["off","Full effects"]],v=>jget("v2_lowfx","auto")===v,v=>{jset("v2_lowfx",v);applyPerf()});
 chips("consentChips",[[true,"Allowed"],[false,"Off"]],v=>hasConsent()===v,v=>setConsent(v));
 if(typeof buildAccent==="function")buildAccent($("accentBox"));
 chips("histChips",[[false,"Record history: On"],[true,"Record history: Off"]],v=>histOff()===v,v=>{jset("v3_histoff",v);toast(v?"History recording paused":"History recording on")});
}
on($("clearHist"),"click",()=>{if(confirm("Clear your listening history, top lists and yearly data?")){tmClear();toast("History cleared")}});
on($("clearAllData"),"click",()=>clearAllListening());
on($("fpAddPl"),"click",()=>openPlaylistPicker(plCurrentTrack()));

/* ---------- startup ---------- */
document.addEventListener("vx-reload",()=>{buildSettings2();window.applyPT();window.buildCustomEQ();applyPerf()});
{const o=new URLSearchParams(location.search).get("open");if(["ai","radio","mood","rooms","wrapped","profile"].includes(o))setTimeout(()=>vxOpen(o),2600)}
setNav("home");applyVol();

/* ---------- smart search: type + source filters, artist/album results ---------- */
function renderGroups(q){
 const box=$("playlist");box.innerHTML="";
 const m=new Map(),art=searchType==="artists";
 songs.forEach((s,i)=>{
  const key=(art?s.artist:s.album)||"";const k=key.trim();if(!k||(q&&!k.toLowerCase().includes(q)))return;
  const e=m.get(k)||{name:k,idxs:[],cover:"",sub:art?"":(s.artist||"")};e.idxs.push(i);if(!e.cover&&s.coverUrl)e.cover=s.coverUrl;m.set(k,e);
 });
 const list=[...m.values()].sort((a,b)=>a.name.localeCompare(b.name));
 if(!list.length){const d=document.createElement("div");d.className="empty";d.textContent=songs.length?"No "+(art?"artists":"albums")+" match. Songs need "+(art?"artist":"album")+" tags to be grouped.":"Add songs to search your library.";box.append(d);return}
 list.forEach(g=>{
  const playIt=()=>{loadSong(g.idxs[0]);qSetFromIndexes(g.idxs.slice(1))};
  const showIt=()=>{searchType="songs";$("searchBox").value=g.name;$("searchBox").dispatchEvent(new Event("input"));syncSearchChips()};
  box.append(qRow(g.cover,g.name,g.idxs.length+" song"+(g.idxs.length>1?"s":"")+(g.sub?" · "+g.sub:""),[["≡",showIt,"Show songs"],["▶",playIt,"Play all"]],showIt));
 });
}
function syncSearchChips(){
 document.querySelectorAll("#searchType [data-f]").forEach(b=>b.classList.toggle("on",b.dataset.f===searchType));
 document.querySelectorAll("#olFilter [data-of]").forEach(b=>b.classList.toggle("on",b.dataset.of===olFilter));
}
document.querySelectorAll("#searchType [data-f]").forEach(b=>b.onclick=()=>{searchType=b.dataset.f;syncSearchChips();render()});
document.querySelectorAll("#olFilter [data-of]").forEach(b=>b.onclick=()=>{olFilter=b.dataset.of;syncSearchChips();render()});
syncSearchChips();

/* ---------- equalizer: treble enhancement + source note ---------- */
let trebleOn=false;
function updateTreble(){const b=$("trebleBoost");b.textContent="✨ TREBLE ENHANCE: "+(trebleOn?"ON":"OFF");b.classList.toggle("on",trebleOn)}
$("trebleBoost").onclick=()=>{
 setupEQ();if(!eqContext)return toast("Equalizer isn't supported on this device");
 trebleOn=!trebleOn;
 const sl=$("eqSliders").querySelectorAll("input");
 [8,9].forEach((i,n)=>{if(eqFilters[i])eqFilters[i].gain.value=trebleOn?(n?7:5):Number(sl[i]?sl[i].value:0)});
 updateTreble();
};
$("resetEQ").addEventListener("click",()=>{trebleOn=false;updateTreble()});
{const _sp=setPreset;setPreset=function(){trebleOn=false;updateTreble();return _sp.apply(this,arguments)}}
function updateEqNote(){
 const n=$("eqNote");if(!n)return;
 const r=isOnline()&&onlineList[onlineIdx]&&onlineList[onlineIdx].src==="radio";
 if(index>=0)n.textContent="✓ Applies to this song (stored on your phone).";
 else if(r)n.textContent="Radio streams can't use the equalizer. Settings are kept for your phone songs.";
 else if(isOnline())n.textContent="Online streams (YouTube / Audius / Apple) can't use the equalizer. Settings are kept for your phone songs.";
 else n.textContent="The equalizer applies to songs stored on your phone.";
}
onAudio("play",updateEqNote);$("openEQ").addEventListener("click",updateEqNote);updateTreble();
