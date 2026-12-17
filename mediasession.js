if("mediaSession" in navigator){
 const ms=navigator.mediaSession;
 const h=(a,f)=>{try{ms.setActionHandler(a,f)}catch(e){}};
 h("play",()=>audio.play());
 h("pause",()=>audio.pause());
 h("nexttrack",()=>document.getElementById("next").onclick());
 h("previoustrack",()=>document.getElementById("prev").onclick());
 h("seekto",d=>{if(d&&isFinite(d.seekTime))audio.currentTime=d.seekTime});
 h("seekbackward",d=>{audio.currentTime=Math.max(0,audio.currentTime-((d&&d.seekOffset)||10))});
 h("seekforward",d=>{audio.currentTime=Math.min(audio.duration||1e9,audio.currentTime+((d&&d.seekOffset)||10))});
 const state=()=>{ms.playbackState=audio.paused?"paused":"playing"};
 const pos=()=>{try{if(audio.duration&&isFinite(audio.duration))ms.setPositionState({duration:audio.duration,position:Math.min(audio.currentTime,audio.duration),playbackRate:audio.playbackRate||1})}catch(e){}};
 onAudio("play",state);onAudio("pause",state);onAudio("loadedmetadata",pos);onAudio("seeked",pos);
 let lp=0;onAudio("timeupdate",()=>{const n=Date.now();if(n-lp>5000){lp=n;pos()}});
}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
restored=restoreSongs();
if("serviceWorker" in navigator){
 addEventListener("load",()=>{navigator.serviceWorker.register("/sw.js").catch(()=>{})});
}
