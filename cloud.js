// Supabase policies protect the journal and storage. No persisted role flags:
// only the owner RPC may promote a session and unlock the local journal.
let cloud, films, cloudReady
let account=null, syncing=false, changed=false, scheduleId, message='', state='local'
let authGeneration=0, feedGeneration=0, feedState='loading', expiryTimer
let publications=null, syncedEntries=new Map(), publishing=null
const knownClips=new Set()
const locked=()=>!account
const activeOwner=user=>!!user&&account===user
function requireOwner(user){if(!activeOwner(user))throw Error('请重新登录站主账号')}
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
 `<form id="login"><p class="hint">仅站主可管理手记和视频。阅读公开内容无需登录。</p>
 <label>站主邮箱<input name="email" type="email" autocomplete="username" required placeholder="站主登录邮箱"></label>
 <label>密码<input name="pass" type="password" autocomplete="current-password" required></label>
 <div class="row"><button class="primary" type="submit">站主登录</button></div>
 <button type="button" id="magic">使用邮件链接登录</button>
 <p class="hint" role="status" id="authResult"></p></form>`
}
function bindLogin(){
 ensureCloud().catch(()=>{})
 if(account){
  $('#retry').onclick=()=>plan(0)
  $('#exitAccount').onclick=async()=>{
   if(!account||!confirm('退出站主登录？本地副本仍保留，重新登录后可查看。未同步的修改不会立即影响公开内容。'))return
   const request=++authGeneration
   clearAccess()
   try{unwrap(await cloud.auth.signOut({scope:'local'}))}
   catch{if(request===authGeneration)notice('本页已锁定，退出未确认，请联网重试。')}
   if(request===authGeneration)loadFeed()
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
   const res=action==='link'?await cloud.auth.signInWithOtp({email,options:{shouldCreateUser:false}}):
    await cloud.auth.signInWithPassword({email,password})
   if(res.error){
    const e=res.error
    out.textContent=e.status===429?'操作过于频繁，请稍后再试。':e.code==='invalid_credentials'?'邮箱或密码有误。':'登录服务暂不可用，请核对站主邮箱和网络。'
   }else if(res.data.session){
    f.elements.pass.value=''
    out.textContent='正在核实站主身份…'
   }else out.textContent='如为站主邮箱，请在这台设备上打开邮件里的链接。'
  }catch{out.textContent='连接失败，请检查网络。'}
  finally{buttons.forEach(b=>b.disabled=false)}
 }
 f.onsubmit=e=>{e.preventDefault();submit(e.submitter?.value)}
 $('#magic').onclick=()=>submit('link')
}
function blocked(){return locked()}
function plan(delay=550){
 if(!account)return
 if(syncing||publishing){changed=true;return}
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
// Guests never receive a signed URL. Request one blob only on a deliberate
// play action; neither a stale response nor a dismissed player may retain it.
function bindVisitorPlayer(d){
 const stream=$('#stream'),status=$('#playState'),generation=feedGeneration
 let controller
 const live=()=>!account&&generation===feedGeneration&&modal.open&&stream.isConnected&&!controller?.signal.aborted
 const say=text=>{if(live())status.textContent=text}
 cleanupPlayer=()=>{controller?.abort();release()}
 stream.onclick=async()=>{
  if(!live()||stream.disabled||!items.includes(d)||!d.media_path)return
  controller?.abort()
  controller=new AbortController()
  const {signal}=controller
  stream.disabled=true
  say('正在加载原片…')
  function fail(){
   if(!live()||signal.aborted)return
   stream.hidden=false;stream.disabled=false;stream.textContent='重试播放'
   say('视频加载失败，可能已收回公开。请检查网络或刷新列表。')
   release()
  }
  try{
   const blob=unwrap(await films.download(d.media_path,{}, {signal,cache:'no-store'}))
   if(!live()||signal.aborted)return
   if(!blob?.size)throw Error()
   const v=document.createElement('video')
   v.className='detail';v.controls=true;v.playsInline=true
   if(d.img)v.poster=d.img
   const old=$('#content .detail')
   if(old)old.replaceWith(v);else $('#content').prepend(v)
   v.addEventListener('error',fail,{once:true,signal})
   stream.hidden=true
   v.src=localUrl(blob)
   say('')
   await playRequested(v,say,fail)
  }catch{fail()}
 }
}
function bindCloudPlayer(d,playNow=false){
 if(locked())return
 const user=account,uid=user.id, path=clipPath(uid,d.clip)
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
  if(!activeOwner(user)||!modal.open||!stream.isConnected)return
  if(player)resumeAt=player.ended?0:player.currentTime
  reset()
  job=new AbortController()
  const {signal}=job
  const live=()=>!signal.aborted && modal.open && stream.isConnected && activeOwner(user)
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
// Publication metadata never enters a journal entry, backup or IndexedDB.
async function readPublications(user){
 requireOwner(user)
 const data=unwrap(await cloud.rpc('shimei_publications'))
 if(!activeOwner(user))return
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.values(data).some(rev=>!Number.isSafeInteger(rev)||rev<1))throw Error()
 publications=new Map(Object.entries(data))
}
function visibility(d){
 const rev=publications?.get(d.id),published=!!rev
 const remote=syncedEntries.get(d.id)
 let reason=''
 if(!navigator.onLine)reason='离线中，联网后才能核实或更改公开范围。'
 else if(!publications)reason='公开范围尚未核实，请先完成同步。'
 else if(!published&&remote?.rev!==d.rev)reason='本机版本尚未同步，完成同步后才能公开。'
 else if(!published&&d.clip&&remote.media!==d.clip)reason=d.video?.size>50000000?'原片超过 50 MB，无法公开。请改用作品链接。':'原片尚未上传，完成同步后才能公开。'
 const unknown=!publications||!navigator.onLine
 const label=unknown?'待核实':published?(rev===d.rev?'已公开':'旧版已公开'):'仅自己可见'
 return {label,published,reason,unknown}
}
function paintVisibility(){
 if(!account)return
 const entries=new Map(items.filter(d=>!d.deleted).map(d=>[d.id,d]))
 function mark(node,d){
  const info=visibility(d)
  node.textContent=info.label
  node.dataset.scope=info.unknown?'unknown':info.published?'public':'private'
  return info
 }
 for(const node of all('#cards .visibility')){
  const d=entries.get(node.closest('article').dataset.id)
  if(d)mark(node,d)
 }
 const panel=$('#publication')
 if(!panel)return
 const d=entries.get(panel.dataset.id)
 const stale=!d||d.rev!==Number(panel.dataset.rev)
 const info=mark($('#visibilityStatus'),d||{id:panel.dataset.id})
 const button=$('#setPublic'),busy=!!publishing||syncing
 const action=info.published?'收回公开':'设为公开'
 button.textContent=publishing===panel.dataset.id?'正在处理…':action
 button.disabled=busy||stale||!!info.reason
 $('#edit').disabled=$('#del').disabled=stale||!!publishing
 $('#checkVisibility').hidden=busy||stale||!navigator.onLine||!info.reason
 $('#visibilityHint').textContent=stale?'版本已变化，请关闭后重新打开。':
  publishing?'正在向云端确认，请稍候。':syncing?'正在同步并核实公开范围…':info.reason||
  (info.published?'访客可阅读云端公开版本。':'设为公开后，所有访客都能看到这篇内容。')
}
async function setPublic(d,user){
 const button=$('#setPublic')
 if(!activeOwner(user)||syncing||publishing||!modal.open||!button||button.disabled||$('#publication')?.dataset.id!==d.id)return
 if(!items.some(row=>row.id===d.id&&!row.deleted&&row.rev===d.rev))return
 const {reason,published}=visibility(d)
 if(reason||d.demo||d.kind==='mist')return
 const target=!published
 const question=target?'设为公开后，所有访客都能看到标题、正文、分类、日期、地点、照片或封面、作品链接和视频原片。已保存的副本无法收回。确定公开吗？':'确认收回公开？访客刷新后将无法再查看。已保存的副本和外部链接不受影响。'
 if(!confirm(question)||!activeOwner(user)||!navigator.onLine)return
 publishing=d.id
 const feedback=$('#content .error')
 feedback.textContent=''
 paintVisibility()
 try{
  const result=unwrap(await cloud.rpc('shimei_set_public',{p_id:d.id,p_rev:d.rev,p_public:target}))
  if(!activeOwner(user))return
  if(result!==target)throw Error()
  if(target)publications.set(d.id,d.rev);else publications.delete(d.id)
  if(!button.isConnected)notice(target?'已设为公开':'已收回公开')
 }catch{
  if(!activeOwner(user))return
  publications=null
  if(feedback.isConnected)feedback.textContent='未能确认更改，正在重新核实公开范围。'
  try{await readPublications(user)}catch{}
  if(!activeOwner(user))return
  const text='操作未能确认。请核对公开范围及原片同步状态后再试。'
  if(feedback.isConnected)feedback.textContent=text;else notice(text)
  changed=true
 }finally{
  if(activeOwner(user)){
   publishing=null
   paintVisibility()
   if(changed)plan(0)
  }
 }
}
async function upload(user,d){
 requireOwner(user)
 if(!d.video||!d.clip||d.video.size>50000000)return null
 const path=clipPath(user.id,d.clip)
 if(!knownClips.has(path)){
  report('正在上传视频 · '+(d.video.size/1e6).toFixed(1)+' MB','working')
  const {error:e}=await films.upload(path,d.video,{contentType:d.video.type||'video/mp4',upsert:false})
  requireOwner(user)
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
 if(publishing){changed=true;return}
 const user=account, uid=user.id
 const active=()=>activeOwner(user)
 syncing=true;changed=false;report('正在同步…','working');paintVisibility()
 try{
  await refresh(user)
  const remote=new Map()
  for(let start=0;;start+=500){
   if(!active())return
   const batch=unwrap(await cloud.from('journal').select('id,rev,media').eq('owner',uid).order('id').range(start,start+499))
   if(!active())return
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
    const saved=await acceptRemote(incoming,d,user)
    if(!active())return
    if(!saved){changed=true;continue}
    d=incoming;r=row
    remote.set(id,{id,rev:row.rev,media:row.media})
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
    if(!active())return
    if(result.error?.code==='23505'||!unwrap(result).length){remote.delete(id);changed=true;continue}
    remote.set(id,{id,rev:d.rev,media})
    if(r?.media&&r.media!==media){
     const path=clipPath(uid,r.media)
     const {error:e}=await films.remove([path])
     if(!active())return
     if(!e)knownClips.delete(path);else problems++
    }
   }
  }
  await readPublications(user)
  if(active()){
   syncedEntries=remote
   const notes=[]
   if(skipped)notes.push(skipped+' 部超过 50 MB，原片仅在本机')
   if(problems)notes.push(problems+' 个视频文件操作失败，请检查空间和网络')
   report(notes.length?'手记已同步 · '+notes.join(' · '):'已同步 · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}),notes.length?'warn':'ok')
  }
 }catch(e){
  if(!active())return
  publications=null
  if(e?.code==='42501'||e?.code==='PGRST301'||e?.status===401){
   onSession('SIGNED_OUT',null)
   notice('站主权限失效，已返回公开内容。')
  }else report('未完成同步 · 公开范围待核实，将自动重试','warn')
 }finally{
  if(active()){
   syncing=false
   paintVisibility()
   if(changed)plan()
  }
 }
}
// Compare inside the same transaction, so a late download cannot overwrite a new edit.
async function acceptRemote(row,previous,user){
 const base=await openJournal(user)
 const accepted=await new Promise((resolve,reject)=>{
  const tx=transaction(base,user),store=tx.objectStore('entries')
  const req=store.get(row.id)
  let ok=false
  req.onsuccess=()=>{
   if(!activeOwner(user)||req.result?.rev!==previous?.rev)return
   if(previous?.video&&!row.video&&!row.deleted){
    store.put({...previous,id:crypto.randomUUID(),title:previous.title+'（本机副本）',clip:crypto.randomUUID(),rev:Date.now()})
    changed=true
   }
   store.put(row);ok=true
  }
  tx.oncomplete=()=>resolve(ok);tx.onabort=()=>reject(tx.error)
 })
 if(accepted)await refresh(user)
 return accepted
}

// Both roles use the same client. Guest reads go only through the public feed.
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
 auth:{storageKey:'shimei-auth-v1',flowType:'implicit',persistSession:true,autoRefreshToken:true},
 global:{fetch:(url,options)=>fetch(url,{...options,cache:'no-store'})}
})
  films=cloud.storage.from('films')
  cloud.auth.onAuthStateChange(onSession)
 }).catch(e=>{cloudReady=null;throw e})
 return cloudReady
}
function closeReader(){
 window.journalAlbum?.reset()
 if(modal.open)modal.close()
 stopPlayback();release()
 $('#content').replaceChildren()
 modal.classList.remove('filmView')
 modal.oncancel=null;$('#close').disabled=false
}
function showRole(){
 document.body.dataset.role=account?'owner':'visitor'
 for(const node of all('[data-owner]'))node.hidden=!account
 for(const node of all('[data-visitor]'))node.hidden=!!account
}
// Synchronously revoke UI access before any sign-out or verification request.
function clearAccess(){
 account=null
 ++feedGeneration
 clearTimeout(scheduleId);clearTimeout(expiryTimer)
 syncing=changed=false;publishing=null;publications=null
 syncedEntries.clear();knownClips.clear();bufferedFilm=null
 closeJournal();closeReader();filmPreviews.reset()
 backupUrls.forEach(releaseBackup)
 mist.reset();resetCompanion();thoughts.hide();clearExhibit()
 items=[];tab=0;line=false;cat='';query.value='';$('#query').hidden=true
 clearTimeout(timer);$('#toast').textContent=''
 showRole();report('');feedState='loading';render()
}
function publicEntry(raw){
 if(raw?.kind==='mist'||raw?.demo||raw?.deleted)return null
 const d=validate(raw)
 if(d.clip){
  const path=raw.media_path
  if(typeof path!=='string'||!/^[a-f0-9-]{36}\/[a-f0-9-]{36}$/.test(path)||path.split('/')[1]!==d.clip)throw Error()
  d.media_path=path
 }
 return d
}
async function loadFeed(){
 if(account)return
 const request=++feedGeneration
 const current=()=>!account&&request===feedGeneration
 if(!$('#login'))closeReader()
 const previousCategory=cat
 feedState='loading';items=[];clearExhibit();render()
 try{
  await ensureCloud()
  const rows=new Map()
  for(let offset=0;current();offset+=8){
   const batch=unwrap(await cloud.rpc('shimei_feed',{p_offset:offset,p_limit:8}))
   if(!current())return
   if(!Array.isArray(batch)||batch.length>8)throw Error()
   const count=rows.size
   for(const raw of batch){
    const row=publicEntry(raw)
    if(row)rows.set(row.id,row)
   }
   if(batch.length<8)break
   if(count===rows.size)throw Error()
  }
  if(!current())return
  items=[...rows.values()];feedState='ready'
  if(categories().includes(previousCategory))cat=previousCategory
 }catch{
  if(!current())return
  feedState='error';items=[]
 }
 render()
}
function authNotice(text){
 const out=$('#authResult')
 if(out)out.textContent=text;else notice(text)
}
// The auth library invokes its callback under a lock. Never call back into
// Supabase until the next task. A late verification cannot unlock a new login.
function onSession(event,session){
 const generation=++authGeneration
 const candidate=event==='SIGNED_OUT'?null:session?.user
 if(account&&account.id!==candidate?.id)clearAccess()
 if(candidate?.id&&$('#authResult'))$('#authResult').textContent='正在核实站主身份…'
 setTimeout(()=>verifySession(generation,candidate,session?.expires_at),0)
}
async function verifySession(generation,candidate,expiresAt){
 if(generation!==authGeneration)return
 if(!candidate?.id)return loadFeed()
 let verified,failed=false
 try{verified=unwrap(await cloud.rpc('shimei_owner_id'))}catch{failed=true}
 if(generation!==authGeneration)return
 if(!verified||verified!==candidate.id||(expiresAt&&expiresAt*1000<=Date.now())){
  if(account)clearAccess()
  authNotice(failed?'未能核实站主身份，请联网后重试。':'此账号没有站主管理权限，仅可阅读公开内容。')
  return loadFeed()
 }
 clearTimeout(expiryTimer)
 if(expiresAt)expiryTimer=setTimeout(()=>{
  if(generation===authGeneration)onSession('SIGNED_OUT',null)
 },Math.min(2147483647,expiresAt*1000-Date.now()))
 if(account){plan(0);return}
 ++feedGeneration
 closeReader();clearExhibit()
 items=[];tab=0;cat='';line=false;query.value='';$('#query').hidden=true
 const user=account={id:verified,email:candidate.email}
 showRole();report('正在连接…','working');render()
 try{await refresh(user);if(activeOwner(user))plan(0)}
 catch{if(activeOwner(user))report('无法读取本机手记，请检查浏览器存储设置','warn')}
}
async function restoreCloud(){
 const generation=authGeneration
 try{
  await ensureCloud()
  // INITIAL_SESSION normally handles startup. A restored page additionally
  // needs the current session because it may have missed a sign-out event.
  if(generation!==authGeneration)return
  const data=cloud.auth.getSession?unwrap(await cloud.auth.getSession()):null
  if(generation===authGeneration)onSession('INITIAL_SESSION',data?.session)
 }catch{
  if(generation!==authGeneration)return
  if(account)clearAccess()
  feedState='error';render()
 }
}
function foreground(event){
 if(document.hidden)return
 if(account)plan()
 // Native player controls, dialogs and other windows can return focus without
 // the page having left the foreground. Don't interrupt an open reader then.
 else if(feedState!=='loading'&&!(event.type==='focus'&&modal.open))loadFeed()
}
$('#refreshFeed').onclick=()=>{if(!account)loadFeed()}
addEventListener('storage',e=>{
 if(e.key!==null&&e.key!=='shimei-auth-v1')return
 if(!e.newValue)return onSession('SIGNED_OUT',null)
 // A storage event may revoke a role, but never proves identity.
 let uid
 try{uid=JSON.parse(e.newValue)?.user?.id}catch{}
 if(account&&account.id!==uid)clearAccess()
 ++authGeneration
 restoreCloud()
})
addEventListener('online',()=>{if(account)plan(50);else restoreCloud()})
addEventListener('offline',()=>{if(account){report('离线保存 · 联网后自动同步','warn');paintVisibility()}})
addEventListener('focus',foreground)
document.addEventListener('visibilitychange',foreground)
addEventListener('pagehide',e=>{if(e.persisted){++authGeneration;clearAccess()}})
addEventListener('pageshow',e=>{if(e.persisted)restoreCloud()})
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
$('#cloudHint').onclick=()=>{if(account)$('#sync').click()}
render()
restoreCloud()
