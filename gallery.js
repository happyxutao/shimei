const exhibit=$('#exhibit'), reel=$('#filters')
const themes=[
 [13,'Collected Moments','把散落在日子里的微光，拾成一册。','mist',0],
 [0,'Nature','山的另一半，住在湖里。','mist',0],
 [5,'Everyday','热气升起，日子有了香味。','light',2],
 [4,'Inner Light','有些温柔，开在无人留意的角落。','iris',0],
 [6,'Light & Shadow','光落下的地方，时间显了影。','light',1],
 ['assets/fjord-wide.webp','People & Places','沿着来时的路，读一座城。','pan',0],
 [1,'Art','在明暗之间，留一笔想象。','ink',0],
 [15,'Moods','夜深了，星星替我说完余下的话。','focus',2],
 [16,'Life','一朵花，有自己的时辰。','iris',2]
]
const folio=n=>String(n).padStart(2,'0')
let currentCover, currentTheme, covers=[], lastTab
const motionOK=()=>!document.documentElement.classList.contains('quiet')&&!matchMedia('(prefers-reduced-motion:reduce)').matches
function clearExhibit(){
 exhibit.hidden=true
 reel.replaceChildren()
 $('.scenery').replaceChildren()
 $('.caption').replaceChildren()
 $('.transport span').textContent=''
 currentCover=currentTheme=lastTab=undefined
 covers=[]
}
function chooseTheme(i,clickSound=true){
 const buttons=all('#filters button')
 if(!buttons.length)return
 const index=(i+buttons.length)%buttons.length
 const next=index?buttons[index].textContent:''
 if(next===cat)return
 if(clickSound)reelTick()
 cat=next
 render()
}
function stepTheme(delta){chooseTheme(all('#filters button').indexOf($('#filters .active'))+delta)}
$('#backTheme').onclick=()=>stepTheme(-1)
$('#nextTheme').onclick=()=>stepTheme(1)
reel.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 if(e.key==='Home'||e.key==='End')chooseTheme(e.key==='Home'?0:-1)
 else stepTheme(e.key==='ArrowRight'?1:-1)
 $('#filters .active')?.focus({preventScroll:true})
}

// Stack adjacent leaves behind a single open page. Fractional positions follow the pointer.
function foldReel(position){
 const cards=Array.from(reel.children),n=cards.length
 cards.forEach((card,i)=>{
  let delta=i-position
  if(delta>n/2)delta-=n
  if(delta< -n/2)delta+=n
  const distance=Math.abs(delta),side=Math.sign(delta)
  const fold=Math.min(1,distance)
  const depth=Math.max(0,distance-1)
  const offset=side*(63*fold+20*Math.min(depth,3))
  const turn=-side*(54*fold+Math.min(depth,3)*4)
  const scale=1-.10*fold-.065*Math.min(depth,3)
  card.style.transform='translateX('+offset+'%) perspective(850px) rotateY('+turn+'deg) scale('+scale+')'
  card.style.zIndex=String(100-Math.round(distance*10))
  card.style.opacity=String(Math.max(0,Math.min(1,3.65-distance)))
  card.style.pointerEvents=distance>3.45?'none':''
  card.style.setProperty('--shade',String(.19*fold+.11*Math.min(3,depth)))
  card.style.setProperty('--label',String(Math.max(0,1-1.7*distance)))
  card.tabIndex=card.classList.contains('active')?0:-1
 })
}

// One contact combines a short noisy attack, metal ring and weaker return click.
function gearTooth(ctx){
 const rate=ctx.sampleRate
 const buffer=ctx.createBuffer(1,Math.ceil(.070*rate),rate)
 const samples=buffer.getChannelData(0)
 let prev=0
 for(let i=0;i<samples.length;i++){
  const t=i/rate,noise=Math.random()*2-1
  const hit=(noise-prev)*.21*Math.exp(-t*640)
  prev=noise
  const ring=.16*Math.sin(2*Math.PI*1730*t)*Math.exp(-t*235)+.09*Math.sin(2*Math.PI*3270*t)*Math.exp(-t*375)
  const body=.13*Math.sin(2*Math.PI*386*t)*Math.exp(-t*105)
  const u=t-.009
  const returnHit=u<0?0:(.08*noise+.07*Math.sin(2*Math.PI*990*u))*Math.exp(-u*380)
  samples[i]=(hit+ring+body+returnHit)*Math.min(1,t*6000)
 }
 return buffer
}

const reelTick=(()=>{
 const Context=window.AudioContext||window.webkitAudioContext
 const button=$('#reelSound')
 if(!Context)return ()=>{}
 const pending=new Set()
 let audio,tooth,hinted=false,enabled=true,last=-Infinity
 try{enabled=localStorage.getItem('shimei-reel-sound')!=='off'}catch{}
 function sync(){
  button.hidden=false
  button.setAttribute('aria-pressed',String(enabled))
  button.title=enabled?'关闭齿轮音效':'开启齿轮音效'
 }
 function tick(single=false){
  const now=performance.now()
  if(!enabled||document.hidden||now-last<22)return
  try{
   if(!audio&&navigator.userActivation&&!navigator.userActivation.hasBeenActive){
    if(!hinted){
     hinted=true
     notice('点击一张分类卡片，即可听到滑动音效')
    }
    return
   }
   audio??=new Context()
   if(audio.state!=='running'){
    // Avoid queuing wheel sounds until the first user gesture.
    if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return
    audio.resume().catch(()=>{})
   }
   if(audio.state==='closed')return
   const elapsed=now-last
   last=now
   tooth??=gearTooth(audio)
   const spacing=single ? .024 : Math.max(.026,Math.min(.059,elapsed/4400))
   const count=single?Math.min(4,single):4
   for(let i=0;i<count;i++){
    const node=audio.createBufferSource(),gain=audio.createGain()
    node.buffer=tooth
    node.playbackRate.value=.94+.09*Math.random()+.025*(i%2)
    gain.gain.value=(i===count-1 ? .46 : .31)*(1-.09*(i%2))
    node.connect(gain)
    gain.connect(audio.destination)
    pending.add(node)
    node.onended=()=>pending.delete(node)
    node.start(audio.currentTime+i*spacing)
   }
  }catch{}
 }
 button.onclick=()=>{
  enabled=!enabled
  try{localStorage.setItem('shimei-reel-sound',enabled?'on':'off')}catch{}
  sync()
  if(enabled)tick()
  else for(const node of pending)node.stop()
 }
 sync()
 return tick
})()

;(()=>{
 let drag=null,ignoreClick=false,sum=0,lastWheel=-Infinity,lastStep=-Infinity
 const activeIndex=()=>Array.from(reel.children).indexOf(reel.querySelector('.active'))
 const bounded=i=>Math.max(0,Math.min(reel.children.length-1,i))
 reel.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||drag||!e.cancelable)return
  const i=activeIndex()
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
  if(i<0||!delta)return
  const now=performance.now(),dir=Math.sign(delta)
  if(now-lastWheel>150||Math.sign(sum)!==dir)sum=0
  lastWheel=now
  // Let the page scroll normally when moving beyond either end.
  if(bounded(i+dir)===i){sum=0;return}
  e.preventDefault()
  if(now-lastStep<125)return
  sum+=delta*(e.deltaMode===1?16:e.deltaMode===2?reel.clientWidth:1)
  if(Math.abs(sum)<32)return
  sum=0
  lastStep=now
  chooseTheme(i+dir)
 },{passive:false})

 reel.addEventListener('dragstart',e=>e.preventDefault())
 reel.addEventListener('pointerdown',e=>{
  if(e.isPrimary===false||e.button!==0||drag)return
  ignoreClick=false
  const index=activeIndex()
  if(index<0||reel.children.length<2)return
  const stride=reel.children[index].offsetWidth*.74
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,tooth:0,index,next:index,stride:Math.max(1,stride)}
 })
 reel.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(e.pointerType==='mouse'&&!(e.buttons&1)){finish(e,true);return}
  const dx=drag.x-e.clientX
  if(!drag.moved){
   if(Math.abs(dx)<6)return
   if(e.pointerType!=='mouse'&&Math.abs(e.clientY-drag.y)>Math.abs(dx)){drag=null;return}
   drag.moved=true
   reel.setPointerCapture(e.pointerId)
   reel.classList.add('dragging')
  }
  const n=reel.children.length
  const travel=Math.max(1-n,Math.min(n-1,dx/drag.stride))
  const position=(drag.index+travel+n)%n
  foldReel(position)
  drag.next=Math.round(position)%n
  const tooth=Math.round(travel*4)
  if(tooth!==drag.tooth){
   reelTick(Math.abs(tooth-drag.tooth))
   drag.tooth=tooth
  }
 })
 function finish(e,cancel=false){
  if(!drag||drag.id!==e.pointerId)return
  const d=drag
  drag=null
  if(!d.moved)return
  ignoreClick=true
  setTimeout(()=>{ignoreClick=false},350)
  reel.classList.remove('dragging')
  if(reel.hasPointerCapture(d.id))reel.releasePointerCapture(d.id)
  if(cancel||d.next===d.index){
   foldReel(activeIndex())
  }else chooseTheme(d.next,false)
 }
 reel.addEventListener('pointerup',e=>finish(e))
 reel.addEventListener('pointercancel',e=>finish(e,true))
 reel.addEventListener('lostpointercapture',e=>finish(e,true))
 reel.addEventListener('pointerleave',e=>{if(!drag?.moved)finish(e,true)})
 reel.addEventListener('click',e=>{
  if(ignoreClick&&e.detail){
   ignoreClick=false
   e.preventDefault()
   e.stopImmediatePropagation()
  }
 },true)
})()

let touch
exhibit.addEventListener('touchstart',e=>{
 touch=e.touches.length===1&&!e.target.closest('button,#filters')?e.touches[0]:null
},{passive:true})
exhibit.addEventListener('touchend',e=>{
 if(!touch)return
 const dx=e.changedTouches[0].clientX-touch.clientX
 if(Math.abs(dx)>55&&Math.abs(dx)>1.6*Math.abs(e.changedTouches[0].clientY-touch.clientY))stepTheme(dx<0?1:-1)
 touch=null
})
// Keep the filmstrip in place during background sync and while typing a query.
function drawExhibit(atlas,data){
 if(atlas)return
 const list=['',...categories()]
 if(!list.includes(cat))cat=''
 const index=list.indexOf(cat)
 // Visitors have only the themes in the current public feed, not a fixed index.
 const tiles=list.map(c=>!c?0:names.includes(c)?names.indexOf(c)+1:-1)
 const images=list.map((c,i)=>{
  const source=themes[tiles[i]]?.[0]??data.find(d=>d.cat===c&&d.img)?.img??(c.includes('食')?5:10)
  return typeof source==='number'?previewArt(asset(source)):source
 })
 const rebuild=list.length!==covers.length||list.some((c,i)=>covers[i]?.name!==c||covers[i]?.img!==images[i])
 if(rebuild){
  covers=list.map((name,i)=>({name,img:images[i]}))
  reel.innerHTML=list.map((c,i)=>{
   const preview=tiles[i]>=0?'<i class="foldArt tile'+tiles[i]+'" aria-hidden="true"></i>':'<img loading="lazy" decoding="async" alt="" src="'+esc(images[i])+'">'
   return '<button title="'+esc(c||'全部')+'">'+preview+'<span>'+esc(c||'全部')+'</span></button>'
  }).join('')
  all('#filters button').forEach((b,i)=>b.onclick=()=>chooseTheme(i))
 }
 const changed=currentTheme!==cat||lastTab!==tab
 if(!rebuild&&!changed&&currentCover===images[index])return
 const transition=changed&&currentTheme!==undefined&&motionOK()
 const theme=themes[tiles[index]]||[null,'Collection','把散落在日子里的微光，拾成一册。',cat.includes('食')?'light':'pan',cat.includes('食')?2:0]
 const [,english,verse,fx,sound]=theme
 const track=all('#filters button')
 track.forEach((b,i)=>{
  b.classList.toggle('active',index===i)
  b.setAttribute('aria-pressed',String(index===i))
 })
 foldReel(index)
 if(reel.contains(document.activeElement))track[index].focus({preventScroll:true})
 const stage=$('.scenery')
 stage.querySelector('.veil')?.remove()
 const old=stage.lastElementChild
 const shot=new Image()
 shot.alt=''
 shot.decoding='async'
 shot.fetchPriority=transition?'auto':'low'
 shot.src=images[index]
 stage.replaceChildren(...(transition&&old?[old]:[]),shot)
 exhibit.dataset.fx=fx
 exhibit.dataset.sound=sound
 const title=cat||['日常拾遗','','心之所藏','光影放映室'][tab]
 $('.caption').innerHTML='<small>'+folio(index+1)+' <i></i> '+(cat?english:['Collected Moments','','Favourites','Cinema'][tab])+'</small><h3>'+esc(title)+'</h3><p>'+(!cat&&tab===3?'让那些片刻，再流动一次。':!cat&&tab===2?'念念不忘的，留在这里。':verse)+'</p>'
 $('.transport span').textContent=folio(index+1)+' / '+folio(list.length)
 if(transition){
  old?.getAnimations().forEach(a=>a.cancel())
  const masks={iris:'circle(0% at 62% 50%)',ink:'ellipse(1% 3% at 25% 60%)',pan:'inset(0 0 0 100%)'}
  const start={opacity:0,transform:'scale(1.09)'}
  const end={opacity:1,transform:'none'}
  if(masks[fx]){
   start.clipPath=masks[fx]
   end.clipPath={iris:'circle(130% at 62% 50%)',ink:'ellipse(120% 150% at 25% 60%)',pan:'inset(0 0 0 0)'}[fx]
   start.opacity=.68
  }else{
   start.filter=fx==='light'?'brightness(2.6)':fx==='focus'?'blur(14px)':'blur(5px)'
   end.filter='none'
  }
  const ease='cubic-bezier(.22,.65,.24,1)'
  if(['light','mist','ink'].includes(fx)){
   const veil=document.createElement('i')
   veil.className='veil'
   stage.append(veil)
   veil.animate([{opacity:0,transform:'translateX(-55%)'},{opacity:.75,offset:.4},{opacity:0,transform:'translateX(60%)'}],{duration:1070,easing:'ease-in-out'}).onfinish=()=>veil.remove()
  }
  const cut=shot.animate([start,end],{duration:870,easing:ease})
  cut.onfinish=()=>old?.remove()
  all('.caption>*').forEach((el,i)=>{
   el.getAnimations().forEach(a=>a.cancel())
   el.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:600,delay:100+i*90,fill:'backwards',easing:ease})
  })
 }
 currentCover=images[index]
 currentTheme=cat
 lastTab=tab
}
// Pair consecutive stills without reordering the journal around films.
function arrangeStories(){
 const entries=Array.from(cards.children)
 let pair=0
 for(let i=0;i<entries.length;i++){
  const story=entries[i]
  if(story.classList.contains('cinema'))continue
  if(!i||!entries[i+1]?.classList.contains('story')||i%6===0){
   story.classList.add('leadStory')
  }else{
   story.classList.add(pair%2?'wide':'tall')
   entries[++i].classList.add(pair++%2?'tall':'wide')
  }
 }
}
