// Change C, and the ?v= numbers in index.html, whenever index.html, app.css, page.js or app.js change.
const C='loy-v14';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','app.css?v=14','page.js?v=14','app.js?v=14','logo.svg'].map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('loy-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
// Network first, cache as a fallback. Supabase calls are never cached.
// Our own files skip the browser's 10-minute cache (GitHub Pages sends max-age=600), so a new version shows on the next open.
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin!==location.origin&&!['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return;
 e.respondWith(fetch(r,u.origin===location.origin?{cache:'no-cache'}:{}).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:u.origin===location.origin&&u.pathname.endsWith('/loyalty/')}).then(m=>m||caches.match('./'))))});
