const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const paths={
 diagonal:'M5 19 19 5M6 5h13v13',arrow:'M4 12h16m-7-7 7 7-7 7',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 pen:'M15 5l4 4M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16z',
 camera:'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 movie:'M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M16 10l6-4v12l-6-4',
 search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
 cloud:'M7 18H6a5 5 0 0 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8h-1M12 21V11m-4 4 4-4 4 4',
 plus:'M5 12h14M12 5v14',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',x:'M6 6l12 12M6 18 18 6',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M8 5h13M8 12h13M8 19h13M3 5h.8M3 12h.8M3 19h.8',
 heart:'M12 21 3.7 13C-2 6.7 6.2 0 12 6.5 17.8 0 26 6.7 20.3 13Z'
}
const icon=k=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="${k==='grid'?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='grid'?'.6':'1.7'}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
all('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);el.title=el.ariaLabel||''})
const cats={
 自然之美:'山川、湖海、森林、四季、雨雾',
 生活之美:'烟火气、餐桌、街巷、慢生活',
 心灵之美:'善意、勇气、守护、和解、自由',
 光影之美:'晨曦、逆光、月色、倒影、剪影',
 人文之美:'人物、建筑、传统、城市、手艺',
 艺术之美:'绘画、音乐、设计、诗歌、电影',
 情绪之美:'宁静、浪漫、孤独、怀旧、释怀',
 生命之美:'萌芽、成长、绽放、凋零、新生'
}
const names=Object.keys(cats), asset=n=>'assets/'+n+'.jpg'
// Only transform built-in art; personal photos and detail downloads keep their sources.
const previewArt=src=>/^assets\/(0|4|5|6|13|15|16)\.jpg$/.test(src)
 ?src.replace(/^assets\/(\d+)\.jpg$/,'assets/v80/view$1.webp'):src
const scenes=[
 ['assets/fjord-wide.webp','拾起日常里\n闪光的瞬间','写下眼前的风景，也写下心里的回响。','峡湾与远行者'],
 ['assets/tide.jpg','在潮汐间\n听见时间','海浪把今天的最后一点光，送到脚边。','落日海岸'],
 [previewArt(asset(13)),'暮色漫过\n山的轮廓','远山一层层淡去，晚风有了形状。','暮色远山']
]
const previews=[$('#vista').src,...Array.from($('#scenePreviews').content.querySelectorAll('img'),el=>el.src)]
// Only public sample art is fetched over the network. Use the entry text while offline.
document.addEventListener('error',event=>{
 const img=event.target
 if(!(img instanceof HTMLImageElement)||!img.getAttribute('src')?.startsWith('assets/'))return
 const small=img.getAttribute('src').match(/^assets\/v80\/(?:view|memory)(\d+)\.webp$/)
 if(small){img.src=asset(small[1]);return}
 const card=img.closest('.photo,.atlas,#filters,.scenery')
 if(!card)return
 img.hidden=true
 if(card.classList.contains('photo')&&!card.querySelector('.offlineLabel')){
  const caption=document.createElement('span')
  caption.className='paper offlineLabel'
  caption.textContent=card.closest('article').querySelector('.snippet').textContent.slice(0,22)
  card.append(caption)
 }
},true)
document.addEventListener('load',event=>{
 const img=event.target
 if(!(img instanceof HTMLImageElement)||!img.hidden||!img.closest('.photo,.atlas,#filters,.scenery'))return
 img.hidden=false
 img.parentElement.querySelector('.offlineLabel')?.remove()
},true)
addEventListener('online',()=>{
 for(const img of all('img[hidden][src^="assets/"]'))img.src=img.getAttribute('src')
})
// Keep the already-fetched public assets offline without warming the whole gallery.
if('serviceWorker' in navigator&&location.protocol==='https:'&&performance.getEntriesByType){
 addEventListener('load',()=>{
  navigator.serviceWorker.ready.then(reg=>{
   if(!reg.active)return
   const paths=performance.getEntriesByType('resource')
    .filter(r=>r.name.startsWith(reg.scope))
    .map(r=>r.name.slice(reg.scope.length))
    .filter(p=>/^(assets\/|fonts\/|supabase\.js$)/.test(p)&&!p.includes('?'))
   reg.active.postMessage({type:'keep-public',paths})
  }).catch(()=>{})
 },{once:true})
}
const phoneCover=matchMedia('(max-width: 770px)')
let slide=0,sceneRequest=0,sceneRetry
function loadScene(){
 const index=slide,request=++sceneRequest
 const [url,,,alt]=scenes[index]
 const src=index===0&&phoneCover.matches?'assets/fjord-phone.webp':url
 clearTimeout(sceneRetry)
 const current=$('#vista')
 if(current.getAttribute('src')===src)return
 current.dataset.scene=String(index)
 current.alt=alt
 if(current.src!==previews[index])current.src=previews[index]
 // Keep the embedded photo visible until a replacement has actually loaded.
 function upgrade(retry){
  if(request!==sceneRequest)return
  const full=new Image()
  full.fetchPriority='high'
  full.onload=()=>{
   if(request!==sceneRequest||!full.naturalWidth)return
   full.dataset.scene=String(index)
   full.alt=alt;full.id='vista';current.replaceWith(full)
  }
  full.onerror=()=>{
   if(index===2&&request===sceneRequest&&full.getAttribute('src')===src){full.src=asset(13);return}
   if(!retry&&request===sceneRequest&&navigator.onLine)
    sceneRetry=setTimeout(()=>upgrade(true),4000)
  }
  full.src=src
 }
 upgrade(false)
}
addEventListener('online',loadScene)
if(phoneCover.addEventListener)phoneCover.addEventListener('change',loadScene)
else phoneCover.addListener(loadScene)
const sceneLinks=scenes.map((sceneInfo,index)=>{
 const b=document.createElement('button')
 b.title=sceneInfo[3]
 b.setAttribute('aria-label','切换至'+sceneInfo[3])
 b.onclick=()=>{if(index!==slide)scene(index)}
 $('#coverIndex .sceneLinks').append(b)
 return b
})
function scene(n,source='manual'){
 const direction=Math.sign(n-slide)
 window.journalMotion?.beforeScene()
 slide=(n+scenes.length)%scenes.length
 const [,t,v]=scenes[slide]
 loadScene();$('h1').textContent=t;$('#verse p').textContent=v
 $('#counter').innerHTML='0'+(slide+1)+' <small> / &nbsp;03</small>'
 $('#hero').dataset.scene=String(slide)
 $('#coverIndex span').textContent=scenes[slide][3]
 sceneLinks.forEach((b,i)=>b.setAttribute('aria-current',String(i===slide)))
 window.journalMotion?.afterScene(direction)
 if(source==='manual')thoughts.queue('scene',800)
 else if(source==='auto')thoughts.auto()
}
scene(0,'initial');$('#prev').onclick=()=>scene(slide-1);$('#next').onclick=()=>scene(slide+1)
function pickMemory(data){
 const collection=data.some(d=>!d.demo)?data.filter(d=>!d.demo):data
 $('#wander').hidden=!collection.length
 $('#wander').onclick=collection.length?()=>window.journalAlbum?.open(collection):null
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const coverPaused=()=>reducedMotion.matches||document.documentElement.classList.contains('quiet')
$('#readJournal').onclick=()=>{
 $('.archive').scrollIntoView({block:'start',behavior:coverPaused()?'auto':'smooth'})
 $('#title').focus({preventScroll:true})
}
const quickText=$('#quick input')
// Legacy journal mist stays private: sync and history only, never the cover.
const mist=(()=>{
 const key='shimei-mist-session-v1'
 let queue=[],records=[],migrating=false
 const scope=()=>account?.id||''
 const validText=x=>typeof x==='string'&&x.trim()&&x.length<=22
 function create(body,rev){
  return {kind:'mist',id:crypto.randomUUID(),owner:scope(),body,rev}
 }
 function syncRows(){return locked()?[]:records.filter(d=>d.owner===scope())}
 function paintHistory(){
  const list=$('#mistHistoryList')
  if(!list)return
  list.replaceChildren()
  if(!queue.length){list.textContent='还没有留言。';return}
  for(const d of queue.slice().reverse()){
   const row=document.createElement('li'),copy=document.createElement('div'),when=document.createElement('time'),del=document.createElement('button')
   copy.textContent=d.body
   when.textContent=new Date(d.rev).toLocaleString('zh-CN',{hour12:false})
   copy.append(when)
   del.type='button';del.textContent='删除';del.ariaLabel='删除这条留言'
   del.onclick=async()=>{
    if(locked()||!del.isConnected||d.owner!==scope()||!confirm('删除这条留言？同步后，其他设备也会移除。'))return
    const user=account
    del.disabled=true
    try{await write([{kind:'mist',id:d.id,owner:d.owner,rev:Math.max(Date.now(),d.rev+1),deleted:true}],user)}
    catch(e){if(activeOwner(user)){del.disabled=false;error(e)}}
   }
   row.append(copy,del);list.append(row)
  }
 }
 function history(){
  if(blocked())return
  show('<div class="pad"><h2 tabindex="-1">旧留言·仅自己可见</h2><p class="hint">旧留言仍随站主账号同步，不会公开。</p><ol id="mistHistoryList"></ol></div>')
  paintHistory()
  $('#content h2').focus({preventScroll:true})
 }
 function set(rows){
  records=rows
  const fresh=syncRows().filter(d=>!d.deleted&&validText(d.body)).sort((a,b)=>a.rev-b.rev||a.id.localeCompare(b.id))
  if(fresh.length===queue.length&&fresh.every((d,i)=>d.id===queue[i].id&&d.rev===queue[i].rev))return
  queue=fresh
  paintHistory()
 }
 function reset(){
  records=[];queue=[];migrating=false
  if($('#mistHistoryList')&&modal.open)modal.close()
 }
 async function migrate(){
  if(migrating||locked())return
  const user=account
  migrating=true
  try{
   let saved
   try{saved=JSON.parse(sessionStorage.getItem(key)||'[]')}catch{return}
   if(!Array.isArray(saved))return
   const lines=saved.filter(validText)
   if(!lines.length)return
   const t=Date.now()-lines.length
   await write(lines.map((line,i)=>create(line,t+i)),user)
   if(activeOwner(user))sessionStorage.removeItem(key)
  }finally{if(activeOwner(user))migrating=false}
 }
 return {set,syncRows,reset,migrate,history}
})()
// Only public RPC rows may enter the carousel. Keep the latest clear line last.
const mistLines=(()=>{
 const hero=$('#hero'),box=$('#mistLines')
 let queue=[],next=0,clock
 const paused=()=>document.hidden||hero.hidden||coverPaused()||!box.animate
 function set(rows){
  const fresh=rows.slice(0,30).reverse()
  if(fresh.length===queue.length&&fresh.every((d,i)=>d.id===queue[i].id))return
  queue=fresh
  box.style.minHeight=''
  if(!queue.length)box.replaceChildren()
  else display(queue.length-1)
  play()
 }
 function display(end){
  const n=queue.length, count=Math.min(3,n)
  if(!n)return
  const previous=new Map(Array.from(box.children,node=>[node.dataset.index,node]))
  const before=paused()?null:new Map(Array.from(box.children,node=>{
   const s=getComputedStyle(node)
   return [node,{top:node.getBoundingClientRect().top,opacity:s.opacity,filter:s.filter,scale:s.scale}]
  }))
  const rows=[]
  for(let i=count-1;i>=0;i--){
   const record=queue[(end-i+n)%n],index=record.id
   let node=previous.get(index)
   if(!node){
    node=document.createElement('span')
    node.setAttribute('role','listitem')
    node.dataset.index=index
    node.textContent=record.body
   }
   rows.push(node)
  }
  box.replaceChildren(...rows)
  if(box.clientWidth){
   const height=rows.reduce((sum,node)=>sum+node.offsetHeight,0)+6*(rows.length-1)+9
   if(height>parseFloat(box.style.minHeight||0))box.style.minHeight=height+'px'
  }
  rows.forEach(node=>{
   node.getAnimations?.().forEach(m=>m.cancel())
   if(!before)return
   const prev=before.get(node)
   const fresh=!prev||(+prev.opacity<.05&&node===rows.at(-1))
   const y=fresh?10:prev.top-node.getBoundingClientRect().top
   const start=fresh?{opacity:0,filter:'blur(4px)',scale:'.96'}:{opacity:prev.opacity,filter:prev.filter,scale:prev.scale}
   node.animate([{...start,transform:'translateY('+y+'px)'},{}],{duration:720,easing:'ease-out'})
  })
  next=(end+1)%n
 }
 function play(){
  clearTimeout(clock)
  if(paused()){
   // A pause during the outgoing fade must not leave the first line invisible.
   for(const node of box.children)node.getAnimations?.().forEach(m=>m.cancel())
   return
  }
  if(queue.length<2)return
  clock=setTimeout(()=>{
   box.firstElementChild?.animate?.([{}, {opacity:0,filter:'blur(6px)',transform:'translateY(-8px)'}],{duration:850,fill:'forwards'})
   clock=setTimeout(()=>{
    display(next)
    play()
   },850)
  },4200)
 }
 // Never submit a form navigation, including if the optional RPC script fails.
 $('#quick').onsubmit=e=>e.preventDefault()
 window.addEventListener('resize',()=>{box.style.minHeight=''})
 document.addEventListener('visibilitychange',play)
 reducedMotion.addEventListener?.('change',play)
 const playback=new MutationObserver(play)
 playback.observe(document.documentElement,{attributes:true,attributeFilter:['class']})
 playback.observe(hero,{attributes:true,attributeFilter:['hidden']})
 return {set}
})()
const demo=[
 [6,3,'海边的第一束光','清晨六点，海水漫过脚背。太阳把每一道细小的浪都镶上了金边。','海边'],
 [5,1,'碰杯之前','好久没见的人坐在了一起。咖啡还没凉，话题已经从春天聊到了冬天。','街角咖啡馆'],
 [0,0,'湖畔，静下来','木屋旁的小船没有动。看了很久，才发现湖里的云一直往前走。','山间湖畔'],
 [16,7,'一朵莲的时间','昨日还是花苞，今天路过，它已把一整池的清晨托了起来。','荷塘'],
 [15,6,'一个人的星空','熄掉手电筒，等眼睛适应夜色。一颗、两颗，然后是满天。','郊外'],
 [4,2,'把春天分给你','邻居送来一小束黄花，用昨日的报纸包好，说是路过时想起了我。','家门口']
].map(([img,c,title,body,place],i)=>({id:'demo'+i,img:asset(img),cat:names[c],title,body,place,date:'2026-12-'+String(14-i).padStart(2,'0'),demo:true}))
let items=[],tab=0,cat='',line=false,hidden=false,timer
try{hidden=localStorage.hideDemo==='1'}catch{}
const modal=$('#modal'),cards=$('#cards'),query=$('#keyword')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
function notice(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',3300)}
function show(html,film=false){
 filmPreviews.stop()
 window.journalAlbum?.reset()
 modal.classList.toggle("filmView",film)
 const swapping=modal.open
 stopPlayback()
 $('#content').innerHTML=html+'<div class="error" role="alert"></div>'
 if(!swapping)modal.showModal()
 modal.scrollTop=0
 window.journalMotion?.openPanel(swapping)
}
function error(e){let m=e.message||String(e);if(modal.open)$('#content .error').textContent=m;else notice(m)}
window.onunhandledrejection=e=>error(e.reason)
$('#close').onclick=()=>modal.close()
$('#filmBack').onclick=()=>$('#close').click()
// An owner object represents one verified login, not just a user ID. Old jobs
// must not continue across logout, even if the same owner signs back in.
let db
const transactions=new Set()
function closeJournal(){
 for(const tx of transactions)try{tx.abort()}catch{}
 transactions.clear()
 db?.then(base=>base.close(),()=>{})
 db=null
}
async function openJournal(user){
 requireOwner(user)
 if(!db)db=new Promise((ok,no)=>{
  const r=indexedDB.open('shimei-journal',1)
  r.onupgradeneeded=()=>{
   if(!activeOwner(user))return r.transaction.abort()
   r.result.createObjectStore('entries',{keyPath:'id'})
  }
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)
 })
 return db
}
function transaction(base,user){
 requireOwner(user)
 const tx=base.transaction('entries','readwrite')
 transactions.add(tx)
 const done=()=>transactions.delete(tx)
 tx.addEventListener('complete',done);tx.addEventListener('abort',done)
 return tx
}
async function write(rows,user=account){
 const base=await openJournal(user)
 await new Promise((ok,no)=>{
  const tx=transaction(base,user)
  tx.oncomplete=ok;tx.onabort=()=>no(new Error('保存失败，请检查浏览器存储空间'))
  rows.forEach(r=>tx.objectStore('entries').put(r))
 })
 requireOwner(user)
 await refresh(user)
 requireOwner(user)
 plan()
}
async function refresh(user=account){
 if(!activeOwner(user))return
 const base=await openJournal(user)
 // Adopt unowned legacy messages only after the owner has been verified.
 const rows=await new Promise((ok,no)=>{
  const tx=transaction(base,user)
  const store=tx.objectStore('entries'),r=store.getAll()
  r.onsuccess=()=>{
   if(activeOwner(user))for(const row of r.result){
    if(row.kind==='mist'&&!row.owner){row.owner=user.id;store.put(row)}
   }
  }
  tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error)
 })
 if(!activeOwner(user))return
 items=rows.filter(d=>d.kind!=='mist')
 mist.set(rows.filter(d=>d.kind==='mist'))
 render()
 await mist.migrate()
}
function like(d){
 if(!account)return false
 if(!d.demo)return d.liked
 try{return localStorage[d.id]==='1'}catch{return false}
}
const categories=()=>[...new Set([...(account?names:[]),...items.filter(d=>!d.deleted&&(account||tab!==3||isFilm(d))).map(d=>d.cat)])]
// Native lazy loading still pulls several screens of demo photos on fast connections.
const nearPhotos=window.IntersectionObserver&&new IntersectionObserver(changes=>{
 for(const {target,isIntersecting} of changes){
  if(!isIntersecting||!target.isConnected||!target.dataset.art)continue
  nearPhotos.unobserve(target)
  target.src=target.dataset.art
  delete target.dataset.art
 }
},{rootMargin:'180px 0px'})
function render(){
 window.journalAlbum?.refresh()
 nearPhotos?.disconnect()
 filmPreviews.reset()
 checkFilmRevision?.()
 const previousView=cards.dataset.view
 const owner=!!account
 if(!owner){
  if(tab!==3)tab=0
  if(cat&&!categories().includes(cat))cat=''
 }
 const view=JSON.stringify([owner,tab,cat,line,owner&&hidden])
 cards.dataset.view=view
 function reveal(){
  window.journalMotion?.revealCards(previousView!==view)
 }
 xiaoshi.setAttribute('aria-label',owner?'打开此景陪写':'旅行者，写一条公开留言')
 xiaoshi.setAttribute('aria-controls',owner?'modal':'quick')
 if(owner)xiaoshi.setAttribute('aria-haspopup','dialog')
 else xiaoshi.removeAttribute('aria-haspopup')
 const atlas=tab===1
 const data=items.filter(d=>!d.deleted)
 if(owner){
  if(!hidden)data.push(...demo)
  data.sort((a,b)=>Number(!!a.demo)-Number(!!b.demo)||b.date.localeCompare(a.date)||(b.rev||0)-(a.rev||0))
 }
 pickMemory(data)
 const keyword=query.value.trim().toLowerCase()
 const filtered=data.filter(d=>(tab!==3||isFilm(d))&&(tab!==2||like(d))&&(!cat||cat===d.cat)&&
  (!keyword||[d.title,d.body,d.cat,d.place].join(' ').toLowerCase().includes(keyword)))
 all('nav button').forEach((b,i)=>{b.classList.toggle('active',i===tab);b.setAttribute('aria-current',i===tab?'page':'false')})
 $('#title').textContent=!owner&&tab===0?'公开手记':['美学手记','美学图鉴','我的收藏','视频作品'][tab]
 const pending=!owner&&feedState!=='ready'
 $('#count').textContent=pending?'':atlas?categories().length+' 类':filtered.length+(tab===3?' 部':' 篇')
 $('#hero').hidden=tab!==0||!$('#query').hidden
 $('#views').hidden=atlas||(!owner&&!items.length)
 all('#views button').forEach((b,i)=>{b.classList.toggle('active',i===Number(line));b.setAttribute('aria-pressed',String(i===Number(line)))})
 $('#examples').textContent=owner?(hidden?'显示示例手记':'隐藏示例手记'):''
 $('#feedStatus').textContent=owner?'':feedState==='loading'?'正在加载公开内容…':feedState==='error'?'公开内容加载失败，请重试。':!items.length?'暂时没有公开内容':''
 const reload=$('#refreshFeed')
 reload.disabled=feedState==='loading'
 reload.textContent=feedState==='error'?'重试':'刷新'
 reload.setAttribute('aria-label',reload.textContent+'公开内容')
 const exhibitData=owner||tab!==3?data:data.filter(isFilm)
 if(!owner&&!exhibitData.length)clearExhibit()
 else{
  $('#exhibit').hidden=atlas
  drawExhibit(atlas,exhibitData)
 }
 cards.className=atlas?'collection':line?'timeline':'editorial'
 if(atlas){
  cards.innerHTML=categories().map((c,i)=>`<button class="atlas" data-id="category-${esc(c)}"><img loading="lazy" decoding="async" src="${esc(previewArt(data.find(d=>d.cat===c&&d.img)?.img||asset([0,5,4,6,13,1,15,16][i%8])))}" alt=""><h3>${esc(c)}</h3><span>${esc(Object.hasOwn(cats,c)?cats[c]:'我的分类')}</span><small>${data.filter(d=>d.cat===c).length} 篇手记 →</small></button>`).join('')
  all('.atlas').forEach(b=>b.onclick=()=>{go(0,b.querySelector('h3').textContent);$('.heading').scrollIntoView()});reveal();return
 }
 // Only restore keyboard focus if the user is still at a heart when the list is rebuilt.
 const focused=previousView===view?cards.querySelector('.heart:focus-visible')?.closest('article'):null
 const nextId=focused?.nextElementSibling?.dataset.id
 let firstPoster=true
 cards.innerHTML=filtered.map((d,i)=>{
  const film=isFilm(d),liked=!!like(d)
  const tag=film?'div':'button'
  const name=esc(d.title)
  const photo=film?'button':'div'
  const art=film?filmStill(d,firstPoster):d.img?'<img loading="lazy" decoding="async" fetchpriority="low" alt="" '+(d.demo&&nearPhotos?'data-art':'src')+'="'+esc(previewArt(d.img))+'">':'<span class="paper">'+esc((d.body||d.title).slice(0,26))+'</span>'
  if(film&&d.img)firstPoster=false
  return `<article class="${externalOnly(d)?'cinema external':film?'cinema':line?'':'story'}" data-id="${esc(d.id)}"><${tag} class="open"><${photo} class="photo tone${i%3}">${art}${externalOnly(d)?'<span class="badge">作品链接 ↗</span>':''}</${photo}>
 <div><${film?'button':'div'} class="meta"><b>${esc(d.cat)}</b>${d.demo?' · 示例':owner?'<span class="visibility"></span>':''}<time>${esc(d.date.replaceAll('-','.'))}</time></${film?'button':'div'}>
 <h3>${film?`<button class="readFilm" title="查看作品详情">${name}</button>${owner?'<button class="editFilm" aria-label="编辑作品 · '+name+'">编辑</button>':''}`:name}</h3>
 ${film?'<button class="snippet">'+esc(d.body||d.place||'查看作品详情')+'</button>':'<p class="snippet">'+esc(d.body||d.place)+'</p>'}</div></${tag}>
 ${owner?`<button class="heart ${liked?'liked':''}" aria-pressed="${liked}" aria-label="收藏${name}" title="${liked?'取消收藏':'收藏'}">${icon('heart')}</button>`:''}</article>`}).join('')
 if(!filtered.length&&(owner||items.length)){
  const text=query.value?'没有找到相关手记':!owner?'暂时没有公开的视频':tab===3?'把镜头里的故事，收进你的作品集。':tab===2?'点亮手记上的爱心，在这里重温喜欢的瞬间。':'这里还没有手记，记下今天遇见的美吧。'
  const action=query.value?'清空搜索':!owner?'':tab===3?'添加视频':'写一篇手记'
  cards.innerHTML=`<div class="empty">${text}${action?`<br><button class="secondary">${action}</button>`:''}</div>`
  if(action)cards.querySelector('button').onclick=()=>query.value?go(tab,cat):edit(cat?{cat}:{})
 }
 if(owner)paintVisibility()
 if(!line)arrangeStories()
 all('article').forEach((a,i)=>{
  const d=filtered[i]
  const cover=a.querySelector('.photo')
  if(d.demo&&nearPhotos){
   const img=cover.querySelector('img[data-art]')
   if(img)nearPhotos.observe(img)
  }
  const inspect=()=>detail(d,cover)
  if(isFilm(d)){
   cover.setAttribute('aria-label','查看作品 · '+d.title)
   cover.onclick=inspect
   prepareStill(cover)
   if(!externalOnly(d))filmPreviews.bind(a,cover,d)
   if(owner)a.querySelector('.editFilm').onclick=()=>edit(d)
   for(const button of a.querySelectorAll('.meta,.snippet,.readFilm')){
    button.title='查看作品详情'
    button.onclick=inspect
   }
  }else a.querySelector('.open').onclick=inspect
  if(!owner)return
  a.querySelector('.heart').onclick=async()=>{
   if(locked()||!a.isConnected)return
   const adding=!like(d),user=account
   try{
    if(d.demo){localStorage[d.id]=like(d)?'0':'1';render()}
    else await write([{...d,liked:adding,rev:Math.max(Date.now(),d.rev+1)}],user)
    if(adding&&activeOwner(user))window.journalMotion?.favorite(d.id)
   }catch(e){if(activeOwner(user))error(e)}
  }
 })
 if(focused){
  const heart=id=>id&&cards.querySelector('article[data-id="'+CSS.escape(id)+'"] .heart')
  const target=heart(focused.dataset.id)||heart(nextId)||$('#title')
  target.focus()
 }
 reveal()
}
function go(n,c=''){
 if(!account&&n!==0&&n!==3)return
 window.scrollTo(0,0);tab=n;cat=c;query.value='';$('#query').hidden=true;render()
}
all('nav button').forEach((b,i)=>b.onclick=()=>go(i))
$('#brand').onclick=()=>go(0)
all('#views button').forEach((b,i)=>b.onclick=()=>{line=!!i;render()})
$('#examples').onclick=()=>{if(locked())return;hidden=!hidden;localStorage.hideDemo=hidden?'1':'0';render()}
$('#search').onclick=()=>{if(tab===1)go(0);$('#query').hidden=false;render();query.focus()}
query.oninput=render;$('#closeSearch').onclick=()=>go(tab,cat)
const isFilm=d=>!!(d.video||d.link||d.clip)
const directFilm=d=>d.link&&/\.(mp4|webm|mov|m4v)$/i.test(new URL(d.link).pathname)
const externalOnly=d=>d.link&&!d.video&&!d.clip&&!directFilm(d)
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
let mediaUrl
function release(){if(mediaUrl)URL.revokeObjectURL(mediaUrl);mediaUrl=null}
function localUrl(blob){release();return mediaUrl=URL.createObjectURL(blob)}
function safeLink(s){
 if(!s)return ''
 try{const u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
 throw Error('请填写以 https:// 开头的作品链接')
}
function filmStill(d,priority){
 const image=d.img?`<img alt="" draggable="false" decoding="async" loading="${priority?'eager':'lazy'}" fetchpriority="${priority?'high':'low'}" src="${esc(d.img)}">`:''
 return `<span class="filmStill" aria-hidden="true"><span>${esc(d.title)}</span>${image}</span>`
}
function prepareStill(frame){
 const poster=frame.querySelector('.filmStill img')
 if(!poster)return
 const loaded=()=>{
  poster.hidden=!poster.naturalWidth
  poster.parentElement.classList.toggle('hasArt',!poster.hidden)
 }
 poster.onload=poster.onerror=loaded
 if(poster.complete)loaded()
}
// Neither a playback promise nor a timer is evidence of a painted frame.
function watchFrames(video,signal,reveal){
 let shown=false,playing=false,composed=false,ticket,from=0,painting=false
 const ready=()=>!shown&&!signal.aborted&&video.isConnected&&!video.error&&!video.paused&&
  !video.seeking&&video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0
 const present=()=>{if(playing&&ready()){shown=true;reveal()}}
 const on=(type,fn)=>video.addEventListener(type,fn,{signal})
 // A short clip may submit its only frame just before the playing event.
 on('playing',()=>{playing=true;from=video.currentTime;if(composed)present()})
 for(const event of ['waiting','pause','emptied','error'])on(event,()=>{playing=composed=false})
 on('seeking',()=>{composed=false;from=video.currentTime})
 if(video.requestVideoFrameCallback){
  const frame=()=>{
   if(signal.aborted||shown)return
   composed=ready()
   present()
   if(!shown)ticket=video.requestVideoFrameCallback(frame)
  }
  ticket=video.requestVideoFrameCallback(frame)
  signal.addEventListener('abort',()=>video.cancelVideoFrameCallback?.(ticket),{once:true})
 }else{
  on('seeked',()=>{from=video.currentTime})
  on('timeupdate',()=>{
   if(painting||!playing||!ready()||video.currentTime<=from)return
   painting=true
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    painting=false
    if(video.currentTime>from)present()
   }))
  })
 }
}
const unavailableFilm='作品暂不可用，请刷新或重试'
const filmPositions=new Map()
addEventListener('shimei-role',()=>filmPositions.clear())
function filmPosition(d){
 let mark=filmPositions.get(d.id)
 if(!mark||mark.rev!==d.rev){
  mark={rev:d.rev,time:0,manual:false}
  filmPositions.set(d.id,mark)
 }
 return mark
}
function inFilmView(frame){
 const rect=frame.getBoundingClientRect()
 if(!rect.width||!rect.height||rect.bottom<=0||rect.top>=innerHeight||rect.right<=0||rect.left>=innerWidth)return false
 return !modal.open||rect.bottom>$('#filmBack').getBoundingClientRect().bottom&&rect.top<modal.getBoundingClientRect().bottom
}
// A fresh video and abort scope per source prevent old media events, signed
// replies and play() rejections from leaking into the next item or identity.
function filmPlayer(d,frame,preview,paint){
 const user=account,generation=feedGeneration,mark=filmPosition(d)
 const kind=user&&d.video?'local':d.clip?'cloud':'link'
 const path=user&&kind==='cloud'?clipPath(user.id,d.clip):''
 const cached=()=>!preview&&path&&bufferedFilm?.path===path&&bufferedFilm.blob
 let run,spinner,deadline,disposed=false
 const view={phase:'idle',shown:false,video:null,mode:kind,full:false,text:''}
 const valid=()=>!disposed&&frame.isConnected&&account===user&&generation===feedGeneration&&
  (preview?!modal.open:modal.open)&&!d.deleted&&(user?items.some(row=>row.id===d.id&&row.rev===d.rev&&!row.deleted):items.includes(d))
 const visible=()=>!document.hidden&&(inFilmView(frame)||view.video?.webkitDisplayingFullscreen||document.fullscreenElement===view.video&&!!view.video)
 function clearWait(){
  clearTimeout(spinner);clearTimeout(deadline)
  frame.classList.remove('loadingFilm')
  frame.setAttribute('aria-busy','false')
 }
 function update(phase,text=''){
  view.phase=phase;view.text=text
  if(phase!=='loading')clearWait()
  frame.classList.toggle(preview?'previewing':'showStill',preview?view.shown:!view.shown)
  paint(view)
 }
 function reset(){
  clearWait()
  run?.controller.abort()
  const v=view.video
  if(v){
   if(v.readyState>=1&&Number.isFinite(v.currentTime))mark.time=v.ended?0:v.currentTime
   v.pause();v.removeAttribute('src');v.load();v.remove()
  }
  if(run?.objectUrl)URL.revokeObjectURL(run.objectUrl)
  run=null;view.video=null;view.shown=false;view.full=false
 }
 function cancel(text=''){
  reset();update('idle',text)
 }
 function fail(job,renew=false){
  if(run!==job)return
  if(!valid()||!visible())return cancel()
  // A signed media request may expire mid-stream or on a seek. Never retry
  // a refused signer call, an explicit pause, or an inactive card in the background.
  if(renew&&job.signed&&!job.renewed&&navigator.onLine!==false&&view.phase!=='paused'&&view.phase!=='blocked'){
   start({mode:view.mode,full:view.full,audible:!job.muted,renewed:true})
   return
  }
  if(job.objectUrl&&path&&cached())bufferedFilm=null
  reset();update('error',unavailableFilm)
 }
 function wait(job,text='正在加载视频…'){
  if(view.phase!=='loading'){
   frame.setAttribute('aria-busy','true')
   spinner=setTimeout(()=>{if(run===job)frame.classList.add('loadingFilm')},600)
   deadline=setTimeout(()=>fail(job),15000)
  }
  update('loading',text)
 }
 async function play(job){
  if(job!==run||!valid()||!visible())return
  const v=view.video,attempt=++job.attempt
  mark.manual=false
  wait(job)
  try{await v.play()}
  catch(error){
   if(job!==run||!valid()||attempt!==job.attempt||mark.manual)return
   if(error.name==='NotAllowedError'){
    if(!v.muted){job.muted=v.muted=true;return play(job)}
    update('blocked','请点画面继续播放')
   }else if(error.name!=='AbortError')fail(job,v.error?.code!==3)
  }
 }
 async function start({mode=kind,full=false,audible=!preview,renewed=false}={}){
  if(!valid()||!visible())return
  reset()
  mark.manual=false
  const job=run={controller:new AbortController(),renewed,muted:!audible,attempt:0}
  const {signal}=job.controller
  const active=()=>run===job&&valid()&&!signal.aborted
  view.phase='idle';view.mode=mode;view.full=full
  wait(job,full?'正在缓冲整片…':'正在加载视频…')
  try{
   let src,blob=mode==='local'&&user?d.video:mode==='cloud'&&cached()
   if(mode==='link'){
    if(!directFilm(d)||(!user&&d.clip))throw Error()
    src=d.link
   }else if(!blob){
    src=await filmSource(d,user,signal)
    if(!active())return
    if(!visible())return cancel()
    job.signed=true
    if(full){
     blob=await bufferOriginal(src,signal,text=>{
      if(!active())return
      clearTimeout(deadline);deadline=setTimeout(()=>fail(job),15000)
      update('loading',text)
     })
     if(!active())return
     if(!visible())return cancel()
     if(user)bufferedFilm={path,blob}
    }
   }
   if(blob){
    job.signed=false
    src=job.objectUrl=URL.createObjectURL(blob)
    if(mode==='cloud')view.full=true
   }
   const v=view.video=document.createElement('video')
   v.className=preview?'filmPreview':'detail'
   if(preview)v.setAttribute('aria-hidden','true')
   else v.setAttribute('aria-label',d.title)
   if(!user)v.setAttribute('controlslist','nodownload')
   v.setAttribute('webkit-playsinline','');v.setAttribute('x5-playsinline','')
   v.playsInline=true;v.loop=preview;v.disablePictureInPicture=preview
   v.defaultMuted=v.muted=job.muted;v.preload='metadata'
   if(d.img)v.poster=d.img
   const on=(type,fn)=>v.addEventListener(type,()=>{if(active())fn()},{signal})
   on('loadedmetadata',()=>{if(mark.time>0&&mark.time<v.duration)v.currentTime=mark.time})
   on('play',()=>{
    if(!visible()){v.pause();return}
    mark.manual=false
    if(view.phase!=='playing')wait(job)
   })
   const playing=()=>{
    if(!view.shown||v.paused)return
    update('playing',view.full?'已缓冲整片 · 当前页面可重播':!preview&&v.muted?'已静音，点音量键开启声音':'')
   }
   on('playing',playing)
   on('volumechange',()=>{job.muted=v.muted;if(view.phase==='playing')playing();else paint(view)})
   on('pause',()=>{
    if(!v.paused||v.error||view.phase==='blocked')return
    mark.manual=true;job.attempt++
    update('paused')
   })
   on('waiting',()=>{if(!v.paused)wait(job,'正在缓冲…')})
   on('stalled',()=>{if(!v.paused&&v.readyState<3)wait(job,'正在缓冲…')})
   on('timeupdate',()=>{
    if(view.shown&&v.readyState>=1&&Number.isFinite(v.currentTime))mark.time=v.ended?0:v.currentTime
    if(view.shown&&view.phase==='loading'&&!v.seeking&&v.readyState>=3)playing()
   })
   on('error',()=>fail(job,v.error?.code!==3))
   frame.prepend(v)
   v.src=src
   watchFrames(v,signal,()=>{
    if(!active()||!visible())return
    view.shown=true
    if(!preview)v.controls=true
    playing()
   })
   paint(view)
   play(job)
  }catch{if(active())fail(job,job.signed)}
 }
 function pause(){
  mark.manual=true
  if(!view.video||!view.shown){cancel();return}
  view.video.pause()
  update('paused')
 }
 function toggle(){
  if(!valid()||!visible())return
  if(view.phase==='loading'||view.phase==='playing')pause()
  else if(view.video)play(run)
  else start({mode:view.mode})
 }
 function sound(){
  if(!run)return start({audible:true})
  run.muted=!run.muted
  if(view.video){
   view.video.muted=run.muted
   if(view.phase==='blocked')play(run)
  }
  paint(view)
 }
 return {view,valid,visible,cached,start,toggle,pause,sound,cancel,dispose(){disposed=true;cancel()}}
}
function player(d){
 if(!isFilm(d))return d.img?'<img class="detail" alt="" src="'+esc(d.img)+'">':''
 const play=externalOnly(d)?'':'<button id="stream" class="filmTap" type="button" aria-describedby="playState"><span>播放</span></button>'
 return `<div class="filmFrame showStill">${filmStill(d,true)}${play}</div>`
}
function mediaActions(d){
 const link=d.link?'<a class="workLink" href="'+esc(d.link)+'" target="_blank" rel="noopener noreferrer">打开作品链接 '+icon('diagonal')+'</a>':''
 if(!isFilm(d))return ''
 let choices=''
 if(account&&d.video)choices='<a class="secondary" download="'+esc(d.video.name||'视频')+'" href="'+localUrl(d.video)+'">下载原片</a>'
 else if(d.clip){
  choices='<button id="bufferFilm" aria-describedby="playState" title="仅在当前页面缓冲完整视频">缓冲整片</button>'
  if(account&&directFilm(d))choices+='<button class="playLink">播放直链</button>'
 }
 const status=externalOnly(d)?'':'<div class="hint" id="playState" role="status" aria-atomic="true"></div>'
 return `<div class="mediaActions">${status}<div class="playChoices">${choices}${link}</div></div>`
}
let cleanupPlayer,checkFilmRevision
function stopPlayback(){
 cleanupPlayer?.()
 cleanupPlayer=checkFilmRevision=null
 for(const video of all('#content video')){video.pause();video.removeAttribute('src');video.load()}
}
function guardFilmTap(button,action){
 let start,moved=false
 button.onpointerdown=e=>{start=e;moved=e.isPrimary===false}
 button.onpointermove=button.onpointerup=e=>{
  if(start&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>10)moved=true
 }
 button.onpointercancel=()=>{moved=true}
 button.onclick=e=>{
  e.stopPropagation()
  if(!e.detail||!moved)action()
  start=null
 }
}
function detailCover(d,playNow){
 const frame=$('#content .filmFrame'),stream=$('#stream'),whole=$('#bufferFilm'),link=$('#content .playLink'),status=$('#playState')
 prepareStill(frame)
 if(!stream)return
 const control=filmPlayer(d,frame,false,view=>{
  const busy=view.phase==='loading'
  const label=busy?'暂停加载':view.phase==='error'?'重试播放':view.phase==='blocked'?'点击播放':
   control.cached()&&view.mode==='cloud'?'播放已缓冲原片':'播放'
  if(view.shown&&document.activeElement===stream)view.video.focus({preventScroll:true})
  stream.hidden=view.shown
  stream.classList.toggle('pending',busy)
  stream.querySelector('span').textContent=label
  stream.setAttribute('aria-label',label+' · '+d.title)
  status.textContent=view.text
  if(whole){
   whole.hidden=!!control.cached()||view.full&&!!view.video
   whole.textContent=view.full&&busy?'取消缓冲':'缓冲整片'
  }
  if(link)link.textContent=view.mode==='link'?'播放云端原片':'播放直链'
 })
 const suspend=()=>{
  const {phase}=control.view
  if((phase==='playing'||phase==='loading')&&!control.visible())control.pause()
 }
 const observer=window.IntersectionObserver&&new IntersectionObserver(suspend,{root:modal,rootMargin:'-48px 0px 0px'})
 if(observer)observer.observe(frame)
 else modal.addEventListener('scroll',suspend,{passive:true})
 document.addEventListener('visibilitychange',suspend)
 const start=mode=>{
  modal.scrollTop=0
  control.start(mode)
 }
 guardFilmTap(stream,control.toggle)
 if(link)link.onclick=()=>start({mode:control.view.mode==='link'?'cloud':'link'})
 if(whole)whole.onclick=()=>{
  if(control.view.full&&control.view.phase==='loading')control.cancel('已取消缓冲')
  else start({full:true})
 }
 cleanupPlayer=()=>{
  observer?.disconnect()
  modal.removeEventListener('scroll',suspend)
  document.removeEventListener('visibilitychange',suspend)
  control.dispose()
 }
 checkFilmRevision=()=>{
  if(control.valid())return
  stopPlayback()
  stream.disabled=true
  if(whole)whole.disabled=true
  if(link)link.disabled=true
  status.textContent=unavailableFilm
 }
 control.cancel()
 if(playNow)start()
}
function detail(d,source,playNow=false){
 const user=account
 if(!d||d.deleted||!(d.demo?user&&!hidden&&demo.includes(d):items.includes(d)))return
 const management=!user?'':`${d.demo?'':`<section id="publication" aria-label="公开范围" data-id="${esc(d.id)}" data-rev="${d.rev}">
  <span class="visibility" id="visibilityStatus" role="status"></span>
  <button id="setPublic" class="secondary" aria-describedby="visibilityHint" disabled>设为公开</button>
  <p class="hint" id="visibilityHint"></p><button id="checkVisibility" hidden>重新核实</button>
 </section>`}
 <div class="row"><button class="primary" id="edit">${d.demo?'记录我的此刻':'编辑手记'}</button>${d.demo?'':'<button class="danger" id="del">删除</button>'}</div>`
 show(`${player(d)}<div class="pad"><div class="meta">${esc(d.date)} · ${esc(d.cat)} ${esc(d.place)} ${d.demo?' · 示例手记':''}</div><h2>${esc(d.title)}</h2>${mediaActions(d)}<p>${esc(d.body)}</p>
 ${management}</div>`,isFilm(d))
 window.journalMotion?.openFrom(source)
 if(isFilm(d))detailCover(d,playNow)
 if(!user)return
 $('#edit').onclick=()=>{if(activeOwner(user))edit(d.demo?{cat:d.cat}:d)}
 if(d.demo)return
 $('#setPublic').onclick=()=>setPublic(d,user)
 $('#checkVisibility').onclick=()=>{if(activeOwner(user))plan(0)}
 paintVisibility()
 const del=$('#del')
 del.onclick=async()=>{
  if(!activeOwner(user)||!del.isConnected||del.disabled)return
  if(!confirm('确定删除这篇手记？同步成功后才会删除云端副本并收回公开，已保存的副本无法收回。'))return
  del.disabled=true
  try{
   await write([{id:d.id,deleted:true,rev:Math.max(Date.now(),d.rev+1)}],user)
   if(!activeOwner(user)||!del.isConnected)return
   modal.close();notice('已从本机删除，等待同步')
  }catch(e){if(activeOwner(user)&&del.isConnected){del.disabled=false;error(e)}}
 }
}
async function photo(file){
 const bmp=await createImageBitmap(file),canvas=document.createElement('canvas')
 const scale=Math.min(1,1600/Math.max(bmp.width,bmp.height))
 canvas.width=Math.max(1,bmp.width*scale);canvas.height=Math.max(1,bmp.height*scale)
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bmp,0,0,canvas.width,canvas.height);bmp.close()
 for(const q of [.84,.72,.58,.42,.25]){
  const img=canvas.toDataURL('image/jpeg',q)
  if(img.length<900000)return img
 }
 throw Error('照片过大，请换一张')
}
// These cues belong to one opening of the editor, never to the saved record.
const scenePrompts=[
 [
  ['风停了，水面多出了什么？','风停了，水面上……'],
  ['朝山那边喊一声，你想听见谁的回音？','山那边传来……'],
  ['小船要走了，你想带上今天的哪件小事？','上船前，我想带走……']
 ],[
  ['浪退了，沙上还亮着什么？','潮水退去，沙上还亮着……'],
  ['两道浪之间，你听见了什么？','两道浪之间，我听见……'],
  ['捡到一枚贝壳，你会把它放进谁的口袋？','这枚贝壳，我想留给……']
 ],[
  ['天暗下来，哪扇窗先亮了？','第一盏灯亮在……'],
  ['晚风翻过山，吹响了你身边的什么？','晚风吹响了……'],
  ['今天有哪件事，想留在山的那一边？','今天，我想把它留在山那边……']
 ]
]
const xiaoshi=$('#xiaoshi')
// Decorative thoughts are drawn only from the cover, never from a saved entry.
const thoughts=(()=>{
 const layer=$('#xiaoshiThought'),stage=xiaoshi.closest('.stage'),hero=$('#hero')
 const lines=[
  ['船影晃了一下。','这儿能看见船尾。'],
  ['又一排白浪。','鞋尖差点湿了。'],
  ['山那边亮了一盏灯。','这儿风小些。']
 ]
 const guestLines={
  scene:[['山替你挡一会儿风','这片湖，陪你静一静'],['给你留了半边晚霞','海风也想陪你坐坐'],['天慢慢暗，咱慢慢走','那盏灯为你亮着']],
  drop:[['从这儿看，天更宽了','这儿的风轻一些'],['一起听浪吧','浪花也跟过来了'],['这里离星星近些','坐这儿看山也好']],
  linger:['不说话也好，我在呢'],
  posted:['谢谢你留下一笔风景','风收下了这份心意','这里多了一点暖意']
 }
 const guest=()=>document.body.dataset.role==='visitor'
 const turns=new Map()
 let timer,nextDrop=0,idle,lingered=false,ready=false,inView=true,kindNow=''
 const visible=()=>layer.classList.contains('visible')
 const allowed=()=>inView&&!document.hidden&&!hero.hidden&&!xiaoshi.hidden&&!modal.open&&
  !xiaoshi.classList.contains('dragging')&&!quickText.matches(':focus,:not(:placeholder-shown)')
 function hide(){
  clearTimeout(timer);kindNow=''
  layer.classList.remove('visible')
  layer.textContent=''
 }
 function fit(){
  const frame=xiaoshi.getBoundingClientRect(),cover=hero.getBoundingClientRect(),origin=stage.getBoundingClientRect()
  const cx=frame.left+frame.width/2,head=frame.top+frame.height*.05
  const top=Math.max(0,$('header').getBoundingClientRect().bottom,cover.top)+4
  const bottom=Math.min(innerHeight,cover.bottom)-5
  if(!frame.width||head<top||head>bottom)return false
  const blocks=all('#verse .eyebrow,#verse h1,#verse p,.coverActions button,.slides,#coverIndex,#quick,#mistLines,#toast,#newVersion')
   .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
  const inward=cx<cover.left+cover.width/2
  // Aim over the head first. A narrow phone can fit two lines beside the head instead.
  const widths=['',`calc(28px + ${Math.ceil(layer.textContent.length/2)}em)`]
  for(const width of widths){
   layer.style.width=width
   const w=layer.offsetWidth,h=layer.offsetHeight
   if(h>60)continue
   for(const side of [false,true])for(const right of [inward,!inward]){
    const offset=side?frame.height*.15+18:-2
    const x=cx+(right?offset:-offset-w),y=side?Math.max(top,head-7):head-18-h
    if(x<cover.left+6||x+w>cover.right-6||y<top||y+h>bottom)continue
    if(blocks.some(r=>x<r.right+4&&x+w>r.left-4&&y<r.bottom+4&&y+h>r.top-4))continue
    layer.classList.toggle('right',right)
    layer.classList.toggle('side',side)
    layer.style.left=(x-origin.left)+'px';layer.style.top=(y-origin.top)+'px'
    return true
   }
  }
  return false
 }
 // A separate one-shot timer measures a quiet stay, not the slideshow clock.
 function stay(){
  clearTimeout(idle)
  if(!ready||!guest()||lingered||!allowed()||coverPaused())return
  idle=setTimeout(()=>{if(!kindNow&&!coverPaused())queue('linger',0)},60000)
 }
 function queue(kind,delay){
  hide()
  if(!allowed()||kind==='drop'&&performance.now()<nextDrop)return
  const visitor=guest()
  if(visitor){
   if(!guestLines[kind])return
   if(kind==='scene')delay=1500
   if(kind==='drop')delay=500
   if(kind!=='linger')stay()
  }
  kindNow=kind
  timer=setTimeout(()=>{
   if(!allowed()||visitor!==guest())return hide()
   if(visitor){
    const local=kind==='scene'||kind==='drop'
    const pool=local?guestLines[kind][slide]:guestLines[kind],key=local?kind+slide:kind
    const turn=turns.get(key)||0
    layer.textContent=pool[turn%pool.length]
    if(!fit())return hide()
    turns.set(key,turn+1)
    if(kind==='linger')lingered=true
   }else{
    layer.textContent=kind==='saved'?'记下了':lines[slide][kind==='drop'?1:0]
    if(!fit())return hide()
   }
   layer.classList.add('visible')
   if(kind==='drop')nextDrop=performance.now()+10000
   timer=setTimeout(hide,visitor?4600:kind==='saved'?1800:3000)
  },delay)
 }
 function arrive(){
  hide();nextDrop=0;stay()
  if(ready)queue('scene',1200)
 }
 document.addEventListener('DOMContentLoaded',()=>{ready=true;arrive()},{once:true})
 addEventListener('shimei-role',()=>queueMicrotask(arrive))
 for(const event of ['focus','input'])quickText.addEventListener(event,()=>{hide();stay()})
 quickText.addEventListener('blur',stay)
 addEventListener('scroll',()=>{if(guest()){hide();stay()}},{passive:true})
 document.addEventListener('visibilitychange',stay)
 if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting
  if(!inView)hide()
  stay()
 }).observe(xiaoshi)
 return {queue,hide,visible,stay,auto(){if(!guest()||!['posted','linger'].includes(kindNow))hide()},
  reflow(){if(visible()&&(!allowed()||!fit()))hide()}}
})()
// Keep the original CSS docking spot until the first real drag. Store a fraction
// of the usable cover, not a viewport coordinate or a journal field.
const travelerPosition=(()=>{
 const stage=xiaoshi.closest('.stage'),hero=$('#hero')
 // Bind to the button rather than the hero so the rest of the scenery stays swipeable.
 const clamp=(n,max)=>Math.max(0,Math.min(n,max))
 const storageKey=()=>`shimei-companion-v94-${phoneCover.matches?'phone':'wide'}`
 let drag=null,ignoreUntil=0,frame=0,position=null,landingTimer
 function remember(value){
  position=value
  try{if(value)localStorage.setItem(storageKey(),JSON.stringify(value));else localStorage.removeItem(storageKey())}catch{}
 }
 function clear(){
  xiaoshi.classList.remove('placed')
  xiaoshi.style.removeProperty('left');xiaoshi.style.removeProperty('top')
 }
 function stopLanding(){
  clearTimeout(landingTimer)
  xiaoshi.classList.remove('landing')
  xiaoshi.style.removeProperty('--tilt')
 }
 function cancel(){end(null,true);stopLanding();thoughts.hide()}
 function reset(){cancel();remember(null);clear()}
 function area(){
  const a=stage.getBoundingClientRect(),b=xiaoshi.getBoundingClientRect(),h=hero.getBoundingClientRect()
  const top=Math.max(h.top+6,$('header').getBoundingClientRect().bottom+4)
  if(!b.width||!h.height||h.width<b.width+12||h.bottom-top<b.height+6)return null
  return {a,b,left:h.left+6,top,w:h.width-b.width-12,h:h.bottom-top-b.height-6}
 }
 function place(zone,x,y,drop=false){
  const {a,b,left,top,w,h}=zone
  x=clamp(x,w);y=clamp(y,h)
  if(drop){
   // If a control lies beneath the target, settle by its nearest free edge.
   const blocks=all('#hero .coverActions,#quick,.slides,#coverIndex,#mistLines').map(el=>el.getBoundingClientRect())
    .filter(r=>r.width&&r.height).map(r=>({l:r.left-left-b.width-5,r:r.right-left+5,t:r.top-top-b.height-5,b:r.bottom-top+5}))
   const xs=[x,0,w],ys=[y,0,h]
   for(const r of blocks){xs.push(clamp(r.l,w),clamp(r.r,w));ys.push(clamp(r.t,h),clamp(r.b,h))}
   let best=Infinity,bx=x,by=y
   for(const u of xs)for(const v of ys){
    const distance=(u-x)**2+(v-y)**2
    if(distance<best&&!blocks.some(r=>u>r.l&&u<r.r&&v>r.t&&v<r.b)){best=distance;bx=u;by=v}
   }
   if(!Number.isFinite(best)){clear();return null}
   x=bx;y=by
  }
  xiaoshi.classList.add('placed')
  xiaoshi.style.left=(left+x-a.left)+'px';xiaoshi.style.top=(top+y-a.top)+'px'
  return [x/(w||1),y/(h||1)]
 }
 function layout(){
  frame=0
  if(drag||hero.hidden||xiaoshi.hidden)return
  if(position){
   const zone=area()
   if(zone)place(zone,position[0]*zone.w,position[1]*zone.h,true)
  }
  thoughts.reflow()
 }
 function schedule(){if(!frame&&(position||thoughts.visible()))frame=requestAnimationFrame(layout)}
 function restore(){
  position=null;clear()
  try{
   const v=JSON.parse(localStorage.getItem(storageKey()))
   if(Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&n>=0&&n<=1))position=v
  }catch{}
  schedule()
 }
 function end(e,cancelled){
  if(!drag||(e&&e.pointerId!==drag.id))return
  const last=drag;drag=null
  if(xiaoshi.hasPointerCapture?.(last.id))xiaoshi.releasePointerCapture(last.id)
  if(cancelled||last.moved)ignoreUntil=cancelled?Infinity:performance.now()+550
  if(!last.moved)return
  // Finish all geometry reads before switching from lift to the landing transition.
  const zone=!cancelled&&e&&area()
  const drop=zone&&place(zone,e.clientX-last.dx-zone.left,e.clientY-last.dy-zone.top,true)
  xiaoshi.classList.remove('dragging')
  xiaoshi.style.removeProperty('--tilt')
  if(drop){
   remember(drop)
   if(!coverPaused()){
    xiaoshi.classList.add('landing')
    landingTimer=setTimeout(stopLanding,220)
   }
   thoughts.queue('drop',220)
  }else if(position)layout();else clear()
 }
 xiaoshi.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0||e.isPrimary===false||modal.open||hero.hidden||xiaoshi.hidden)return
  ignoreUntil=0
  const zone=area();if(!zone)return
  stopLanding();thoughts.hide()
  drag={zone,id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-zone.b.left,dy:e.clientY-zone.b.top,moved:false}
  xiaoshi.setPointerCapture?.(e.pointerId)
 })
 xiaoshi.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x
  if(!drag.moved){
   if(Math.hypot(dx,e.clientY-drag.y)<6)return
   drag.moved=true;xiaoshi.classList.add('dragging')
  }
  if(dx&&!coverPaused())xiaoshi.style.setProperty('--tilt',dx>0?'4deg':'-4deg')
  drag.x=e.clientX
  const zone=drag.zone
  place(zone,e.clientX-drag.dx-zone.left,e.clientY-drag.dy-zone.top)
 })
 xiaoshi.addEventListener('pointerup',e=>end(e,false))
 for(const evt of ['pointercancel','lostpointercapture'])xiaoshi.addEventListener(evt,e=>end(e,true))
 xiaoshi.addEventListener('click',e=>{
  if(e.detail&&performance.now()<ignoreUntil){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 xiaoshi.addEventListener('keydown',e=>{
  if(e.key==='Home'){e.preventDefault();reset();return}
  const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!step||drag||e.ctrlKey||e.metaKey||e.altKey)return
  const zone=area();if(!zone)return
  e.preventDefault();stopLanding();thoughts.hide()
  const amount=e.shiftKey?36:12
  remember(place(zone,zone.b.left-zone.left+step[0]*amount,zone.b.top-zone.top+step[1]*amount,true))
  if(position&&document.body.dataset.role==='visitor')thoughts.queue('drop',500)
 })
 addEventListener('keydown',e=>{if(e.key==='Escape'&&drag){e.preventDefault();cancel()}})
 xiaoshi.addEventListener('blur',()=>{if(drag)cancel()})
 addEventListener('blur',cancel)
 addEventListener('pagehide',cancel)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
 addEventListener('resize',()=>{end(null,true);schedule()})
 phoneCover.addEventListener?.('change',()=>{cancel();restore()})
 if(window.ResizeObserver){
  const observer=new ResizeObserver(schedule)
  for(const el of [stage,xiaoshi,$('header'),$('.slides'),$('#verse'),$('.coverActions'),$('#mistLines'),$('#xiaoshiThought')])observer.observe(el)
 }
 const visibility=new MutationObserver(()=>{
  thoughts.stay()
  if(hero.hidden||xiaoshi.hidden||modal.open){cancel();return}
  schedule()
 })
 for(const el of [hero,xiaoshi])visibility.observe(el,{attributes:true,attributeFilter:['hidden']})
 visibility.observe(modal,{attributes:true,attributeFilter:['open']})
 restore()
 return {reset,custom:()=>!!position}
})()
let companionTimer
function resetCompanion(){
 clearTimeout(companionTimer)
 xiaoshi.classList.remove('saved')
}
function acknowledgeEntry(){
 xiaoshi.classList.add('saved')
 window.journalMotion?.journalSaved()
 thoughts.queue('saved',0)
 companionTimer=setTimeout(resetCompanion,4000)
}
xiaoshi.onclick=()=>{
 if(xiaoshi.hidden||$('#hero').hidden||modal.open)return
 if(blocked()){quickText.focus();return}
 resetCompanion()
 // Give showModal a return target even in browsers that don't focus on tap.
 xiaoshi.focus({preventScroll:true})
 edit({},{scene:slide})
}
$('#create').onclick=()=>{if(!blocked())edit()}
function edit(d={},{scene}={}){
 const user=account
 if(!user||d.id&&!items.some(row=>!row.deleted&&row.id===d.id&&row.rev===d.rev))return
 release()
 let img=d.img||'',video=d.video,clip=d.clip||'',duration=d.duration||0
 const film=isFilm(d)||tab===3
 const prompts=scenePrompts[scene]
 const card=prompts?`<div id="sceneCard" role="group" aria-label="此景陪写">
  <span id="sceneKind">拾光</span>
  <p id="scenePrompt" aria-live="polite" aria-atomic="true">${prompts[0][0]}</p>
  <button type="button" id="companionReset" ${travelerPosition.custom()?'':'hidden'}>恢复初始位置</button>
  <button type="button" id="nextPrompt" aria-describedby="sceneKind scenePrompt" autofocus>换一句</button>
 </div>`:''
 const warning=d.id?'修改已公开的内容，同步后将转为仅自己可见，需重新公开。同步前访客仍可能看到旧版。':'新内容仅自己可见。同步后，可在详情中设为公开。'
 show(`<form class="pad" id="entry" autocomplete="off"><h2>${d.id?'编辑手记':'记录此刻'}</h2>
 <p class="hint" id="editVisibility">${warning}</p>
 <div class="row kind"><button type="button" id="noteMode">图文手记</button><button type="button" id="filmMode">视频作品</button></div>
 <div id="filmTools">
 <label class="upload"><span id="pickText">＋ 选择本地视频</span><input id="movie" type="file" accept="video/*"></label>
 <video id="screen" hidden playsinline controls></video>
 <button class="hint" id="detach" type="button">移除视频</button>
 <label>作品链接<input name="link" type="url" maxlength="4096" value="${esc(d.link)}" placeholder="https://… 视频直链或发布页"></label>
 <p class="hint">可添加文件或链接。登录后自动同步不超过 50 MB 的原片。较大文件请填写作品链接。</p></div>
 <label class="upload"><img id="preview" alt=""><span id="coverText">＋ 添加一张照片（可选）</span><input id="photo" type="file" accept="image/*"></label><button class="hint" id="remove" type="button">移除照片</button>
 ${card}
 <label>标题<input name="title" maxlength="80" required placeholder="给这个瞬间取个名字" value="${esc(d.title)}"></label>
 <label>随记<textarea name="body" rows="3" maxlength="12000" placeholder="什么让你停下了脚步？">${esc(d.body)}</textarea></label>
 <div class="row"><label>美学分类<select name="cat">${categories().map(c=>`<option ${c===(d.cat||cat)?'selected':''}>${esc(c)}</option>`).join('')}<option value="">＋ 自定义分类</option></select></label>
 <label>日期<input name="date" type="date" required value="${esc(d.date||today())}"></label></div>
 <input hidden name="custom" placeholder="分类名称" maxlength="18">
 <label>地点<input name="place" maxlength="80" placeholder="可选" value="${esc(d.place)}"></label>
 <div class="row"><button class="primary" id="save">${d.id?'保存修改':'保存为私密'}</button><span class="hint">先存本机，联网自动同步</span></div></form>`)
 const f=$('#entry'),file=$('#photo'),save=$('#save')
 const editing=()=>activeOwner(user)&&modal.open&&f.isConnected
 const movie=$('#movie'),screen=$('#screen'),tools=$('#filmTools'),link=f.elements.link
 const body=f.elements.body,defaultHint=body.placeholder
 let cue=0
 if(prompts){
  $('#companionReset').onclick=()=>{
   travelerPosition.reset()
   $('#companionReset').hidden=true
   $('#nextPrompt').focus({preventScroll:true})
  }
  $('#nextPrompt').onclick=()=>{
   cue=(cue+1)%prompts.length
   $('#sceneKind').textContent=['拾光','拾声','拾念'][cue]
   $('#scenePrompt').textContent=prompts[cue][0]
   body.placeholder=prompts[cue][1]
  }
 }
 function mode(on){
  if(prompts){
   $('#sceneCard').hidden=on
   body.placeholder=on?defaultHint:prompts[cue][1]
   if(on)body.removeAttribute('aria-describedby')
   else body.setAttribute('aria-describedby','scenePrompt')
  }
  tools.hidden=link.disabled=!on
  $('#filmMode').classList.toggle('chosen',on);$('#noteMode').classList.toggle('chosen',!on)
  $('#coverText').textContent=on?'＋ 自定义视频封面':'＋ 添加一张照片（可选）'
  if(!on)screen.pause()
 }
 $('#filmMode').onclick=()=>mode(true);$('#noteMode').onclick=()=>mode(false);mode(film)
 function updateVideo(){
  screen.hidden=!video;$('#detach').hidden=!clip
  $('#pickText').textContent=video?'更换视频 · '+clock(duration)+' · '+(video.size/1048576).toFixed(1)+' MB':clip?'重新添加原片':'＋ 选择本地视频'
  if(img)screen.poster=img;else screen.removeAttribute('poster')
  if(video)screen.src=localUrl(video)
  else{screen.removeAttribute('src');screen.load();release()}
 }
 updateVideo()
 $('#detach').onclick=()=>{movie.value='';video=undefined;clip='';duration=0;updateVideo()}
 movie.onchange=async()=>{
  const input=movie.files[0];if(!input||!editing())return
  const lock=[movie,save,file,$('#detach'),$('#remove'),$('#noteMode')]
  lock.forEach(b=>b.disabled=true)
  $('#pickText').textContent='正在读取视频…';$('.error').textContent=''
  try{
   const result=await frame(input)
   if(!editing())return
   video=input;duration=result.seconds;clip=crypto.randomUUID()
   img=result.img;preview()
   if(!f.elements.title.value)f.elements.title.value=input.name.replace(/\.[^.]+$/,'').slice(0,80)
  }catch(e){if(editing())error(e)}
  finally{lock.forEach(b=>b.disabled=false);movie.value='';if(editing())updateVideo()}
 }
 f.elements.cat.onchange=()=>{f.elements.custom.hidden=!!f.elements.cat.value;f.elements.custom.required=!f.elements.cat.value}
 function preview(){
  if(img)$('#preview').src=screen.poster=img
  else{$('#preview').removeAttribute('src');screen.removeAttribute('poster')}
  $('#remove').hidden=!img
 }
 preview();$('#remove').onclick=()=>{file.value='';img='';preview()}
 file.onchange=async()=>{
  if(!file.files.length||!editing())return
  movie.disabled=save.disabled=file.disabled=true
  try{const v=await photo(file.files[0]);if(editing()){img=v;preview()}}
  catch{if(editing())error(Error('无法读取，请选择 JPG、PNG 或 WebP 图片'))}
  finally{movie.disabled=save.disabled=file.disabled=false}
 }
 f.onsubmit=async e=>{
  e.preventDefault()
  if(save.disabled||!editing())return
  if(d.id&&!items.some(row=>row.id===d.id&&row.rev===d.rev&&!row.deleted))return error(Error('版本已变化，请重新打开手记'))
  const val=k=>f.elements[k].value.trim(),c=val('cat')||val('custom')
  if(!val('title')||!c||c==='全部')return error(Error('请填写标题和有效分类'))
  const on=!tools.hidden
  const url=on?safeLink(val('link')):''
  if(on&&!clip&&!url)return error(Error('请选择视频或填写作品链接'))
  if(!on&&isFilm(d)&&!confirm('改为图文手记会移除视频和链接，确定继续？'))return
  const pending=[save,$('#noteMode'),$('#filmMode'),movie,file]
  pending.forEach(b=>b.disabled=true)
  try{
   await write([{video:on?video:undefined,clip:on?clip:'',duration:on?duration:0,link:url,id:d.id||crypto.randomUUID(),title:val('title'),body:val('body'),cat:c,date:val('date'),place:val('place'),img,liked:!!d.liked,rev:Math.max(Date.now(),(d.rev||0)+1)}],user)
   // Saving can finish after Escape, a session lock, or a different editor opening.
   if(!editing())return
   modal.close();go(on?3:0)
   notice(d.id?'已保存到本机，等待同步':'已保存为私密，等待同步')
   if(prompts&&!on)acknowledgeEntry()
  }catch(e){if(modal.open&&$('#entry')===f)error(e)}
  finally{pending.forEach(b=>b.disabled=false)}
 }
}
function validate(d){
 if(d?.clip&&!/^[a-f0-9-]{36}$/.test(d.clip))throw Error('视频标识无效')
 if(!d||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.test(d.id)||!Number.isSafeInteger(d.rev)||d.rev<1)throw Error('记录格式无效')
 if(d.deleted===true)return {id:d.id,rev:d.rev,deleted:true}
 if(!['title','body','place','date','cat','img'].every(k=>typeof d[k]==='string')||!d.title.trim()||!d.cat.trim()||!/^\d{4}-\d\d-\d\d$/.test(d.date)||(d.img&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.img)))throw Error('手记或图片格式无效')
 return {link:safeLink(d.link),clip:typeof d.clip==='string'?d.clip:'',duration:Number.isFinite(d.duration)?d.duration:0,id:d.id,rev:d.rev,title:d.title,body:d.body,place:d.place,cat:d.cat,date:d.date,img:d.img,liked:!!d.liked}
}
const backupUrls=new Set()
function releaseBackup(url){URL.revokeObjectURL(url);backupUrls.delete(url)}
function exportFile(){
 if(locked())return
 const a=document.createElement('a')
 const url=URL.createObjectURL(pack())
 backupUrls.add(url)
 a.href=url;a.download='拾美-'+today()+(items.some(d=>d.video)?'.shimei':'.json');a.click();setTimeout(()=>releaseBackup(url),60000)
}
$('#ownerLogin').onclick=()=>{
 if(account)return
 show(`<div class="pad"><h2>站主登录</h2>${loginPanel()}</div>`)
 bindLogin()
}
$('#sync').onclick=()=>{
 if(locked())return
 const user=account
 show(`<div class="pad"><h2>拾美云同步</h2>${loginPanel()}<section id="backups"><h3>本机备份</h3><p>本机有 ${items.filter(d=>!d.deleted).length} 篇个人手记</p><p class="hint">备份包含本机已有的照片和原片，不含仅在云端的原片。示例不参与同步。</p>
 <div class="row"><button class="secondary" id="out">导出完整备份</button><button class="secondary" id="in">导入备份</button><input type="file" id="import" accept=".json,.shimei" hidden></div>
 <details><summary>旧版 GitHub 同步</summary><p class="hint">仅限站主。与私有仓库 happyxutao/shimei-journal 双向合并。新版登录后无需再输入令牌。仅在找回旧记录时使用，同一篇以最后修改为准，包括删除。仅同步文字、照片、封面与链接，不上传视频原片。同步内容会保留在 Git 历史中。</p>
 <details><summary>首次连接指南</summary><p class="hint">在 <a href="https://github.com/settings/personal-access-tokens/new?name=Shimei&amp;contents=write" target="_blank" rel="noopener noreferrer">GitHub 创建细粒度令牌</a>，选择 Only select repositories，仅勾选 shimei-journal，授予 Contents 读写权限。请勿授权全部仓库。将令牌放在密码管理器中，勿发到聊天。<br><br>在另一台设备打开本站，用同样方式同步即可读取手记。同步前建议先导出备份。</p></details>
 <label>访问令牌（仅本次使用）<input type="password" id="token" autocomplete="off" placeholder="github_pat_…"></label>
 <div class="row"><button class="primary" id="merge">立即同步</button><span class="hint" id="result"></span></div></details></section></div>`)
 bindLogin()
 const backups=$('#backups')
 const current=()=>activeOwner(user)&&modal.open&&backups.isConnected
 $('#out').onclick=()=>{if(current())exportFile()};$('#in').onclick=()=>{if(current())$('#import').click()}
 $('#import').onchange=async e=>{
  const file=e.target.files[0];if(!file||!current())return
  let imported
  try{imported=await unpack(file,user)}
  catch{if(current())error(Error('备份格式无效或无法读取。'));return}
  if(!current())return
  const rows=imported.filter(d=>!d.deleted&& !items.some(r=>r.id===d.id&&!r.deleted&&(r.rev>=d.rev&&!(d.video&&!r.video&&r.clip===d.clip))))
  for(const d of rows){
   const old=items.find(r=>r.id===d.id)
   if(!old||old.deleted)continue
   if(old.clip===d.clip){
    if(old.video&&!d.video)d.video=old.video
    if(old.rev>d.rev)Object.assign(d,{...old,video:d.video})
   }else if(old.video)d.id=crypto.randomUUID()
  }
  if(!rows.length)return error(Error('没有需要导入的记录'))
  if(confirm('合并 '+rows.length+' 篇手记？将恢复已删除的条目，保留当前较新的版本。备份不包含公开设置。')){
   try{await write(rows.map(d=>items.some(r=>r.id===d.id&&r.deleted)?{...d,rev:Date.now()}:d),user)}
   catch(e){if(current())error(e);return}
   if(!current())return
   modal.close();go(0);notice('备份已导入')
  }
 }
 $('#merge').onclick=async()=>{
  if(!current())return
  const field=$('#token'),key=field.value.trim(),b=$('#merge'),status=$('#result')
  if(!key.startsWith('github_pat_'))return error(Error('请使用仅授权私有手记仓库的细粒度令牌'))
  field.value='';b.disabled=true;$('#close').disabled=true;modal.oncancel=e=>e.preventDefault()
  $('.error').textContent='';status.textContent='正在核对云端…'
  try{
   await syncData(key,status,user)
   if(current()){modal.close();go(0);notice('同步完成')}
  }catch(e){if(current()){error(e);status.textContent=''}}
  finally{if(activeOwner(user)){b.disabled=false;$('#close').disabled=false;modal.oncancel=null}}
 }
}
modal.onclose=()=>{if(!modal.open){stopPlayback();release();$('#content').replaceChildren()}}
async function syncData(token,status,user=account){
 async function request(path='',body){
  requireOwner(user)
  const res=await fetch('https://api.github.com/repos/happyxutao/shimei-journal'+path,{
   headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},cache:'no-store',redirect:'error',method:body?'PUT':'GET',body:body&&JSON.stringify(body),signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error(res.status===409?'云端内容有变，请重试同步':'同步失败 ('+res.status+')，请检查私有仓库和令牌权限后重试')
  const data=await res.json()
  requireOwner(user)
  return data
 }
 const repo=await request()
 if(repo.private!==true||repo.full_name!=='happyxutao/shimei-journal')throw Error('仓库非私有，已停止同步')
 const tree=await request('/git/trees/'+repo.default_branch)
 if(tree.truncated)throw Error('仓库目录过大，请使用文件备份')
 const remote=new Map(tree.tree.filter(f=>/^[a-f0-9-]{36}\.json$/.test(f.path)).map(f=>[f.path.slice(0,-5),f.sha]))
 const local=new Map(items.map(d=>[d.id,d])),ids=[...new Set([...remote.keys(),...local.keys()])]
 let n=0
 for(const id of ids){
  requireOwner(user)
  const path='/contents/'+id+'.json',sha=remote.get(id),mine=local.get(id)
  status.textContent='同步中 '+(++n)+' / '+ids.length
  if(sha&&mine&&localStorage['sync-'+id]===sha+':'+mine.rev)continue
  if(sha){
   const f=await request(path)
   if(f.sha!==sha)throw Error('云端内容有变，请重试')
   const theirs=validate(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content),c=>c.charCodeAt(0)))))
   if(theirs.id!==id)throw Error('云端文件名称不匹配')
   if(!mine||theirs.rev>=mine.rev){
    if(mine?.video){
     if(mine.clip===theirs.clip)theirs.video=mine.video
     else await write([{...mine,id:crypto.randomUUID(),title:mine.title+'（本机副本）',rev:Date.now()}],user)
    }
    await write([theirs],user)
    requireOwner(user);localStorage['sync-'+id]=sha+':'+theirs.rev;continue
   }
  }
  const content=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>no(r.error);r.readAsDataURL(new Blob([JSON.stringify({...mine,video:undefined})]))})
  const pushed=await request(path,{message:'Update journal entry',sha,content})
  requireOwner(user);localStorage['sync-'+id]=pushed.content.sha+':'+mine.rev
 }
}

function frame(file){
 requireOwner(account)
 return new Promise((ok,no)=>{
  const v=document.createElement('video'),url=URL.createObjectURL(file)
  const timer=setTimeout(fail,20000)
  cleanupPlayer=fail
  function clear(){
   if(cleanupPlayer===fail)cleanupPlayer=null
   clearTimeout(timer);v.onloadeddata=v.onseeked=v.onerror=null;v.removeAttribute('src');v.load();URL.revokeObjectURL(url)
  }
  function fail(){clear();no(Error('当前浏览器无法解码这段视频，请尝试 H.264 MP4 或填写作品链接。'))}
  function capture(){
   try{
    const c=document.createElement('canvas'),scale=Math.min(1,960/Math.max(v.videoWidth,v.videoHeight))
    c.width=Math.max(1,v.videoWidth*scale);c.height=Math.max(1,v.videoHeight*scale)
    c.getContext('2d').drawImage(v,0,0,c.width,c.height)
    ok({img:c.toDataURL('image/jpeg',.72),seconds:Number.isFinite(v.duration)?v.duration:0})
    clear()
   }catch{fail()}
  }
  v.muted=true;v.playsInline=true;v.preload='auto';v.onerror=fail
  v.onloadeddata=()=>{
   if(!v.videoWidth)return fail()
   if(!Number.isFinite(v.duration)||v.duration<.2)return capture()
   v.onseeked=capture;v.currentTime=Math.min(v.duration*.15,2)
  }
  v.src=url
 })
}
// Length-prefixed UTF-8 metadata followed by the unmodified video files.
function pack(){
 requireOwner(account)
 const files=[]
 const header=JSON.stringify(items.map(({video,...row})=>{
  if(video){
   files.push(video)
   row.media={size:video.size,type:video.type,name:video.name}
  }
  return row
 }))
 if(!files.length)return new Blob([header],{type:'application/json'})
 const meta=new Blob([header])
 return new Blob(['SHM1'+String(meta.size).padStart(12,'0'),meta,...files],{type:'application/octet-stream'})
}
async function unpack(file,user=account){
 requireOwner(user)
 const head=await file.slice(0,16).text()
 requireOwner(user)
 const withMedia=head.startsWith('SHM1')
 let pos=withMedia?16+Number(head.slice(4)):0
 const text=await (withMedia?file.slice(16,pos):file).text()
 requireOwner(user)
 if(!withMedia)return JSON.parse(text).map(validate)
 const rows=JSON.parse(text).map(row=>{
  const d=validate(row),m=row.media
  if(m){
   if(!d.clip||!Number.isSafeInteger(m.size)||m.size<=0||pos+m.size>file.size)throw Error('视频备份不完整')
   d.video=new File([file.slice(pos,pos+m.size)],m.name,{type:m.type})
   pos+=m.size
  }
  return d
 })
 if(pos!==file.size)throw Error('备份大小不匹配')
 return rows
}

// One inline player at a time. Its object URL is independent of the detail player.
const filmPreviews=(()=>{
 const entries=new Map()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let current=null, timer=0
 // Extend only the outer strips, keeping the horizon aligned with the full frame.
 // A small canvas reuses the decoded video; no second stream or pixel readback.
 function paintEdges(item,source){
  const {cover}=item
  const w=source?.videoWidth||source?.naturalWidth
  const h=source?.videoHeight||source?.naturalHeight
  const W=cover.clientWidth,H=cover.clientHeight
  if(!w||!h||!W||!H)return
  const ratio=(w/h)/(W/H)
  if(Math.abs(ratio-1)<.006){
   if(item.edges)item.edges.hidden=true
   return
  }
  if(!item.edges){
   const canvas=item.edges=document.createElement('canvas')
   canvas.className='filmEdges'
   canvas.setAttribute('aria-hidden','true')
   canvas.width=128
   canvas.height=64
   cover.prepend(canvas)
  }
  const canvas=item.edges,ctx=canvas.getContext('2d')
  if(!ctx)return
  const x=canvas.width,y=canvas.height
  ctx.save()
  try{
   if(ratio<1){
    const gap=(1-ratio)*x/2,strip=Math.max(1,w*.12)
    ctx.translate(x,0)
    ctx.scale(-1,1)
    ctx.drawImage(source,0,0,strip,h,x-gap,0,gap,y)
    ctx.drawImage(source,w-strip,0,strip,h,0,0,gap,y)
    ctx.setTransform(1,0,0,1,0,0)
    ctx.drawImage(source,0,0,w,h,gap,0,x-2*gap,y)
   }else{
    const gap=(1-1/ratio)*y/2,strip=Math.max(1,h*.12)
    ctx.translate(0,y)
    ctx.scale(1,-1)
    ctx.drawImage(source,0,0,w,strip,0,y-gap,x,gap)
    ctx.drawImage(source,0,h-strip,w,strip,0,0,x,gap)
    ctx.setTransform(1,0,0,1,0,0)
    ctx.drawImage(source,0,0,w,h,0,gap,x,y-2*gap)
   }
   canvas.hidden=false
  }catch{canvas.hidden=true}
  finally{ctx.restore()}
 }
 function repaint(item){
  if(current?.item===item&&item.cover.classList.contains('previewing')){
   paintEdges(item,current.player.view.video)
  }else if(item.poster?.naturalWidth)paintEdges(item,item.poster)
  else if(item.edges)item.edges.hidden=true
 }
 function progress(item,v){
  if(current?.item!==item||current.player.view.video!==v||!current.player.view.shown)return
  paintEdges(item,v)
  const seek=item.seek,duration=v.duration
  if(!Number.isFinite(duration)||duration<=0){seek.hidden=true;return}
  if(seek.hidden)positionSeek(item)
  seek.hidden=false
  seek.max=duration
  if(!item.dragging)seek.value=v.currentTime
  seek.style.setProperty('--played',100*Number(seek.value)/duration+'%')
  seek.setAttribute('aria-valuetext',clock(seek.value)+' / '+clock(duration))
 }
 function reflect(item){
  const view=current?.item===item?current.player.view:null
  const v=view?.video,playing=view?.phase==='playing',busy=view?.phase==='loading'
  const audible=!!v&&!v.muted
  if(view){
   document.documentElement.toggleAttribute('data-film-audio',audible&&!v.paused)
   if(view.phase==='error'||view.phase==='blocked')item.blocked=true
   else if(busy||playing)item.blocked=false
   if(view.phase==='error')item.hint.textContent=unavailableFilm
   else if(busy||playing)item.hint.textContent=''
  }
  item.sound.setAttribute('aria-pressed',String(audible))
  item.sound.title=audible?'关闭声音':'打开声音'
  const label=playing||busy?'暂停预览':item.hint.textContent?'重试播放':'播放预览'
  item.cover.setAttribute('aria-label',label+' · '+item.d.title)
  item.cover.classList.toggle('pausedFrame',!playing&&!busy&&!item.hint.textContent)
  item.article.classList.toggle('isPlaying',playing)
  if(!view?.shown){item.seek.hidden=true;repaint(item);return}
  if(!v.ontimeupdate)v.ontimeupdate=v.ondurationchange=v.onseeked=()=>progress(item,v)
  progress(item,v)
 }
 function stop(){
  clearTimeout(timer)
  if(!current)return
  const {item,player}=current
  current=null
  item.dragging=false
  player.dispose()
  document.documentElement.removeAttribute('data-film-audio')
 }
 const allowed=()=>!document.hidden&&!modal.open
 function start(item,audible=false){
  if(!allowed()||!item.cover.isConnected||!inFilmView(item.cover))return
  stop()
  const player=filmPlayer(item.d,item.cover,true,()=>reflect(item))
  current={item,player}
  player.start({audible})
 }
 const visible=new Set()
 function choose(){
  clearTimeout(timer)
  if(!allowed())return stop()
  if(current&&(!current.player.valid()||!current.player.visible()||observer&&current.item.ratio<.12))stop()
  if(reduced.matches||navigator.connection?.saveData||!observer)return
  // Two landscape covers can both be fully visible; prefer the one nearest
  // the centre, without jumping back and forth around a one-pixel boundary.
  function distance(item){
   const rect=item.cover.getBoundingClientRect()
   return Math.abs(rect.top+rect.height/2-innerHeight/2)
  }
  let next,nearest=Infinity
  for(const item of visible){
   if(item.ratio<.32)continue
   const offset=distance(item)
   if(offset<nearest){nearest=offset;next=item}
  }
  if(!next)return
  if(current){
   const active=current.item
   if(active===next||active.dragging||active.ratio>=.32&&distance(active)<nearest+42)return
  }
  if(next.mark.manual||next.blocked)return stop()
  timer=setTimeout(()=>{if(!next.mark.manual&&!next.blocked&&next.ratio>=.32)start(next)},130)
 }
 const observer=window.IntersectionObserver&&new IntersectionObserver(changes=>{
  for(const change of changes){
   const item=entries.get(change.target)
   if(!item)continue
   item.ratio=change.intersectionRatio
   if(item.ratio>0)visible.add(item);else visible.delete(item)
  }
  choose()
 },{threshold:[0,.12,.32,.5,.75,1]})
 let scrollFrame=0
 addEventListener('scroll',()=>{
  if(!scrollFrame&&(current||visible.size))scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;choose()})
 },{passive:true})
 function positionSeek({cover,seek}){
  const gap=cover.offsetWidth<180?8:16
  seek.style.left=cover.offsetLeft+gap+'px'
  seek.style.top=cover.offsetTop+cover.offsetHeight-(gap===8?34:44)+'px'
  seek.style.width=Math.max(0,cover.offsetWidth-2*gap)+'px'
 }
 const sizes=window.ResizeObserver&&new ResizeObserver(changes=>{
  for(const {target} of changes){
   const item=entries.get(target)
   if(item){positionSeek(item);repaint(item)}
  }
 })
 function bind(article,cover,d){
  if(!isFilm(d)||externalOnly(d)||!account&&d.clip&&!d.media_path)return
  const bar=document.createElement('div')
  bar.className='previewTools'
  bar.innerHTML='<button type="button" class="previewSound"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="off" d="m16 10 5 5m0-5-5 5"/><path class="on" d="M16 8q4 4 0 8m3-11q7 7 0 14"/></svg></button>'
  const seek=document.createElement('input')
  seek.type='range'
  seek.className='filmSeek'
  seek.min=0
  seek.step='any'
  seek.value=0
  seek.hidden=true
  seek.setAttribute('aria-label','预览进度 · '+d.title)
  const hint=document.createElement('span')
  hint.className='filmHint';hint.setAttribute('role','status')
  hint.id='film-hint-'+d.id
  cover.append(hint)
  cover.setAttribute('aria-describedby',hint.id)
  const item={article,d,cover,seek,hint,mark:filmPosition(d),ratio:0,sound:bar.lastElementChild}
  seek.onpointerdown=()=>{item.dragging=true;clearTimeout(timer)}
  seek.onpointerup=seek.onpointercancel=seek.onlostpointercapture=seek.onblur=()=>{item.dragging=false}
  seek.oninput=()=>{
   if(current?.item!==item)return
   const v=current.player.view.video
   if(!v||!Number.isFinite(v.duration)||v.duration<=0)return
   v.currentTime=Math.min(Number(seek.value),v.duration)
   seek.style.setProperty('--played',100*v.currentTime/v.duration+'%')
  }
  item.poster=cover.querySelector('img')
  item.poster?.addEventListener('load',()=>repaint(item))
  item.sound.setAttribute('aria-label','预览声音 · '+d.title)
  guardFilmTap(cover,()=>{
   clearTimeout(timer)
   if(current?.item===item)current.player.toggle()
   else start(item)
  })
  guardFilmTap(item.sound,()=>{
   clearTimeout(timer)
   if(current?.item===item)current.player.sound()
   else start(item,true)
  })
  article.append(bar,seek)
  sizes?.observe(cover)
  reflect(item)
  entries.set(cover,item)
  observer?.observe(cover)
 }
 new MutationObserver(choose).observe(modal,{attributes:true,attributeFilter:['open']})
 document.addEventListener('visibilitychange',choose)
 window.addEventListener('pagehide',stop)
 window.addEventListener('pageshow',choose)
 const preference=()=>{stop();choose()}
 reduced.addEventListener?.('change',preference)
 let saveData=navigator.connection?.saveData
 navigator.connection?.addEventListener?.('change',()=>{
  if(saveData===navigator.connection.saveData)return
  saveData=navigator.connection.saveData
  preference()
 })
 return {bind,stop,reset(){
  stop();observer?.disconnect();sizes?.disconnect();entries.clear();visible.clear()
  cancelAnimationFrame(scrollFrame);scrollFrame=0
  if(account||feedState==='ready'){
   const ids=new Set(items.map(d=>d.id))
   for(const id of filmPositions.keys())if(!ids.has(id))filmPositions.delete(id)
  }
 }}
})()
