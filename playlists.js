/* VIBEX 3.0 playlists: create/edit, smart playlists (recent, most played, mood, genre, AI) and sharing (Web Share, link, JSON). */
const PL={list:[]};
let plView=null,plTab="mine";
const plS=(v,n)=>String(v==null?"":v).replace(/[\u0000-\u001F]/g," ").trim().slice(0,n);
const plOkUrl=u=>typeof u==="string"&&/^https:\/\/[^\s"'<>]{4,400}$/.test(u);
const plN=s=>String(s||"").toLowerCase().replace(/\(.*?\)|\[.*?\]/g," ").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const plId=()=>"pl"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const plMk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};

/* ---------- track model + sanitising (used for local data AND imported/shared data) ---------- */
function plNormTrack(t){
 if(!t||typeof t!=="object")return null;
 const title=plS(t.title,120);if(!title)return null;
 const o={title,artist:plS(t.artist,100)};
 if(t.album)o.album=plS(t.album,100);
 if(t.k!=null&&(typeof t.k==="number"||/^[\w-]{1,40}$/.test(String(t.k))))o.k=t.k;
 if(["youtube","audius","apple","resolve","meta","radio"].includes(t.src))o.src=t.src;
 if(t.id&&/^[\w:.\-]{1,80}$/.test(String(t.id)))o.id=String(t.id);
 if(t.vid&&/^[\w-]{6,20}$/.test(String(t.vid)))o.vid=String(t.vid);
 if(t.aid&&/^\w{1,40}$/.test(String(t.aid)))o.aid=String(t.aid);
 if(plOkUrl(t.art))o.art=t.art;
 if(plOkUrl(t.url))o.url=t.url;
 if(o.k==null&&!o.src)o.src="meta";
 return o;
}
const plTrackFromSong=i=>{const s=songs[i];return s?plNormTrack({k:s.key,title:dn(s),artist:s.artist,album:s.album}):null};
const plTrackFromOnline=t=>t?plNormTrack({src:t.src,id:t.id,title:t.title,artist:t.artist,art:t.art,vid:t.vid,aid:t.aid,url:t.url}):null;
function plCurrentTrack(){
 if(index>=0&&songs[index])return plTrackFromSong(index);
 if(isOnline()&&onlineList[onlineIdx])return plTrackFromOnline(onlineList[onlineIdx]);
 return null;
}
const plSame=(a,b)=>(a.k!=null&&a.k===b.k)||(a.id&&a.id===b.id)||(plN(a.title)===plN(b.title)&&plN(a.artist)===plN(b.artist));
function plArt(t){
 if(t.k!=null){const s=songs.find(x=>x.key===t.k);return s&&s.coverUrl||""}
 return t.art||"";
}

/* ---------- store ---------- */
function plSave(){jset("v3_playlists",PL.list)}
(function load(){
 const v=jget("v3_playlists",null);
 if(Array.isArray(v)){PL.list=v;return}
 const old=jget("v2_aipl",[]);   // copy (never delete) Stage-2 saved/AI playlists
 PL.list=(Array.isArray(old)?old:[]).map(p=>({id:p.id||plId(),name:plS(p.name||"Playlist",60),created:p.t||Date.now(),updated:p.t||Date.now(),
  tracks:(p.tracks||[]).map(t=>plNormTrack({src:"resolve",id:t.id,title:t.title,artist:t.artist,art:t.art,url:t.url})).filter(Boolean)}));
 plSave();
})();
function plCreate(name,tracks){
 const p={id:plId(),name:plS(name,60)||"My playlist",created:Date.now(),updated:Date.now(),tracks:(tracks||[]).map(plNormTrack).filter(Boolean).slice(0,300)};
 PL.list.unshift(p);plSave();return p;
}
const plGet=id=>PL.list.find(p=>p.id===id);
function plAdd(id,track){
 const p=plGet(id);if(!p||!track)return false;
 if(p.tracks.some(x=>plSame(x,track))){toast("Already in “"+p.name+"”");return false}
 if(p.tracks.length>=300){toast("Playlist is full (300 songs)");return false}
 p.tracks.push(track);p.updated=Date.now();plSave();toast("Added to “"+p.name+"” ✓");return true;
}
function plDelete(id){PL.list=PL.list.filter(p=>p.id!==id);plSave()}
function savePlaylist(name,tracks){   // used by VIBEX AI "Save as playlist"
 const p=plCreate(name||"My VIBEX mix",tracks.map(t=>({src:"resolve",id:t.id,title:t.title,artist:t.artist,art:t.art,url:t.url})));
 renderPlaylists();return p;
}

/* ---------- playback (phone songs and online songs are separate engines, so a mixed list plays the side you start on) ---------- */
function plLocalIndex(t){
 if(t.k!=null){const i=songs.findIndex(s=>s.key===t.k);if(i>=0)return i}
 if(t.src&&t.src!=="meta")return -1;
 const nt=plN(t.title),na=plN(t.artist);
 return songs.findIndex(s=>plN(dn(s))===nt&&(!na||!s.artist||plN(s.artist)===na));
}
function plOnlineItem(t){
 const base={id:t.id||("m:"+plN(t.title+" "+t.artist).slice(0,60)),title:t.title,artist:t.artist,art:t.art,url:t.url};
 if(t.src==="youtube"&&t.vid)return Object.assign(base,{src:"youtube",vid:t.vid});
 if(t.src==="audius"&&t.aid)return Object.assign(base,{src:"audius",aid:t.aid});
 if(t.src==="apple"&&t.url)return Object.assign(base,{src:"apple"});
 if(t.src==="radio"&&t.url)return Object.assign(base,{src:"radio"});
 return Object.assign(base,{src:"resolve"});
}
function plPlay(tracks,start,shuf){
 let e=(tracks||[]).map(t=>{const i=plLocalIndex(t);return i>=0?{l:i}:{o:plOnlineItem(t)}});
 if(!e.length)return toast("This playlist is empty");
 if(shuf)for(let i=e.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[e[i],e[j]]=[e[j],e[i]]}
 const at=Math.max(0,Math.min(start||0,e.length-1)),first=e[at];
 if(first.l!=null){
  const rest=e.slice(at+1).filter(x=>x.l!=null).map(x=>x.l);
  loadSong(first.l);qSetFromIndexes(rest);
  const on=e.filter(x=>x.o).length;if(on)toast(on+" online song"+(on>1?"s":"")+" play separately from your phone songs");
 }else{
  const list=e.filter(x=>x.o).map(x=>x.o),n=list.findIndex(x=>x.id===first.o.id);
  onlineList=list;playOnline(Math.max(0,n));
 }
}

/* ---------- smart playlists ---------- */
const MOODS=[["chill","🌙","Chill",/ambient|chill|lounge|lo-?fi|acoustic|jazz|classical|new age|soft|easy|meditat|instrumental|soul/i],
 ["party","🎉","Party",/dance|pop|house|techno|trance|electro|edm|disco|hip|rap|club|funk|punjabi|bhangra/i],
 ["focus","🎯","Focus",/ambient|classical|instrumental|piano|study|lo-?fi|new age|meditat/i],
 ["workout","💪","Workout",/rock|metal|hip|rap|edm|electro|techno|dance|punk|hard|trance|drum/i],
 ["romantic","💕","Romantic",/romantic|love|r&b|soul|ballad|acoustic|jazz|bollywood|ghazal/i],
 ["night","🌃","Late night",/sad|blues|slow|jazz|soul|ghazal|ambient|trip-hop|lo-?fi/i]];
function smartLists(){
 const out=[],loc=f=>songs.map((s,i)=>i).filter(f).map(plTrackFromSong).filter(Boolean);
 const seen=new Set(),rec=[];
 for(const h of VQ.hist){
  if(h.src==="radio")continue;
  const k=h.k!=null?"k"+h.k:h.id;if(seen.has(k))continue;seen.add(k);
  const t=h.k!=null?(songs.find(s=>s.key===h.k)?plTrackFromSong(songs.findIndex(s=>s.key===h.k)):null):plTrackFromOnline(h.tr);
  if(t)rec.push(t);if(rec.length>=40)break;
 }
 out.push({id:"recent",emoji:"◷",name:"Recently played",tracks:rec});
 out.push({id:"most",emoji:"🔥",name:"Most played",tracks:songs.map((s,i)=>i).filter(i=>(plays[songs[i].key]||0)>0).sort((a,b)=>plays[songs[b].key]-plays[songs[a].key]).slice(0,40).map(plTrackFromSong).filter(Boolean)});
 out.push({id:"liked",emoji:"♥",name:"Liked songs",tracks:loc(i=>liked.has(i))});
 MOODS.forEach(([id,e,n,re])=>out.push({id:"mood-"+id,emoji:e,name:n+" mood",mood:n,tracks:loc(i=>re.test(songs[i].genre||""))}));
 const g={};songs.forEach((s,i)=>{if(s.genre)(g[s.genre]=g[s.genre]||[]).push(i)});
 Object.keys(g).sort((a,b)=>g[b].length-g[a].length).slice(0,12).forEach(n=>out.push({id:"genre-"+n,emoji:"🎼",name:n,genre:true,tracks:g[n].map(plTrackFromSong).filter(Boolean)}));
 return out;
}

/* ---------- picker: add a song to a playlist ---------- */
let pickTrack=null;
function openPlaylistPicker(track){
 if(!track)return toast("Play or choose a song first");
 pickTrack=track;renderPicker();vxSheet("pickerSheet",true);
}
function renderPicker(){
 const box=vxEl("pkBody");box.innerHTML="";
 const row=plMk("div","chips");const inp=plMk("input","keyin");inp.placeholder="New playlist name";inp.maxLength=60;
 const b=plMk("button","chip on","＋ Create & add");
 b.onclick=()=>{const p=plCreate(inp.value||"My playlist",[pickTrack]);toast("Added to “"+p.name+"” ✓");vxSheet("pickerSheet",false);renderPlaylists()};
 row.append(inp,b);box.append(row);
 if(!PL.list.length){box.append(plMk("div","note","You have no playlists yet — create one above."));return}
 PL.list.forEach(p=>box.append(qRow(plArt(p.tracks[0]||{}),p.name,p.tracks.length+" songs",[["＋",()=>{plAdd(p.id,pickTrack);vxSheet("pickerSheet",false);renderPlaylists()},"Add"]],()=>{plAdd(p.id,pickTrack);vxSheet("pickerSheet",false);renderPlaylists()})));
}

/* ---------- sharing / export / import ---------- */
function plShareData(p){
 return{v:1,app:"VIBEX",name:p.name,tracks:p.tracks.slice(0,300).map(t=>{
  const o={title:t.title,artist:t.artist};if(t.album)o.album=t.album;
  if(t.k==null&&(t.src==="youtube"||t.src==="audius")){o.src=t.src;if(t.id)o.id=t.id;if(t.vid)o.vid=t.vid;if(t.aid)o.aid=t.aid}
  return o;
 })};   // metadata only — audio files are never shared
}
const b64e=o=>{const by=new TextEncoder().encode(JSON.stringify(o));let s="";by.forEach(c=>s+=String.fromCharCode(c));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
const b64d=t=>{t=t.replace(/-/g,"+").replace(/_/g,"/");while(t.length%4)t+="=";const s=atob(t);return JSON.parse(new TextDecoder().decode(Uint8Array.from(s,c=>c.charCodeAt(0))))};
function plLink(p){
 const d=plShareData(p);let n=d.tracks.length,link;
 for(;;){link=location.origin+"/#pl="+b64e(Object.assign({},d,{tracks:d.tracks.slice(0,n)}));if(link.length<=6500||n<=1)break;n=Math.floor(n*.75)}
 return{link,count:n,total:d.tracks.length};
}
async function plCopy(text){
 try{await navigator.clipboard.writeText(text);return true}catch(e){}
 try{const ta=plMk("textarea");ta.value=text;ta.style.cssText="position:fixed;opacity:0";document.body.append(ta);ta.select();const ok=document.execCommand("copy");ta.remove();return ok}catch(e){return false}
}
async function plShare(p){
 const l=plLink(p),text="🎧 “"+p.name+"” on VIBEX — "+p.tracks.length+" songs\n"+p.tracks.slice(0,5).map(t=>"• "+t.title+(t.artist?" — "+t.artist:"")).join("\n");
 if(navigator.share){try{await navigator.share({title:p.name,text,url:l.link});return}catch(e){if(e&&e.name==="AbortError")return}}
 toast(await plCopy(l.link)?"Link copied (sharing isn't supported here)":"Couldn't share — use Export instead");
}
async function plCopyLink(p){
 const l=plLink(p);
 toast(await plCopy(l.link)?(l.count<l.total?"Link copied (first "+l.count+" songs — use Export for all)":"Link copied ✓"):"Couldn't copy the link");
}
function plExport(p){
 const blob=new Blob([JSON.stringify(plShareData(p),null,1)],{type:"application/json"}),a=plMk("a");
 a.href=URL.createObjectURL(blob);a.download="vibex-"+(plN(p.name).replace(/\s+/g,"-")||"playlist")+".json";
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("Playlist file saved");
}
function plParse(text){
 text=String(text||"").trim();
 if(!text)throw new Error("Nothing to import");
 if(text.length>400000)throw new Error("That file is too large");
 const m=text.match(/#pl=([A-Za-z0-9_-]{4,})/);let obj;
 try{obj=m?b64d(m[1]):JSON.parse(text)}catch(e){throw new Error("That isn't a valid VIBEX playlist")}
 if(Array.isArray(obj))obj={v:1,app:"VIBEX",name:"Imported playlist",tracks:obj};
 if(!obj||typeof obj!=="object"||!Array.isArray(obj.tracks))throw new Error("That isn't a VIBEX playlist");
 if(obj.app&&obj.app!=="VIBEX")throw new Error("That isn't a VIBEX playlist");
 if(obj.v!=null&&obj.v!==1)throw new Error("Unsupported playlist version");
 const tracks=obj.tracks.slice(0,300).map(t=>{
  if(!t||typeof t!=="object")return null;
  return plNormTrack({title:t.title,artist:t.artist,album:t.album,src:(t.src==="youtube"||t.src==="audius")?t.src:"meta",id:t.id,vid:t.vid,aid:t.aid});   // art/url/local keys are never imported
 }).filter(Boolean);
 if(!tracks.length)throw new Error("No valid songs found");
 return{name:plS(obj.name,60)||"Imported playlist",tracks};
}
let impData=null;
function openImport(text){
 vxEl("impText").value=text||"";vxEl("impErr").textContent="";impData=null;
 vxEl("impPreview").innerHTML="";vxEl("impGo").style.display="none";vxSheet("importSheet",true);
 if(text)previewImport();
}
function previewImport(){
 const box=vxEl("impPreview"),err=vxEl("impErr");box.innerHTML="";err.textContent="";impData=null;vxEl("impGo").style.display="none";
 try{impData=plParse(vxEl("impText").value)}catch(e){err.textContent=e.message;return}
 const nm=plMk("input","keyin");nm.value=impData.name;nm.maxLength=60;nm.oninput=()=>{impData.name=plS(nm.value,60)||"Imported playlist"};
 box.append(nm,plMk("div","note",impData.tracks.length+" songs · metadata only (no audio is shared). They will be matched to your phone songs or found online when played."));
 impData.tracks.slice(0,50).forEach(t=>box.append(qRow("",t.title,t.artist,[],null)));
 if(impData.tracks.length>50)box.append(plMk("div","note","…and "+(impData.tracks.length-50)+" more"));
 vxEl("impGo").style.display="";
}
vxEl("impPreviewBtn").onclick=previewImport;
vxEl("impGo").onclick=()=>{
 if(!impData)return;const p=plCreate(impData.name,impData.tracks);vxSheet("importSheet",false);toast("Imported “"+p.name+"” ✓");
 plView={id:p.id};vxSheet("playlistsSheet",true);renderPlaylists();
};
vxEl("impFile").onchange=async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 if(f.size>400000){vxEl("impErr").textContent="That file is too large";return}
 vxEl("impText").value=await f.text();previewImport();
};
function checkHash(){
 if(!/^#pl=/.test(location.hash))return;
 const h=location.hash;try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}
 openImport(h);
}
addEventListener("hashchange",checkHash);
restored.then(()=>setTimeout(checkHash,2600));

/* ---------- Playlists sheet ---------- */
function openPlaylists(tab){if(tab)plTab=tab;plView=null;vxSheet("playlistsSheet",true);renderPlaylists()}
function renderPlaylists(){
 if(!vxEl("playlistsSheet").classList.contains("show"))return;
 const box=vxEl("plBody");box.innerHTML="";
 if(plView)return renderDetail(box);
 const tabs=plMk("div","chips");
 [["mine","My playlists"],["smart","Smart"]].forEach(([k,l])=>{const b=plMk("button","chip"+(plTab===k?" on":""),l);b.onclick=()=>{plTab=k;renderPlaylists()};tabs.append(b)});
 box.append(tabs);
 plTab==="mine"?renderMine(box):renderSmart(box);
}
function renderMine(box){
 const row=plMk("div","chips");const inp=plMk("input","keyin");inp.placeholder="New playlist name";inp.maxLength=60;
 const mk=plMk("button","chip on","＋ Create");
 const create=()=>{const p=plCreate(inp.value||"My playlist",[]);plView={id:p.id};renderPlaylists()};
 mk.onclick=create;inp.onkeydown=e=>{if(e.key==="Enter")create()};
 const imp=plMk("button","chip","⬆ Import");imp.onclick=()=>openImport("");
 row.append(inp,mk,imp);box.append(row);
 const mine=[...plist].filter(i=>songs[i]);
 box.append(qRow("","☷ My Playlist (phone songs)",mine.length+" song"+(mine.length===1?"":"s"),
  [["▶",()=>{if(!mine.length)return toast("Your playlist is empty");vxSheet("playlistsSheet",false);loadSong(mine[0]);qSetFromIndexes(mine.slice(1))},"Play"],
   ["↗",()=>{vxSheet("playlistsSheet",false);document.querySelector('.nav [data-view="playlist"]').click()},"Open"]],null));
 if(!PL.list.length)box.append(plMk("div","note","Create a playlist, or use ⋯ → “Add to playlist…” on any song. Saved AI playlists appear here too."));
 PL.list.forEach(p=>box.append(qRow(plArt(p.tracks[0]||{}),p.name,p.tracks.length+" song"+(p.tracks.length===1?"":"s")+" · "+dayLabel(p.updated||p.created),
  [["▶",()=>{vxSheet("playlistsSheet",false);plPlay(p.tracks,0)},"Play"],["⋯",()=>{plView={id:p.id};renderPlaylists()},"Edit"]],()=>{plView={id:p.id};renderPlaylists()})));
}
function renderSmart(box){
 const lists=smartLists();
 lists.forEach(l=>{
  const btns=[["▶",()=>{if(!l.tracks.length)return toast("No songs here yet");vxSheet("playlistsSheet",false);plPlay(l.tracks,0)},"Play"]];
  if(l.mood)btns.push(["✦",()=>{vxSheet("playlistsSheet",false);VXAI.open();VXAI.send("Make me a "+l.mood.toLowerCase()+" playlist with Hindi and English songs")},"Ask VIBEX AI"]);
  box.append(qRow("",l.emoji+" "+l.name,l.tracks.length+" song"+(l.tracks.length===1?"":"s")+(l.mood&&!l.tracks.length?" · tap ✦ to ask AI":""),btns,()=>{plView={smart:l.id};renderPlaylists()}));
 });
 if(!songs.some(s=>s.genre))box.append(plMk("div","note","Mood and genre playlists use the genre tag inside your songs. None found yet — ✦ asks VIBEX AI instead. (Tags are read once in the background.)"));
 const row=plMk("div","chips");const inp=plMk("input","keyin");inp.placeholder="Describe a playlist for AI…";inp.maxLength=120;
 const go=plMk("button","chip on","✦ Generate");
 go.onclick=()=>{const t=inp.value.trim();if(!t)return toast("Describe the playlist first");vxSheet("playlistsSheet",false);VXAI.open();VXAI.send("Create a playlist: "+t)};
 row.append(inp,go);box.append(plMk("h4",null,"✦ AI-generated playlist"),row);
}
function renderDetail(box){
 let p=null,smart=null;
 if(plView.smart){smart=smartLists().find(l=>l.id===plView.smart);if(!smart){plView=null;return renderPlaylists()}}
 else{p=plGet(plView.id);if(!p){plView=null;return renderPlaylists()}}
 const name=p?p.name:smart.emoji+" "+smart.name,tracks=p?p.tracks:smart.tracks;
 const back=plMk("button","chip","← Back");back.onclick=()=>{plView=null;renderPlaylists()};box.append(back);
 if(p){const inp=plMk("input","keyin pl-name");inp.value=p.name;inp.maxLength=60;inp.setAttribute("aria-label","Playlist name");
  inp.onchange=()=>{p.name=plS(inp.value,60)||p.name;p.updated=Date.now();plSave();toast("Renamed ✓")};box.append(inp)}
 else box.append(plMk("h4",null,name));
 box.append(plMk("div","note",tracks.length+" song"+(tracks.length===1?"":"s")));
 const act=plMk("div","chips");
 const add=(l,fn,cls)=>{const b=plMk("button","chip"+(cls?" "+cls:""),l);b.onclick=fn;act.append(b)};
 add("▶ Play",()=>{vxSheet("playlistsSheet",false);plPlay(tracks,0)},"on");
 add("🔀 Shuffle",()=>{vxSheet("playlistsSheet",false);plPlay(tracks,0,true)});
 if(p){
  add("↗ Share",()=>plShare(p));add("⧉ Copy link",()=>plCopyLink(p));add("⬇ Export",()=>plExport(p));
  add("🗑 Delete",()=>{if(confirm("Delete “"+p.name+"”?")){plDelete(p.id);plView=null;renderPlaylists()}});
 }else add("💾 Save as playlist",()=>{if(!tracks.length)return toast("Nothing to save");const n=plCreate(smart.name,tracks);toast("Saved “"+n.name+"” ✓");plView={id:n.id};renderPlaylists()});
 box.append(act);
 if(!tracks.length)box.append(plMk("div","empty","No songs yet.<br>Use ⋯ → “Add to playlist…” on a song, or ＋ on online results."));
 tracks.slice(0,150).forEach((t,n)=>{
  const btns=p?[["▲",()=>{if(n>0){[p.tracks[n-1],p.tracks[n]]=[p.tracks[n],p.tracks[n-1]];p.updated=Date.now();plSave();renderPlaylists()}},"Move up"],
   ["▼",()=>{if(n<p.tracks.length-1){[p.tracks[n+1],p.tracks[n]]=[p.tracks[n],p.tracks[n+1]];p.updated=Date.now();plSave();renderPlaylists()}},"Move down"],
   ["✕",()=>{p.tracks.splice(n,1);p.updated=Date.now();plSave();renderPlaylists()},"Remove"]]:[];
  box.append(qRow(plArt(t),t.title,t.artist||"",btns,()=>{vxSheet("playlistsSheet",false);plPlay(tracks,n)}));
 });
 if(tracks.length>150)box.append(plMk("div","note","Showing the first 150 songs."));
}
vxEl("plImport").onclick=()=>openImport("");

/* ---------- background genre scan for songs added before v3 (once per song, one at a time) ---------- */
async function plReadGenre(file){
 try{
  const h=new Uint8Array(await file.slice(0,10).arrayBuffer());
  if(h[0]!==0x49||h[1]!==0x44||h[2]!==0x33||h[3]<3)return "";
  const ver=h[3],size=((h[6]&127)<<21)|((h[7]&127)<<14)|((h[8]&127)<<7)|(h[9]&127);
  if(size<=0)return "";
  const b=new Uint8Array(await file.slice(10,10+Math.min(size,262144)).arrayBuffer()),dv=new DataView(b.buffer);
  let p=0;
  if(h[5]&0x40)p=ver===4?(((b[0]&127)<<21)|((b[1]&127)<<14)|((b[2]&127)<<7)|(b[3]&127)):dv.getUint32(0)+4;
  while(p+10<=b.length){
   const id=String.fromCharCode(b[p],b[p+1],b[p+2],b[p+3]);if(!/^[A-Z0-9]{4}$/.test(id))break;
   const fs=ver===4?(((b[p+4]&127)<<21)|((b[p+5]&127)<<14)|((b[p+6]&127)<<7)|(b[p+7]&127)):dv.getUint32(p+4);
   if(id==="TCON")return cleanGenre(decodeText(b.subarray(p+10,p+10+fs)));
   if(!fs||p+10+fs>b.length)break;p+=10+fs;
  }
 }catch(e){}
 return "";
}
async function plScanGenres(){
 for(const s of songs.slice()){
  if(s.g||!s.blob)continue;
  const g=await plReadGenre(s.blob);s.genre=g;s.g=1;
  try{dbRun("readwrite",st=>{const q=st.get(s.key);q.onsuccess=()=>{if(q.result){q.result.genre=g;q.result.g=1;st.put(q.result,s.key)}};return q})}catch(e){}
  await new Promise(r=>setTimeout(r,80));
 }
}
restored.then(()=>setTimeout(()=>{plScanGenres().then(()=>{if(vxEl("playlistsSheet").classList.contains("show"))renderPlaylists()})},5000));
document.addEventListener("vx-reload",()=>{const v=jget("v3_playlists",[]);PL.list=Array.isArray(v)?v:[];renderPlaylists()});
