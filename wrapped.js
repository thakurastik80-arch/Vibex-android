/* VIBEX Wrapped: weekly (last 7 days) and monthly (last 30 days) listening reports + shareable image card.
   Source data: listening history (last 800 plays, kept on this phone) and the daily minutes counter. Radio plays are excluded from top songs/artists. */
let wrKind="week",wrStatsCache=null;
const wrDay=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
function wrCount(arr,keyf,label){
 const m=new Map();
 arr.forEach(x=>{const k=keyf(x);if(!k)return;const e=m.get(k)||{n:0,x};e.n++;m.set(k,e)});
 return [...m.values()].sort((a,b)=>b.n-a.n).map(e=>Object.assign({n:e.n},label(e.x)));
}
function wrTop(o,fmt){return Object.keys(o).map(k=>Object.assign({n:o[k]},fmt(k))).sort((a,b)=>b.n-a.n)}
function wrStats(kind){
 const days=kind==="week"?7:kind==="month"?30:365,now=Date.now(),from=now-days*864e5;
 const st=jget("v_stats",{sec:0,days:{}}),dd=st.days||{};
 let sec=0;for(let i=0;i<days;i++){const d=new Date(now-i*864e5);sec+=dd[wrDay(d)]||0}
 let streak=0;{const d=new Date();if((dd[wrDay(d)]||0)<30)d.setDate(d.getDate()-1);while((dd[wrDay(d)]||0)>=30){streak++;d.setDate(d.getDate()-1)}}
 const base={kind,days,minutes:Math.round(sec/60),streak,radio:0,peakHour:-1,busiestDay:"",since:VQ.tm.since||0};
 if(kind==="year"){   // from the compact monthly counters (recorded since this version; earlier plays are unknown and NOT estimated)
  const A={},S={},G={};let n=0;const now2=new Date();
  for(let i=0;i<12;i++){
   const d=new Date(now2.getFullYear(),now2.getMonth()-i,1),m=VQ.tm.m[d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")];if(!m)continue;
   n+=m.n;for(const k in m.a)A[k]=(A[k]||0)+m.a[k];for(const k in m.s)S[k]=(S[k]||0)+m.s[k];for(const k in m.g)G[k]=(G[k]||0)+m.g[k];
  }
  return Object.assign(base,{plays:n,songs:wrTop(S,k=>{const i=k.lastIndexOf("|");return{title:k.slice(0,i),artist:k.slice(i+1)}}),
   artists:wrTop(A,k=>({name:k})),genres:wrTop(G,k=>({name:k})),uniqueArtists:Object.keys(A).length});
 }
 const h=VQ.hist.filter(x=>x.t>=from&&x.src!=="radio");
 const gen=[];h.forEach(x=>{if(x.k!=null){const s=songs.find(z=>z.key===x.k);if(s&&s.genre)gen.push(s.genre)}});
 const hours=Array(24).fill(0),dow=Array(7).fill(0);
 h.forEach(x=>{const d=new Date(x.t);hours[d.getHours()]++;dow[d.getDay()]++});
 const mx=a=>a.reduce((b,v,i)=>v>a[b]?i:b,0);
 return Object.assign(base,{plays:h.length,radio:VQ.hist.filter(x=>x.t>=from&&x.src==="radio").length,
  songs:wrCount(h,x=>x.title&&plN(x.title+"|"+(x.artist||"")),x=>({title:x.title,artist:x.artist||""})),
  artists:wrCount(h,x=>x.artist&&x.artist.trim().toLowerCase(),x=>({name:x.artist.trim()})),
  genres:wrCount(gen,g=>g.toLowerCase(),g=>({name:g})),
  peakHour:h.length?mx(hours):-1,busiestDay:h.length?["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][mx(dow)]:"",
  uniqueArtists:new Set(h.map(x=>(x.artist||"").toLowerCase()).filter(Boolean)).size});
}
const wrHour=h=>h<0?"—":((h%12)||12)+(h<12?" AM":" PM");
function wrFit(x,t,w){if(x.measureText(t).width<=w)return t;while(t.length>1&&x.measureText(t+"…").width>w)t=t.slice(0,-1);return t+"…"}
function wrDraw(cv,s){
 const W=1080,H=1350,x=cv.getContext("2d");cv.width=W;cv.height=H;
 x.fillStyle="#000";x.fillRect(0,0,W,H);
 let g=x.createRadialGradient(W,0,0,W,0,900);g.addColorStop(0,"rgba(139,92,246,.55)");g.addColorStop(1,"rgba(139,92,246,0)");x.fillStyle=g;x.fillRect(0,0,W,H);
 g=x.createRadialGradient(0,H,0,0,H,900);g.addColorStop(0,"rgba(31,182,255,.45)");g.addColorStop(1,"rgba(31,182,255,0)");x.fillStyle=g;x.fillRect(0,0,W,H);
 const F=w=>w+" system-ui,'Segoe UI',Roboto,sans-serif";
 x.textAlign="left";x.fillStyle="#9ad8ff";x.font=F("700 34px");x.fillText("VIBEX TIME MACHINE",70,100);
 x.fillStyle="#ffffffaa";x.font=F("500 30px");x.fillText((s.kind==="week"?"Last 7 days":s.kind==="month"?"Last 30 days":"Last 12 months")+(PROF.d.name?" · "+PROF.d.name:""),70,148);
 g=x.createLinearGradient(70,0,700,0);g.addColorStop(0,"#1fb6ff");g.addColorStop(1,"#b86bff");
 x.fillStyle=g;x.font=F("900 210px");x.fillText(String(s.minutes),70,380);
 x.fillStyle="#fff";x.font=F("600 40px");x.fillText("minutes listened",70,436);
 x.fillStyle="#ffffffaa";x.font=F("500 32px");x.fillText(s.plays+" songs · "+s.uniqueArtists+" artists"+(s.streak?" · 🔥 "+s.streak+"-day streak":""),70,486);
 const col=(title,rows,xx,yy,wd)=>{
  x.fillStyle="#9ad8ff";x.font=F("700 28px");x.fillText(title,xx,yy);
  x.font=F("600 36px");
  rows.slice(0,5).forEach((r,i)=>{
   x.fillStyle="#ffffff55";x.fillText(String(i+1),xx,yy+62+i*86);
   x.fillStyle="#fff";x.fillText(wrFit(x,r[0],wd-60),xx+52,yy+62+i*86);
   if(r[1]){x.fillStyle="#ffffff80";x.font=F("500 26px");x.fillText(wrFit(x,r[1],wd-60),xx+52,yy+92+i*86);x.font=F("600 36px")}
  });
  if(!rows.length){x.fillStyle="#ffffff66";x.font=F("500 30px");x.fillText("Nothing yet",xx,yy+62)}
 };
 col("TOP ARTISTS",s.artists.map(a=>[a.name,a.n+" plays"]),70,590,470);
 col("TOP SONGS",s.songs.map(a=>[a.title,a.artist]),570,590,450);
 x.fillStyle="#ffffff0d";x.beginPath();x.roundRect?x.roundRect(70,1080,940,120,30):x.rect(70,1080,940,120);x.fill();
 x.fillStyle="#fff";x.font=F("600 32px");
 const gtxt=s.genres.length?"Top genre: "+s.genres[0].name:"Top genre: —";
 x.fillText(gtxt,100,1128);x.fillStyle="#ffffffaa";x.font=F("500 28px");
 x.fillText(s.peakHour>=0?"Peak hour "+wrHour(s.peakHour)+(s.busiestDay?" · Busiest day "+s.busiestDay:""):(s.since?"Recorded since "+new Date(s.since).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):"No data recorded yet"),100,1172);
 x.fillStyle="#ffffff88";x.font=F("600 26px");x.textAlign="center";x.fillText("VIBEX ULTRA · FEEL EVERY BEAT. OWN YOUR VIBE.",W/2,1290);
 if(!s.plays){x.fillStyle="#000b";x.fillRect(0,0,W,H);x.fillStyle="#fff";x.font=F("700 44px");x.fillText("Play some songs to unlock your Time Machine",W/2,H/2)}
}
function wrRender(){
 if(!vxEl("wrappedSheet").classList.contains("show"))return;
 const box=vxEl("wrBody");box.innerHTML="";
 const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
 const tabs=mk("div","chips");
 [["week","Week"],["month","Month"],["year","Year"]].forEach(([k,l])=>{const b=mk("button","chip"+(wrKind===k?" on":""),l);b.onclick=()=>{wrKind=k;wrRender()};tabs.append(b)});
 box.append(tabs);
 const s=wrStats(wrKind);wrStatsCache=s;
 const cv=mk("canvas","wr-canvas");cv.setAttribute("aria-label","Your VIBEX Wrapped card");box.append(cv);wrDraw(cv,s);
 const act=mk("div","chips");
 const sh=mk("button","chip on","↗ Share card");sh.onclick=()=>wrShare(cv,s);
 const dl=mk("button","chip","⬇ Save image");dl.onclick=()=>wrSave(cv);
 act.append(sh,dl);box.append(act);
 if(!s.plays)box.append(mk("div","note","No plays in this period yet. Listen to a few songs and come back!"));
 else{
  const stat=mk("div","statrow");
  [[s.minutes,"Minutes"],[s.plays,"Songs"],[s.streak+" 🔥","Day streak"]].forEach(([a,b])=>{const d=mk("div","stat"),bb=mk("b",null,a);d.append(bb,mk("small",null,b));stat.append(d)});box.append(stat);
  box.append(mk("h4",null,"🎤 Top artists"));s.artists.slice(0,5).forEach((a,i)=>box.append(qRow("",(i+1)+". "+a.name,a.n+" plays",[],null)));
  box.append(mk("h4",null,"🎵 Top songs"));s.songs.slice(0,5).forEach((a,i)=>box.append(qRow("",(i+1)+". "+a.title,(a.artist?a.artist+" · ":"")+a.n+"×",[],null)));
  box.append(mk("h4",null,"🎼 Favorite genres"));
  if(s.genres.length){const c=mk("div","chips");s.genres.slice(0,5).forEach(g=>c.append(mk("span","chip on",g.name+" · "+g.n)));box.append(c)}
  else box.append(mk("div","note","Genres come from tags inside songs on your phone. Online songs don't carry genre info."));
  if(s.peakHour>=0)box.append(mk("div","note","Peak listening hour: "+wrHour(s.peakHour)+" · Busiest day: "+s.busiestDay+(s.radio?" · "+s.radio+" radio sessions (not counted above)":"")));
 }
 box.append(mk("div","note",s.kind==="year"?"Yearly totals are counted from "+(s.since?new Date(s.since).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):"the first play you record")+" — earlier listening is unknown and not estimated. Minutes come from the daily listening counter.":"Based on the last "+VQ.hist.length+" plays logged on this phone (max 800). Minutes come from the daily listening counter."));
 box.append(mk("h4",null,"🔒 Privacy"));
 const pc=mk("div","chips");pc.id="wrPriv";box.append(pc);
 chips("wrPriv",[[false,"Recording: On"],[true,"Recording: Off"]],v=>histOff()===v,v=>{jset("v3_histoff",v);toast(v?"History recording paused":"History recording on")});
 const cl=mk("button","chip","🗑 Clear ALL listening data");cl.onclick=()=>{if(clearAllListening())wrRender()};box.append(cl);
 box.append(mk("div","note","All data stays on this phone. Nothing is uploaded unless you share a card yourself."));
}
function wrBlob(cv){return new Promise(r=>cv.toBlob(r,"image/png"))}
async function wrShare(cv,s){
 const b=await wrBlob(cv);if(!b)return toast("Couldn't create the image");
 const f=new File([b],"vibex-wrapped.png",{type:"image/png"}),text="My VIBEX Time Machine: "+s.minutes+" minutes, "+s.plays+" songs 🎧 #VIBEX";
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:"My VIBEX Time Machine",text});return}catch(e){if(e&&e.name==="AbortError")return}}
 if(navigator.share){try{await navigator.share({title:"My VIBEX Time Machine",text});return}catch(e){if(e&&e.name==="AbortError")return}}
 wrSave(cv);
}
async function wrSave(cv){
 const b=await wrBlob(cv);if(!b)return;
 const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="vibex-time-machine-"+wrKind+".png";
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("Image saved");
}
function openWrapped(){vxSheet("wrappedSheet",true);wrRender()}
