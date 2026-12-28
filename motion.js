// Progressive cover motion; the optional local 3D layer never handles journal data.
;(() => {
  const hero = document.querySelector('#hero')
  const toggle = document.querySelector('#motionToggle')
  const ring = document.querySelector('#elapsed')
  const canvas = document.querySelector('#weather')
  const ctx = canvas.getContext('2d')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const ease = 'cubic-bezier(.2,.76,.18,1)'
  const period = 18
  let muted = false
  try{muted = localStorage.getItem('shimei-quiet') === '1'}catch{}
  let visible = true, onPage = true, frameId = 0, last = 0, elapsed = 0
  let width = 0, height = 0, haze
  const enabled = () => !reduce.matches && !muted
  const canRun = () => enabled() && onPage && visible && !document.hidden && !hero.hidden &&
    !modal.open && !quickText.matches(':focus') && !quickText.value.trim()

  // Reserve the portrait in CSS. Neither loading nor a lost GPU context affects
  // the button or the editor. Share the cover clock instead of running a second RAF.
  const companion = (()=>{
    if(!window.WebGL2RenderingContext || !window.IntersectionObserver ||
       navigator.connection?.saveData || location.protocol==='file:')return
    const button=document.querySelector('#xiaoshi')
    const portrait=button.querySelector('canvas')
    let idle=false, inView=false, started=false, disposed=false
    let model, moving=false, resizeDue=true, rest=0
    const present=()=>inView && !button.hidden && !disposed
    function dispose(){
      disposed=true
      observer.disconnect()
      button.classList.remove('ready')
      model?.dispose()
      model=null
    }
    async function load(){
      if(started || !idle || !present() || !canRun())return
      started=true
      try{
        const {createTraveler}=await import('./xiaoshi.bundle.js?v=92')
        if(disposed)return
        model=await createTraveler(portrait)
        if(disposed){dispose();return}
        model.play(button.classList.contains('saved') && canRun() ? 'Write journal' : 'Look around')
        moving=true
      }catch{dispose()}
    }
    const observer=new IntersectionObserver(entries=>{
      inView=entries[entries.length-1].intersectionRatio>=.15
      if(inView)load()
    },{threshold:[0,.15]})
    observer.observe(button)
    portrait.addEventListener('webglcontextlost',dispose,{once:true})
    addEventListener('pagehide',e=>{if(!e.persisted)dispose()})
    addEventListener('load',()=>{
      const begin=()=>{idle=true;load()}
      if(window.requestIdleCallback)requestIdleCallback(begin,{timeout:1200})
      else setTimeout(begin,120)
    },{once:true})
    return {
      load,
      resize(){resizeDue=true},
      saved(){
        if(!model || !present() || !canRun())return
        model.play('Write journal')
        moving=true
      },
      draw(delta){
        if(!model || !present())return
        try{
          // Six seconds of movement per minute of active, visible cover time.
          if(!moving && !resizeDue){
            rest+=Math.min(delta,.1)
            if(rest<54)return
            model.play('Look around')
          }
          moving=model.draw(delta,resizeDue)
          if(!moving)rest=0
          resizeDue=false
          if(!button.classList.contains('ready'))button.classList.add('ready')
        }catch{dispose()}
      }
    }
  })()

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
    companion?.resize()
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
    const focus=width<=770 ? .675 : width<=990 ? .62 : .5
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

  // Leave the matching still in place until the browser actually plays a frame.
  // Mobile WebViews can force even muted inline video into a native player.
  // Use an image layer on phones. The underlying photo covers loading, pause and errors.
  const touchScreen=matchMedia('(pointer: coarse)')
  const mobileDevice=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)
  const useWebP=()=>mobileDevice || touchScreen.matches || phoneCover.matches
  const sea=document.createElement('video')
  sea.muted=true
  sea.defaultMuted=true
  sea.playsInline=true
  sea.setAttribute('webkit-playsinline','')
  sea.setAttribute('aria-hidden','true')
  sea.disablePictureInPicture=true
  sea.className='sea'
  sea.preload='none'
  sea.loop=true
  sea.onplaying=()=>{
    if(useWebP() || slide!==1 || !canRun()){sea.pause();return}
    sea.classList.add('ready')
  }
  sea.onerror=()=>sea.classList.remove('ready')
  const waves=new Image()
  waves.alt=''
  waves.className='sea'
  waves.onload=()=>{
    if(waves.isConnected && slide===1 && useWebP() && canRun())
      waves.classList.add('ready')
  }
  function hideWaves(){
    waves.classList.remove('ready')
    waves.remove()
    waves.removeAttribute('src')
  }
  waves.onerror=hideWaves
  function syncSea(play){
    if(!play || slide!==1 || !useWebP())hideWaves()
    if(useWebP()){
      if(!sea.paused)sea.pause()
      sea.classList.remove('ready')
      if(sea.isConnected)sea.remove()
      if(play && slide===1 && !waves.isConnected){
        document.getElementById('vista').after(waves)
        waves.src='assets/tide-phone.webp'
      }
      return
    }
    if(!play || slide!==1){
      if(!sea.paused)sea.pause()
      return
    }
    if(!sea.src || sea.error){
      if(sea.error && !navigator.onLine)return
      sea.src='assets/tide.mp4'
    }
    if(!sea.isConnected)document.getElementById('vista').after(sea)
    if(sea.paused)sea.play()?.catch(()=>{ /* Inline playback can be blocked by power saving. */ })
  }
  const refreshSea=()=>syncSea(canRun())
  addEventListener('online',refreshSea)
  for(const query of [phoneCover,touchScreen]){
    if(query.addEventListener)query.addEventListener('change',refreshSea)
    else query.addListener(refreshSea)
  }

  // Small wave crests brighten as they turn through the cone of reflected light.
  function reflections(t) {
    const lens=camera(2.5)
    const sun=lens.x+lens.w*.534
    const horizon=lens.y+lens.h*.612
    const depth=lens.h*.20
    const span=lens.w*.078
    ctx.fillStyle='#defaff'
    for(let i=1;i<=154;i++) {
      const d=(i*.61803399)%1
      const a=Math.sin(i*57.7+t*(1.6+1.2*d))
      const b=Math.sin(i*13.1+.65*t)
      const line=((i*.40513)%1-.5)*2
      const x=sun+span*(.24+.76*d)*(line+.08*b)
      const y=horizon+depth*(d+.012*a)
      ctx.globalAlpha=Math.max(0,a*.68+.32)*(.85-.52*Math.abs(line))*.62
      if(ctx.globalAlpha<.04)continue
      const size=(1+Math.max(0,b)*12)*(.36+d)
      ctx.fillRect(x-size*.5,y,size,.42+d*.75)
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
    if(slide===1)return
    mist(elapsed,slide===2)
    if(slide===0)reflections(elapsed)
    flight(elapsed,slide===2)
  }
  function tick(now) {
    frameId=0
    if(!canRun()){last=0;return}
    if(!last)last=now
    if(now-last>=1000/30-1){
      const delta=(now-last)/1000
      companion?.draw(delta)
      elapsed+=Math.min(delta,.1)
      last=now
      if(elapsed>=period)scene(slide+1,'auto')
      else draw()
    }
    if(!frameId)frameId=requestAnimationFrame(tick)
  }
  function watch() {
    const play=canRun()
    syncSea(play)
    if(play)companion?.load()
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
    try{localStorage.setItem('shimei-quiet',muted?'1':'0')}catch{}
    setMode()
  }
  if(reduce.addEventListener)reduce.addEventListener('change',setMode)
  else reduce.addListener(setMode)
  document.addEventListener('visibilitychange',watch)
  addEventListener('pagehide',()=>{onPage=false;watch()})
  addEventListener('pageshow',()=>{onPage=true;watch()})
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
    if(e.touches.length!==1||e.target.closest('button:not(#motionToggle),form'))return
    const p=e.touches[0]
    touch={x:p.clientX,y:p.clientY,toggle:phoneCover.matches&&toggle.contains(e.target)}
  },{passive:true})
  hero.addEventListener('touchend',e=>{
    if(!touch||e.touches.length)return
    const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y
    const tap=touch.toggle&&Math.hypot(dx,dy)<10
    touch=null
    // Handle a tap even when a preceding swipe suppresses the synthetic click.
    if(tap&&e.cancelable){
      e.preventDefault()
      toggle.click()
      return
    }
    if(Math.abs(dx)>44 && Math.abs(dx)>1.7*Math.abs(dy))scene(slide+(dx<0?1:-1))
  },{passive:false})
  hero.addEventListener('touchcancel',()=>{touch=null},{passive:true})

  function beforeScene() {
    hero.querySelectorAll('.outgoing').forEach(el=>el.remove())
    let previous=document.getElementById('vista')
    if(slide===1){
      sea.pause()
      if(waves.classList.contains('ready') && enabled() && previous.animate){
        const fading=waves.cloneNode()
        hideWaves()
        previous.replaceWith(fading)
        previous=fading
        previous.dataset.scene='1'
      }else hideWaves()
      // Use the final displayed frame for the dissolve, never a rewind.
      if(sea.classList.contains('ready') && sea.readyState>=2 && enabled() && previous.animate){
        const still=document.createElement('canvas')
        still.width=sea.videoWidth
        still.height=sea.videoHeight
        const painter=still.getContext('2d')
        if(painter){
          painter.drawImage(sea,0,0)
          still.dataset.scene='1'
          previous.replaceWith(still)
          previous=still
        }
      }
      sea.classList.remove('ready')
      sea.remove()
      if(sea.readyState>=1)sea.currentTime=0
    }
    if(!enabled() || !previous.animate ||
        (previous.tagName==='IMG' && (!previous.complete || !previous.naturalWidth)))return
    const next=new Image()
    previous.removeAttribute('id')
    previous.className='outgoing'
    previous.alt=''
    next.id='vista'
    previous.before(next)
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
  let panel, origin, leaving
  function dismiss(){
    if(leaving)return
    if(!origin?.isConnected||!enabled()||!modal.animate)return modal.close()
    panel?.cancel()
    const from=modal.getBoundingClientRect(),to=origin.getBoundingClientRect()
    if(!to.width||to.bottom<0||to.top>innerHeight)return modal.close()
    const x=to.x+to.width/2-from.x-from.width/2
    const y=to.y+to.height/2-from.y-from.height/2
    const scale=Math.min(.96,to.width/from.width)
    const crop=Math.max(0,(from.height-to.height/scale)/2)
    stopPlayback()
    leaving=animate(modal,[
      {opacity:1,transform:'none',clipPath:'inset(0 round 24px)'},
      {opacity:0,transform:'translate('+x+'px,'+y+'px) scale('+scale+')',clipPath:'inset('+crop+'px 0 round 14px)'}
    ],300)
    leaving.onfinish=()=>modal.close()
  }
  document.querySelector('#close').onclick=dismiss
  modal.addEventListener('cancel',e=>{
    if(origin&&enabled()){e.preventDefault();dismiss()}
  })
  function resetOrigin(){
    origin=null
    leaving?.cancel()
    leaving=null
  }
  function openPanel(swapping) {
    resetOrigin()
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
    origin=source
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
  modal.addEventListener('close',()=>{if(!modal.open){panel?.cancel();resetOrigin()}})
  window.journalMotion={beforeScene,afterScene,revealCards,favorite,openFrom,openPanel,journalSaved:()=>companion?.saved()}
  resize()
  setMode()
  verse(1)
  animate(document.querySelector('.eyebrow'),[{opacity:0,transform:'translateX(-12px)'},{opacity:1,transform:'none'}],700)
  animate(document.querySelector('#quick'),[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],600,230)
})()
