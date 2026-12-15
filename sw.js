const version='shimei-public-v5'
const files=['./','index.html','style.css?v=5','app.js?v=5','cloud.js?v=5','supabase.js','fonts/ink.woff','fonts/read.woff','fonts/leaf.woff','assets/fjord.png',...[13,1,10,6,5,0,16,15,4].map(n=>'assets/'+n+'.jpg')]
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('shimei-public-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
 const path=url.href.slice(self.registration.scope.length)
 if(e.request.mode==='navigate'){
  e.respondWith(fetch(e.request).catch(()=>caches.match('./')))
 }else if(files.includes(path))e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))
})
