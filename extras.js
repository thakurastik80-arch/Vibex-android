/* ================= VIBEX v6: vibe modes, stats, sleep, speed, visuals, onboarding ================= */
(()=>{
const $=id=>document.getElementById(id);
/* ---- splash + onboarding ---- */
const firstRun=!localStorage.getItem("v2_onboard");
setTimeout(()=>$("splash").classList.add("hide"),firstRun?2300:1500);
const OB=[["🎧","Your music, anywhere","Add songs from your phone. They play offline and stay on your phone."],
 ["🌐","Discover new music","Search Audius, Apple and YouTube and play songs right inside VIBEX."],
 ["✦","Meet VIBEX AI","Ask for songs by mood, get help with the app, or control the player by voice in Hindi or English."],
 ["🔒","Touch Guard","Pocket-proof your player. Lock touches inside the app — music keeps playing. Hold the unlock button for 2 seconds to unlock."],
 ["🎛️","Make it yours","Let VIBEX use your listening history on this phone for picks and AI recommendations? Change this anytime in Settings."]];
let obI=0;
function obShow(){
 const last=obI===OB.length-1;
 $("obE").textContent=OB[obI][0];$("obT").textContent=OB[obI][1];$("obP").textContent=OB[obI][2];
 $("obD").innerHTML=OB.map((_,i)=>'<i class="'+(i===obI?"on":"")+'"></i>').join("");
 $("obNext").textContent=last?"Allow & start 🔥":"Next";
 $("obSkip").textContent=last?"Not now":"Skip";
}
function obEnd(){$("onboard").classList.remove("show");try{localStorage.setItem("v2_onboard","1")}catch(e){}}
$("obNext").onclick=()=>{if(obI>=OB.length-1){if(typeof setConsent==="function")setConsent(true);return obEnd()}obI++;obShow()};
$("obSkip").onclick=()=>{if(obI>=OB.length-1&&typeof setConsent==="function")setConsent(false);obEnd()};
try{if(!localStorage.getItem("v2_onboard")){setTimeout(()=>{obShow();$("onboard").classList.add("show")},2400)}}catch(e){}

/* ---- vibe modes ---- */
const VIBES=[
 {id:"chill",e:"🌙",n:"Chill",eq:[2,3,2,1,0,-1,-1,0,1,1],th:"ocean"},
 {id:"party",e:"🎉",n:"Party",eq:[7,6,4,2,0,0,1,2,3,3],th:"rose"},
 {id:"focus",e:"🎯",n:"Focus",eq:[0,0,0,1,2,2,1,0,-1,-1],th:"blue"},
 {id:"gym",e:"💪",n:"Workout",eq:[5,4,2,-1,-2,-1,2,4,5,5],th:"sunset"},
 {id:"night",e:"🖤",n:"Night",eq:[3,3,2,0,-1,-1,0,0,1,1],th:"amoled"},
 {id:"drop",e:"🔊",n:"Bass Drop",eq:[9,8,5,2,0,0,0,0,0,0],th:"purple"}];
function renderVibes(){
 const cur=jget("a_vibe","");
 $("vibes").innerHTML="";
 VIBES.forEach(v=>{
  const b=document.createElement("button");b.className="vibe"+(cur===v.id?" on":"");
  const em=document.createElement("b");em.textContent=v.e;b.append(em,v.n);
  b.onclick=()=>applyVibe(v);$("vibes").append(b);
 });
}
function applyVibe(v){
 eqVals=v.eq.slice();eqPreset="";jset("a_eq",eqVals);jset("a_eqp","");
 setupEQ();if(eqContext)eqFilters.forEach((f,i)=>f.gain.value=eqVals[i]);
 bassEnabled=false;const bb=$("bassBoost");if(bb){bb.textContent="🔊 BASS BOOST: OFF";bb.classList.remove("on")}
 syncEQUI();theme=v.th;jset("a_theme",theme);coverH=null;applyTheme();
 jset("a_vibe",v.id);renderVibes();toast(v.e+" "+v.n+" mode on");
}
renderVibes();
window.__applyVibe=applyVibe;window.__VIBES=VIBES;

/* ---- listening stats ---- */
const SK="v_stats",st=jget(SK,{sec:0,days:{},started:0});
const dkey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const save=()=>jset(SK,st);
setInterval(()=>{
 if(audio&&!audio.paused){st.sec++;const k=dkey(new Date());st.days[k]=(st.days[k]||0)+1;if(st.sec%10===0)save()}
},1000);
addEventListener("pagehide",save);document.addEventListener("visibilitychange",()=>{if(document.hidden)save()});
const _ls=loadSong;loadSong=function(){const r=_ls.apply(this,arguments);st.started++;save();return r};
const _po=playOnline;playOnline=function(){const r=_po.apply(this,arguments);st.started++;save();return r};
function streak(){
 let n=0;const d=new Date();
 for(let g=0;g<400;g++){
  const k=dkey(d);
  if((st.days[k]||0)>=30){n++;d.setDate(d.getDate()-1)}
  else if(n===0&&k===dkey(new Date())){d.setDate(d.getDate()-1)}
  else break;
 }
 return n;
}
function week(){
 const out=[],d=new Date();d.setDate(d.getDate()-6);
 for(let i=0;i<7;i++){out.push({l:"SMTWTFS"[d.getDay()],m:Math.round((st.days[dkey(d)]||0)/60)});d.setDate(d.getDate()+1)}
 return out;
}
function topSong(){
 let best=null,c=0;
 songs.forEach(s=>{const n=plays[s.key]||0;if(n>c){c=n;best=s}});
 return best?dn(best):"";
}
const BADGES=[["🎧","First Vibe",()=>st.started>=1],["🎶","10 Songs",()=>st.started>=10],["⏱️","1 Hour",()=>st.sec>=3600],
 ["🔥","3-Day Streak",()=>streak()>=3],["🏆","7-Day Streak",()=>streak()>=7],["💿","20 Songs Saved",()=>songs.length>=20]];
window.__resetStats=()=>{st.sec=0;st.days={};st.started=0;save()};
function statsView(){
 const w=week(),tot=w.reduce((a,b)=>a+b.m,0),mx=Math.max(1,...w.map(x=>x.m)),ts=topSong(),sk=streak();
 const body=$("statsBody");body.innerHTML="";
 const big=document.createElement("div");big.innerHTML='<div class="statbig"></div><small class="muted-s" style="color:var(--muted)">minutes this week</small>';
 big.firstChild.textContent=tot;body.append(big);
 const row=document.createElement("div");row.className="statrow";
 [[sk+" 🔥","Day streak"],[st.started,"Songs played"],[Math.round(st.sec/60),"Total minutes"]].forEach(([a,b])=>{
  const s=document.createElement("div");s.className="stat";const bb=document.createElement("b");bb.textContent=a;const sm=document.createElement("small");sm.textContent=b;s.append(bb,sm);row.append(s)});
 body.append(row);
 if(ts){const p=document.createElement("p");p.style.margin="0 0 10px";p.textContent="⭐ Top song: "+ts;body.append(p)}
 const wk=document.createElement("div");wk.className="week";
 w.forEach(x=>{const c=document.createElement("div");const i=document.createElement("i");i.style.height=(x.m/mx*70)+"px";c.append(i,x.l);wk.append(c)});
 body.append(wk);
 const bd=document.createElement("div");bd.className="badges";
 BADGES.forEach(([e,n,f])=>{const b=document.createElement("div");b.className="badge"+(f()?"":" off");const em=document.createElement("b");em.textContent=e;b.append(em,n);bd.append(b)});
 body.append(bd);
}
$("openStats").onclick=()=>{statsView();$("statsSheet").classList.add("show")};
$("closeStats").onclick=()=>$("statsSheet").classList.remove("show");
$("statsSheet").onclick=e=>{if(e.target.id==="statsSheet")$("statsSheet").classList.remove("show")};
function makeCard(){
 const c=document.createElement("canvas");c.width=1080;c.height=1350;const x=c.getContext("2d");
 const bg=x.createLinearGradient(0,0,0,1350);bg.addColorStop(0,"#0a0620");bg.addColorStop(.5,"#1d0b45");bg.addColorStop(1,"#10143a");x.fillStyle=bg;x.fillRect(0,0,1080,1350);
 [[900,150,600,"rgba(139,92,246,.45)"],[100,650,520,"rgba(31,182,255,.28)"],[960,1250,600,"rgba(255,60,172,.35)"]].forEach(([cx,cy,r,col])=>{
  const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,col);g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,1080,1350)});
 for(let i=0;i<90;i++){x.fillStyle="rgba(255,255,255,"+(.2+((i*37)%10)/14)+")";x.beginPath();x.arc((i*733)%1080,(i*491)%1350,((i%3)+1)*.9,0,7);x.fill()}
 const gr=x.createLinearGradient(0,0,1080,0);gr.addColorStop(0,"#1fb6ff");gr.addColorStop(.5,"#8b5cf6");gr.addColorStop(1,"#ff3cac");
 x.textAlign="center";x.font="900 92px system-ui,sans-serif";x.fillStyle=gr;x.fillText("V I B E X",540,150);
 x.font="600 38px system-ui,sans-serif";x.fillStyle="#cfc6ee";x.fillText("MY VIBE THIS WEEK",540,260);
 const w=week(),tot=w.reduce((a,b)=>a+b.m,0),mx=Math.max(1,...w.map(v=>v.m));
 x.font="900 300px system-ui,sans-serif";x.fillStyle=gr;x.fillText(String(tot),540,560);
 x.font="600 46px system-ui,sans-serif";x.fillStyle="#fff";x.fillText("minutes of music",540,640);
 x.font="700 50px system-ui,sans-serif";x.fillText("🔥 "+streak()+" day streak   🎶 "+st.started+" songs",540,760);
 const ts=topSong();if(ts){x.font="600 44px system-ui,sans-serif";x.fillStyle="#e6defa";x.fillText("⭐ "+(ts.length>26?ts.slice(0,25)+"…":ts),540,840)}
 w.forEach((v,i)=>{const bx=120+i*130,bh=Math.max(10,v.m/mx*260);const g=x.createLinearGradient(0,1170-bh,0,1170);g.addColorStop(0,"#ff3cac");g.addColorStop(1,"#8b5cf6");
  x.fillStyle=g;x.beginPath();x.roundRect?x.roundRect(bx,1170-bh,86,bh,18):x.rect(bx,1170-bh,86,bh);x.fill();
  x.fillStyle="#bdb3dc";x.font="600 34px system-ui,sans-serif";x.fillText(v.l,bx+43,1218)});
 x.fillStyle="#9d93c4";x.font="600 36px system-ui,sans-serif";x.fillText("Get VIBEX · "+location.host,540,1305);
 return c;
}
$("shareStats").onclick=()=>{
 const c=makeCard();
 c.toBlob(async b=>{
  const f=new File([b],"my-vibex-week.png",{type:"image/png"});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:"My VIBEX week",text:"My week on VIBEX 🎧"});return}}catch(e){if(e&&e.name==="AbortError")return}
  const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="my-vibex-week.png";document.body.append(a);a.click();a.remove();toast("Card saved to Downloads");
 },"image/png");
};
window.__vibexCard=makeCard;

/* ---- sleep timer + speed ---- */
let sleepT=0,sleepEnd=0,sleepEOS=false,sleepTick=0,speed=jget("a_speed",1),sleepFade=jget("v2_sleepfade",true);
const FADE_MS=20000;
function sleepLabel(){
 const b=$("toolSleep");
 if(sleepEOS)b.textContent="🌙 End of song";
 else if(sleepEnd){const r=Math.max(0,sleepEnd-Date.now()),m=Math.floor(r/60000),sc=Math.floor(r/1000)%60;b.textContent="🌙 "+(m>=10?m+"m":m+":"+String(sc).padStart(2,"0"))}
 else b.textContent="🌙 Sleep";
 const c=$("sleepCancel");if(c)c.style.display=(sleepEnd||sleepEOS)?"":"none";
}
function sleepClear(){clearTimeout(sleepT);clearInterval(sleepTick);sleepT=0;sleepTick=0;sleepEOS=false;sleepEnd=0;setSleepFade(1)}
function sleepFinish(){
 sleepClear();try{audio.pause()}catch(e){}
 setSleepFade(1);sleepLabel();toast("Sleep timer: music paused 😴");
}
function sleepTickFn(){
 sleepLabel();
 if(!sleepEnd)return;
 const r=sleepEnd-Date.now();
 if(r<=0)return sleepFinish();
 if(sleepFade&&r<FADE_MS)setSleepFade(Math.max(.02,r/FADE_MS));
}
function setSleep(min){
 sleepClear();
 if(min==="eos"){sleepEOS=true;toast("Will fade out and pause when this song ends")}
 else if(min>0){
  sleepEnd=Date.now()+min*60000;
  sleepT=setTimeout(sleepFinish,min*60000);sleepTick=setInterval(sleepTickFn,500);
  toast("Sleep timer set for "+min+" min");
 }else toast("Sleep timer off");
 sleepLabel();buildTools();
}
function sleepExtend(min){
 if(!sleepEnd)return toast("Start a sleep timer first");
 sleepEnd+=min*60000;clearTimeout(sleepT);sleepT=setTimeout(sleepFinish,Math.max(0,sleepEnd-Date.now()));
 setSleepFade(1);sleepLabel();toast("Added "+min+" more minutes");
}
window.__setSleep=setSleep;
onAudio("timeupdate",()=>{
 if(!sleepEOS||!audio.duration)return;
 const left=audio.duration-audio.currentTime;
 if(sleepFade&&left<8)setSleepFade(Math.max(.02,left/8));
 if(left<.45)sleepFinish();
});
function setSpeed(v){
 speed=v;jset("a_speed",v);
 [audioA,audioB,audioO].forEach(a=>{a.defaultPlaybackRate=v;a.playbackRate=v});
 try{ytPlayer&&ytPlayer.setPlaybackRate&&ytPlayer.setPlaybackRate(v)}catch(e){}
 $("toolSpeed").textContent="⚡ "+v+"x";buildTools();
}
window.__setSpeed=setSpeed;
onAudio("play",()=>{if(audio!==audioY&&audio.playbackRate!==speed){audio.defaultPlaybackRate=speed;audio.playbackRate=speed}});
function buildTools(){
 chips("sleepChips",[[0,"Off"],[5,"5 min"],[10,"10 min"],[15,"15 min"],[30,"30 min"],[45,"45 min"],[60,"60 min"],[90,"90 min"],["eos","End of song"]],v=>v===(sleepEOS?"eos":sleepEnd?-1:0),v=>setSleep(v));
 chips("sleepFadeChips",[[true,"Fade out: On"],[false,"Fade out: Off"]],v=>v===sleepFade,v=>{sleepFade=v;jset("v2_sleepfade",v);if(!v)setSleepFade(1)});
 chips("speedChips",[[.75,"0.75x"],[1,"1x"],[1.25,"1.25x"],[1.5,"1.5x"],[2,"2x"]],v=>v===speed,v=>setSpeed(v));
}
const openTools=()=>{buildTools();$("toolSheet").classList.add("show")};
$("toolSleep").onclick=openTools;$("toolSpeed").onclick=openTools;
$("sleepSet").onclick=()=>{const n=Math.round(Number($("sleepCustom").value));if(!(n>=1&&n<=600))return toast("Enter 1 to 600 minutes");setSleep(n);$("sleepCustom").value=""};
$("sleepPlus").onclick=()=>sleepExtend(15);
$("sleepCancel").onclick=()=>{if(sleepEnd||sleepEOS)setSleep(0);else toast("No sleep timer is running")};
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&sleepEnd&&Date.now()>=sleepEnd)sleepFinish()});   // timers are throttled in the background: re-check on return
$("closeTools").onclick=()=>$("toolSheet").classList.remove("show");
$("toolSheet").onclick=e=>{if(e.target.id==="toolSheet")$("toolSheet").classList.remove("show")};
if(speed!==1){[audioA,audioB,audioO].forEach(a=>{a.defaultPlaybackRate=speed;a.playbackRate=speed});$("toolSpeed").textContent="⚡ "+speed+"x"}

/* ---- visual styles: bars / rings / wave ---- */
let vizMode=jget("a_viz",0),vizRaf2=0,lastViz=0;
const vPk=new Float32Array(48);
if(vizMode>4)vizMode=0;
const vc=$("vizC"),vx=vc.getContext("2d");
function applyVizMode(){
 if(vizMode!==4)fullPlayer.style.setProperty("--beat",0);
 $("visualizer").style.display=vizMode===0?"":"none";vc.style.display=vizMode===0?"none":"block";
 $("toolViz").textContent="🎨 "+["Bars","Rings","Wave","Aurora","World"][vizMode];
 if(vizMode&&!vizRaf2)vizRaf2=requestAnimationFrame(vizTick);
}
$("toolViz").onclick=()=>{vizMode=(vizMode+1)%5;jset("a_viz",vizMode);applyVizMode()};
function vizTick(ts){
 if(!fullPlayer.classList.contains("show")||vizMode===0){vizRaf2=0;return}
 if(document.hidden||ts-lastViz<(lowFx?50:33)){vizRaf2=requestAnimationFrame(vizTick);return}
 lastViz=ts;
 const W=vc.width,H=vc.height,t=ts/1000,playing=!audio.paused;
 const real=analyser&&playing&&audio!==audioO&&audio!==audioY;
 let d,td=null;
 if(real){d=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(d);td=new Uint8Array(analyser.fftSize);analyser.getByteTimeDomainData(td)}
 else{d=new Uint8Array(64);for(let i=0;i<64;i++)d[i]=playing?60+130*Math.abs(Math.sin(t*(1.3+i*.11)+i))*Math.abs(Math.sin(t*.8+i*.4)):4}
 vx.clearRect(0,0,W,H);const g=vx.createLinearGradient(0,0,W,0);g.addColorStop(0,"#1fb6ff");g.addColorStop(.5,"#8b5cf6");g.addColorStop(1,"#ff3cac");
 vx.strokeStyle=g;vx.lineCap="round";vx.lineWidth=7;
 if(vizMode===1){
  const cx=W/2,cy=H/2,r0=52,n=64,half=n/2;
  for(let i=0;i<n;i++){
   const j=i<half?i:n-1-i,bin=1+Math.floor(Math.pow(j/half,1.5)*(d.length*.6)),v=Math.min(1,d[Math.min(bin,d.length-1)]/255*1.35);
   const a=i/n*Math.PI*2-Math.PI/2,r1=r0+8+(v*.92+.06)*(H/2-r0-14);
   vx.beginPath();vx.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);vx.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);vx.stroke();
  }
  vx.lineWidth=3;vx.globalAlpha=.5;vx.beginPath();vx.arc(cx,cy,r0-6,0,7);vx.stroke();vx.globalAlpha=1;
 }else if(vizMode===4){   // WORLD: reactive core, circular spectrum (out + in) and a waveform ring; the background pulses with the bass
  const cx=W/2,cy=H/2,R=H*.2,n=lowFx?36:72,rot=t*.18;
  let bass=0;for(let i=1;i<7;i++)bass+=d[i];bass=Math.min(1,bass/6/255*1.3);
  if(!lowFx)fullPlayer.style.setProperty("--beat",bass.toFixed(2));
  const cr=R*(1.3+bass*.5),cg=vx.createRadialGradient(cx,cy,R*.3,cx,cy,cr);cg.addColorStop(0,"rgba(139,92,246,.55)");cg.addColorStop(1,"rgba(31,182,255,0)");
  vx.fillStyle=cg;vx.beginPath();vx.arc(cx,cy,cr,0,7);vx.fill();
  vx.lineWidth=lowFx?5:6;
  for(let i=0;i<n;i++){
   const j=i<n/2?i:n-1-i,bin=1+Math.floor(Math.pow(j/(n/2),1.4)*d.length*.65),v=Math.min(1,d[Math.min(bin,d.length-1)]/255*1.3),a=i/n*Math.PI*2+rot;
   const r1=R+6+v*(H/2-R-16);vx.beginPath();vx.moveTo(cx+Math.cos(a)*(R+6),cy+Math.sin(a)*(R+6));vx.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);vx.stroke();
   if(!lowFx){vx.globalAlpha=.45;const r2=R-6-v*R*.5;vx.beginPath();vx.moveTo(cx+Math.cos(a)*(R-6),cy+Math.sin(a)*(R-6));vx.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2);vx.stroke();vx.globalAlpha=1}
  }
  vx.lineWidth=3;vx.beginPath();const m=90;
  for(let i=0;i<=m;i++){
   const a=i/m*Math.PI*2-rot;let w;
   if(td)w=(td[Math.min(td.length-1,Math.floor(i/m*(td.length-1)))]-128)/128;else w=playing?Math.sin(i*.4+t*3)*.3*Math.abs(Math.sin(t*1.3+i*.07)):0;
   const r=R*1.02+w*R*.35,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?vx.lineTo(x,y):vx.moveTo(x,y);
  }
  vx.closePath();vx.stroke();
 }else if(vizMode===3){
  const n=44,bw=W/n,gv=vx.createLinearGradient(0,H,0,0);
  gv.addColorStop(0,"#1fb6ff");gv.addColorStop(.55,"#8b5cf6");gv.addColorStop(1,"#ff3cac");
  for(let i=0;i<n;i++){
   const bin=1+Math.floor(Math.pow(i/n,1.4)*d.length*.7),v=Math.min(1,d[Math.min(bin,d.length-1)]/255*1.25),h=Math.max(5,v*H*.92);
   vPk[i]=Math.max(vPk[i]-1.1,h);
   vx.fillStyle=gv;vx.beginPath();
   if(vx.roundRect)vx.roundRect(i*bw+bw*.16,H-h,bw*.68,h,6);else vx.rect(i*bw+bw*.16,H-h,bw*.68,h);
   vx.fill();
   vx.globalAlpha=.9;vx.fillStyle="#fff";vx.fillRect(i*bw+bw*.16,H-vPk[i]-6,bw*.68,3);vx.globalAlpha=1;
  }
 }else{
  for(let k=0;k<2;k++){
   vx.globalAlpha=k?.35:1;vx.beginPath();const n=90;
   for(let i=0;i<=n;i++){
    let a;
    if(td)a=Math.max(-1,Math.min(1,(td[Math.min(td.length-1,Math.floor(i/n*(td.length-1)))]-128)/128*2.2))*(k?.7:1);
    else a=(playing?Math.sin(i*.28+t*3+k*1.3)*.55*Math.abs(Math.sin(t*1.7+i*.05)):0);
    const x=i/n*W,y=H/2+a*H*.46;i?vx.lineTo(x,y):vx.moveTo(x,y);
   }
   vx.stroke();
  }
  vx.globalAlpha=1;
 }
 vizRaf2=requestAnimationFrame(vizTick);
}
new MutationObserver(()=>{if(fullPlayer.classList.contains("show")&&vizMode&&!vizRaf2)vizRaf2=requestAnimationFrame(vizTick)}).observe(fullPlayer,{attributes:true,attributeFilter:["class"]});
function updateVizNote(){
 const n=$("vizNote");if(!n)return;
 const local=index>=0&&audio!==audioO&&audio!==audioY;
 n.textContent=audio.paused?"":(local&&analyser?"Live spectrum analysed from this song":local?"Ambient animation — turn on Gapless or the equalizer so VIBEX can analyse this song":"Ambient animation — audio data isn't available for YouTube, Audius, Apple or radio streams");
}
["play","pause","playing","emptied"].forEach(ev=>onAudio(ev,updateVizNote));
applyVizMode();

/* ---- invite friends ---- */
$("inviteBtn").onclick=async()=>{
 const data={title:"VIBEX",text:"Listen with VIBEX 🎧 — my music app",url:location.origin};
 try{if(navigator.share){await navigator.share(data);return}}catch(e){if(e&&e.name==="AbortError")return}
 try{await navigator.clipboard.writeText(data.text+" "+data.url);toast("Link copied")}catch(e){toast("Could not share",true)}
};
})();
