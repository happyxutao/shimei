// Private cloud. The publishable key only identifies the project. RLS enforces access.
const cloud = supabase.createClient('https://mhnstrsgqibhurehqrnl.supabase.co','sb_publishable_6WLePFm8ulgsGnlSqCgJog_Honmrov0',{
 auth:{storageKey:'shimei-auth-v1',flowType:'implicit',persistSession:true,autoRefreshToken:true}
})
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
const films=cloud.storage.from('films')
const clipPath=(uid,id)=>uid+'/'+id
function unwrap(result){if(result.error)throw result.error;return result.data}
async function playCloud(d){
 const btn=$('#stream')
 btn.disabled=true;btn.textContent='正在加载…'
 try{
  if(!account)throw Error('请先登录')
  const {signedUrl}=unwrap(await films.createSignedUrl(clipPath(account.id,d.clip),3600))
  if(!btn.isConnected)return
  const v=document.createElement('video');v.controls=true;v.playsInline=true;v.className='detail';v.src=signedUrl
  const old=$('#content .detail')
  if(old)old.replaceWith(v);else $('#content').prepend(v)
  btn.textContent='已载入云端视频'
  v.play().catch(()=>{})
 }catch{btn.disabled=false;btn.textContent='重试播放';error(Error('原片尚未上传或网络不可用，请在原设备检查同步状态。'))}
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
async function exchange(){
 if(syncing||!account||!navigator.onLine)return
 const user=account, uid=user.id
 const active=()=>account?.id===uid
 syncing=true;changed=false;report('正在同步…','working')
 try{
  await refresh()
  const remote=new Map()
  for(let start=0;;start+=500){
   const batch=unwrap(await cloud.from('journal').select('id,rev,media').order('id').range(start,start+499))
   for(const row of batch)remote.set(row.id,row)
   if(batch.length<500)break
  }
  const local=new Map(items.map(d=>[d.id,d]))
  let skipped=0,problems=0
  for(const id of new Set([...local.keys(),...remote.keys()])){
   if(!active())return
   let d=local.get(id),r=remote.get(id)
   if(r&&(!d||r.rev>d.rev)){
    const row=unwrap(await cloud.from('journal').select('entry,media,rev').eq('id',id).single())
    const incoming=validate(row.entry)
    if(incoming.id!==id||incoming.rev!==row.rev)throw Error('invalid row')
    if(!active())return
    if(d?.video&&incoming.clip===d.clip)incoming.video=d.video
    const current=items.find(i=>i.id===id)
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
    const result=r?await cloud.from('journal').update(data).eq('id',id).eq('rev',r.rev).select('id'):await cloud.from('journal').insert(data).select('id')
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
  if(active())report(e.code==='42501'?'没有访问权限，请核对账号':'未完成同步 · 已保留本机手记，将自动重试','warn')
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

cloud.auth.onAuthStateChange((event,session)=>{
 const old=account
 account=session?.user||null
 if(account){
  localStorage.shimeiOwner=account.id
  if(!old&&$('#login'))modal.close()
  if(!old){render();report('正在连接…','working');plan(0)}
 }else if(locked()){
  if(modal.open)modal.close()
  clearTimeout(scheduleId);knownClips.clear();report('请重新登录','warn');render()
 }else report('登录后自动同步')
})
addEventListener('online',()=>plan(50))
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
  if(manual&&updateButton.hidden)notice('已是最新版本 · '+release/10)
 }catch{
  if(manual)notice('无法检查版本，请联网后重试')
 }finally{
  checking=false;checkButton.disabled=false;checkButton.textContent='检查更新 · '+release/10
 }
}
checkButton.onclick=()=>checkVersion(true)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()})
addEventListener('pageshow',e=>{if(e.persisted)checkVersion()})
addEventListener('online',()=>{lastCheck=0;checkVersion()})
if('serviceWorker' in navigator&&location.protocol==='https:'){
 navigator.serviceWorker.addEventListener('message',e=>showUpdate(e.data?.release))
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
}
})()
$('#cloudHint').onclick=()=>$('#sync').click()
refresh()
