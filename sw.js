const release=96
const version='shimei-public-v'+release
const artCache='shimei-art-v80'
const files=['style.css?v=96','app.js?v=96','gallery.js?v=95','gallery.css?v=96','album.css?v=91','motion.js?v=96','album.js?v=95','sound.js?v=94','cloud.js?v=96','mist.js?v=96','fonts/ink80.woff','fonts/read80.woff','fonts/leaf.woff','assets/shimei.svg','assets/xiaoshi.webp?v=92']
const artwork=new Set([
 'xiaoshi.bundle.js?v=92','assets/xiaoshi.glb?v=92',
 'assets/fjord-phone.webp','assets/fjord-wide.webp','assets/tide.jpg','assets/tide-phone.webp',
 ...[0,4,5,6,15,16].map(i=>'assets/v80/memory'+i+'.webp'),
 'assets/v80/folds.webp',...[0,4,5,6,13,15,16].map(i=>'assets/v80/view'+i+'.webp'),
 ...[13,1,10,6,5,0,16,15,4].map(i=>'assets/'+i+'.jpg'),
 'fonts/ink.woff','fonts/read.woff','fonts/ink-full.woff','supabase.js'
])
// Only public files in the allowlist. No user media, signed links or API responses.
async function cached(request,store){
 const cache=await caches.open(store)
 const found=await cache.match(request)
 if(found)return found
 const response=await fetch(request)
 if(response.ok&&response.status===200&&!response.redirected){
  try{await cache.put(request,response.clone())}catch{}
 }
 return response
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 const matches=async r=>r.ok&&(await r.clone().text()).includes('data-release="'+release+'"')
 let home=await fetch('./',{cache:'force-cache'})
 if(!await matches(home)){
  home=await fetch('./index.html?release='+release,{cache:'no-store'})
  if(!await matches(home))throw Error('Waiting for matching release')
 }
 await cache.addAll(files.map(path=>new Request(new URL(path,self.registration.scope),{cache:'force-cache'})))
 await cache.put('./',home)
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys()){
  if(key.startsWith('shimei-public-v')&&key!==version)await caches.delete(key)
 }
 await self.clients.claim()
 for(const client of await self.clients.matchAll()){
  if(client.url.startsWith(self.registration.scope))client.postMessage({release})
 }
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope)||req.headers.has('range'))return
 const path=req.url.slice(self.registration.scope.length)
 if(req.mode==='navigate'){
  const entry=path.split('?')[0]
  if(entry!==''&&entry!=='index.html')return
  event.respondWith((async()=>{
   const cache=await caches.open(version)
   const home=await cache.match('./')
   // Explicit reload, update button and auth redirects always check the network.
   if(home&&!path.includes('?')&&req.cache==='default')return home
   try{
    const res=await fetch(req,{cache:'no-store'})
    if(res.ok||!home)return res
   }catch(e){if(!home)throw e}
   return home
  })())
 }else if(artwork.has(path))event.respondWith(cached(req,artCache))
 else if(files.includes(path))event.respondWith(cached(req,version))
})
// Reuse only HTTP-cached resources already displayed on the first, uncontrolled visit.
self.addEventListener('message',event=>{
 if(event.data?.type!=='keep-public'||!Array.isArray(event.data.paths))return
 event.waitUntil((async()=>{
  const cache=await caches.open(artCache)
  for(const path of new Set(event.data.paths)){
   if(!artwork.has(path)||await cache.match(path))continue
   try{
    const r=await fetch(path,{mode:'same-origin',cache:'only-if-cached'})
    if(r.status===200&&!r.redirected)await cache.put(path,r)
   }catch{}
  }
 })())
})
