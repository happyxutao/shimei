const release=51
const version='shimei-public-v'+release
const files=['./','style.css?v=51','app.js?v=5','cloud.js?v=51','supabase.js','fonts/ink.woff','fonts/read.woff','fonts/leaf.woff','assets/fjord.png',...[13,1,10,6,5,0,16,15,4].map(n=>'assets/'+n+'.jpg')]
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version)
 const home=await fetch('./index.html?release='+release,{cache:'no-store'})
 if(!home.ok||!(await home.clone().text()).includes('data-release="'+release+'"'))throw Error('Waiting for matching release')
 await cache.addAll(files.slice(1))
 await cache.put('./',home)
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('shimei-public-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
 for(const client of await self.clients.matchAll())if(client.url.startsWith(self.registration.scope))client.postMessage({release})
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 const path=e.request.url.slice(self.registration.scope.length)
 if(e.request.mode==='navigate'){
  e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{
   if(!r.ok)throw Error()
   return r
  }).catch(()=>caches.match('./')))
 }else if(files.includes(path))e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))
})
