/* VIBEX Live Listening Rooms — LOCAL DEMO.
   Rooms, codes, participants, shared playlist and song suggestions work and are saved on THIS device only.
   There is no real-time server configured, so devices are never connected and playback is NOT synchronised.
   A room can be shared as a one-time snapshot copy (metadata only, never audio). */
const RM={list:[],dev:""};
let rmOpen=null;
const rmS=(v,n)=>String(v==null?"":v).replace(/[\u0000-\u001F]/g," ").trim().slice(0,n);
(function load(){
 RM.dev=jget("v3_devid",null);
 if(typeof RM.dev!=="string"||!/^[a-z0-9]{8}$/.test(RM.dev)){RM.dev=Math.random().toString(36).slice(2,10).padEnd(8,"x");jset("v3_devid",RM.dev)}
 rmReload();
})();
function rmReload(){
 const v=jget("v3_rooms",[]);
 RM.list=(Array.isArray(v)?v:[]).filter(r=>r&&/^[A-Z2-9]{6}$/.test(r.code)).map(r=>({code:r.code,name:rmS(r.name,40)||"Room",host:rmS(r.host,12),created:Number(r.created)||Date.now(),snapshot:!!r.snapshot,
  members:(Array.isArray(r.members)?r.members:[]).slice(0,30).map(m=>({id:rmS(m.id,12),name:rmS(m.name,24),guest:!!m.guest})),
  tracks:(Array.isArray(r.tracks)?r.tracks:[]).map(t=>{const n=plNormTrack(t);if(n&&t.by)n.by=rmS(t.by,24);return n}).filter(Boolean).slice(0,200),
  sugg:(Array.isArray(r.sugg)?r.sugg:[]).slice(0,100).map(x=>({track:plNormTrack(x.track),by:rmS(x.by,24),up:(Array.isArray(x.up)?x.up:[]).map(u=>rmS(u,24)).slice(0,30)})).filter(x=>x.track)}));
}
const rmSave=()=>jset("v3_rooms",RM.list.map(r=>({...r,tracks:r.tracks.map(t=>({...t,by:t.by})),sugg:r.sugg})));
const rmGet=c=>RM.list.find(r=>r.code===c);
const rmMe=()=>({id:RM.dev,name:(typeof PROF!=="undefined"&&PROF.d.name)||"Me"});
function rmCode(){const A="ABCDEFGHJKMNPQRSTUVWXYZ23456789";for(;;){let c="";for(let i=0;i<6;i++)c+=A[Math.floor(Math.random()*A.length)];if(!rmGet(c))return c}}
function rmCreate(name,tracks,snapshot){
 const r={code:rmCode(),name:rmS(name,40)||"My room",host:RM.dev,created:Date.now(),snapshot:!!snapshot,members:[Object.assign(rmMe(),{guest:false})],tracks:(tracks||[]).map(plNormTrack).filter(Boolean),sugg:[]};
 RM.list.unshift(r);rmSave();return r;
}
function rmJoin(code){
 code=String(code||"").toUpperCase().replace(/[^A-Z2-9]/g,"");
 const r=rmGet(code);
 if(!r)return{err:"No room with code “"+code+"” exists on this device. Rooms from other phones can't be joined live (no real-time server is set up) — ask them to share a snapshot link instead."};
 if(!r.members.some(m=>m.id===RM.dev)){r.members.push(Object.assign(rmMe(),{guest:false}));rmSave()}
 return{room:r};
}
const rmMk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
function openRooms(){rmOpen=null;rmReload();vxSheet("roomsSheet",true);rmRender()}
function rmRender(){
 if(!vxEl("roomsSheet").classList.contains("show"))return;
 const box=vxEl("roomsBody");box.innerHTML="";
 const ban=rmMk("div","demo-banner");
 ban.append(rmMk("b",null,"LOCAL DEMO · "),document.createTextNode("Rooms live only on this phone. No real-time server is configured, so other devices can't join live and playback is not synchronised. Share a snapshot copy to send a room's song list."));
 box.append(ban);
 if(rmOpen){const r=rmGet(rmOpen);if(r)return rmRoom(box,r);rmOpen=null}
 const row=rmMk("div","chips"),inp=rmMk("input","keyin");inp.placeholder="New room name";inp.maxLength=40;
 const mk=rmMk("button","chip on","＋ Create room");
 const go=()=>{const r=rmCreate(inp.value||"My room",[]);rmOpen=r.code;rmRender()};mk.onclick=go;inp.onkeydown=e=>{if(e.key==="Enter")go()};
 row.append(inp,mk);box.append(row);
 const jr=rmMk("div","chips"),ji=rmMk("input","keyin");ji.placeholder="Room code (6 letters/numbers)";ji.maxLength=8;ji.style.textTransform="uppercase";
 const jb=rmMk("button","chip","Join");const err=rmMk("p","err");
 const jgo=()=>{const x=rmJoin(ji.value);if(x.err){err.textContent=x.err;return}rmOpen=x.room.code;rmRender()};jb.onclick=jgo;ji.onkeydown=e=>{if(e.key==="Enter")jgo()};
 jr.append(ji,jb);box.append(jr,err);
 if(!RM.list.length)box.append(rmMk("div","empty","No rooms yet.<br>Create one to collect songs and suggestions."));
 RM.list.forEach(r=>box.append(qRow("","🎧 "+r.name,r.code+" · "+r.members.length+" member"+(r.members.length===1?"":"s")+" · "+r.tracks.length+" songs"+(r.snapshot?" · snapshot":""),[["›",()=>{rmOpen=r.code;rmRender()},"Open"]],()=>{rmOpen=r.code;rmRender()})));
}
function rmRoom(box,r){
 const back=rmMk("button","chip","← All rooms");back.onclick=()=>{rmOpen=null;rmRender()};box.append(back);
 box.append(rmMk("h3","rm-title","🎧 "+r.name));
 const code=rmMk("button","rm-code",r.code);code.setAttribute("aria-label","Room code "+r.code+" — tap to copy");
 code.onclick=async()=>toast(await plCopy(r.code)?"Room code copied":"Couldn't copy");
 const cw=rmMk("div","chips");cw.append(code,rmMk("small","muted","Room code (works on this device only)"));box.append(cw);
 /* participants */
 box.append(rmMk("h4",null,"👥 Participants"));
 r.members.forEach((m,i)=>{
  const btns=m.guest?[["✕",()=>{r.members.splice(i,1);rmSave();rmRender()},"Remove guest"]]:[];
  box.append(qRow("",m.name+(m.id===RM.dev?" (you)":""),m.guest?"Guest added by hand — not connected":(m.id===RM.dev?"On this device":"Imported member"),btns,null));
 });
 if(r.members.length<30){
  const gr=rmMk("div","chips"),gi=rmMk("input","keyin");gi.placeholder="Add a guest name (demo)";gi.maxLength=24;
  const gb=rmMk("button","chip","＋ Add guest");gb.onclick=()=>{const n=rmS(gi.value,24);if(!n)return;r.members.push({id:"g"+Math.random().toString(36).slice(2,8),name:n,guest:true});rmSave();rmRender()};
  gr.append(gi,gb);box.append(gr,rmMk("div","note","Guests are labels you add yourself so you can try suggestions and votes. They are not real connected users."));
 }
 /* shared playlist */
 box.append(rmMk("h4",null,"🎼 Shared playlist ("+r.tracks.length+")"));
 const act=rmMk("div","chips");
 const ab=(l,fn,c)=>{const b=rmMk("button","chip"+(c?" "+c:""),l);b.onclick=fn;act.append(b)};
 ab("▶ Play",()=>{vxSheet("roomsSheet",false);plPlay(r.tracks,0)},"on");
 ab("＋ Current song",()=>{const t=plCurrentTrack();if(!t)return toast("Play a song first");if(r.tracks.some(x=>plSame(x,t)))return toast("Already in this room");r.tracks.push(Object.assign(t,{by:rmMe().name}));rmSave();rmRender()});
 ab("＋ From a playlist",()=>rmPickPlaylist(r));
 ab("💾 Save as playlist",()=>{if(!r.tracks.length)return toast("Nothing to save");plCreate(r.name,r.tracks);toast("Saved to Playlists ✓")});
 box.append(act);
 if(!r.tracks.length)box.append(rmMk("div","note","No songs yet. Add the current song, a playlist, or accept a suggestion."));
 r.tracks.forEach((t,n)=>box.append(qRow(plArt(t),t.title,(t.artist||"")+(t.by?" · added by "+t.by:""),[["✕",()=>{r.tracks.splice(n,1);rmSave();rmRender()},"Remove"]],()=>{vxSheet("roomsSheet",false);plPlay(r.tracks,n)})));
 /* suggestions */
 box.append(rmMk("h4",null,"💡 Song suggestions ("+r.sugg.length+")"));
 const sr=rmMk("div","chips"),si=rmMk("input","keyin");si.placeholder="Title — Artist";si.maxLength=160;
 const sel=rmMk("select","sortsel");r.members.forEach(m=>{const o=rmMk("option",null,m.name);o.value=m.name;sel.append(o)});
 const sb=rmMk("button","chip on","Suggest");
 const addS=track=>{
  if(!track)return;if(r.sugg.some(x=>plSame(x.track,track))||r.tracks.some(x=>plSame(x,track)))return toast("Already suggested or added");
  r.sugg.unshift({track,by:rmS(sel.value,24)||rmMe().name,up:[]});rmSave();rmRender();
 };
 sb.onclick=()=>{
  const v=rmS(si.value,160);if(!v)return;
  const parts=v.split(/\s+[—–-]\s+/);addS(plNormTrack({title:parts[0],artist:parts.slice(1).join(" - "),src:"meta"}));
 };
 si.onkeydown=e=>{if(e.key==="Enter")sb.onclick()};
 const sc=rmMk("button","chip","＋ Suggest current song");sc.onclick=()=>{const t=plCurrentTrack();if(!t)return toast("Play a song first");addS(t)};
 sr.append(si,sel,sb,sc);box.append(sr);
 r.sugg.forEach((x,n)=>{
  const voters=new Set(x.up);
  const row=qRow(plArt(x.track),x.track.title,(x.track.artist||"")+" · suggested by "+x.by+" · 👍 "+voters.size,
   [["👍",()=>{const me=rmS(sel.value,24)||rmMe().name;voters.has(me)?x.up.splice(x.up.indexOf(me),1):x.up.push(me);rmSave();rmRender()},"Vote"],
    ["✓",()=>{r.tracks.push(Object.assign({},x.track,{by:x.by}));r.sugg.splice(n,1);rmSave();rmRender()},"Add to playlist"],
    ["✕",()=>{r.sugg.splice(n,1);rmSave();rmRender()},"Dismiss"]],null);
  box.append(row);
 });
 /* sync status + sharing */
 box.append(rmMk("h4",null,"📡 Playback sync"));
 const un=rmMk("div","note","Unavailable — synchronising playback between devices needs a real-time backend, and none is configured in this build. Each person plays the shared playlist on their own phone.");box.append(un);
 box.append(rmMk("h4",null,"↗ Share a snapshot"));
 const sh=rmMk("div","chips");
 const snap=()=>({v:1,app:"VIBEX-ROOM",name:r.name,tracks:r.tracks.slice(0,150).map(t=>{const o={title:t.title,artist:t.artist};if(t.k==null&&(t.src==="youtube"||t.src==="audius")){o.src=t.src;if(t.id)o.id=t.id;if(t.vid)o.vid=t.vid;if(t.aid)o.aid=t.aid}return o})});
 const link=()=>{let d=snap(),l;for(;;){l=location.origin+"/#room="+b64e(d);if(l.length<=6500||d.tracks.length<=1)return l;d.tracks=d.tracks.slice(0,Math.floor(d.tracks.length*.75))}};
 const s1=rmMk("button","chip","↗ Share link");s1.onclick=async()=>{const l=link(),text="Join my VIBEX room “"+r.name+"” (song list copy, "+r.tracks.length+" songs)";if(navigator.share){try{await navigator.share({title:r.name,text,url:l});return}catch(e){if(e&&e.name==="AbortError")return}}toast(await plCopy(l)?"Link copied":"Couldn't copy")};
 const s2=rmMk("button","chip","⧉ Copy link");s2.onclick=async()=>toast(await plCopy(link())?"Link copied":"Couldn't copy");
 sh.append(s1,s2);box.append(sh,rmMk("div","note","The link carries song names and artists only (never audio). Whoever opens it gets their own separate copy — it is not a live connection."));
 const del=rmMk("button","chip","🗑 Delete room");del.onclick=()=>{if(confirm("Delete “"+r.name+"”?")){RM.list=RM.list.filter(x=>x!==r);rmSave();rmOpen=null;rmRender()}};box.append(del);
}
function rmPickPlaylist(r){
 const box=vxEl("pkBody");box.innerHTML="";
 if(!PL.list.length)box.append(rmMk("div","note","You have no playlists yet."));
 PL.list.forEach(p=>box.append(qRow(plArt(p.tracks[0]||{}),p.name,p.tracks.length+" songs",[["＋",()=>add(p),"Add all"]],()=>add(p))));
 function add(p){let n=0;p.tracks.forEach(t=>{if(r.tracks.length<200&&!r.tracks.some(x=>plSame(x,t))){r.tracks.push(Object.assign({},t,{by:rmMe().name}));n++}});rmSave();vxSheet("pickerSheet",false);toast(n+" song"+(n===1?"":"s")+" added");rmRender()}
 vxEl("pickerSheet").querySelector("h3").textContent="🎼 Add playlist to room";vxSheet("pickerSheet",true);
}
new MutationObserver(()=>{const h=vxEl("pickerSheet").querySelector("h3");if(!vxEl("pickerSheet").classList.contains("show"))h.textContent="🎼 Add to playlist"}).observe(vxEl("pickerSheet"),{attributes:true,attributeFilter:["class"]});
/* import a room snapshot from a #room= link (validated; creates a separate local copy) */
function rmCheckHash(){
 if(!/^#room=/.test(location.hash))return;
 const h=location.hash;try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}
 try{
  const o=b64d(h.slice(6));
  if(!o||o.app!=="VIBEX-ROOM"||o.v!==1||!Array.isArray(o.tracks))throw 0;
  const tracks=o.tracks.slice(0,150).map(t=>t&&typeof t==="object"?plNormTrack({title:t.title,artist:t.artist,src:(t.src==="youtube"||t.src==="audius")?t.src:"meta",id:t.id,vid:t.vid,aid:t.aid}):null).filter(Boolean);
  if(!tracks.length)throw 0;
  if(confirm("Import room “"+rmS(o.name,40)+"” as a local copy ("+tracks.length+" songs)?\nThis is a snapshot, not a live connection.")){
   const r=rmCreate(rmS(o.name,40)||"Shared room",tracks,true);rmOpen=r.code;vxSheet("roomsSheet",true);rmRender();
  }
 }catch(e){toast("That room link isn't valid")}
}
addEventListener("hashchange",rmCheckHash);restored.then(()=>setTimeout(rmCheckHash,2800));
addEventListener("storage",e=>{if(e.key==="v3_rooms"){rmReload();rmRender()}});
document.addEventListener("vx-reload",()=>{rmReload();rmRender()});
