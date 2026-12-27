// Keep only the reading order across panel swaps, never a second copy of the journal.
window.journalAlbum=(()=>{
 const wander=$('#wander'),back=$('#filmBack')
 const number=n=>String(n).padStart(2,'0')
 let session,flip

 function reset(){
  if(!session)return
  stopTurn()
  session=null
  if(modal.classList.contains('albumDetail'))modal.append($('#close'))
  modal.classList.remove('albumView','albumDetail','filmView')
  modal.removeAttribute('aria-label')
  back.querySelector('span').textContent='返回'
 }
 function valid(){
  if(!session)return false
  if(modal.open&&session.owner===account&&(!session.demo||account))return true
  reset()
  if(modal.open)modal.close()
  return false
 }
 function entry(){
  const id=session.ids[session.index]
  return (session.demo?demo:items).find(d=>d.id===id&&!d.deleted)
 }
 // Refresh may reorder records. Keep the current ID, or the nearest surviving page.
 function refresh(){
  if(!valid())return
  const {ids,index}=session
  const source=session.demo?(hidden?[]:demo):items
  const live=new Set(source.filter(d=>!d.deleted).map(d=>d.id))
  const remaining=ids.filter(id=>live.has(id))
  if(!remaining.length){reset();modal.close();return}
  const next=ids.slice(index).find(id=>live.has(id))||remaining.at(-1)
  session.ids=remaining
  session.index=remaining.indexOf(next)
  if(session.reading)return
  const d=entry()
  if(remaining.length!==ids.length||d.rev!==session.rev){
   stopTurn()
   paint(spread(d),d)
  }
 }
 function spread(d){
  const page=document.createElement('div')
  page.className='albumSpread'
  const date=esc(d.date.replaceAll('-','.'))
  const category=[d.cat,d.demo?'示例':''].filter(Boolean).join(' · ')
  page.innerHTML=`<button type="button" class="albumPhoto" aria-label="读完整手记：${esc(d.title)}">
   <span class="albumFlyleaf" aria-hidden="true"><svg viewBox="0 0 84 26" width="84" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M1 8Q9 3 19 8T41 8T63 8T83 8M14 15Q22 11 30 15T48 15T68 15M29 21Q37 18 45 21T58 21"/></svg>${date}</span>
   ${d.img?'<img class="albumImage" alt="" draggable="false" decoding="async" hidden>':''}
  </button>
  <div class="albumText">
   <div class="albumMeta"><time>${date}</time>${category||isFilm(d)?`<div class="albumTag">${isFilm(d)?icon('movie'):''}<span>${esc(category||'视频作品')}</span></div>`:''}</div>
   <h2>${esc(d.title)}</h2>
   <p>${esc((d.body||'').trim().slice(0,420))}</p>
   ${d.place?`<div class="albumPlace"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg><span>${esc(d.place)}</span></div>`:''}
   <button type="button" class="albumRead">读完整手记 ${icon('arrow')}</button>
  </div>`
  if(d.img){
   const img=page.querySelector('.albumImage')
   img.parentElement.dataset.pending=''
   img.src=previewArt(d.img)
  }
  return page
 }
 // Keep the sharp original above a soft extension for portraits and panoramas.
 function photo(e){
  const img=e.target
  if(!img.matches?.('.albumImage'))return
  const area=img.parentElement
  delete area.dataset.pending
  if(e.type==='error'){
   img.hidden=true
   delete area.dataset.loaded
   delete area.dataset.shape
   area.querySelector('.albumWash')?.remove()
   return
  }
  const ratio=img.naturalWidth/img.naturalHeight
  if((ratio<1.08||ratio>2.05)&&!area.querySelector('.albumWash')){
   area.dataset.shape=ratio<1.08?'tall':'wide'
   const glow=new Image()
   glow.alt='';glow.className='albumWash';glow.draggable=false
   glow.src=img.src
   area.insertBefore(glow,img)
  }
  area.dataset.loaded=''
  img.hidden=false
 }
 // Build a short, ordered contact strip. Never copy the full collection into the DOM.
 function frames(){
  const rail=$('#albumFrames'),current=session.index,total=session.ids.length
  if(!rail)return
  const selected=rail.contains(document.activeElement)
  const size=Math.min(total,phoneCover.matches?3:5)
  rail.hidden=total<2
  const start=Math.max(0,Math.min(current-Math.floor(size/2),total-size))
  const rows=session.demo?demo:items
  const buttons=[]
  for(let idx=start;total>1&&idx<start+size;idx++){
   const row=rows.find(item=>item.id===session.ids[idx]&&!item.deleted)
   if(!row)continue
   const b=document.createElement('button')
   b.type='button';b.dataset.index=String(idx);b.title=row.title
   b.setAttribute('aria-label',`第 ${idx+1} 篇：${row.title}`)
   b.setAttribute('aria-current',String(idx===current))
   b.innerHTML=icon(isFilm(row)?'movie':'book')
   if(row.img){
    const image=new Image()
    image.alt='';image.draggable=false;image.decoding='async';image.fetchPriority='low'
    image.onerror=()=>image.remove()
    image.src=row.demo?previewArt(row.img).replace('/view','/memory'):row.img
    b.append(image)
   }
   buttons.push(b)
  }
  rail.replaceChildren(...buttons)
  if(selected)rail.querySelector('[aria-current="true"]')?.focus({preventScroll:true})
 }
 function paint(page,d){
  const book=$('#albumBook'),old=book.querySelector('.albumSpread')
  const focused=old?.contains(document.activeElement)?document.activeElement.className:null
  if(old)old.replaceWith(page)
  else book.prepend(page)
  session.rev=d.rev
  const n=session.index+1,total=session.ids.length
  for(const button of all('#album [data-step]'))button.hidden=total<2
  $('#albumNumber').textContent=number(n)+' / '+number(total)
  frames()
  $('#albumStatus').textContent=`第 ${n} 篇，共 ${total} 篇，${d.title}`
  if(focused)page.querySelector('.'+focused)?.focus({preventScroll:true})
 }
 function stopTurn(){
  if(!flip)return
  const {layer,motion,shadow}=flip
  flip=null
  motion.cancel();shadow.cancel();layer.remove()
 }
 function turn(step){
  if(!valid()||session.reading||flip||session.ids.length<2)return
  const count=session.ids.length
  session.index=(session.index+step+count)%count
  const book=$('#albumBook'),d=entry()
  if(!d){refresh();return}
  const page=spread(d)
  if(coverPaused()||!book.animate){paint(page,d);return}
  const old=book.querySelector('.albumSpread'),single=phoneCover.matches,forward=step>0
  const layer=document.createElement('div')
  layer.className='albumTurn'
  layer.setAttribute('inert','');layer.setAttribute('aria-hidden','true')
  layer.innerHTML='<div class="albumShade"><div class="albumCast"></div></div><div class="albumLeaf"></div>'
  const leaf=layer.lastElementChild
  // Turn the entire photograph as a single leaf. The toolbar stays still.
  if(forward)layer.prepend(page)
  leaf.append(forward?old.cloneNode(true):page)
  book.append(layer)
  const timing={duration:single?300:420,easing:'cubic-bezier(.31,.05,.2,1)',fill:'both',direction:forward?'normal':'reverse'}
  const motion=leaf.animate([
   {transform:'translateX(0) rotateY(0deg)'},
   {transform:'translateX(-39%) rotateY(-12deg)',offset:.48},
   {transform:'translateX(-104%) rotateY(-25deg)'}
  ],timing)
  const shadow=layer.querySelector('.albumCast').animate([
   {opacity:.38,transform:'translateX(25%)'},{opacity:.26,transform:'translateX(0)'},
   {opacity:0,transform:'translateX(-50%)'}
  ],timing)
  flip={layer,motion,shadow}
  motion.onfinish=motion.oncancel=()=>{
   if(flip?.motion!==motion||!valid())return
   stopTurn()
   paint(page,d)
  }
 }
 phoneCover.addEventListener?.('change',()=>{
  flip?.motion.finish()
  if(session&&!session.reading&&valid())frames()
 })
 reducedMotion.addEventListener?.('change',()=>flip?.motion.finish())

 function read(button){
  if(!valid()||flip||session.reading)return
  const d=entry(),state=session
  if(!d){refresh();return}
  state.focus=button.className
  state.scroll=$('#albumBook .albumText').scrollTop
  // show() releases the previous panel. Only these two intentional swaps retain the bookmark.
  detail(d)
  session=state;state.reading=true
  modal.classList.add('albumDetail')
  modal.setAttribute('aria-label',d.title)
  back.querySelector('span').textContent='返回相册'
  back.parentElement.append($('#close'))
  back.focus({preventScroll:true})
 }
 function display(state){
  show(`<section id="album">
   <div class="albumName">${$('#brand svg').outerHTML}拾美<span>随心翻阅</span></div>
   <div id="albumShelf"><div id="albumBook">
    <button type="button" class="albumCorner" data-step="-1" aria-label="上一页" title="上一页" tabindex="-1">${icon('left')}</button>
    <button type="button" class="albumCorner" data-step="1" aria-label="下一页" title="下一页" tabindex="-1">${icon('right')}</button>
   </div></div>
   <div class="albumPager">
    <button type="button" id="albumPrev" data-step="-1" aria-label="上一页">${icon('left')}</button>
    <span id="albumNumber" aria-hidden="true"></span>
    <button type="button" id="albumNext" data-step="1" aria-label="下一页">${icon('right')}</button>
    <div id="albumFrames" role="group" aria-label="相邻手记"></div>
   </div>
   <span id="albumStatus" aria-live="polite" aria-atomic="true"></span>
  </section>`)
  session=state;state.reading=false
  modal.classList.add('albumView')
  modal.setAttribute('aria-label','拾美 · 随心翻阅')
  const book=$('#albumBook'),d=entry()
  book.addEventListener('load',photo,true)
  book.addEventListener('error',photo,true)
  paint(spread(d),d)
  book.querySelector('.albumText').scrollTop=state.scroll||0
  const focus=state.focus?book.querySelector('.'+state.focus):$('#close')
  focus.focus({preventScroll:true})
  let touch,ignoreClick=0
  book.addEventListener('touchstart',e=>{
   touch=e.touches.length===1&&!flip?e.touches[0]:null
   ignoreClick=touch?0:Date.now()+500
  },{passive:true})
  book.addEventListener('touchcancel',()=>{touch=null;ignoreClick=Date.now()+500})
  book.addEventListener('touchend',e=>{
   const start=touch,end=e.changedTouches[0]
   touch=null
   if(!start||e.touches.length||start.identifier!==end?.identifier)return
   const dx=end.clientX-start.clientX,dy=end.clientY-start.clientY
   if(Math.max(Math.abs(dx),Math.abs(dy))>12)ignoreClick=Date.now()+500
   if(Math.abs(dx)<=44||Math.abs(dx)<=1.7*Math.abs(dy))return
   if(e.cancelable)e.preventDefault()
   turn(dx<0?1:-1)
  },{passive:false})
  $('#album').onclick=e=>{
   if(flip||e.detail&&Date.now()<ignoreClick&&book.contains(e.target))return
   const button=e.target.closest('button')
   if(button?.dataset.step)turn(Number(button.dataset.step))
   else if(button?.hasAttribute('data-index')&&session){
    const distance=Number(button.dataset.index)-session.index
    if(distance)turn(distance)
   }else if(button?.matches('.albumPhoto,.albumRead'))read(button)
  }
 }
 function open(collection){
  if(!collection.length||modal.open)return
  const source=new Set(collection[0].demo&&account&&!hidden?demo:items)
  if(collection.some(d=>!source.has(d)||d.deleted))return
  display({ids:collection.map(d=>d.id),index:Math.floor(Math.random()*collection.length),demo:!!collection[0].demo,owner:account})
 }
 modal.addEventListener('keydown',e=>{
  if(!session||session.reading||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  e.preventDefault()
  if(!e.repeat)turn(e.key==='ArrowLeft'?-1:1)
 })
 // Capture the shared close button (including filmBack's proxy) before motion.js dismisses it.
 function returnToBook(e){
  if(!session?.reading)return
  e.preventDefault();e.stopImmediatePropagation()
  refresh()
  if(!session)return
  display(session)
  release()
 }
 $('#close').addEventListener('click',returnToBook,true)
 modal.addEventListener('cancel',returnToBook,true)
 modal.addEventListener('close',()=>{
  if(modal.open||!session)return
  const restore=session.owner===account&&!wander.hidden
  reset()
  if(restore)wander.focus({preventScroll:true})
 })
 // Only react once an actual collection is ready, not to loading-state renders.
 if(location.hash==='#album'&&!new URLSearchParams(location.search).has('code')){
  const ready=new MutationObserver(()=>{
   if(wander.hidden)return
   ready.disconnect()
   if(location.hash==='#album'&&!modal.open)wander.click()
  })
  ready.observe(wander,{attributes:true,attributeFilter:['hidden']})
  window.addEventListener('pagehide',()=>ready.disconnect(),{once:true})
 }
 return {open,refresh,reset}
})()
