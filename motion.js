// Motion is a progressive enhancement. No photos, fonts or account data are fetched here.
;(() => {
  const hero = document.querySelector('#hero')
  const toggle = document.querySelector('#motionToggle')
  const ring = document.querySelector('#elapsed')
  const canvas = document.querySelector('#weather')
  const ctx = canvas.getContext('2d')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const ease = 'cubic-bezier(.2,.76,.18,1)'
  const period = 18
  let muted = localStorage.getItem('shimei-quiet') === '1'
  let visible = true, frameId = 0, last = 0, elapsed = 0
  let width = 0, height = 0, haze
  const enabled = () => !reduce.matches && !muted
  const canRun = () => enabled() && visible && !document.hidden && !hero.hidden &&
    !modal.open && !quickText.matches(':focus') && !quickText.value.trim()

  function animate(el, frames, duration, delay = 0) {
    if (!el?.animate || !enabled()) return
    return el.animate(frames, {duration, delay, easing:ease, fill:'backwards'})
  }

  // Bake a soft, irregular mist once. Only the positions of two thin banks change.
  function makeHaze() {
    const tile = document.createElement('canvas')
    const w = tile.width = 400, h = tile.height = 90
    const c = tile.getContext('2d')
    const bitmap = c.createImageData(w,h)
    const fade = t => t*t*(3-2*t)
    const grid = Float32Array.from({length: 256*64}, () => Math.random())
    function noise(x,y) {
      const i = Math.floor(x) + Math.floor(y)*256
      const u = fade(x%1), v = fade(y%1)
      return (grid[i]*(1-u)+grid[i+1]*u)*(1-v) + (grid[i+256]*(1-u)+grid[i+257]*u)*v
    }
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
      const x=i/w, y=j/h
      const n = .48*noise(x*9,y*4)+.3*noise(x*19,y*9)+.16*noise(x*46,y*18)+.06*noise(x*105,y*45)
      const edge = Math.sin(Math.PI*x)*Math.sin(Math.PI*y)**2
      const a = Math.max(0,n-.31)*edge
      bitmap.data.set([227,244,249,Math.min(255,450*a)],(j*w+i)*4)
    }
    c.putImageData(bitmap,0,0)
    return tile
  }
  function resize() {
    width=hero.clientWidth
    height=hero.clientHeight
    const ratio=Math.min(devicePixelRatio||1, 1400/Math.max(width,1), 1.8)
    if (!width || !height || !ctx) return
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    ctx.setTransform(ratio,0,0,ratio,0,0)
  }

  // Reflect the camera crop used by object-fit:cover, including the phone focal point.
  function camera(aspect) {
    const w=Math.max(width,height*aspect), h=w/aspect
    const focus=width<=770 ? (slide===1 ? .32 : .64) : width<=920 ? .53 : .5
    return {w,h,x:(width-w)*focus,y:(height-h)/2}
  }
  function mist(t, mountain) {
    if (!haze) haze=makeHaze()
    const phase=t/period
    const y=mountain ? .54:.37
    ctx.globalAlpha=mountain ? .72:.65
    ctx.drawImage(haze,width*(-.16+phase*.36),height*(y-.125+.02*Math.sin(.46*t)),width*.91,height*.25)
    ctx.globalAlpha=.44
    ctx.drawImage(haze,width*(.08+phase*.48),height*(y+.016+.024*Math.cos(t*.36)),width*.62,height*.155)
    ctx.globalAlpha=1
  }

  // The original shoreline in the 1000 x 648 sunset photograph. Keep the
  // sky, horizon and exposed sand fixed as the shallow sheet of water advances.
  const shore=[502,497,492,486,479,472,466,461,448,446,445,443,440,435,433,426,421,417,407,405,388]
  let surf
  function prepareSurf(photo){
    const sheet=document.createElement('canvas')
    sheet.width=1000
    sheet.height=300
    const c=sheet.getContext('2d')
    if(!c)return
    c.drawImage(photo,0,-280,1000,648)
    // Feather the seaward edge of the wet sand so that its reflections
    // reappear progressively as the water drains back.
    c.globalCompositeOperation='destination-out'
    for(let x=0;x<1000;x+=4){
      const i=Math.floor(x/50),f=x/50-i
      const y=shore[i]*(1-f)+shore[i+1]*f-280
      const mask=c.createLinearGradient(0,y+4,0,y+24)
      mask.addColorStop(0,'#fff0')
      mask.addColorStop(1,'#fff')
      c.fillStyle=mask
      c.fillRect(x,0,4,300)
    }
    const frame=document.createElement('canvas')
    frame.width=1000
    frame.height=300
    const layer=frame.getContext('2d')
    if(layer)surf={photo,src:photo.currentSrc,sheet,frame,layer}
  }
  function tide(t){
    const photo=document.getElementById('vista')
    if(!photo.complete||!photo.naturalWidth)return
    if(surf?.photo!==photo||surf.src!==photo.currentSrc)prepareSurf(photo)
    if(!surf)return
    const {sheet,frame,layer}=surf
    const {x,y,w,h}=camera(1000/648)
    const start=Math.max(0,Math.floor(-x/w*250)*4)
    const end=Math.min(1000,Math.ceil((width-x)/w*250)*4)
    layer.clearRect(0,0,1000,300)
    const swell=t*.84+.46*Math.sin(t*.57)
    for(let j=start;j<end;j+=4){
      const phase=swell+j*.0026-1.25+.13*Math.sin(j*.022+t*.7)
      const run=.5+.5*Math.sin(phase)
      const reach=(45+5*Math.sin(j*.031+t)+3*Math.sin(j*.059-t*.7))*run
      const push=reach*Math.min(1,(1000-j)/180)
      const breaker=5*Math.sin(phase+1.2)+2*Math.sin(.025*j+2.7*t)
      // Deeper breakers arrive ahead of the thin wash at the shoreline.
      layer.drawImage(sheet,j,0,4,65,j,0,4,65+breaker)
      layer.drawImage(sheet,j,64,4,188,j,64+breaker,4,188+push-breaker)
    }
    ctx.drawImage(frame,x,y+h*280/648,w,h*300/648)
  }

  // Small wave crests brighten as they turn through the cone of reflected light.
  function reflections(t, sea) {
    const lens=camera(sea?1000/648:2.5)
    const sun=lens.x+lens.w*(sea ? .483:.534)
    const horizon=lens.y+lens.h*(sea ? .409:.612)
    const depth=lens.h*(sea ? .25:.20)
    const span=lens.w*(sea ? .093:.078)
    if(sea){
      const y=lens.y+.38*lens.h
      const r=span*(1+.12*Math.sin(t*1.3))
      const glow=ctx.createRadialGradient(sun,y,0,sun,y,r)
      glow.addColorStop(0,'#fff5d6ba')
      glow.addColorStop(.16,'#ffd49055')
      glow.addColorStop(1,'#ffa36500')
      ctx.fillStyle=glow
      ctx.globalAlpha=.83+.17*Math.sin(t*1.8)
      ctx.fillRect(sun-r,y-r,2*r,2*r)
    }
    ctx.fillStyle=sea?'#ffedbd':'#defaff'
    for(let i=1;i<=154;i++) {
      const d=(i*.61803399)%1
      const a=Math.sin(i*57.7+t*(1.6+1.2*d))
      const b=Math.sin(i*13.1+.65*t)
      const line=((i*.40513)%1-.5)*2
      const x=sun+span*(.24+.76*d)*(line+.08*b)
      const y=horizon+depth*(d+.012*a)
      ctx.globalAlpha=Math.max(0,a*.68+.32)*(.85-.52*Math.abs(line))*(sea ? .84:.62)
      if(ctx.globalAlpha<.04)continue
      const size=(1+Math.max(0,b)*12)*(.36+d)
      ctx.fillRect(x-size*.5,y,size,(sea ? .86 : .42)+d*.75)
    }
    ctx.globalAlpha=1
  }

  // A flock alternates between gliding and flapping, at slightly different speeds.
  const flock=[[0,0,1.02],[-30,-13,.78],[-53,8,.9],[-82,1,.65],[-101,-18,.55]]
  const returning=[[0,0,1.1],[34,-16,.82],[60,-31,.7],[49,12,.9],[90,22,.68],[126,32,.57],[145,19,.5]]
  function flight(t,mountain=false) {
    const k=Math.min(1.25,Math.max(.64,width/1250))
    const progress=t/period
    const mobile=width<=770
    const x=mountain ? width*((mobile ? .76 : .72)-progress*(mobile ? .27 : .42)) :
      width*((mobile ? .78:.41)+progress*(mobile ? .37:.64))
    const y=mountain ? height*(.35-.042*Math.sin(progress*5)-progress*.044) :
      height*((mobile ? .3:.31)-(mobile ? .08:.13)*progress+.028*Math.sin(6*progress))
    ctx.fillStyle=mountain?'#342f30':'#142f38'
    const group=mountain ? returning : flock
    group.forEach(([dx,dy,s],i)=>{
      const phase=t+i*.84
      const flap=Math.max(0,Math.sin(phase*1.75))**2
      const lift=3.6+flap*6.6*Math.sin(phase*10.1)
      ctx.save()
      ctx.translate(x+dx*k+4*Math.sin(phase),y+dy*k+3.5*Math.sin(phase*1.5))
      if(mountain)ctx.rotate(.16*Math.sin(phase*.8)+.12)
      ctx.scale(k*s,k*s)
      ctx.rotate(-.1+Math.sin(phase)*.16)
      ctx.globalAlpha=(.85-.06*i)*Math.min(1,t*3+.25,(period-t)*1.5)
      ctx.beginPath()
      ctx.moveTo(-11,-lift)
      ctx.quadraticCurveTo(-5,-lift-1.4,0,-.7)
      ctx.quadraticCurveTo(5,-lift-2,11,-lift+.45)
      ctx.quadraticCurveTo(4,-lift+.45,.6,1.9)
      ctx.lineTo(-.7,1.9)
      ctx.quadraticCurveTo(-5,-lift+.5,-11,-lift)
      ctx.fill()
      ctx.restore()
    })
  }

  function draw() {
    ring.style.strokeDashoffset=String(100-100*elapsed/period)
    if(!ctx||!width||!height)return
    ctx.clearRect(0,0,width,height)
    if(slide===1)tide(elapsed)
    else mist(elapsed,slide===2)
    if(slide!==2)reflections(elapsed,slide===1)
    if(slide!==1)flight(elapsed,slide===2)
  }
  function tick(now) {
    frameId=0
    if(!canRun()){last=0;return}
    if(!last)last=now
    if(now-last>=1000/30-1){
      elapsed+=Math.min((now-last)/1000,.1)
      last=now
      if(elapsed>=period)scene(slide+1)
      else draw()
    }
    if(!frameId)frameId=requestAnimationFrame(tick)
  }
  function watch() {
    const play=canRun()
    if(play && !frameId) {
      if(!width||!height)resize()
      last=0
      frameId=requestAnimationFrame(tick)
    } else if(!play){
      cancelAnimationFrame(frameId)
      frameId=0
      last=0
    }
  }
  function setMode() {
    toggle.hidden=reduce.matches
    toggle.ariaLabel=toggle.title=muted?'播放动态封面':'暂停动态封面'
    toggle.dataset.paused=String(muted)
    document.documentElement.classList.toggle('quiet',!enabled())
    if(!enabled()){
      if(reduce.matches)ctx?.clearRect(0,0,width,height)
      document.querySelectorAll('.outgoing').forEach(el=>el.remove())
    }
    watch()
  }
  toggle.onclick=()=>{
    muted=!muted
    localStorage.setItem('shimei-quiet',muted?'1':'0')
    setMode()
  }
  if(reduce.addEventListener)reduce.addEventListener('change',setMode)
  else reduce.addListener(setMode)
  document.addEventListener('visibilitychange',watch)
  for(const evt of ['focus','blur','input'])quickText.addEventListener(evt,watch)
  const watcher = new MutationObserver(watch)
  watcher.observe(modal,{attributes:true,attributeFilter:['open']})
  watcher.observe(hero,{attributes:true,attributeFilter:['hidden']})
  if(window.IntersectionObserver){
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.intersectionRatio>=.18
      watch()
    },{threshold:[0,.18]})
    observer.observe(hero)
  }
  if(window.ResizeObserver)new ResizeObserver(resize).observe(hero)
  else addEventListener('resize',resize)

  let touch
  hero.addEventListener('touchstart',e=>{
    touch=null
    if(e.touches.length!==1||e.target.closest('button,form'))return
    const p=e.touches[0]
    touch={x:p.clientX,y:p.clientY}
  },{passive:true})
  hero.addEventListener('touchend',e=>{
    if(!touch||e.touches.length)return
    const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y
    touch=null
    if(Math.abs(dx)>55 && Math.abs(dx)>1.7*Math.abs(dy))scene(slide+(dx<0?1:-1))
  },{passive:true})
  hero.addEventListener('touchcancel',()=>{touch=null},{passive:true})

  function beforeScene() {
    hero.querySelectorAll('.outgoing').forEach(el=>el.remove())
    const previous=document.getElementById('vista')
    if(!enabled() || !previous.complete || !previous.naturalWidth || !previous.animate)return
    // Keep the decoded photo in place while loadScene fills the next layer.
    const next=new Image()
    previous.removeAttribute('id')
    previous.className='outgoing'
    previous.alt=''
    next.id='vista'
    previous.before(next)
    // Preserve the last animated waterline while the old picture dissolves.
    if(slide===1 && surf && width && height){
      const wash=surf.frame
      wash.className='outgoing'
      const lens=camera(1000/648)
      Object.assign(wash.style,{left:lens.x+'px',top:(lens.y+lens.h*280/648)+'px',
        width:lens.w+'px',height:lens.h*300/648+'px',objectFit:'fill'})
      previous.after(wash)
      const outgoing=animate(wash,[{opacity:1},{opacity:0}],900)
      outgoing.oncancel=outgoing.onfinish=()=>wash.remove()
      surf=null
    }
    const fade=animate(previous,[{opacity:1},{opacity:0}],1050)
    fade.oncancel=fade.onfinish=()=>previous.remove()
  }
  function verse(direction) {
    if(!enabled())return
    const title=hero.querySelector('h1')
    const lines=title.textContent.split('\n')
    title.replaceChildren()
    for(const [i,text] of lines.entries()){
      const line=document.createElement('span')
      line.textContent=text
      if(i)title.append('\n')
      title.append(line)
      animate(line,[
        {opacity:0,transform:'translateY('+(direction*22)+'px)',clipPath:'inset(0 0 85% 0)'},
        {opacity:1,transform:'translateY(0)',clipPath:'inset(0 0 0% 0)'}
      ],800,85+i*96)
    }
    animate(hero.querySelector('#verse p'),[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],680,235)
    animate(document.querySelector('#counter'),[{opacity:.2,transform:'translateX(6px)'},{opacity:1,transform:'none'}],500)
  }
  function afterScene(direction) {
    elapsed=0
    ctx?.clearRect(0,0,width,height)
    ring.style.strokeDashoffset='100'
    if(enabled()){
      verse(direction)
      animate(canvas,[{opacity:0},{opacity:1}],940)
    }
    watch()
  }

  // A cloud refresh replaces the nodes even when the records have not changed.
  // Observe each unseen entry once per view, independently of its sort position.
  const seen=new Set()
  const revealObserver=window.IntersectionObserver && new IntersectionObserver(entries=>{
    let order=0
    for(const {target,isIntersecting} of entries){
      if(!target.isConnected||!isIntersecting)continue
      revealObserver.unobserve(target)
      if(seen.has(target.dataset.id))continue
      seen.add(target.dataset.id)
      animate(target,[{opacity:.12,transform:'translateY(22px)'},{opacity:1,transform:'none'}],570,Math.min(order++,3)*62)
    }
  },{rootMargin:'0px 0px 24px 0px'})
  function revealCards(reset) {
    if(!revealObserver)return
    revealObserver.disconnect()
    if(reset)seen.clear()
    for(const el of cards.querySelectorAll('[data-id]')){
      if(!seen.has(el.dataset.id))revealObserver.observe(el)
    }
  }
  function favorite(id) {
    const button=cards.querySelector('[data-id="'+CSS.escape(id)+'"] .heart')
    animate(button?.querySelector('svg'),[
      {transform:'scale(.72)'},{transform:'scale(1.3)',offset:.42},{transform:'scale(1)'}
    ],450)
  }
  let panel
  function openPanel(swapping) {
    panel?.cancel()
    if(swapping){
      animate(document.getElementById('content'),[{opacity:.3,transform:'translateY(9px)'},{opacity:1,transform:'none'}],260)
    }else{
      panel=animate(modal,[{opacity:.1,transform:'translateY(14px) scale(.98)'},{opacity:1,transform:'none'}],300)
    }
  }
  function openFrom(source) {
    if(!enabled()||!source?.isConnected)return
    panel?.cancel()
    const to=modal.getBoundingClientRect(),from=source.getBoundingClientRect()
    const dx=from.left+from.width/2-to.left-to.width/2
    const dy=from.top+from.height/2-to.top-to.height/2
    const scale=Math.min(.96,Math.max(.52,from.width/to.width))
    const crop=Math.max(0,(to.height-from.height/scale)/2)
    panel=animate(modal,[
      {opacity:.45,transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',clipPath:'inset('+crop+'px 0 round 24px)'},
      {opacity:1,transform:'translate(0,0) scale(1)',clipPath:'inset(0px 0 round 24px)'}
    ],420)
    animate(modal.querySelector('.pad'),[{opacity:0},{opacity:1}],240,105)
  }
  modal.addEventListener('close',()=>{if(!modal.open)panel?.cancel()})
  window.journalMotion={beforeScene,afterScene,revealCards,favorite,openFrom,openPanel}
  resize()
  setMode()
  verse(1)
  animate(document.querySelector('.eyebrow'),[{opacity:0,transform:'translateX(-12px)'},{opacity:1,transform:'none'}],700)
  animate(document.querySelector('#quick'),[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],600,230)
})()
