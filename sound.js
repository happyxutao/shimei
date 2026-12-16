// Synthesize the three soundscapes locally, only after a listening gesture.
;(() => {
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return
  const button = document.querySelector('#sound')
  const room=document.querySelector('#exhibit')
  const roomButton=document.querySelector('#roomSound')
  let inRoom=false
  const hero = document.querySelector('#hero')
  const dialog = document.querySelector('#modal')
  const label = document.querySelector('#soundName')
  const names = ['听风','听潮','听虫鸣']
  const rate = 24000, tau = Math.PI*2
  const tracks = []
  let audio, master, timer, enabled=false, visible=true

  function landscape(index) {
    const seconds = [19,23,17][index]
    const length = seconds*rate
    const buffer = audio.createBuffer(1,length,rate)
    const out = buffer.getChannelData(0)
    let bass=0, low=0, mid=0, high=0, drift=0
    // One second of overlap folds the noise tail smoothly into the loop.
    for(let i=0;i<length+rate;i++){
      const t=i/rate, n=Math.random()*2-1
      bass+=.023*(n-bass)
      low+=.079*(n-low)
      mid+=.23*(n-mid)
      high+=.61*(n-high)
      drift+=.004*(bass-drift)
      const gust=.6+.21*Math.sin(t*1.18)+.14*Math.sin(t*2.17)+.05*Math.sin(t*5.1)
      let v
      if(index===1){
        const swell=t*.84+.46*Math.sin(t*.57)
        const foam=(.5+.5*Math.sin(swell))**2
        const undertow=.5+.5*Math.sin(swell+.94)
        v=(bass-drift)*(.45+undertow*.92)+(mid-low)*(.05+.33*foam)+(high-mid)*(.015+.084*foam*gust)
      }else if(index===0){
        v=((low-drift)*.79+(mid-low)*.16)*gust+(high-mid)*.022
      }else{
        v=((low-drift)*.37+(mid-low)*.09)*gust+(high-mid)*.016
      }
      const fade=i<rate ? i/rate : i>=length ? 1-(i-length)/rate : 1
      out[i%length]+=v*fade
    }
    // Taper both ends of each call to avoid clicks.
    function call(start,duration,frequency,sweep,level){
      const at=Math.floor(start*rate)
      for(let i=0;i<duration*rate;i++){
        const t=i/rate, u=t/duration
        const phase=tau*t*(frequency+sweep*u*.5)+.9*Math.sin(tau*t*13)
        out[(at+i)%length]+=level*Math.sin(Math.PI*u)**2*Math.sin(phase)
      }
    }
    if(index===0){
      for(const [at,pitch] of [[1.4,1710],[9.6,1460],[14.8,1850]]){
        for(const delay of [0,.14]){
          const level=delay ? .008 : .034
          call(at+delay,.25,pitch,620,level)
          call(at+delay+.26,.18,pitch+390,-480,level*.8)
        }
      }
    }
    if(index===2){
      for(let t=.17;t<seconds-.4;t+=.52+Math.random()*.74){
        const pitch=3200+Math.random()*110
        const level=.013+.015*Math.random()
        for(let j=0;j<5;j++)call(t+j*.046,.036,pitch,70,level)
      }
      for(let t=1;t<seconds-.5;t+=1.77)
        for(let j=0;j<7;j++)call(t+j*.052,.042,4160,-80,.009)
    }
    return buffer
  }

  function fade(gain,value,time) {
    const now=audio.currentTime
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(value,now,time)
  }
  function sync(){
    const here=inRoom&&!room.hidden
    const scene=Number(hero.dataset.scene),ambient=Number(room.dataset.sound||0)
    const index=here?ambient:scene
    roomButton.textContent=enabled?'静音':names[ambient]
    roomButton.setAttribute('aria-pressed',String(enabled))
    label.textContent=enabled ? '静音' : names[scene]
    button.setAttribute('aria-pressed',String(enabled))
    button.setAttribute('aria-label',enabled ? '静音' : names[scene])
    if(!audio)return
    clearTimeout(timer)
    const play=enabled && !document.documentElement.hasAttribute("data-film-audio") && !document.hidden && (here || visible && !hero.hidden) && !dialog.open
    if(!play){
      fade(master.gain,0,.035)
      timer=setTimeout(()=>audio.suspend().catch(()=>{}),230)
      return
    }
    if(audio.state!=='running')audio.resume().catch(failed)
    if(!tracks[index]){
      const node=audio.createBufferSource()
      const gain=audio.createGain()
      gain.gain.value=0
      node.buffer=landscape(index)
      node.loop=true
      node.connect(gain).connect(master)
      node.start()
      tracks[index]=gain
    }
    tracks.forEach((track,i)=>fade(track.gain,i===index ? 1 : 0,.47))
    fade(master.gain,.45,.17)
  }
  function failed(){
    enabled=false
    sync()
    notice('暂时无法播放环境声，请再点一次')
  }
  roomButton.onclick=button.onclick=()=>{
    try{
      if(!audio){
        audio=new Context()
        master=audio.createGain()
        master.gain.value=0
        master.connect(audio.destination)
      }
      enabled=!enabled
      sync()
    }catch{failed()}
  }
  const observer=new MutationObserver(sync)
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-film-audio']})
  observer.observe(hero,{attributes:true,attributeFilter:['data-scene','hidden']})
  observer.observe(room,{attributes:true,attributeFilter:['data-sound','hidden']})
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
    inRoom=entry.isIntersecting&&entry.intersectionRatio>=.2
    sync()
  },{threshold:[0,.2]}).observe(room)
  roomButton.hidden=false
  observer.observe(dialog,{attributes:true,attributeFilter:['open']})
  document.addEventListener('visibilitychange',sync)
  window.addEventListener('pagehide',()=>audio?.suspend().catch(()=>{}))
  window.addEventListener('pageshow',sync)
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    sync()
  }).observe(hero)
  button.hidden=false
  sync()
})()
