/* VIBEX 3.0 local profile (no account) + custom accent colours. Everything is stored on this phone and included in Backup. */
const PROF={d:(()=>{
 const v=jget("v3_profile",{}),o=v&&typeof v==="object"&&!Array.isArray(v)?v:{};
 const arr=a=>Array.isArray(a)?a.filter(x=>typeof x==="string").map(x=>x.slice(0,40)).slice(0,30):[];
 return{name:typeof o.name==="string"?o.name.slice(0,24):"",avatar:o.avatar&&typeof o.avatar==="object"?o.avatar:{t:"emoji",v:"🎧"},
  artists:arr(o.artists),genres:arr(o.genres),langs:arr(o.langs),since:Number(o.since)||Date.now()};
})()};
const PROF_EMOJI=["🎧","🎤","🎸","🥁","🎹","🎷","🎻","🔥","🌙","⚡","🦋","🐺","👑","🚀","💜","🌈"];
const PROF_GENRES=["Bollywood","Hindi","Punjabi","Tamil","Telugu","Pop","Rock","Hip-Hop","EDM","Lo-fi","Classical","Devotional","Jazz"];
const PROF_LANGS=["Hindi","English","Punjabi","Tamil","Telugu","Bengali","Marathi","Gujarati","Kannada","Malayalam"];
function profSave(){jset("v3_profile",PROF.d);profBadge()}
function profBadge(){
 const el=document.querySelector(".profile");if(!el)return;
 const a=PROF.d.avatar;
 if(a&&a.t==="img"&&/^data:image\/jpeg;base64,/.test(a.v)){el.style.backgroundImage='url("'+a.v+'")';el.style.backgroundSize="cover";el.textContent=""}
 else{el.style.backgroundImage="";el.textContent=(a&&a.t==="emoji"&&a.v)||"🎧"}
 el.setAttribute("aria-label","Profile");
 const sm=document.querySelector(".hero-content small");
 if(sm)sm.textContent=PROF.d.name?"WELCOME BACK, "+PROF.d.name.toUpperCase():"WELCOME TO YOUR MUSIC WORLD";
}
function profAvatarNode(big){
 const d=document.createElement("div");d.className="prof-av"+(big?" big":"");
 const a=PROF.d.avatar;
 if(a&&a.t==="img"&&/^data:image\/jpeg;base64,/.test(a.v)){d.style.backgroundImage='url("'+a.v+'")';d.style.backgroundSize="cover"}else d.textContent=(a&&a.v)||"🎧";
 return d;
}
function profPhoto(file){
 if(!file||!/^image\//.test(file.type))return toast("Choose an image");
 if(file.size>8e6)return toast("That image is too large");
 const im=new Image(),u=URL.createObjectURL(file);
 im.onload=()=>{
  const c=document.createElement("canvas"),n=160;c.width=c.height=n;
  const s=Math.min(im.width,im.height),x=c.getContext("2d");
  x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,n,n);
  URL.revokeObjectURL(u);
  PROF.d.avatar={t:"img",v:c.toDataURL("image/jpeg",.8)};profSave();profRender();toast("Photo updated ✓");
 };
 im.onerror=()=>{URL.revokeObjectURL(u);toast("Couldn't read that image")};
 im.src=u;
}
function profToggle(key,val){
 const a=PROF.d[key],i=a.indexOf(val);i>=0?a.splice(i,1):a.push(val);profSave();profRender();
}
function profRender(){
 if(!vxEl("profileSheet").classList.contains("show"))return;
 const box=vxEl("profBody");box.innerHTML="";
 const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
 /* header: avatar + name */
 const head=mk("div","prof-head");head.append(profAvatarNode(true));
 const nm=mk("input","keyin");nm.placeholder="Your name";nm.maxLength=24;nm.value=PROF.d.name;nm.setAttribute("aria-label","Username");
 nm.onchange=()=>{PROF.d.name=nm.value.trim().slice(0,24);profSave();toast("Saved ✓")};
 const col=mk("div","prof-col");col.append(nm,mk("small","muted","On this phone since "+new Date(PROF.d.since).toLocaleDateString(undefined,{month:"short",year:"numeric"})));head.append(col);box.append(head);
 const av=mk("div","chips");
 PROF_EMOJI.forEach(e=>{const b=mk("button","chip"+(PROF.d.avatar.t==="emoji"&&PROF.d.avatar.v===e?" on":""),e);b.onclick=()=>{PROF.d.avatar={t:"emoji",v:e};profSave();profRender()};av.append(b)});
 const ph=mk("button","chip","📷 Photo");ph.onclick=()=>vxEl("profPhoto").click();av.append(ph);
 if(PROF.d.avatar.t==="img"){const rm=mk("button","chip","Remove photo");rm.onclick=()=>{PROF.d.avatar={t:"emoji",v:"🎧"};profSave();profRender()};av.append(rm)}
 box.append(av);
 /* stats */
 const sr=mk("div","statrow");
 [[VQ.hist.length,"Plays logged"],[liked.size,"Liked songs"],[songs.length,"On phone"]].forEach(([a,b])=>{const s=mk("div","stat"),bb=mk("b",null,a);s.append(bb,mk("small",null,b));sr.append(s)});
 box.append(sr);
 /* favorite songs */
 box.append(mk("h4",null,"♥ Favorite songs"));
 const fav=[...liked].filter(i=>songs[i]).slice(0,6);
 if(!fav.length)box.append(mk("div","note","Tap ♡ on songs to see them here."));
 fav.forEach(i=>box.append(qRow(songs[i].coverUrl,dn(songs[i]),songs[i].artist||"",[["▶",()=>{vxSheet("profileSheet",false);loadSong(i)},"Play"]],()=>{vxSheet("profileSheet",false);loadSong(i)})));
 if(liked.size>6){const b=mk("button","chip","See all liked songs");b.onclick=()=>{vxSheet("profileSheet",false);document.querySelector('.nav [data-view="liked"]').click()};box.append(b)}
 /* favorite artists */
 box.append(mk("h4",null,"🎤 Favorite artists"));
 const ac=mk("div","chips");
 PROF.d.artists.forEach(a=>{const b=mk("button","chip on",a+"  ✕");b.onclick=()=>{profToggle("artists",a)};ac.append(b)});
 if(hasConsent())histTopArtists(5).filter(a=>!PROF.d.artists.includes(a)).forEach(a=>{const b=mk("button","chip","＋ "+a);b.onclick=()=>profToggle("artists",a);ac.append(b)});
 box.append(ac);
 const ar=mk("div","chips"),ai=mk("input","keyin");ai.placeholder="Add an artist";ai.maxLength=40;
 const ab=mk("button","chip on","Add");const addA=()=>{const v=ai.value.trim().slice(0,40);if(!v)return;if(!PROF.d.artists.includes(v)&&PROF.d.artists.length<30)PROF.d.artists.push(v);profSave();profRender()};
 ab.onclick=addA;ai.onkeydown=e=>{if(e.key==="Enter")addA()};ar.append(ai,ab);box.append(ar);
 if(!hasConsent())box.append(mk("div","note","Turn on personalization (Settings) to see your most-played artists here."));
 /* preferences */
 box.append(mk("h4",null,"🎛️ Listening preferences"));
 const gc=mk("div","chips");PROF_GENRES.forEach(g=>{const b=mk("button","chip"+(PROF.d.genres.includes(g)?" on":""),g);b.onclick=()=>profToggle("genres",g);gc.append(b)});box.append(gc);
 const lc=mk("div","chips");PROF_LANGS.forEach(g=>{const b=mk("button","chip"+(PROF.d.langs.includes(g)?" on":""),g);b.onclick=()=>profToggle("langs",g);lc.append(b)});box.append(lc);
 box.append(mk("div","note","Used for Radio suggestions, and shared with VIBEX AI only if you allowed personalization."));
 /* theme preferences */
 box.append(mk("h4",null,"🎨 Theme"));
 const tc=mk("div","chips");tc.id="profThemeChips";box.append(tc);
 chips("profThemeChips",THEME_ITEMS,v=>v===theme,v=>{pickTheme(v);if(typeof buildSettings2==="function")buildSettings2()});
 const ah=mk("div","accent-host");box.append(ah);buildAccent(ah);
 box.append(mk("div","note","Local profile — stored only on this phone and included in Backup. No account needed."));
}
function buildAccent(host){
 if(!host)return;host.innerHTML="";
 const cur=Number(jget("v3_accent",268))||268;
 const lab=document.createElement("small");lab.className="muted";lab.textContent="Custom accent colour";
 const r=document.createElement("input");r.type="range";r.min=0;r.max=360;r.value=cur;r.className="hue-range";r.setAttribute("aria-label","Accent colour");
 let t=0;
 const set=h=>{jset("v3_accent",h);if(theme!=="custom")pickTheme("custom");else applyTheme()};
 r.oninput=()=>{clearTimeout(t);t=setTimeout(()=>set(Number(r.value)),30)};
 const sw=document.createElement("div");sw.className="chips";
 [[200,"Electric blue"],[268,"Purple"],[310,"Magenta"],[350,"Rose"],[25,"Orange"],[150,"Green"],[175,"Aqua"]].forEach(([h,n])=>{
  const b=document.createElement("button");b.className="swatch";b.style.background="hsl("+h+",100%,60%)";b.setAttribute("aria-label",n);b.onclick=()=>{r.value=h;set(h)};sw.append(b);
 });
 host.append(lab,r,sw);
}
vxEl("profPhoto").onchange=e=>{const f=e.target.files[0];e.target.value="";profPhoto(f)};
function openProfile(){vxSheet("profileSheet",true);profRender()}
document.querySelector(".profile").onclick=()=>vxOpen("profile");
document.addEventListener("vx-reload",()=>{const v=jget("v3_profile",null);if(v&&typeof v==="object"){PROF.d=Object.assign(PROF.d,v)}profBadge();buildAccent(vxEl("accentBox"));applyTheme()});
profBadge();
