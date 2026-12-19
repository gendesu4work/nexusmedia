// Change C whenever index.html, app.css or app.js change.
const C='loy-v2';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','app.css','app.js','logo.svg'])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('loy-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// Network first, cache as a fallback. Supabase calls are never cached.
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin!==location.origin&&!['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return;
 e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:u.origin===location.origin&&u.pathname.endsWith('/loyalty/')}).then(m=>m||caches.match('./'))))});
