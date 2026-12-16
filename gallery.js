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

// The short, locally synthesized detent is independent of the ambient sound.
const reelTick=(()=>{
 const Context=window.AudioContext||window.webkitAudioContext
 const button=$('#reelSound')
 if(!Context)return ()=>{}
 let audio,hinted=false,enabled=true,last=-Infinity
 try{enabled=localStorage.getItem('shimei-reel-sound')!=='off'}catch{}
 function sync(){
  button.hidden=false
  button.setAttribute('aria-pressed',String(enabled))
  button.title=enabled?'关闭滑动音效':'开启滑动音效'
 }
 function tick(){
  const now=performance.now()
  if(!enabled||document.hidden||now-last<48)return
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
   last=now
   const t=audio.currentTime
   const tone=audio.createOscillator(),gain=audio.createGain()
   tone.type='sine'
   tone.frequency.setValueAtTime(920,t)
   tone.frequency.exponentialRampToValueAtTime(430,t+.05)
   gain.gain.setValueAtTime(0,t)
   gain.gain.linearRampToValueAtTime(.085,t+.003)
   gain.gain.exponentialRampToValueAtTime(.0001,t+.085)
   tone.connect(gain)
   gain.connect(audio.destination)
   tone.start(t)
   tone.stop(t+.09)
  }catch{}
 }
 button.onclick=()=>{
  enabled=!enabled
  try{localStorage.setItem('shimei-reel-sound',enabled?'on':'off')}catch{}
  sync()
  if(enabled)tick()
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
  if(e.pointerType!=='mouse'||e.button!==0||drag)return
  ignoreClick=false
  const index=activeIndex()
  if(index<0||reel.children.length<2)return
  const stride=reel.children[1].offsetLeft-reel.children[0].offsetLeft
  drag={id:e.pointerId,x:e.clientX,left:reel.scrollLeft,index,next:index,stride:Math.max(1,stride)}
 })
 reel.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!(e.buttons&1)){finish(e,true);return}
  const dx=drag.x-e.clientX
  if(!drag.moved){
   if(Math.abs(dx)<6)return
   drag.moved=true
   reel.setPointerCapture(e.pointerId)
   reel.classList.add('dragging')
  }
  reel.scrollLeft=drag.left+dx
  const steps=Math.floor(Math.abs(dx)/drag.stride+.65)
  const next=bounded(drag.index+Math.sign(dx)*steps)
  if(next!==drag.next){
   drag.next=next
   reelTick()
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
   reel.scrollTo({left:d.left,behavior:motionOK()?'smooth':'instant'})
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
 if(!list.includes(cat))list.push(cat)
 const index=list.indexOf(cat)
 const images=list.map((c,i)=>{
  const source=themes[i]?.[0]??data.find(d=>d.cat===c&&d.img)?.img??(c.includes('食')?5:10)
  return typeof source==='number'?asset(source):source
 })
 const rebuild=list.length!==covers.length||list.some((c,i)=>covers[i]?.name!==c||covers[i]?.img!==images[i])
 if(rebuild){
  covers=list.map((name,i)=>({name,img:images[i]}))
  reel.innerHTML=list.map((c,i)=>'<button title="'+esc(c||'全部')+'"><img alt="" src="'+esc(images[i])+'"><span>'+esc(c||'全部')+'</span></button>').join('')
  all('#filters button').forEach((b,i)=>b.onclick=()=>chooseTheme(i))
 }
 const changed=currentTheme!==cat||lastTab!==tab
 if(!rebuild&&!changed&&currentCover===images[index])return
 const transition=changed&&currentTheme!==undefined&&motionOK()
 const theme=themes[index]||[null,'Personal Collection','属于我的一页。',cat.includes('食')?'light':'pan',cat.includes('食')?2:0]
 const [,english,verse,fx,sound]=theme
 const track=all('#filters button')
 track.forEach((b,i)=>{
  b.classList.toggle('active',index===i)
  b.setAttribute('aria-pressed',String(index===i))
 })
 const target=track[index]
 reel.scrollTo({left:target.offsetLeft-(reel.clientWidth-target.offsetWidth)/2,behavior:transition?'smooth':'instant'})
 const stage=$('.scenery')
 stage.querySelector('.veil')?.remove()
 const old=stage.lastElementChild
 const shot=new Image()
 shot.alt=''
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
