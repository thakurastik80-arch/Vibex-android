/* VIBEX Radio: genre + mood stations from the public Radio Browser directory (via /.netlify/functions/radio, direct fallback). */
const RADIO_GENRES=[["bollywood","Bollywood"],["hindi","Hindi"],["punjabi","Punjabi"],["tamil","Tamil"],["telugu","Telugu"],["pop","Pop"],["rock","Rock"],["hiphop","Hip-Hop"],["electronic","Electronic"],["jazz","Jazz"],["classical","Classical"],["lofi","Lo-fi"],["devotional","Devotional"]];
const RADIO_MOODS=[["chill","🌙 Chill"],["party","🎉 Party"],["focus","🎯 Focus"],["workout","💪 Workout"],["romantic","💕 Romantic"],["relax","🧘 Relax"]];
const RADIO_TAG={hiphop:"hip hop",chill:"chillout",party:"dance",focus:"ambient",workout:"edm",relax:"lounge"};
const RD={key:"",list:[],status:"idle",err:"",seq:0,cache:{}};
let rrAt=0,rrN=0;
const radioFavs=()=>{const a=jget("v3_radiofav",[]);return Array.isArray(a)?a:[]};
const radioIsRadio=()=>isOnline()&&onlineList[onlineIdx]&&onlineList[onlineIdx].src==="radio";
const radioItem=s=>({src:"radio",id:"r:"+s.id,title:s.name,artist:s.meta||"Live radio",art:s.art,url:s.url,rid:s.id});

function radioShapeRaw(raw){   // used only when the Netlify function isn't available (direct directory call)
 const seen=new Set(),out=[];
 (Array.isArray(raw)?raw:[]).forEach(r=>{
  const url=r.url_resolved||r.url;
  if(!r||!/^https:\/\//.test(url||"")||r.hls===1||r.lastcheckok===0)return;
  const nk=String(r.name||"").toLowerCase().replace(/[^a-z0-9]+/g,"");if(!nk||seen.has(nk)||out.length>=25)return;seen.add(nk);
  out.push({id:String(r.stationuuid||nk).replace(/[^\w-]/g,"").slice(0,60),name:String(r.name).slice(0,80),url,art:/^https:\/\//.test(r.favicon||"")?r.favicon:"",
   meta:[r.country,String(r.tags||"").split(",").slice(0,2).join(", ")].filter(Boolean).join(" · ").slice(0,90)});
 });
 return out;
}
async function radioFetch(key){
 if(RD.cache[key]&&Date.now()-RD.cache[key].t<10*60*1000)return RD.cache[key].s;
 let stations=null;
 try{
  const r=await fetch("/.netlify/functions/radio?k="+encodeURIComponent(key));
  if(r.ok)stations=(await r.json()).stations;
  else if(r.status!==404)throw new Error((await r.json().catch(()=>({}))).error||"Radio is unavailable right now");
 }catch(e){if(e&&e.message&&!/fetch|Failed|Network/i.test(e.message))throw e}
 if(!stations){   // Spck/local preview: no functions -> ask the public directory directly
  const r=await fetch("https://de1.api.radio-browser.info/json/stations/search?tag="+encodeURIComponent(RADIO_TAG[key]||key)+"&tagExact=true&hidebroken=true&is_https=true&order=votes&reverse=true&limit=60");
  if(!r.ok)throw new Error("Radio directory error "+r.status);
  stations=radioShapeRaw(await r.json());
 }
 RD.cache[key]={t:Date.now(),s:stations};return stations;
}
async function radioLoad(key){
 const seq=++RD.seq;RD.key=key;RD.status="loading";RD.err="";radioRender();
 if(!navigator.onLine){RD.status="err";RD.err="You're offline. Radio needs internet.";radioRender();return[]}
 try{
  const list=await radioFetch(key);
  if(seq!==RD.seq)return[];
  RD.list=list;RD.status=list.length?"ok":"empty";
 }catch(e){if(seq!==RD.seq)return[];RD.list=[];RD.status="err";RD.err=(e&&e.message)||"Couldn't load stations."}
 radioRender();return RD.list;
}
function radioPlay(n){
 if(!RD.list.length)return;
 onlineList=RD.list.map(radioItem);playOnline(Math.max(0,Math.min(n,onlineList.length-1)));
 setTimeout(radioRender,200);
}
function radioRetry(){   // called by the player when a live stream ends/errors: reconnect twice, then move to the next station
 const now=Date.now();if(now-rrAt>30000)rrN=0;rrAt=now;
 if(rrN>=2)return false;
 const src=audioO.getAttribute("src");if(!src)return false;
 rrN++;toast("Reconnecting to station…");
 setTimeout(()=>{if(audio===audioO&&radioIsRadio()){audioO.src=src;audioO.play().catch(()=>{})}},1200);
 return true;
}
const VXRadio={
 open(){vxSheet("radioSheet",true);if(RD.status==="idle")radioLoad(radioPrefKey());radioRender()},
 async start(key){
  const ok=RADIO_GENRES.concat(RADIO_MOODS).some(x=>x[0]===key);if(!ok)return false;
  const l=await radioLoad(key);if(!l.length)return false;radioPlay(0);return true;
 }
};
function radioPrefKey(){
 const g=(typeof PROF!=="undefined"&&PROF.d.genres)||[];
 const map={"Bollywood":"bollywood","Hindi":"hindi","Punjabi":"punjabi","Tamil":"tamil","Telugu":"telugu","Pop":"pop","Rock":"rock","Hip-Hop":"hiphop","EDM":"electronic","Lo-fi":"lofi","Classical":"classical","Devotional":"devotional","Jazz":"jazz"};
 for(const x of g){if(map[x])return map[x]}return "bollywood";
}
function radioRender(){
 const sh=vxEl("radioSheet");if(!sh.classList.contains("show"))return;
 const chip=(box,items)=>{box.innerHTML="";items.forEach(([k,l])=>{const b=document.createElement("button");b.className="chip"+(RD.key===k?" on":"");b.textContent=l;b.onclick=()=>radioLoad(k);box.append(b)})};
 chip(vxEl("rdGenres"),RADIO_GENRES);chip(vxEl("rdMoods"),RADIO_MOODS);
 const fav=vxEl("rdFavBtn");fav.classList.toggle("on",RD.key==="fav");fav.textContent="♥ Favorites ("+radioFavs().length+")";
 const np=vxEl("rdNow");
 if(radioIsRadio()){
  const t=onlineList[onlineIdx];np.style.display="flex";vxEl("rdNowName").textContent=t.title;vxEl("rdNowSub").textContent=(audio.paused?"Paused":"● LIVE")+" · "+(t.artist||"");
 }else np.style.display="none";
 const box=vxEl("rdList");box.innerHTML="";
 if(RD.status==="loading"){box.innerHTML='<div class="skel-list">'+'<div class="skel"><i></i><div><b></b><b></b></div></div>'.repeat(6)+'</div>';return}
 if(RD.status==="err"){const d=document.createElement("div");d.className="empty";d.textContent=RD.err+" ";const b=document.createElement("button");b.className="chip";b.textContent="↻ Try again";b.onclick=()=>radioLoad(RD.key||"bollywood");d.append(document.createElement("br"),b);box.append(d);return}
 if(RD.status==="idle"){const d=document.createElement("div");d.className="empty";d.textContent="Pick a genre or mood to find live stations 📻";box.append(d);return}
 if(!RD.list.length){const d=document.createElement("div");d.className="empty";d.textContent=RD.key==="fav"?"Tap ♡ on a station to save it here.":"No working stations found right now. Try another genre.";box.append(d);return}
 const favIds=new Set(radioFavs().map(x=>x.id));
 RD.list.forEach((s,n)=>{
  const active=radioIsRadio()&&onlineList[onlineIdx].id==="r:"+s.id;
  const r=qRow(s.art,s.name,active?"Now playing":(s.meta||"Live radio"),[[favIds.has(s.id)?"♥":"♡",()=>{radioToggleFav(s)},"Favorite station"],["▶",()=>radioPlay(n),"Play"]],()=>radioPlay(n));
  if(active)r.classList.add("active");box.append(r);
 });
 box.append(Object.assign(document.createElement("p"),{className:"olnote",textContent:"Live streams come from public stations listed in the Radio Browser directory. Some stations may be offline or region-limited. The equalizer doesn't apply to radio."}));
}
function radioToggleFav(s){
 let f=radioFavs();const i=f.findIndex(x=>x.id===s.id);
 if(i>=0)f.splice(i,1);else{if(f.length>=30)return toast("You can save up to 30 stations");f.push({id:s.id,name:s.name,url:s.url,art:s.art,meta:s.meta})}
 jset("v3_radiofav",f);if(RD.key==="fav"){RD.list=f;RD.status="ok"}radioRender();
}
vxEl("rdFavBtn").onclick=()=>{RD.key="fav";RD.list=radioFavs();RD.status="ok";radioRender()};
vxEl("rdSurprise").onclick=async()=>{const all=RADIO_GENRES.concat(RADIO_MOODS),k=all[Math.floor(Math.random()*all.length)][0];toast("Tuning to "+k+"…");await radioLoad(k);if(RD.list.length)radioPlay(Math.floor(Math.random()*RD.list.length))};
vxEl("rdPrev").onclick=()=>{if(radioIsRadio()){$("prev").onclick();setTimeout(radioRender,300)}else toast("Start a station first")};
vxEl("rdNext").onclick=()=>{if(radioIsRadio()){$("next").onclick();setTimeout(radioRender,300)}else toast("Start a station first")};
vxEl("rdPlay").onclick=()=>{if(radioIsRadio()){audio.paused?audio.play():audio.pause();setTimeout(radioRender,300)}};
/* live-stream UI: LIVE label, seek bars off, play/pause icon kept in sync */
(()=>{
 const live=()=>{
  const r=radioIsRadio();
  $("seek").disabled=r;$("fullSeek").disabled=r;
  if(r){$("duration").textContent="LIVE";$("fullDuration").textContent="LIVE";$("seek").value=0;$("fullSeek").value=0}
  radioRender();
 };
 ["loadedmetadata","durationchange","playing","pause","play","emptied"].forEach(ev=>onAudio(ev,live));
})();
