/* VIBEX queue manager, smart shuffle, listening history, track menu */
const VQ={keys:jget("v2_queue",[]),hist:jget("v2_hist",[]),pending:null,pendingQ:false,ht:0};
if(!Array.isArray(VQ.keys))VQ.keys=[];
if(!Array.isArray(VQ.hist))VQ.hist=[];
let VXC=jget("v2_consent",null);
const hasConsent=()=>VXC===true;
const consentDecided=()=>VXC!==null;
function setConsent(v){VXC=!!v;jset("v2_consent",VXC);document.dispatchEvent(new CustomEvent("vx-consent"))}
function vxReloadV2(){
 VQ.hist=jget("v2_hist",[]);VXC=jget("v2_consent",null);
 document.dispatchEvent(new CustomEvent("vx-reload"));
}

/* ---- sheets ---- */
const vxEl=id=>document.getElementById(id);
function vxSheet(id,open){vxEl(id).classList.toggle("show",open!==false)}
document.addEventListener("click",e=>{
 const t=e.target;
 if(t.classList&&t.classList.contains("sheet")&&t.hasAttribute("data-vx"))t.classList.remove("show");
 const c=t.closest&&t.closest("[data-close]");
 if(c){const sh=c.closest(".sheet");if(sh)sh.classList.remove("show")}
});

/* ---- queue (stored as IndexedDB song keys, so it survives re-ordering/removal) ---- */
const qSave=()=>jset("v2_queue",VQ.keys);
function qInvalidate(){VQ.pending=null;VQ.pendingQ=false}
function qAdd(i,next){
 const s=songs[i];if(!s)return;
 VQ.keys=VQ.keys.filter(k=>k!==s.key);
 next?VQ.keys.unshift(s.key):VQ.keys.push(s.key);
 qSave();qInvalidate();toast(next?"Playing next: "+dn(s):"Added to queue");renderQueue();
}
function qRemove(n){VQ.keys.splice(n,1);qSave();qInvalidate();renderQueue()}
function qMove(n,d){
 const m=n+d;if(m<0||m>=VQ.keys.length)return;
 [VQ.keys[n],VQ.keys[m]]=[VQ.keys[m],VQ.keys[n]];qSave();qInvalidate();renderQueue();
}
function qClear(){VQ.keys=[];qSave();qInvalidate();renderQueue()}
function qSetFromIndexes(list){VQ.keys=list.map(i=>songs[i]&&songs[i].key).filter(k=>k!=null);qSave();qInvalidate();renderQueue()}

/* ---- smart shuffle: favours liked + often-played songs, avoids recent songs and back-to-back same artist ---- */
function smartPick(){
 const n=songs.length;
 if(n<2)return index>=0?index:0;
 const recent=new Set(VQ.hist.slice(0,Math.max(1,Math.min(12,Math.floor(n/2)))).map(h=>h.k).filter(k=>k!=null));
 const cur=index>=0&&songs[index]?(songs[index].artist||"").toLowerCase():"";
 let tot=0;
 const w=songs.map((s,i)=>{
  if(i===index)return 0;
  let x=1;
  if(liked.has(i))x+=1.5;
  x+=Math.min(plays[s.key]||0,6)*.25;
  if(recent.has(s.key))x*=.08;
  if(cur&&(s.artist||"").toLowerCase()===cur)x*=.5;
  tot+=x;return x;
 });
 let r=Math.random()*tot;
 for(let i=0;i<n;i++){r-=w[i];if(r<=0&&w[i]>0)return i}
 return (index+1)%n;
}
function chooseNext(){
 while(VQ.keys.length){
  const i=songs.findIndex(s=>s.key===VQ.keys[0]);
  if(i>=0){VQ.pendingQ=true;return i}
  VQ.keys.shift();qSave();
 }
 VQ.pendingQ=false;
 if(!songs.length)return 0;
 return shuffle?smartPick():(index+1)%songs.length;
}
function peekNext(){
 if(VQ.pending!=null&&songs[VQ.pending])return VQ.pending;
 VQ.pending=chooseNext();return VQ.pending;
}
function consumeNext(){
 const i=peekNext();
 if(VQ.pendingQ){VQ.keys.shift();qSave()}
 VQ.pending=null;VQ.pendingQ=false;
 if(vxEl("queueSheet").classList.contains("show"))renderQueue();
 return i;
}

/* ---- listening history (local + online plays) ---- */
VQ.tm=(()=>{const v=jget("v3_tm",null);return v&&typeof v==="object"&&v.m&&typeof v.m==="object"?v:{m:{},since:0}})();
const histOff=()=>jget("v3_histoff",false)===true;
function tmPrune(o,max){const k=Object.keys(o);if(k.length<=max)return;k.sort((a,b)=>o[a]-o[b]).slice(0,k.length-max+10).forEach(x=>delete o[x])}
function tmAdd(r){   // compact per-month counters so a yearly summary is possible beyond the 800-play history window
 if(r.src==="radio")return;
 const d=new Date(r.t),mk=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"),T=VQ.tm,m=T.m[mk]||(T.m[mk]={n:0,a:{},s:{},g:{}});
 m.n++;T.since=T.since||r.t;
 if(r.artist)m.a[r.artist]=(m.a[r.artist]||0)+1;
 const sk=r.title+"|"+(r.artist||"");m.s[sk]=(m.s[sk]||0)+1;
 if(r.k!=null){const s=songs.find(x=>x.key===r.k);if(s&&s.genre)m.g[s.genre]=(m.g[s.genre]||0)+1}
 tmPrune(m.a,80);tmPrune(m.s,120);tmPrune(m.g,30);
}
function tmClear(){VQ.hist=[];VQ.tm={m:{},since:0};jset("v2_hist",[]);jset("v3_tm",VQ.tm);document.dispatchEvent(new CustomEvent("vx-history"))}
function clearAllListening(){
 if(!confirm("Clear ALL listening data on this phone?\nThis deletes play history, top lists, yearly data and the minutes counter."))return false;
 tmClear();if(window.__resetStats)window.__resetStats();toast("Listening data cleared");return true;
}
function logPlay(e){
 if(histOff())return;
 const h=VQ.hist,last=h[0];
 if(last&&((e.k!=null&&last.k===e.k)||(e.id&&last.id===e.id))&&Date.now()-last.t<30000)return;
 const rec={t:Date.now(),title:e.title,artist:e.artist||"",src:e.src};
 if(e.k!=null)rec.k=e.k;
 if(e.id)rec.id=e.id;
 if(e.art&&/^https?:/.test(e.art))rec.art=e.art;
 if(e.tr)rec.tr=e.tr;
 h.unshift(rec);if(h.length>800)h.length=800;tmAdd(rec);
 clearTimeout(VQ.ht);VQ.ht=setTimeout(()=>{jset("v2_hist",VQ.hist);jset("v3_tm",VQ.tm);document.dispatchEvent(new CustomEvent("vx-history"))},1500);
}
addEventListener("pagehide",()=>{jset("v2_hist",VQ.hist);jset("v3_tm",VQ.tm)});
function histTopArtists(n){
 const c={};
 VQ.hist.forEach(h=>{const a=(h.artist||"").trim();if(a)c[a]=(c[a]||0)+1});
 return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0]);
}
function playHist(h){
 if(h.src==="local"){
  const i=songs.findIndex(s=>s.key===h.k);
  if(i>=0)loadSong(i);else toast("That song isn't on this phone any more");
  return;
 }
 if(h.tr){onlineList=[Object.assign({},h.tr)];playOnline(0)}
}

/* ---- queue sheet ---- */
function qRow(art,title,sub,btns,onTap){
 const r=document.createElement("div");r.className="qrow";
 const ic=document.createElement("div");ic.className="track-icon";ic.textContent="♫";if(art)setArt(ic,art);
 const inf=document.createElement("div");inf.className="track-info";
 const a=document.createElement("strong");a.textContent=title;const b=document.createElement("small");b.textContent=sub||"";
 inf.append(a,b);if(onTap)inf.onclick=onTap;
 r.append(ic,inf);
 (btns||[]).forEach(([t,fn,label])=>{const x=document.createElement("button");x.textContent=t;x.setAttribute("aria-label",label||t);x.onclick=fn;r.append(x)});
 return r;
}
function renderQueue(){
 const box=vxEl("qBody");
 if(!vxEl("queueSheet").classList.contains("show"))return;
 box.innerHTML="";
 const h=t=>{const d=document.createElement("div");d.className="olh";d.textContent=t;box.append(d)};
 const tg=document.createElement("div");tg.className="chips";
 const sh=document.createElement("button");sh.className="chip"+(shuffle?" on":"");sh.textContent="🔀 Smart shuffle: "+(shuffle?"On":"Off");
 sh.onclick=()=>{vxEl("shuffle").click();renderQueue()};
 const cl=document.createElement("button");cl.className="chip";cl.textContent="🗑 Clear queue";cl.onclick=qClear;
 tg.append(sh,cl);box.append(tg);
 h("Now playing");
 if(index>=0&&songs[index])box.append(qRow(songs[index].coverUrl,dn(songs[index]),songs[index].artist||"Your music",[],null));
 else if(isOnline()&&onlineList[onlineIdx])box.append(qRow(onlineList[onlineIdx].art,onlineList[onlineIdx].title,onlineList[onlineIdx].artist,[],null));
 else{const d=document.createElement("div");d.className="note";d.textContent="Nothing is playing yet.";box.append(d)}
 if(isOnline()){
  h("Up next · online");
  const rest=onlineList.slice(onlineIdx+1,onlineIdx+16);
  if(!rest.length){const d=document.createElement("div");d.className="note";d.textContent="No more online songs in this list.";box.append(d)}
  rest.forEach((t,n)=>box.append(qRow(t.art,t.title,t.artist,[["▶",()=>{playOnline(onlineIdx+1+n);renderQueue()},"Play"]],()=>{playOnline(onlineIdx+1+n);renderQueue()})));
  return;
 }
 h("Up next · your queue ("+VQ.keys.length+")");
 if(!VQ.keys.length){const d=document.createElement("div");d.className="note";d.textContent="Queue is empty. Use ⋯ on a song and choose “Play next” or “Add to queue”.";box.append(d)}
 VQ.keys.forEach((k,n)=>{
  const i=songs.findIndex(s=>s.key===k);if(i<0)return;
  box.append(qRow(songs[i].coverUrl,dn(songs[i]),songs[i].artist||"Your music",
   [["▲",()=>qMove(n,-1),"Move up"],["▼",()=>qMove(n,1),"Move down"],["✕",()=>qRemove(n),"Remove"]],
   ()=>{qRemove(n);loadSong(i)}));
 });
 if(songs.length>1){
  h("Then (auto)");
  const nx=peekNext();
  if(!VQ.keys.length&&songs[nx])box.append(qRow(songs[nx].coverUrl,dn(songs[nx]),shuffle?"Smart shuffle pick":"Next in library",[],()=>loadSong(nx)));
 }
}
function openQueue(){vxSheet("queueSheet",true);renderQueue()}

/* ---- history sheet ---- */
function dayLabel(t){
 const d=new Date(t),n=new Date(),y=new Date();y.setDate(n.getDate()-1);
 if(d.toDateString()===n.toDateString())return "Today";
 if(d.toDateString()===y.toDateString())return "Yesterday";
 return d.toLocaleDateString(undefined,{day:"numeric",month:"short"});
}
function renderHistory(){
 const box=vxEl("hBody");box.innerHTML="";
 if(!VQ.hist.length){const d=document.createElement("div");d.className="empty";d.textContent="Songs you play will be listed here ◷";box.append(d);return}
 let lastDay="";
 VQ.hist.slice(0,120).forEach(h=>{
  const dl=dayLabel(h.t);
  if(dl!==lastDay){lastDay=dl;const d=document.createElement("div");d.className="olh";d.textContent=dl;box.append(d)}
  const tm=new Date(h.t).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
  let art=h.art;
  if(h.k!=null){const s=songs.find(x=>x.key===h.k);art=s&&s.coverUrl}
  box.append(qRow(art,h.title,(h.artist?h.artist+" · ":"")+tm,[["▶",()=>playHist(h),"Play"]],()=>playHist(h)));
 });
}
function openHistory(){renderHistory();vxSheet("historySheet",true)}

/* ---- track "⋯" menu ---- */
function openTrackMenu(i){
 const s=songs[i];if(!s)return;
 vxEl("tmTitle").textContent=dn(s);
 const box=vxEl("tmBody");box.innerHTML="";
 const add=(label,fn)=>{const b=document.createElement("button");b.className="tm-item";b.textContent=label;b.onclick=()=>{vxSheet("trackMenu",false);fn()};box.append(b)};
 add("▶  Play now",()=>loadSong(i));
 add("⏭  Play next",()=>qAdd(i,true));
 add("☰  Add to queue",()=>qAdd(i,false));
 add(plist.has(i)?"✓  Remove from My Playlist":"＋  Add to My Playlist",()=>{plist.has(i)?plist.delete(i):plist.add(i);saveState();render()});
 add(liked.has(i)?"♥  Unlike":"♡  Like",()=>{liked.has(i)?liked.delete(i):liked.add(i);saveState();render();vxEl("likeBtn").textContent=liked.has(index)?"♥":"♡"});
 if(s.album&&typeof toggleFavAlbum==="function")add((favAlbums().includes(s.album)?"💔  Unfavorite album: ":"💿  Favorite album: ")+s.album,()=>toggleFavAlbum(s.album));
 add("🎼  Add to playlist…",()=>openPlaylistPicker(plTrackFromSong(i)));
 add("🗑  Remove from VIBEX",()=>removeSong(i));
 vxSheet("trackMenu",true);
}
document.addEventListener("click",e=>{
 const t=e.target;
 if(t.id==="qClose")vxSheet("queueSheet",false);
 if(t.id==="hClear"){if(confirm("Clear your listening history, top lists and yearly data?")){tmClear();renderHistory()}}
});
