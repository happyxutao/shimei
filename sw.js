const release=72
const version='shimei-public-v'+release
const files=['./','style.css?v=70','app.js?v=72','gallery.js?v=70','gallery.css?v=72','motion.js?v=71','sound.js?v=72','cloud.js?v=71','supabase.js','fonts/ink.woff','fonts/read.woff','fonts/leaf.woff','assets/shimei.svg']
const photos=new Set(['assets/tide.jpg','assets/fjord-phone.webp','assets/fjord-wide.webp',...[13,1,10,6,5,0,16,15,4].map(n=>'assets/'+n+'.jpg')])
// Cache just the public photos requested on this device. Never block installation on an image.
async function photo(request){
 const cache=await caches.open(version)
 const hit=await cache.match(request)
 if(hit)return hit
 const res=await fetch(request)
 if(res.ok&&res.headers.get('Content-Type')?.startsWith('image/')){
  try{await cache.put(request,res.clone())}catch{}
 }
 return res
}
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
 }else if(photos.has(path))e.respondWith(photo(e.request))
 else if(files.includes(path))e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))
})

self.addEventListener('message',e=>{
 if(e.data!=='warm-gallery')return
 e.waitUntil((async()=>{
  const cache=await caches.open(version)
  for(const file of photos){
   if(!file.endsWith('.jpg')||await cache.match(file))continue
   try{await cache.add(file)}catch{}
  }
 })())
})
