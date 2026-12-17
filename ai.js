/* VIBEX AI — personal music & app assistant.
   - Local command engine (works offline, English + Hindi/Hinglish) controls the real player.
   - Everything else goes to the secure backend /.netlify/functions/ai-chat (API key never in the browser).
   - Recommended songs are verified against the Apple catalog before being shown; nothing is invented. */
const VXAI=(()=>{
const panel=$("aiPanel"),msgsEl=$("aiMsgs"),bodyEl=$("aiBody"),input=$("aiText"),statusEl=$("aiStatus");
const S={msgs:(()=>{const a=jget("v2_aichat",[]);return Array.isArray(a)?a:[]})(),busy:false,backend:"unknown",probed:false,
 lang:jget("v2_ailang",/^hi/i.test(navigator.language||"")?"hi-IN":"en-IN"),speak:jget("v2_aispeak",false),viaVoice:false,typeTok:0};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,TTS="speechSynthesis" in window;
let rec=null,listening=false,speaking=false;
const hasTrack=()=>index>=0||isOnline();
const isHi=t=>/[\u0900-\u097F]/.test(t)||/\b(chalao|bajao|gaana|gana|awaaz|awaz|band|kholo|khol|agla|pichla|ruko|rok|kam|badha|badhao|dikhao|lagao|kaise|kya|mujhe|mera|meri|aap|karo|kar do)\b/i.test(t);

/* ---------- text helpers ---------- */
const norm=s=>String(s||"").toLowerCase().replace(/\(.*?\)|\[.*?\]/g," ").replace(/\b(feat|ft)\b\.?.*$/," ").replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();
function sim(a,b){
 const A=new Set(norm(a).split(" ").filter(Boolean)),B=norm(b).split(" ").filter(Boolean);
 if(!A.size||!B.length)return 0;let c=0;B.forEach(x=>{if(A.has(x))c++});return c/Math.max(A.size,B.length);
}
async function pool(items,fn,n){
 const out=new Array(items.length);let k=0;
 await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(k<items.length){const i=k++;out[i]=await fn(items[i],i)}}));
 return out;
}

/* ---------- verification + playable-source resolution (exposed globally for the player) ---------- */
async function verifyTrack(r){
 try{
  const list=await itunes(r.title+" "+r.artist);
  let best=null,bs=0;
  list.forEach(x=>{
   const ts=sim(r.title,x.title),a0=norm(r.artist).split(" ")[0],as=Math.max(sim(r.artist,x.artist),a0&&norm(x.artist).includes(a0)?.6:0);
   if(ts>=.6&&as>=.34){const sc=ts*2+as;if(sc>bs){bs=sc;best=x}}
  });
  return best?{src:"resolve",id:best.id,title:best.title,artist:best.artist,art:best.art,url:best.url,reason:r.reason||""}:null;
 }catch(e){return undefined}   // undefined = could not check (network), null = checked, not found
}
const _res=new Map();
window.resolveTrack=async function(t){
 if(_res.has(t.id))return _res.get(t.id);
 let out=null;
 if(navigator.onLine){
  try{const a=await audiusGet("/tracks/search?limit=6&query="+encodeURIComponent(t.title+" "+t.artist));
   out=a.filter(x=>x.is_streamable!==false).map(aTrack).find(x=>sim(t.title,x.title)>=.8&&sim(t.artist,x.artist)>=.5)||null}catch(e){}
  if(!out){try{const y=await ytSearch(t.title+" "+t.artist+" official audio");out=y.find(x=>sim(t.title,x.title)>=.5||norm(x.title).includes(norm(t.title)))||null}catch(e){}}
 }
 if(!out&&t.url)out={src:"apple",id:t.id,title:t.title,artist:t.artist,art:t.art,url:t.url};
 if(out){if(_res.size>80)_res.clear();_res.set(t.id,out)}
 return out;
};
function playTracks(list,n){onlineList=list.map(t=>Object.assign({},t));playOnline(n||0)}

/* ---------- offline help (used when the AI backend is unreachable / not configured) ---------- */
const KB=[
 [/touch\s*(guard|lock)|lock.*(screen|touch)|टच/i,
  "Touch Guard: open the full player (tap the mini player) and tap 🔒. VIBEX then ignores taps, swipes and scrolling while music and the visualizer keep running. To unlock, press and hold the unlock button for 2 seconds. It only guards inside VIBEX — it can't disable Android's own touchscreen or notification bar.",
  "टच गार्ड: फुल प्लेयर खोलें (मिनी प्लेयर पर टैप करें) और 🔒 दबाएँ। तब VIBEX में टैप/स्वाइप काम नहीं करेंगे, गाना और विज़ुअलाइज़र चलते रहेंगे। अनलॉक करने के लिए अनलॉक बटन को 2 सेकंड दबाकर रखें। यह सिर्फ VIBEX के अंदर काम करता है, Android की टच स्क्रीन या नोटिफिकेशन बार बंद नहीं करता।"],
 [/equali[sz]er|\beq\b|bass|इक्वल/i,
  "Equalizer: full player → “Open equalizer”. Pick a preset, drag the 10 bands, or tap Bass Boost. Use “Save my preset” to keep your own. It applies to songs on your phone (not YouTube/Audius/Apple streams).",
  "इक्वलाइज़र: फुल प्लेयर → “Open equalizer”। प्रीसेट चुनें, 10 बैंड खिसकाएँ या Bass Boost दबाएँ। यह फोन के गानों पर लागू होता है (YouTube/Audius/Apple स्ट्रीम पर नहीं)।"],
 [/lyric|lrc|बोल|लिरिक/i,
  "Lyrics: open the full player. Tap “Find online” to fetch synced lyrics (LRCLIB), or add your own .lrc file. Tap any line to jump there; A−/A+ changes the size and ⏪/⏩ fixes timing by 0.5 s.",
  "लिरिक्स: फुल प्लेयर खोलें। “Find online” से सिंक्ड लिरिक्स लाएँ (LRCLIB) या अपनी .lrc फ़ाइल जोड़ें। किसी लाइन पर टैप करके वहाँ जाएँ; A−/A+ से साइज़ और ⏪/⏩ से टाइमिंग बदलें।"],
 [/playlist|प्लेलिस्ट/i,
  "Playlists: tap ⋯ on a song → “Add to My Playlist”. Open Library → Playlists to see My Playlist and saved playlists (including ones made by VIBEX AI).",
  "प्लेलिस्ट: गाने पर ⋯ दबाएँ → “Add to My Playlist”। Library → Playlists में My Playlist और सेव की गई प्लेलिस्ट दिखेंगी।"],
 [/queue|up next|क्यू/i,
  "Queue: tap ⋯ on a song → “Play next” or “Add to queue”. Open it from the ☰ button in the player. You can reorder or remove songs there.",
  "क्यू: गाने पर ⋯ → “Play next” या “Add to queue”। प्लेयर में ☰ बटन से खोलें; वहाँ क्रम बदल या हटा सकते हैं।"],
 [/background|lock screen|screen (off|lock)|stops? (when|after)|pause.*lock|बैकग्राउंड/i,
  "Songs on your phone, Audius and Apple previews keep playing with the screen locked. YouTube songs play in the embedded YouTube player, and Android pauses that when the screen locks — that's a YouTube/Android limit. Tip: use Audius or songs saved on your phone for background listening.",
  "फोन के गाने, Audius और Apple प्रीव्यू स्क्रीन लॉक में भी चलते हैं। YouTube गाने YouTube प्लेयर में चलते हैं और Android स्क्रीन लॉक पर उन्हें रोक देता है — यह YouTube/Android की सीमा है।"],
 [/no sound|not playing|can'?t play|won'?t play|error|skipp|stuck|buffer|नहीं चल|आवाज़ नहीं/i,
  "Playback troubleshooting: 1) Check your volume and the in-app volume slider. 2) For online songs make sure you're connected. 3) If a YouTube song is skipped, that video isn't embeddable — try another. 4) Songs on your phone: re-add the file if it was removed. 5) Settings → turn Gapless/Crossfade off to test.",
  "प्लेबैक समस्या: 1) फोन और ऐप की वॉल्यूम जाँचें। 2) ऑनलाइन गानों के लिए इंटरनेट चाहिए। 3) YouTube गाना स्किप हो तो वह वीडियो एम्बेड नहीं हो सकता — दूसरा चुनें। 4) Settings में Gapless/Crossfade बंद करके देखें।"],
 [/sleep|timer|सोने|टाइमर/i,
  "Sleep timer: tap 🌙 Sleep in the full player. Choose minutes or “End of song”, or type your own. Music fades out in the last 20 seconds. You can add 15 more minutes any time.",
  "स्लीप टाइमर: फुल प्लेयर में 🌙 Sleep दबाएँ। मिनट चुनें या “End of song”, या अपना समय लिखें। आख़िरी 20 सेकंड में आवाज़ धीरे-धीरे कम होती है।"],
 [/offline|internet|ऑफलाइन/i,
  "Songs you add from your phone play fully offline. Online search, VIBEX AI recommendations, lyrics search and YouTube/Audius playback need internet.",
  "फोन से जोड़े गए गाने बिना इंटरनेट चलते हैं। ऑनलाइन सर्च, AI सुझाव, लिरिक्स सर्च और YouTube/Audius के लिए इंटरनेट चाहिए।"],
 [/backup|restore|export|import|बैकअप/i,
  "Settings → Backup → Export saves likes, playlist, settings, history and presets to a file. Import restores them. Song files themselves stay on your phone.",
  "Settings → Backup → Export से लाइक, प्लेलिस्ट, सेटिंग, हिस्ट्री और प्रीसेट फ़ाइल में सेव होते हैं। Import से वापस आते हैं। गानों की फ़ाइलें फोन में ही रहती हैं।"],
 [/theme|colou?r|dark|amoled|थीम/i,
  "Themes: Settings → Theme (Purple, Blue, Ocean, Green, Sunset, Rose, AMOLED, Cover art) and Player theme (Aurora, Cover blur, Neon grid, Pure black).",
  "थीम: Settings → Theme और Player theme में रंग/स्टाइल बदलें।"],
 [/add (song|music)|import song|upload|गाने जोड़|गाना जोड़/i,
  "Tap “Add Songs” (or Library → Add music) and pick audio files from your phone. They're stored inside VIBEX and play offline.",
  "“Add Songs” दबाएँ (या Library → Add music) और फोन से ऑडियो फ़ाइलें चुनें। वे VIBEX में सेव होकर ऑफलाइन चलती हैं।"],
 [/radio|रेडियो|station/i,
  "VIBEX Radio: Library → Radio (or say “bollywood radio”). Pick a genre or mood to see live stations, tap one to listen. ⏮ ⏭ switch stations, ♡ saves favorites. Stations come from a public directory and some may be offline. The equalizer doesn't apply to radio.",
  "VIBEX रेडियो: Library → Radio (या बोलें “bollywood radio”)। जॉनर या मूड चुनें और स्टेशन दबाएँ। ⏮ ⏭ से स्टेशन बदलें, ♡ से फेवरेट सेव करें। कुछ स्टेशन बंद हो सकते हैं।"],
 [/wrapped|report|statistics|stats|रिपोर्ट/i,
  "VIBEX Wrapped: Library → Wrapped shows your last 7 days or 30 days — minutes, top songs and artists, favorite genres — and a card you can share as an image.",
  "VIBEX Wrapped: Library → Wrapped में पिछले 7 या 30 दिन की रिपोर्ट दिखती है — मिनट, टॉप गाने/आर्टिस्ट, पसंदीदा जॉनर — और इमेज कार्ड शेयर कर सकते हैं।"],
 [/profile|avatar|username|प्रोफाइल|प्रोफ़ाइल/i,
  "Profile: tap the avatar at the top right. Set a name, emoji or photo, favorite artists, listening preferences and theme. It's stored only on your phone — no account needed.",
  "प्रोफाइल: ऊपर दाएँ अवतार पर टैप करें। नाम, इमोजी/फोटो, पसंदीदा आर्टिस्ट, पसंद और थीम सेट करें। यह सिर्फ आपके फोन में रहता है — अकाउंट नहीं चाहिए।"],
 [/share.*playlist|playlist.*share|import.*playlist|export.*playlist|playlist link/i,
  "Share a playlist: Library → Playlists → open one → Share, Copy link or Export. Others can import the link or JSON file. Only song names/artists are shared — never audio files.",
  "प्लेलिस्ट शेयर: Library → Playlists → कोई प्लेलिस्ट खोलें → Share, Copy link या Export। दूसरे लिंक या JSON इम्पोर्ट कर सकते हैं। सिर्फ गाने के नाम शेयर होते हैं, ऑडियो नहीं।"],
 [/voice|mic|speak|बोल|आवाज़ से/i,
  "Voice: tap 🎙 and speak. Try “pause”, “next song”, “volume up”, “play Tum Hi Ho”, or in Hindi “अगला गाना”, “आवाज़ बढ़ाओ”. Needs microphone permission and a browser with speech recognition.",
  "वॉइस: 🎙 दबाकर बोलें। जैसे “pause”, “next song”, “volume up”, “play Tum Hi Ho”, या “अगला गाना”, “आवाज़ बढ़ाओ”। माइक्रोफोन की अनुमति चाहिए।"]
];
function kbAnswer(text){const hit=KB.find(k=>k[0].test(text));return hit?(isHi(text)?hit[2]:hit[1]):null}

/* ---------- local command engine ---------- */
const GENERIC=/^(music|song|songs|gaana|gana|gane|the music|a song|something|anything)$/;
function parseCommand(raw){
 let t=raw.toLowerCase().trim().replace(/[.!?।]+$/,"").replace(/\s+/g," ");
 for(let i=0;i<3;i++)t=t.replace(/^(please|plz|pls|hey vibex|ok vibex|vibex|can you|could you|will you|would you|zara|kripya|कृपया|ज़रा)\s+/,"");
 const hi=isHi(raw),words=t.split(" ").length;
 if(/^(how|what|why|where|when|which|who|is|are|do|does|kya|kaise|kyun|kyu|kab|kahan|kaun|क्या|कैसे|क्यों|कब|कहाँ|कहां)\b/.test(t)||/\bhow (do|can|to)\b/.test(t))return null;
 const verb=/\b(open|show|go to|kholo|khol|dikhao|dikha|खोल|खोलो|दिखाओ|दिखा)\b|खोल|दिखा/.test(t);
 if(/(touch|screen)\s*(guard|lock)|lock (the )?(screen|touch|player)|(music |touch )?lock mode|टच\s*(लॉक|गार्ड)|स्क्रीन\s*लॉक|लॉक मोड/.test(t))return{type:"lock",hi};
 if(/\bunlock\b|अनलॉक/.test(t))return{type:"unlock",hi};
 if(/equali[sz]er|\beq\b|इक्वलाइज़र|इक्वलाइजर/.test(t))return{type:"open",what:"eq",hi};
 if(/(create|make|new|start|banao|bana do|बनाओ|बना दो)/.test(t)&&/(playlist|प्लेलिस्ट)/.test(t)&&!/(playlist|प्लेलिस्ट)\s+(for|of|with|jo|ke liye)\s+/.test(t)&&!/(chill|party|workout|gym|focus|study|romantic|sad|happy|mood|genre|songs|gaane|gane)/.test(t)){
  const nm=raw.match(/(?:called|named|name)\s+(.+?)[.!?]*$/i);return{type:"newpl",name:nm?nm[1].trim():"",hi};
 }
 if(/\bradio\b|रेडियो/.test(t)){
  const G=[["bollywood",/bollywood|बॉलीवुड/],["hindi",/hindi|हिंदी|हिन्दी/],["punjabi",/punjabi|पंजाबी/],["tamil",/tamil/],["telugu",/telugu/],["pop",/\bpop\b/],["rock",/\brock\b/],["hiphop",/hip ?-?hop/],["electronic",/electronic|\bedm\b/],["jazz",/jazz/],["classical",/classical/],["lofi",/lo-?fi/],["devotional",/devotional|bhajan|भजन/],["chill",/chill/],["party",/party/],["focus",/focus|study/],["workout",/workout|gym/],["romantic",/romantic|love/],["relax",/relax/]];
  const g=G.find(x=>x[1].test(t));return{type:"radio",key:g?g[0]:null,hi};
 }
 if(/\bwrapped\b|रैप्ड/.test(t)&&(verb||words<=2))return{type:"open",what:"wrapped",hi};
 if(/\bprofile\b|प्रोफाइल|प्रोफ़ाइल/.test(t)&&(verb||words<=2))return{type:"open",what:"profile",hi};
 if(/\blibrary\b|लाइब्रेरी/.test(t)&&(verb||words<=2))return{type:"open",what:"library",hi};
 {let m;
  if((m=t.match(/^(?:search|find|look up|lookup|dhundo|dhundho|khojo|सर्च|खोजो|ढूंढो|ढूँढो)\s+(?:for\s+)?(.+)$/))||(m=t.match(/^(.+?)\s+(?:search karo|search kar|dhundo|khojo|सर्च करो|खोजो|ढूंढो)$/)))return{type:"search",q:m[1].trim(),hi};}
 if(/playlists?|प्लेलिस्ट/.test(t)&&(verb||words<=2))return{type:"open",what:"playlists",hi};
 if(/\bqueue\b|क्यू/.test(t)&&(verb||words<=2))return{type:"open",what:"queue",hi};
 if(/\bhistory\b|हिस्ट्री/.test(t)&&(verb||words<=2))return{type:"open",what:"history",hi};
 if(/\bsettings?\b|सेटिंग/.test(t)&&(verb||words<=2))return{type:"open",what:"settings",hi};
 if(/(sleep|timer|सो जा|टाइमर)/.test(t)){
  const m=t.match(/(\d{1,3})\s*(min|minute|minutes|mins|मिनट)/);
  if(m)return{type:"sleep",min:+m[1],hi};
  if(/(off|cancel|stop|band|बंद|हटा)/.test(t))return{type:"sleep",min:0,hi};
 }
 if(/\bshuffle\b|शफल/.test(t))return{type:"shuffle",on:!/(off|stop|band|बंद)/.test(t),hi};
 if(/(volume|awaaz|awaz|sound level|आवाज़|आवाज|वॉल्यूम)|\b(louder|quieter|mute|unmute)\b/.test(t)||/^(mute|unmute)$/.test(t)){
  const n=t.match(/(\d{1,3})\s*(%|percent|प्रतिशत)?/);
  if(/\bunmute\b/.test(t))return{type:"vol",set:.6,hi};
  if(/\bmute\b|चुप|म्यूट|\bchup\b/.test(t))return{type:"vol",set:0,hi};
  if(n&&!/(\bup\b|\bdown\b)/.test(t))return{type:"vol",set:Math.min(100,+n[1])/100,hi};
  if(/(max|maximum|full|puri|poori|पूरी)/.test(t))return{type:"vol",set:1,hi};
  if(/(up|increase|raise|more|higher|louder|badha|badhao|zyada|jyada|tez|बढ़ा|बढ़ाओ|ज्यादा|ज़्यादा|तेज़|तेज)/.test(t))return{type:"vol",delta:.2,hi};
  if(/(down|decrease|lower|less|reduce|quieter|kam|ghata|ghatao|dheere|धीरे|कम|घटा)/.test(t))return{type:"vol",delta:-.2,hi};
  return{type:"vol",delta:0,hi};
 }
 if(words<=5){
  if(/^(?:(?:gaana|gana|music|song|गाना|गाने)\s+)?(pause|stop|stop (the )?(music|song|playing)|pause (the )?(music|song)|ruk|ruko|ruk jao|rok do|rok|band kar|band karo|gaana band|gana band|music band|रुको|रुक|रोक|रोको|गाना बंद|बंद कर|बंद करो)( kar do| karo)?$/.test(t))return{type:"pause",hi};
  if(/(^|\s)(next|skip|agla|agle|aage|अगला|अगले|आगे)(\s|$)/.test(t))return{type:"next",hi};
  if(/(^|\s)(previous|prev|go back|back|pichla|pichle|peeche|पिछला|पिछले|पीछे)(\s|$)/.test(t))return{type:"prev",hi};
  if(/^(play|resume|continue|unpause|start|play music|play (some )?music|play the music|chalu|chalao|chala do|shuru|music chalao|gaana chalao|gana chalao|gaana chalu|गाना चलाओ|चालू|शुरू|चलाओ|चला दो)( kar do| karo)?$/.test(t))return{type:"resume",hi};
 }
 let q=null,m;
 if((m=t.match(/^(?:play|put on|start|chalao|bajao|lagao)\s+(?:the )?(?:song |gaana |gana |track )?(.+)$/)))q=m[1];
 else if((m=t.match(/^(.+?)\s+(?:chalao|bajao|laga do|lagao|chala do|चलाओ|बजाओ|लगाओ|चला दो)$/)))q=m[1];
 if(q){
  q=q.replace(/\s+(please|plz|for me|now)$/,"").trim();
  if(GENERIC.test(q))return{type:"resume",hi};
  if(/^(me |us )?(something|anything|some|a |an |any |koi|kuch|my |the best|top )/.test(q)||/\b(mood|vibes?|playlist|mix|songs for|music for|type of)\b/.test(q))return null;
  return{type:"playq",q,hi};
 }
 return null;
}
async function playQuery(q,hi){
 const ql=norm(q);
 let bi=-1,bs=0;
 songs.forEach((s,i)=>{const sc=Math.max(sim(q,dn(s)),sim(q,dn(s)+" "+(s.artist||"")),norm(dn(s)+" "+(s.artist||"")).includes(ql)?.9:0);if(sc>bs){bs=sc;bi=i}});
 if(bi>=0&&bs>=.5){loadSong(bi);return{text:hi?"आपके फोन से चला रहा हूँ: "+dn(songs[bi]):"Playing “"+dn(songs[bi])+"” from your phone."}}
 if(!navigator.onLine)return{text:hi?"आप ऑफलाइन हैं और यह गाना फोन में नहीं मिला।":"You're offline and I couldn't find that on your phone."};
 try{
  const list=await itunes(q);
  let best=null,b=0;list.forEach(x=>{const sc=Math.max(sim(q,x.title),sim(q,x.title+" "+x.artist));if(sc>b){b=sc;best=x}});
  if(best&&b>=.3){
   playTracks([{src:"resolve",id:best.id,title:best.title,artist:best.artist,art:best.art,url:best.url}],0);
   return{text:(hi?"चला रहा हूँ: ":"Playing ")+"“"+best.title+"” — "+best.artist};
  }
 }catch(e){}
 try{
  const a=(await audiusGet("/tracks/search?limit=5&query="+encodeURIComponent(q))).filter(x=>x.is_streamable!==false).map(aTrack);
  const x=a.find(t=>sim(q,t.title+" "+t.artist)>=.3);
  if(x){onlineList=[x];playOnline(0);return{text:(hi?"Audius से चला रहा हूँ: ":"Playing from Audius: ")+"“"+x.title+"” — "+x.artist}}
 }catch(e){}
 return{text:hi?"“"+q+"” नहीं मिला। थोड़ा अलग नाम आज़माएँ।":"I couldn't find “"+q+"”. Try the song name plus the artist."};
}
async function runCommand(c){
 const H=c.hi,T=(en,hi)=>({text:H?hi:en});
 switch(c.type){
  case"pause":
   if(!hasTrack())return T("Nothing is playing right now.","अभी कुछ नहीं चल रहा।");
   if(audio.paused)return T("It's already paused.","यह पहले से रुका हुआ है।");
   audio.pause();return T("Paused.","रोक दिया।");
  case"resume":
   if(hasTrack()){if(!audio.paused)return T("Music is already playing.","गाना पहले से चल रहा है।");audio.play();return T("Resumed.","फिर से चालू।")}
   if(songs.length){loadSong(0);return T("Playing your library from the start.","आपकी लाइब्रेरी शुरू से चला रहा हूँ।")}
   return T("Your library is empty. Add songs, or say “play <song name>” to search online.","लाइब्रेरी खाली है। गाने जोड़ें या “play <गाने का नाम>” कहें।");
  case"next":
   if(!hasTrack())return T("Nothing is playing, so there's no next song.","कुछ नहीं चल रहा, इसलिए अगला गाना नहीं है।");
   $("next").onclick();return T("Next song ⏭","अगला गाना ⏭");
  case"prev":
   if(!hasTrack())return T("Nothing is playing yet.","अभी कुछ नहीं चल रहा।");
   $("prev").onclick();return T("Previous song ⏮","पिछला गाना ⏮");
  case"vol":{
   const cur=Math.round(userVol*100);
   if(c.set==null&&!c.delta)return T("Volume is at "+cur+"%. Say “volume up”, “volume down” or “volume 40”.","वॉल्यूम "+cur+"% है। “आवाज़ बढ़ाओ”, “आवाज़ कम करो” या “volume 40” कहें।");
   const v=c.set!=null?c.set:Math.max(0,Math.min(1,userVol+c.delta));
   setMasterVolume(v);const n=Math.round(v*100);
   return T(n===0?"Muted 🔇":"Volume set to "+n+"%.",n===0?"म्यूट 🔇":"वॉल्यूम "+n+"% किया।");
  }
  case"lock":
   if(!hasTrack())return T("Play a song first, then I can turn on Touch Guard.","पहले कोई गाना चलाएँ, फिर मैं टच गार्ड चालू कर दूँगा।");
   if(TouchGuard.isLocked())return T("Touch Guard is already on.","टच गार्ड पहले से चालू है।");
   close();TouchGuard.lock();
   return T("Touch Guard is on. Hold the unlock button for 2 seconds to unlock.","टच गार्ड चालू है। अनलॉक के लिए अनलॉक बटन 2 सेकंड दबाए रखें।");
  case"unlock":
   return T("For safety I can't unlock it. Press and hold the unlock button for 2 seconds.","सुरक्षा के लिए मैं अनलॉक नहीं कर सकता। अनलॉक बटन 2 सेकंड दबाए रखें।");
  case"open":{
   const ok=vxOpen(c.what);
   return ok?T("Opened ✓","खोल दिया ✓"):T("I couldn't open that right now.","अभी यह नहीं खुल पाया।");
  }
  case"sleep":
   window.__setSleep(c.min);
   return c.min?T("Sleep timer set for "+c.min+" minutes 🌙","स्लीप टाइमर "+c.min+" मिनट के लिए सेट 🌙"):T("Sleep timer is off.","स्लीप टाइमर बंद।");
  case"shuffle":
   if(shuffle!==c.on)$("shuffle").click();
   return T(c.on?"Smart shuffle on 🔀":"Shuffle off.",c.on?"स्मार्ट शफल चालू 🔀":"शफल बंद।");
  case"playq":return playQuery(c.q,H);
  case"search":{
   const q=c.q.slice(0,80),local=songs.some(s=>norm(dn(s)+" "+(s.artist||"")).includes(norm(q)));
   close();document.querySelector('.nav [data-view="search"]').click();
   $("searchBox").value=q;searchMode=local?"local":"online";$("searchBox").dispatchEvent(new Event("input"));
   return T("Searching "+(local?"your songs":"online")+" for “"+q+"”…","“"+q+"” "+(local?"आपके गानों में":"ऑनलाइन")+" खोज रहा हूँ…");
  }
  case"newpl":{
   const n=(c.name||"My playlist "+(PL.list.length+1)).slice(0,60),p=plCreate(n,[]);
   close();plView={id:p.id};vxSheet("playlistsSheet",true);renderPlaylists();
   return T("Created playlist “"+n+"”. Add songs with ⋯ → Add to playlist.","प्लेलिस्ट “"+n+"” बन गई। गाने जोड़ने के लिए ⋯ → Add to playlist दबाएँ।");
  }
  case"radio":{
   if(!c.key){close();VXRadio.open();return T("Opened VIBEX Radio 📻","VIBEX रेडियो खोल दिया 📻")}
   if(!navigator.onLine)return T("Radio needs internet.","रेडियो के लिए इंटरनेट चाहिए।");
   const ok=await VXRadio.start(c.key);
   return ok?T("Tuned in to "+c.key+" radio 📻","रेडियो चालू 📻"):T("I couldn't find a working "+c.key+" station right now. Try another genre.","अभी कोई स्टेशन नहीं मिला। दूसरा जॉनर आज़माएँ।");
  }
 }
 return T("Sorry, I didn't get that.","माफ़ कीजिए, समझ नहीं आया।");
}

/* ---------- AI actions the model may suggest (shown as buttons; user must tap) ---------- */
const ACT={
 open_equalizer:{l:"🎚️ Open Equalizer",run:()=>vxOpen("eq")},
 open_playlists:{l:"🎼 Open Playlists",run:()=>vxOpen("playlists")},
 open_queue:{l:"☰ Open Queue",run:()=>vxOpen("queue")},
 open_settings:{l:"⚙ Open Settings",run:()=>vxOpen("settings")},
 open_history:{l:"📜 Open History",run:()=>vxOpen("history")},
 enable_touch_guard:{l:"🔒 Enable Touch Guard",ok:hasTrack,why:"Play a song first.",run:()=>{close();TouchGuard.lock()}},
 sleep_timer:{l:a=>"🌙 Sleep timer "+a.minutes+" min",ok:a=>a.minutes>=1&&a.minutes<=600,why:"Invalid time.",run:a=>window.__setSleep(a.minutes)},
 shuffle_on:{l:"🔀 Smart shuffle on",run:()=>{if(!shuffle)$("shuffle").click()}},
 shuffle_off:{l:"🔀 Shuffle off",run:()=>{if(shuffle)$("shuffle").click()}}
};
function actionButtons(list){
 return (list||[]).filter(a=>a&&ACT[a.type]&&(!ACT[a.type].ok||ACT[a.type].ok(a))).slice(0,3).map(a=>{
  const d=ACT[a.type];return{label:typeof d.l==="function"?d.l(a):d.l,fn:()=>{
   if(d.ok&&!d.ok(a))return toast(d.why||"Not available right now");
   d.run(a);
  }};
 });
}

/* ---------- rendering ---------- */
function persist(){
 jset("v2_aichat",S.msgs.filter(m=>!m.err&&!m.typing&&!m.consent).slice(-30).map(m=>({r:m.r,t:m.t,tracks:m.tracks,pl:m.pl})));
}
function scrollEnd(){bodyEl.scrollTop=bodyEl.scrollHeight}
function trackRows(m){
 const w=document.createElement("div");w.className="ai-tracks";
 m.tracks.forEach((t,n)=>{
  const r=document.createElement("div");r.className="ai-track";
  const a=document.createElement("div");a.className="track-icon";a.textContent="♫";if(t.art)setArt(a,t.art);
  const i=document.createElement("div");i.className="track-info";
  const s1=document.createElement("strong");s1.textContent=t.title;
  const s2=document.createElement("small");s2.textContent=t.artist+(t.reason?" · "+t.reason:"");
  i.append(s1,s2);i.onclick=()=>playTracks(m.tracks,n);
  const b=document.createElement("button");b.textContent="▶";b.setAttribute("aria-label","Play "+t.title);b.onclick=()=>playTracks(m.tracks,n);
  r.append(a,i,b);w.append(r);
 });
 const row=document.createElement("div");row.className="ai-btnrow";
 const pa=document.createElement("button");pa.className="chip on";pa.textContent="▶ Play all";pa.onclick=()=>playTracks(m.tracks,0);
 const sh=document.createElement("button");sh.className="chip";sh.textContent="🔀 Shuffle";sh.onclick=()=>{const l=m.tracks.slice();for(let i=l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]]}playTracks(l,0)};
 const sv=document.createElement("button");sv.className="chip";sv.textContent="💾 Save as playlist";
 sv.onclick=()=>{const n=prompt("Playlist name",m.pl||"My VIBEX mix");if(n===null)return;savePlaylist(n.trim()||"My VIBEX mix",m.tracks);toast("Playlist saved ✓");sv.textContent="✓ Saved";sv.disabled=true};
 row.append(pa,sh,sv);w.append(row);
 return w;
}
function typeInto(el,text,tok){
 if(lowFx||text.length<45){el.textContent=text;return}
 let n=0;const t0=performance.now();
 (function step(now){
  if(tok!==S.typeTok){el.textContent=text;return}
  n=Math.min(text.length,Math.floor((now-t0)/14));
  el.textContent=text.slice(0,n);scrollEnd();
  if(n<text.length)requestAnimationFrame(step);
 })(t0);
}
function msgNode(m){
 const d=document.createElement("div");d.className="msg "+(m.r==="user"?"user":"ai")+(m.err?" err":"");
 if(m.typing){d.className="msg ai typing";d.innerHTML="<i></i><i></i><i></i>";d.setAttribute("aria-label","VIBEX AI is typing");if(m.note){const s=document.createElement("small");s.textContent=m.note;d.append(s)}return d}
 const p=document.createElement("p");d.append(p);
 if(m.fresh&&m.r==="ai"){m.fresh=false;typeInto(p,m.t,++S.typeTok)}else p.textContent=m.t;
 if(m.tracks&&m.tracks.length)d.append(trackRows(m));
 if(m.acts&&m.acts.length){const row=document.createElement("div");row.className="ai-btnrow";m.acts.forEach(a=>{const b=document.createElement("button");b.className="chip on";b.textContent=a.label;b.onclick=a.fn;row.append(b)});d.append(row)}
 if(m.consent){
  const row=document.createElement("div");row.className="ai-btnrow";
  const y=document.createElement("button");y.className="chip on";y.textContent="Allow";
  const n=document.createElement("button");n.className="chip";n.textContent="Not now";
  y.onclick=()=>{setConsent(true);m.consent=false;render();toast("Personalization on");if(m.resend)send(m.resend,false,true)};
  n.onclick=()=>{m.consent=false;render()};
  row.append(y,n);d.append(row);
 }
 if(m.retry){const b=document.createElement("button");b.className="chip";b.textContent="↻ Retry";b.onclick=()=>{S.msgs=S.msgs.filter(x=>x!==m);ask(m.retry)};d.append(b)}
 return d;
}
function render(){
 msgsEl.innerHTML="";S.msgs.forEach(m=>msgsEl.append(msgNode(m)));
 panel.classList.toggle("has-msgs",S.msgs.length>0);
 scrollEnd();
}
function addMsg(m){S.msgs.push(m);if(S.msgs.length>60)S.msgs.shift();render();persist();return m}
function setState(s){panel.dataset.state=s}
function setStatus(){
 const b=S.backend,m={ok:["ok","VIBEX AI connected"],unconfigured:["warn","AI backend not set up — using built-in offline help"],missing:["warn","AI backend not deployed here — using built-in offline help"],
  error:["warn","AI is having trouble — retry or use offline help"],offline:["off","You're offline — commands and help still work"],unknown:["","Ask me anything about music or VIBEX"]}[navigator.onLine?b:"offline"];
 statusEl.className="ai-status "+m[0];statusEl.textContent=m[1];
}

/* ---------- context sent to the backend (history only with permission) ---------- */
function ctx(){
 const c={app:"VIBEX 2.0",uiLang:S.lang,consent:hasConsent(),
  state:{songsOnPhone:songs.length,playing:hasTrack()&&!audio.paused,shuffle,repeat,touchGuard:TouchGuard.isLocked(),online:navigator.onLine}};
 if(hasConsent()){
  const cur=index>=0&&songs[index]?dn(songs[index])+" — "+(songs[index].artist||""):(isOnline()&&onlineList[onlineIdx]?onlineList[onlineIdx].title+" — "+onlineList[onlineIdx].artist:"");
  c.listening={nowPlaying:cur,topArtists:histTopArtists(6),prefs:{genres:PROF.d.genres.slice(0,8),languages:PROF.d.langs.slice(0,8),favArtists:PROF.d.artists.slice(0,8)},
   recent:VQ.hist.slice(0,15).map(h=>h.title+(h.artist?" — "+h.artist:"")),
   liked:[...liked].slice(0,20).map(i=>songs[i]?dn(songs[i])+(songs[i].artist?" — "+songs[i].artist:""):"").filter(Boolean)};
 }
 return c;
}

/* ---------- backend ---------- */
async function probe(){
 if(S.probed)return;S.probed=true;
 try{
  const r=await fetch("/.netlify/functions/ai-chat",{method:"GET"});
  if(r.status===404)S.backend="missing";
  else if(r.ok){const d=await r.json();S.backend=d.configured?"ok":"unconfigured"}
  else S.backend="error";
 }catch(e){S.backend=navigator.onLine?"error":"offline";S.probed=false}
 setStatus();
}
async function ask(text){
 if(S.busy)return;S.busy=true;setState("thinking");
 const typing=addMsg({r:"ai",typing:true});
 const done=()=>{S.busy=false;S.msgs=S.msgs.filter(x=>x!==typing);setState("idle");render()};
 try{
  const hist=S.msgs.filter(m=>!m.typing&&!m.err&&!m.consent&&m.t).slice(-9).map(m=>({role:m.r==="user"?"user":"assistant",content:m.t}));
  if(!hist.length||hist[hist.length-1].role!=="user")hist.push({role:"user",content:text});
  const c=new AbortController(),tm=setTimeout(()=>c.abort(),20000);
  const r=await fetch("/.netlify/functions/ai-chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:hist,context:ctx()}),signal:c.signal});
  clearTimeout(tm);
  if(r.status===404||r.status===501){S.backend=r.status===404?"missing":"unconfigured";setStatus();done();return fallback(text)}
  const d=await r.json().catch(()=>({}));
  if(!r.ok){S.backend="error";setStatus();done();return addMsg({r:"ai",t:d.error||"The AI service had a problem.",err:true,retry:text})}
  S.backend="ok";setStatus();
  let tracks=[],note="";
  if(d.tracks&&d.tracks.length){
   typing.note="Checking songs in the catalog…";render();
   const res=await pool(d.tracks,verifyTrack,3);
   const seen=new Set();
   res.forEach((v,i)=>{if(v&&!seen.has(v.id)){seen.add(v.id);v.reason=v.reason||d.tracks[i].reason;tracks.push(v)}});
   const miss=res.filter(v=>v===null).length,unk=res.filter(v=>v===undefined).length;
   if(unk===res.length)note=" (I couldn't verify these songs right now, so I'm not showing them — please try again.)";
   else if(miss)note=" ("+miss+" suggestion"+(miss>1?"s":"")+" couldn't be found in the catalog and "+(miss>1?"were":"was")+" left out.)";
  }
  done();
  addMsg({r:"ai",t:d.reply+note,tracks,pl:d.playlist_name,acts:actionButtons(d.actions),fresh:true});
  if(d.needs_history_permission&&!hasConsent())addMsg({r:"ai",t:"Want sharper picks? Allow VIBEX AI to use your listening history and liked songs from this phone. You can turn it off any time in Settings.",consent:true,resend:text});
  speakMaybe(d.reply);
 }catch(e){
  done();
  addMsg({r:"ai",t:e&&e.name==="AbortError"?"That took too long.":"I couldn't reach VIBEX AI. Check your connection.",err:true,retry:text});
  S.backend=navigator.onLine?"error":"offline";setStatus();
 }
}
const MOODS=[[/chill|relax|calm|sleep|soft|peace|शांत|आराम/i,"chill"],[/party|dance|happy|energ|नाच|पार्टी/i,"party"],[/study|focus|work|पढ़ाई/i,"focus"],[/workout|gym|run|exercise|जिम/i,"gym"],[/night|sad|dark|रात/i,"night"],[/bass/i,"drop"]];
function fallback(text){
 const hi=isHi(text),kb=kbAnswer(text);
 if(kb){addMsg({r:"ai",t:kb,fresh:true});speakMaybe(kb);return}
 const mood=MOODS.find(m=>m[0].test(text));
 const acts=[];
 if(mood)acts.push({label:"Apply "+mood[1]+" vibe (EQ + theme)",fn:()=>window.__applyVibe(window.__VIBES.find(v=>v.id===mood[1]))});
 if(songs.length>1)acts.push({label:"🔀 Smart-shuffle my songs",fn:()=>{if(!shuffle)$("shuffle").click();loadSong(smartPick())}});
 acts.push({label:"🌐 Search online",fn:()=>{$("openOnline").click()}});
 const t=hi?"AI सुझाव अभी उपलब्ध नहीं हैं (AI बैकएंड जुड़ा नहीं है या आप ऑफलाइन हैं)। मैं फिर भी कमांड (play, pause, next, volume…) और ऐप की मदद कर सकता हूँ। नीचे के विकल्प आज़माएँ।"
  :"AI recommendations aren't available right now (the AI backend isn't connected, or you're offline). I can still run commands (play, pause, next, volume…) and answer app questions. Try these:";
 addMsg({r:"ai",t,acts,fresh:true});speakMaybe(t);
}
async function send(text,viaVoice,noEcho){
 text=(text||"").trim().slice(0,500);
 if(!text||S.busy)return;
 stopSpeak();S.viaVoice=!!viaVoice;input.value="";
 if(!noEcho)addMsg({r:"user",t:text});
 const c=parseCommand(text);
 if(c){
  setState("thinking");
  const r=await runCommand(c);
  setState("idle");
  addMsg({r:"ai",t:r.text,fresh:true});speakMaybe(r.text);return;
 }
 if(/(my (history|taste|listening)|based on (my|what i)|for me|recommend|suggest|मेरी पसंद|मेरे लिए)/i.test(text)&&!hasConsent()&&!consentDecided()){
  addMsg({r:"ai",t:"I can personalize with your listening history and liked songs. They stay on this phone, and only a short summary is sent to Google's Gemini (via VIBEX's server) when you ask me something. Allow it?",consent:true,resend:text});return;
 }
 if(!navigator.onLine||S.backend==="missing"||S.backend==="unconfigured"){fallback(text);return}
 ask(text);
}

/* ---------- voice in / speech out ---------- */
function langBtn(){$("aiLang").textContent=S.lang==="hi-IN"?"हि":"EN";$("aiLang").title="Voice language: "+(S.lang==="hi-IN"?"Hindi":"English")}
$("aiLang").onclick=()=>{S.lang=S.lang==="hi-IN"?"en-IN":"hi-IN";jset("v2_ailang",S.lang);langBtn();toast("Voice language: "+(S.lang==="hi-IN"?"हिन्दी":"English"))};
function speakBtn(){$("aiSpeak").textContent=S.speak?"🔊":"🔇";$("aiSpeak").classList.toggle("on",S.speak);$("aiSpeak").disabled=!TTS;$("aiSpeak").title=TTS?"Speak replies":"Speech output isn't supported on this device"}
$("aiSpeak").onclick=()=>{S.speak=!S.speak;jset("v2_aispeak",S.speak);if(!S.speak)stopSpeak();speakBtn();toast(S.speak?"Replies will be spoken":"Spoken replies off")};
function stopSpeak(){if(TTS){try{speechSynthesis.cancel()}catch(e){}}if(speaking){speaking=false;duckVolume(false);if(!listening)setState("idle")}}
function speakMaybe(text){
 if(!TTS||!(S.speak||S.viaVoice)||!text)return;
 S.viaVoice=false;
 const clean=text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,"").replace(/[“”"*_#]/g,"").slice(0,420);
 try{
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(clean),hin=/[\u0900-\u097F]/.test(clean);
  u.lang=hin?"hi-IN":(S.lang==="hi-IN"?"en-IN":S.lang);u.rate=1;
  const v=speechSynthesis.getVoices().find(x=>x.lang&&x.lang.toLowerCase().startsWith(hin?"hi":"en"));if(v)u.voice=v;
  u.onstart=()=>{speaking=true;duckVolume(true);setState("speaking")};
  const end=()=>{if(speaking){speaking=false;duckVolume(false)}if(!listening)setState("idle")};
  u.onend=end;u.onerror=end;
  speechSynthesis.speak(u);
 }catch(e){}
}
let micBtn=$("aiMic"),voiceCb=null;
function stopVoice(){if(rec){try{rec.abort()}catch(e){}}rec=null;if(listening){listening=false;micBtn.classList.remove("rec");duckVolume(false);setState("idle")}}
function startVoice(cb,btn){
 voiceCb=typeof cb==="function"?cb:null;micBtn=btn||$("aiMic");
 if(!SR){if(voiceCb){toast("Voice input isn't supported in this browser");return}addMsg({r:"ai",t:"Voice input isn't supported in this browser. You can still type commands like “pause”, “next song” or “volume up”.",err:true});return}
 if(!navigator.onLine){toast("Voice recognition needs internet on most phones");}
 if(listening){stopVoice();return}
 stopSpeak();
 try{
  rec=new SR();rec.lang=S.lang;rec.interimResults=true;rec.maxAlternatives=1;rec.continuous=false;
  let finalText="";
  rec.onstart=()=>{listening=true;micBtn.classList.add("rec");duckVolume(true);setState("listening");input.placeholder="Listening…"};
  rec.onresult=e=>{
   let interim="";
   for(let i=e.resultIndex;i<e.results.length;i++){const r=e.results[i];if(r.isFinal)finalText+=r[0].transcript;else interim+=r[0].transcript}
   if(!voiceCb)input.value=(finalText+interim).trim();else finalText=finalText||"";
  };
  rec.onerror=e=>{
   const m={"not-allowed":"Microphone permission is blocked. Allow it in your browser/site settings, or type instead.","service-not-allowed":"Speech recognition isn't allowed on this device. Type instead.",
    "no-speech":"I didn't hear anything. Tap the mic and try again.","audio-capture":"No microphone found.","network":"Speech recognition needs an internet connection.","language-not-supported":"This voice language isn't supported here."}[e.error];
   if(m&&e.error!=="aborted"){if(voiceCb)toast(m);else addMsg({r:"ai",t:m,err:true})}
  };
  rec.onend=()=>{
   const t=(finalText||(voiceCb?"":input.value)).trim(),cb=voiceCb;
   listening=false;micBtn.classList.remove("rec");duckVolume(false);setState("idle");input.placeholder="Ask VIBEX AI…";rec=null;voiceCb=null;
   if(t){cb?cb(t):send(t,true)}
  };
  rec.start();
 }catch(e){listening=false;rec=null;addMsg({r:"ai",t:"Couldn't start the microphone. Try again or type instead.",err:true})}
}
$("aiMic").onclick=()=>startVoice();
if(!SR)$("aiMic").title="Voice input isn't supported in this browser";

/* ---------- panel open / close ---------- */
function open(){
 if(TouchGuard.isLocked())return;
 panel.classList.add("show");panel.setAttribute("aria-hidden","false");document.documentElement.classList.add("ai-open");
 setNav("ai");setStatus();probe();render();
}
function close(){
 if(!panel.classList.contains("show"))return;
 panel.classList.remove("show");panel.setAttribute("aria-hidden","true");document.documentElement.classList.remove("ai-open");
 stopVoice();stopSpeak();input.blur();
 setNav(currentView==="home"?"home":currentView==="search"?"search":"lib");
}
$("aiClose").onclick=close;
$("aiSend").onclick=()=>send(input.value);
input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();send(input.value)}});
input.addEventListener("focus",()=>document.documentElement.classList.add("ai-typing"));
input.addEventListener("blur",()=>setTimeout(()=>document.documentElement.classList.remove("ai-typing"),120));
$("aiClear").onclick=()=>{S.msgs=[];jset("v2_aichat",[]);stopSpeak();render();toast("Chat cleared")};
document.querySelectorAll("#aiQuick [data-q]").forEach(b=>b.onclick=()=>send(b.dataset.q));
langBtn();speakBtn();setState("idle");
if(TTS)speechSynthesis.getVoices();
document.addEventListener("vx-consent",()=>{});
return{open,close,send,isOpen:()=>panel.classList.contains("show"),listen:startVoice,_test:{parseCommand,sim,kbAnswer}};
})();
