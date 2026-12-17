const C='vibex-ultra-1';
const F=['/','/index.html','/css/styles.css','/css/premium.css','/js/player.js','/js/queue.js','/js/touchguard.js','/js/mediasession.js','/js/extras.js','/js/ui2.js','/js/playlists.js','/js/profile.js','/js/wrapped.js','/js/radio.js','/js/mood.js','/js/rooms.js','/js/ai.js','/manifest.json','/assets/icon-192.png','/assets/icon-512.png','/assets/icon-maskable-192.png','/assets/icon-maskable-512.png','/assets/apple-touch-icon.png','/assets/favicon.png'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(u=>c.add(u).catch(()=>{})))));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));
  self.clients.claim();
});
// Offline-first: serve from cache instantly, refresh the cache in the background
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/.well-known')||u.pathname.startsWith('/.netlify')||u.pathname==='/sw.js')return;
  const nav=r.mode==='navigate',key=nav?'/index.html':r;
  e.respondWith((async()=>{
    const cache=await caches.open(C);
    const hit=await cache.match(key,{ignoreSearch:true});
    const net=fetch(r).then(res=>{if(res&&res.ok)cache.put(key,res.clone());return res}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit}
    return (await net)||(nav?await cache.match('/index.html'):Response.error());
  })());
});
