// Private cloud. The publishable key only identifies the project. RLS enforces access.
let cloud, films, cloudReady
let account=null, syncing=false, changed=false, scheduleId, message='本机保存', state='local'
const knownClips=new Set()
const locked=()=>!!localStorage.shimeiOwner&&!account
function report(text,kind='local'){
 message=text;state=kind
 const button=$('#sync')
 button.dataset.state=kind;button.title=text;button.ariaLabel='同步与备份 · '+text
 if($('#cloudStatus'))$('#cloudStatus').textContent=text
 if($('#cloudHint'))$('#cloudHint').textContent=text
}
function loginPanel(){
 return account?`<div class="cloudbox"><strong>自动同步已开启</strong><p class="hint">${esc(account.email)}</p><p id="cloudStatus">${esc(message)}</p>
 <div class="row"><button class="primary" id="retry">检查更新</button><button id="exitAccount">退出登录</button></div>
 <p class="hint">打开网页、回到前台和保存时自动同步。仅在私人设备登录，退出后本地副本仍保留在此浏览器。</p></div>`:
 `<form id="login"><p class="hint">使用站主邮箱登录。首次使用请先注册并在邮件中确认。登录后将自动合并本机手记、照片与视频（每部最多 50 MB）。</p>
 <label>邮箱<input name="email" type="email" autocomplete="email" required placeholder="你的登录邮箱"></label>
 <label>密码<input name="pass" type="password" minlength="8" autocomplete="current-password" placeholder="至少 8 位" required></label>
 <div class="row"><button class="primary" type="submit">登录并同步</button><button class="secondary" type="submit" value="register">首次注册</button></div>
 <button type="button" id="magic">使用邮件链接登录</button>
 <p class="hint" role="status" id="authResult"></p></form>`
}
function bindLogin(){
 ensureCloud().catch(()=>{})
 if(account){
  $('#retry').onclick=()=>plan(0)
  $('#exitAccount').onclick=async()=>{
   if(syncing)return report('正在同步，请稍后退出','working')
   if(!confirm('退出此设备的账号？本地数据会保留，重新登录后可查看。'))return
   const {error:e}=await cloud.auth.signOut({scope:'local'})
   if(e)error(Error('退出失败，请联网后重试'))
  }
  return
 }
 const f=$('#login'),out=$('#authResult')
 async function submit(action){
  if(!f.elements.email.reportValidity())return
  const email=f.elements.email.value.trim(),password=f.elements.pass.value
  const buttons=[...f.querySelectorAll('button')]
  buttons.forEach(b=>b.disabled=true);out.textContent='正在连接…'
  try{
   await ensureCloud()
   if(!f.isConnected||!modal.open)return
   const res=action==='register'?await cloud.auth.signUp({email,password}):
    action==='link'?await cloud.auth.signInWithOtp({email,options:{shouldCreateUser:false}}):
    await cloud.auth.signInWithPassword({email,password})
   if(res.error){
    const e=res.error
    out.textContent=e.status===429?'邮件发送过于频繁，请稍后再试。':e.code==='email_not_confirmed'?'请先在邮箱中确认注册。':e.code==='invalid_credentials'?'邮箱或密码有误。首次使用请先注册。':e.code==='weak_password'?'请使用更强的密码。':'登录服务暂不可用，请核对站主邮箱和网络。'
   }else if(res.data.session){modal.close();notice('登录成功，正在合并手记')}
   else out.textContent=action==='register'?'请查收确认邮件。确认后可在手机和电脑用相同密码登录。若已注册，请直接登录。':'请在这台设备的常用浏览器打开邮件里的链接。'
  }catch{out.textContent='连接失败，请检查网络。'}
  finally{buttons.forEach(b=>b.disabled=false)}
 }
 f.onsubmit=e=>{e.preventDefault();submit(e.submitter?.value)}
 $('#magic').onclick=()=>submit('link')
}
function blocked(){
 if(!locked())return false
 $('#sync').click();return true
}
function plan(delay=550){
 if(!account)return
 if(syncing){changed=true;return}
 clearTimeout(scheduleId)
 if(!navigator.onLine)return report('离线保存 · 联网后自动同步','warn')
 scheduleId=setTimeout(exchange,delay)
}

const clipPath=(uid,id)=>uid+'/'+id
function unwrap(result){if(result.error)throw result.error;return result.data}
// Only the last explicitly buffered film stays in memory. Never persist signed URLs.
let bufferedFilm
// A delayed signed URL can outlast the browser's user gesture.
async function playRequested(video,say,failed){
 try{await video.play()}
 catch(e){
  if(!video.isConnected||e.name==='AbortError')return
  if(e.name!=='NotAllowedError')return failed()
  video.muted=true
  try{
   await video.play()
   say('已静音播放，点播放器音量键开启声音')
  }catch(error){
   if(error.name==='AbortError'||!video.isConnected)return
   video.muted=false
   video.closest('.filmFrame')?.classList.remove('showStill')
   say('点上方视频继续播放')
  }
 }
}
function bindCloudPlayer(d,playNow=false){
 const uid=account.id, path=clipPath(uid,d.clip)
 const stream=$('#stream'), whole=$('#bufferFilm'), status=$('#playState')
 const cached=()=>bufferedFilm?.path===path && bufferedFilm.blob
 let job, player, deadline, resumeAt=0
 function reset(){
  clearTimeout(deadline)
  job?.abort()
  if(player){
   player.pause()
   player.removeAttribute('src')
   player.load()
   player=null
  }
 }
 cleanupPlayer=reset
 function idle(){
  stream.hidden=false
  stream.disabled=false
  stream.textContent=cached()?'播放已缓冲原片':'播放云端原片'
  whole.hidden=!!cached()
  whole.disabled=false
  whole.textContent='缓冲整片'
  whole.onclick=()=>start(true)
 }
 function retry(text){
  reset()
  idle()
  status.textContent=text
 }
 async function start(full){
  if(player)resumeAt=player.ended?0:player.currentTime
  reset()
  job=new AbortController()
  const {signal}=job
  const live=()=>!signal.aborted && modal.open && stream.isConnected && account?.id===uid
  const say=text=>{if(live())status.textContent=text}
  stream.disabled=true
  stream.hidden=full
  whole.hidden=!!cached()
  whole.disabled=false
  whole.textContent=full?'取消缓冲':'缓冲整片'
  whole.onclick=full?()=>retry('已取消缓冲'):()=>start(true)
  say('正在连接云端…')
  try{
   let blob=cached(),url
   if(!blob){
    const data=unwrap(await films.createSignedUrl(path,3600))
    if(!live())return
    url=data.signedUrl
    if(!url)throw Error()
    if(full){
     say('正在缓冲整片…')
     const res=await fetch(url,{signal,cache:'no-store'})
     if(!res.ok)throw Error()
     const size=Number(res.headers.get('content-length'))
     if(res.body?.getReader){
      const reader=res.body.getReader(),chunks=[]
      let bytes=0, last=0
      while(true){
       const {value,done}=await reader.read()
       if(done)break
       bytes+=value.length
       chunks.push(value)
       if(Date.now()-last>200){
        last=Date.now()
        say('正在缓冲整片 · '+(size?Math.min(99,Math.floor(100*bytes/size))+'% · ':'')+(bytes/1e6).toFixed(1)+' MB')
       }
      }
      blob=new Blob(chunks,{type:res.headers.get('content-type')||'video/mp4'})
     }else blob=await res.blob()
     if(!live())return
     if(!blob.size || (size && !res.headers.get('content-encoding') && blob.size!==size))throw Error()
     bufferedFilm={path,blob}
    }
   }
   if(!live())return
   const v=player=document.createElement('video')
   v.setAttribute('webkit-playsinline','')
   v.setAttribute('x5-playsinline','')
   v.controls=true;v.playsInline=true;v.className='detail';v.preload='auto'
   if(d.img)v.poster=d.img
   const old=$('#content .filmFrame')||$('#content .detail')
   if(old)old.replaceWith(v);else $('#content').prepend(v)
   detailCover(v,d.img,true)
   const on=(event,fn)=>v.addEventListener(event,()=>{if(live())fn()},{signal})
   stream.hidden=true
   whole.hidden=!!blob
   const ready=blob?'已缓冲整片 · 当前页面可重播':''
   let starting=true
   function begin(){
    if(!starting||!live())return
    starting=false
    clearTimeout(deadline)
    playRequested(v,say,()=>{
     if(live())retry('无法开始播放，请重试或检查视频格式。')
    })
   }
   function check(){
    if(!starting||!v.buffered.length)return
    for(let i=0;i<v.buffered.length;i++){
     if(v.buffered.start(i)>v.currentTime+.1 || v.buffered.end(i)<=v.currentTime)continue
     const ahead=v.buffered.end(i)-v.currentTime
     if(ahead>=4 || v.buffered.end(i)>=v.duration-.1)begin()
     else say('正在缓冲 · 已备好 '+ahead.toFixed(1)+' 秒')
     break
    }
   }
   on('loadedmetadata',()=>{
    if(resumeAt>0 && resumeAt<v.duration)v.currentTime=resumeAt
   })
   on('progress',check)
   on('canplay',()=>blob?begin():check())
   on('canplaythrough',begin)
   on('play',()=>{starting=false;clearTimeout(deadline)})
   on('playing',()=>say(ready))
   on('waiting',()=>say(blob?'正在准备播放…':'正在缓冲，频繁卡顿可选择「缓冲整片」'))
   on('error',()=>{
    if(blob)bufferedFilm=null
    retry(blob?'这个浏览器无法解码原片，请换浏览器或检查视频格式。':'视频加载失败，请重试或选择「缓冲整片」。')
   })
   say(blob?'整片已就绪':'正在缓冲云端原片…')
   v.src=blob?localUrl(blob):url
   // Some mobile browsers only start downloading after play() is requested.
   if(blob||playNow)begin()
   else deadline=setTimeout(begin,4000)
  }catch{
   if(live())retry('加载失败，请检查网络和原片同步状态后重试。')
  }
 }
 idle()
 stream.onclick=()=>start(false)
 if(playNow)start(false)
}
async function upload(user,d){
 if(!d.video||!d.clip||d.video.size>50000000)return null
 const path=clipPath(user.id,d.clip)
 if(!knownClips.has(path)){
  report('正在上传视频 · '+(d.video.size/1e6).toFixed(1)+' MB','working')
  const {error:e}=await films.upload(path,d.video,{contentType:d.video.type||'video/mp4',upsert:false})
  if(e&&e.statusCode!=409&&e.status!=409&&e.error!=='Duplicate')throw e
  knownClips.add(path)
 }
 return d.clip
}
function cloudEntry(raw,uid){
 if(raw?.kind!=='mist')return validate(raw)
 const {id,rev}=validate({id:raw.id,rev:raw.rev,deleted:true})
 if(raw.owner!==uid)throw Error('留言账号不匹配')
 const row={id,rev,kind:'mist',owner:uid}
 if(raw.deleted===true)return {...row,deleted:true}
 if(typeof raw.body!=='string'||!raw.body.trim()||raw.body.length>22)throw Error('留言内容无效')
 return {...row,body:raw.body}
}
async function exchange(){
 if(syncing||!account||!navigator.onLine)return
 const user=account, uid=user.id
 const active=()=>account?.id===uid
 syncing=true;changed=false;report('正在同步…','working')
 try{
  await refresh()
  const remote=new Map()
  for(let start=0;;start+=500){
   const batch=unwrap(await cloud.from('journal').select('id,rev,media').eq('owner',uid).order('id').range(start,start+499))
   for(const row of batch)remote.set(row.id,row)
   if(batch.length<500)break
  }
  const local=new Map([...items,...mist.syncRows()].map(d=>[d.id,d]))
  let skipped=0,problems=0
  for(const id of new Set([...local.keys(),...remote.keys()])){
   if(!active())return
   let d=local.get(id),r=remote.get(id)
   if(r&&(!d||r.rev>d.rev)){
    const row=unwrap(await cloud.from('journal').select('entry,media,rev').eq('owner',uid).eq('id',id).single())
    const incoming=cloudEntry(row.entry,uid)
    if(incoming.id!==id||incoming.rev!==row.rev)throw Error('invalid row')
    if(!active())return
    if(d?.video&&incoming.clip===d.clip)incoming.video=d.video
    const current=(incoming.kind==='mist'?mist.syncRows():items).find(i=>i.id===id)
    if(current?.rev!==d?.rev){changed=true;continue}
    const saved=await acceptRemote(incoming,d)
    if(!saved){changed=true;continue}
    d=incoming;r=row
   }
   if(!d)continue
   let media=r?.media&&r.media===d.clip?r.media:null
   if(d.video&&!media){
    if(d.video.size>50000000)skipped++
    else try{media=await upload(user,d)}catch{problems++}
   }
   if(!active())return
   if(!r||d.rev>r.rev||media!==r.media){
    const {video,...entry}=d
    const data={owner:uid,id,entry,rev:d.rev,media}
    const result=r?await cloud.from('journal').update(data).eq('owner',uid).eq('id',id).eq('rev',r.rev).select('id'):await cloud.from('journal').insert(data).select('id')
    if(result.error?.code==='23505'){changed=true;continue}
    if(!unwrap(result).length){changed=true;continue}
    if(r?.media&&r.media!==media){
     const path=clipPath(uid,r.media)
     const {error:e}=await films.remove([path])
     if(!e)knownClips.delete(path);else problems++
    }
   }
  }
  if(active()){
   const notes=[]
   if(skipped)notes.push(skipped+' 部超过 50 MB，原片仅在本机')
   if(problems)notes.push(problems+' 个视频文件操作失败，请检查空间和网络')
   report(notes.length?'手记已同步 · '+notes.join(' · '):'已同步 · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}),notes.length?'warn':'ok')
  }
 }catch(e){
  if(active())report(e.code==='42501'?'没有访问权限，请核对账号':'未完成同步 · 已保留本机数据，将自动重试','warn')
 }finally{syncing=false;if(changed&&account)plan()}
}
// Compare inside the same transaction, so a late download cannot overwrite a new edit.
async function acceptRemote(row,previous){
 const base=await db
 const accepted=await new Promise((resolve,reject)=>{
  const tx=base.transaction('entries','readwrite'),store=tx.objectStore('entries')
  const req=store.get(row.id)
  let ok=false
  req.onsuccess=()=>{
   if(req.result?.rev!==previous?.rev)return
   if(previous?.video&&!row.video&&!row.deleted){
    store.put({...previous,id:crypto.randomUUID(),title:previous.title+'（本机副本）',clip:crypto.randomUUID(),rev:Date.now()})
    changed=true
   }
   store.put(row);ok=true
  }
  tx.oncomplete=()=>resolve(ok);tx.onabort=()=>reject(tx.error)
 })
 if(accepted)await refresh()
 return accepted
}

// Start the SDK immediately for existing sessions and email callbacks only.
function ensureCloud(){
 if(cloudReady)return cloudReady
 const sdk=window.supabase?Promise.resolve():new Promise((ok,no)=>{
  const script=document.createElement('script')
  script.src='supabase.js'
  script.onload=()=>{script.remove();ok()}
  script.onerror=()=>{script.remove();no(Error('云同步组件加载失败'))}
  document.head.append(script)
 })
 cloudReady=sdk.then(()=>{
  cloud=window.supabase.createClient('https://mhnstrsgqibhurehqrnl.supabase.co','sb_publishable_6WLePFm8ulgsGnlSqCgJog_Honmrov0',{
 auth:{storageKey:'shimei-auth-v1',flowType:'implicit',persistSession:true,autoRefreshToken:true}
})
  films=cloud.storage.from('films')
  cloud.auth.onAuthStateChange(onSession)
 }).catch(e=>{cloudReady=null;throw e})
 return cloudReady
}
function onSession(event,session){
 const old=account
 account=session?.user||null
 if(old?.id!==account?.id){
  mist.reset()
  bufferedFilm=null
  if(old && cleanupPlayer){stopPlayback();modal.close()}
 }
 if(account){
  localStorage.shimeiOwner=account.id
  if(!old&&$('#login'))modal.close()
  if(old?.id!==account.id){render();report('正在连接…','working');refresh().then(()=>plan(0)).catch(error)}
 }else if(locked()){
  if(modal.open)modal.close()
  clearTimeout(scheduleId);knownClips.clear();report('请重新登录','warn');render()
 }else report('登录后自动同步')
}
function restoreCloud(){
 if(localStorage.getItem('shimei-auth-v1')||localStorage.shimeiOwner||/access_token=|error_description=|[?&]code=/.test(location.href)){
  ensureCloud().catch(()=>report('云端连接失败，点击重试','warn'))
 }else if(!cloud)report('登录后自动同步')
}
restoreCloud()
addEventListener('storage',e=>{if(e.key==='shimei-auth-v1'&&e.newValue&&!cloud)restoreCloud()})
addEventListener('online',()=>{if(!cloud)restoreCloud();plan(50)})
addEventListener('offline',()=>{if(account)report('离线保存 · 联网后自动同步','warn')})
addEventListener('focus',()=>plan())
document.addEventListener('visibilitychange',()=>{if(!document.hidden)plan()})
setInterval(()=>{if(!document.hidden&&!syncing)plan(0)},60000)
;(()=>{
const release=Number(document.documentElement.dataset.release)
const checkButton=document.querySelector('#checkVersion')
const updateButton=document.querySelector('#newVersion')
let checking=false,lastCheck=0
function showUpdate(version){
 if(Number(version)>release)updateButton.hidden=false
}
function reloadSite(){
 if(document.querySelector('dialog[open]'))return
 if(document.querySelector('#quick input').value.trim()&&!confirm('首页还有未保存的文字。要放弃这些文字并更新吗？'))return
 if(!navigator.onLine){notice('当前离线，请联网后更新');return}
 const url=new URL(location.href)
 url.searchParams.set('v',Date.now())
 location.replace(url.href)
}
updateButton.onclick=reloadSite
async function checkVersion(manual=false){
 if(checking||location.protocol!=='https:'||document.hidden)return
 if(!manual&&Date.now()-lastCheck<60000)return
 checking=true;lastCheck=Date.now()
 if(manual){checkButton.disabled=true;checkButton.textContent='检查中…'}
 try{
  const res=await fetch('./index.html?check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error()
  const version=Number((await res.text()).match(/<html[^>]*data-release="(\d+)"/)?.[1])
  if(!version)throw Error()
  showUpdate(version)
  if(manual&&updateButton.hidden)notice('已是最新版本 · '+(release/10).toFixed(1))
 }catch{
  if(manual)notice('无法检查版本，请联网后重试')
 }finally{
  checking=false;checkButton.disabled=false;checkButton.textContent='检查更新 · '+(release/10).toFixed(1)
 }
}
checkButton.onclick=()=>checkVersion(true)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()})
addEventListener('pageshow',e=>{if(e.persisted)checkVersion()})
addEventListener('online',()=>{lastCheck=0;checkVersion()})
if('serviceWorker' in navigator&&location.protocol==='https:'){
 navigator.serviceWorker.addEventListener('message',e=>showUpdate(e.data?.release))
 const install=()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
 if(document.readyState==='complete')install()
 else addEventListener('load',install,{once:true})
}
})()
$('#cloudHint').onclick=()=>$('#sync').click()
refresh()
