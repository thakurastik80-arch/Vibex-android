/* VIBEX Touch Guard — in-app touch lock.
   Blocks taps/scroll/gestures INSIDE the app only. It does not (and cannot) disable the Android touchscreen,
   notification shade, system gestures or hardware buttons. Audio is never touched by locking/unlocking. */
const TouchGuard=(()=>{
 const tg=document.getElementById("touchGuard"),btn=document.getElementById("tgUnlock"),
  ring=btn.querySelector(".tg-fg"),label=btn.querySelector(".tg-label"),hint=document.getElementById("tgHint"),
  root=document.documentElement,HOLD=2000,CIRC=2*Math.PI*30;
 let locked=false,pid=null,t0=0,raf=0,idleT=0,hintT=0,trap=false,swallow=0;
 addEventListener("click",e=>{if(Date.now()<swallow){e.stopPropagation();e.preventDefault()}},true);
 ring.style.strokeDasharray=CIRC;ring.style.strokeDashoffset=CIRC;
 const lockBtns=()=>document.querySelectorAll("[data-tg-btn]");

 function wake(){
  tg.classList.remove("idle");clearTimeout(idleT);
  idleT=setTimeout(()=>{if(pid===null)tg.classList.add("idle")},4000);
 }
 function say(t,ms){hint.textContent=t;hint.classList.add("show");clearTimeout(hintT);hintT=setTimeout(()=>hint.classList.remove("show"),ms||2200)}
 function resetRing(){cancelAnimationFrame(raf);raf=0;ring.style.strokeDashoffset=CIRC;label.textContent="Hold to unlock";btn.classList.remove("holding")}

 function lock(){
  if(locked)return true;
  if(index<0&&!isOnline()){toast("Play a song first, then lock the screen");return false}
  if(!fullPlayer.classList.contains("show"))openFullPlayer();
  locked=true;
  tg.classList.add("on");tg.setAttribute("aria-hidden","false");root.classList.add("tg-locked");
  lockBtns().forEach(b=>b.classList.add("on"));
  try{history.pushState({tg:1},"");trap=true}catch(e){trap=false}
  try{navigator.vibrate&&navigator.vibrate(18)}catch(e){}
  say("Touch Guard on · music keeps playing",2600);wake();
  return true;
 }
 function unlock(){
  if(!locked)return;
  locked=false;resetRing();pid=null;
  tg.classList.remove("on","idle");tg.setAttribute("aria-hidden","true");root.classList.remove("tg-locked");
  lockBtns().forEach(b=>b.classList.remove("on"));
  clearTimeout(idleT);clearTimeout(hintT);hint.classList.remove("show");
  if(trap&&history.state&&history.state.tg){try{history.back()}catch(e){}}
  trap=false;swallow=Date.now()+450;   // the lifting finger must not tap a control underneath
  try{navigator.vibrate&&navigator.vibrate([12,40,12])}catch(e){}
  toast("🔓 Unlocked");
 }
 function frame(){
  raf=0;if(pid===null)return;
  const p=Math.min(1,(performance.now()-t0)/HOLD);
  ring.style.strokeDashoffset=CIRC*(1-p);
  const left=Math.ceil((1-p)*HOLD/1000);
  label.textContent=p<1?"Keep holding… "+left:"Unlocked";
  if(p>=1){pid=null;unlock();return}
  raf=requestAnimationFrame(frame);
 }
 function cancelHold(msg){
  if(pid===null)return;
  try{btn.releasePointerCapture(pid)}catch(e){}
  pid=null;resetRing();wake();
  if(msg)say("Press and hold for 2 seconds to unlock",2200);
 }

 /* swallow everything that is not the unlock button */
 const eat=e=>{e.preventDefault();e.stopPropagation();wake()};
 ["touchstart","touchmove","touchend","click","dblclick","contextmenu","wheel","pointerdown","pointermove","pointerup","gesturestart"].forEach(ev=>
  tg.addEventListener(ev,e=>{
   if(btn.contains(e.target)&&(ev==="pointerdown"||ev==="pointermove"||ev==="pointerup"||ev==="touchstart"||ev==="touchmove"||ev==="touchend"||ev==="click"||ev==="contextmenu")){
    if(ev==="contextmenu"||ev==="touchmove")e.preventDefault();
    e.stopPropagation();wake();return;
   }
   if(ev==="click"||ev==="pointerup")say("Screen locked · hold the unlock button for 2 seconds",2400);
   eat(e);
  },{passive:false}));

 btn.addEventListener("pointerdown",e=>{
  if(pid!==null)return;
  pid=e.pointerId;t0=performance.now();
  try{btn.setPointerCapture(pid)}catch(err){}
  btn.classList.add("holding");tg.classList.remove("idle");clearTimeout(idleT);
  raf=requestAnimationFrame(frame);
 });
 btn.addEventListener("pointermove",e=>{
  if(e.pointerId!==pid)return;
  const r=btn.getBoundingClientRect(),m=36;
  if(e.clientX<r.left-m||e.clientX>r.right+m||e.clientY<r.top-m||e.clientY>r.bottom+m)cancelHold(true);
 });
 ["pointerup","pointercancel","lostpointercapture"].forEach(ev=>btn.addEventListener(ev,e=>{if(e.pointerId===pid)cancelHold(ev==="pointerup")}));

 /* Android back button / back gesture: stay locked */
 addEventListener("popstate",()=>{
  if(!locked)return;
  try{history.pushState({tg:1},"")}catch(e){}
  say("Locked · hold the unlock button to unlock",2400);wake();
 });
 /* keyboard (e.g. Bluetooth keyboard) cannot poke controls while locked */
 addEventListener("keydown",e=>{if(locked){e.preventDefault();e.stopPropagation()}},true);
 /* page returns from background: keep state, refresh idle dimming */
 document.addEventListener("visibilitychange",()=>{if(locked&&!document.hidden)wake()});
 addEventListener("orientationchange",()=>{if(locked){cancelHold(false);wake()}});
 addEventListener("resize",()=>{if(locked)wake()});

 document.querySelectorAll("[data-tg-btn]").forEach(b=>b.addEventListener("click",()=>locked?say("Hold the unlock button for 2 seconds"):lock()));
 return {lock,unlock,isLocked:()=>locked};
})();
