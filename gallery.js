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
function chooseTheme(i){
 const buttons=all('#filters button')
 if(!buttons.length)return
 const index=(i+buttons.length)%buttons.length
 const next=index?buttons[index].textContent:''
 if(next===cat)return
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
