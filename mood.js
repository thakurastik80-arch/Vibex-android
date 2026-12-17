/* VIBEX Mood AI: pick or describe a mood (text or voice) -> VIBEX AI suggests songs that are verified against music sources.
   Also offers non-AI paths (mood radio, mood playlist from your phone's genre tags, EQ/theme vibe). */
const MOOD2=[["happy","😄","Happy","party","mood-party","party"],["sad","😢","Sad","relax","mood-night","night"],["relaxed","😌","Relaxed","chill","mood-chill","chill"],
 ["energetic","⚡","Energetic","workout","mood-workout","gym"],["focus","🎯","Focus","focus","mood-focus","focus"],["romantic","💕","Romantic","romantic","mood-romantic","chill"]];
let moodSel=jget("v3_mood","")||"";
function moodCur(){return MOOD2.find(m=>m[0]===moodSel)||null}
function moodRender(){
 const g=vxEl("moodGrid");g.innerHTML="";
 MOOD2.forEach(m=>{
  const b=document.createElement("button");b.className="mood-btn"+(moodSel===m[0]?" on":"");
  const e=document.createElement("b");e.textContent=m[1];b.append(e,m[2]);
  b.onclick=()=>{moodSel=moodSel===m[0]?"":m[0];jset("v3_mood",moodSel);moodRender()};g.append(b);
 });
 vxEl("moodNote").textContent="AI suggestions need internet and the VIBEX AI backend. If it isn't available, the radio, phone-songs and vibe options still work.";
}
function openMood(){vxSheet("moodSheet",true);moodRender()}
vxEl("moodMic").onclick=()=>VXAI.listen(t=>{vxEl("moodText").value=t.slice(0,200)},vxEl("moodMic"));
vxEl("moodGo").onclick=()=>{
 const m=moodCur(),t=vxEl("moodText").value.trim();
 if(!m&&!t)return toast("Pick a mood or describe how you feel");
 vxSheet("moodSheet",false);VXAI.open();
 VXAI.send("My mood: "+(m?m[2]:"")+(t?(m?" — ":"")+t:"")+". Suggest songs that fit (mix Hindi, English and regional if it suits) and a playlist name.");
};
vxEl("moodRadio").onclick=()=>{const m=moodCur();if(!m)return toast("Pick a mood first");vxSheet("moodSheet",false);VXRadio.open();radioLoad(m[3])};
vxEl("moodLocal").onclick=()=>{
 const m=moodCur();if(!m)return toast("Pick a mood first");
 vxSheet("moodSheet",false);plTab="smart";plView={smart:m[4]};vxSheet("playlistsSheet",true);renderPlaylists();
};
vxEl("moodVibe").onclick=()=>{const m=moodCur();if(!m)return toast("Pick a mood first");const v=window.__VIBES.find(x=>x.id===m[5]);if(v){window.__applyVibe(v);toast(v.n+" vibe applied")}};
