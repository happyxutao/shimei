// Public mist never enters the journal, its sync queue or its backups.
;(()=>{
 const form=$('#quick'),send=form.querySelector('[type=submit]'),hint=$('#mistHint'),status=$('#mistStatus')
 const prefix='shimei-mist-receipt-v1:',pageSize=30
 // Unconfirmed submissions live only for this page/identity. Never persist a draft.
 const pending=new Map()
 let rows=[],reader,writer,more=false,composing=false,noticeTimer,lastRead=0
 const history=()=>modal.open&&$('#publicMistList')
 const length=text=>Array.from(text).length
 const visibleText=text=>/[^\s\u200b-\u200f\u2060\ufeff]/u.test(text)
 const singleLine=text=>!/[\p{Cc}\p{Cs}\u2028-\u202e\u2066-\u2069]/u.test(text)
 const valid=row=>typeof row?.id==='string'&&/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(row.id)&&
  Number.isSafeInteger(row.seq)&&row.seq>0&&typeof row.by_owner==='boolean'&&
  typeof row.created_at==='string'&&Number.isFinite(Date.parse(row.created_at))&&
  typeof row.body==='string'&&visibleText(row.body)&&singleLine(row.body)&&length(row.body)<=22
 function receipt(id){
  try{
   const value=localStorage.getItem(prefix+id)
   if(/^[0-9a-f]{64}$/.test(value))return value
  }catch{}
  return null
 }
 function forget(id){try{localStorage.removeItem(prefix+id)}catch{}}
 function prepare(body){
  const previous=pending.get(body)
  const id=previous||crypto.randomUUID()
  let proof=null
  if(!account){
   if(previous)proof=receipt(id)
   else{
    const bytes=crypto.getRandomValues(new Uint8Array(32))
    proof=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
    localStorage.setItem(prefix+id,proof)
   }
   if(!proof||receipt(id)!==proof)throw Error()
  }
  pending.set(body,id)
  return {p_id:id,p_body:body,p_receipt:proof}
 }
 // Bound SDK initialization as well as fetch. Never retry writes in the background.
 async function rpc(job,name,args){
  let timer
  const request=async()=>{
   await ensureCloud()
   if(job.signal.aborted||navigator.onLine===false)throw Error()
   const query=cloud.rpc(name,args)
   return unwrap(await (query.abortSignal?query.abortSignal(job.signal):query))
  }
  try{
   const timeout=new Promise((_,reject)=>{
    timer=setTimeout(()=>{job.abort();reject(Error())},12000)
   })
   return await Promise.race([request(),timeout])
  }finally{clearTimeout(timer)}
 }
 function say(text='',warn=false){
  clearTimeout(noticeTimer)
  status.classList.toggle('warn',warn)
  status.textContent=text
  if(text&&!writer)noticeTimer=setTimeout(()=>say(),warn?7000:4800)
 }
 function count(){
  const body=quickText.value.trim(),n=length(body)
  hint.textContent='公开 · '+n+'/22'+(account?'':'　仅用此浏览器可自行删除')
  quickText.setAttribute('aria-invalid',String(n>22||!singleLine(body)))
 }
 function showAction(text){
  if(history())$('#mistAction').textContent=text
  else say(text)
 }
 function busy(){
  send.setAttribute('aria-disabled',String(!!writer))
  if(!history())return
  $('#publicMistList').setAttribute('aria-busy',String(!!reader||!!writer))
  for(const button of all('#publicMistList button,#mistMore,#mistRetry'))button.setAttribute('aria-disabled',String(!!reader||!!writer))
 }
 function item(row){
  const li=document.createElement('li'),copy=document.createElement('div'),text=document.createElement('bdi'),when=document.createElement('time')
  li.dataset.index=row.id;li.tabIndex=-1
  text.textContent=row.body
  when.dateTime=row.created_at
  copy.append(text,when);li.append(copy)
  return li
 }
 function paint(){
  mistLines.set(rows)
  const list=history()
  if(!list)return
  // Reconcile in place, keeping the reader's current control and scroll position.
  const ids=new Set(rows.map(row=>row.id))
  for(const li of [...list.children])if(!ids.has(li.dataset.index)){
   if(li.contains(document.activeElement))(li.nextElementSibling||li.previousElementSibling||$('#mistHeading')).focus({preventScroll:true})
   li.remove()
  }
  rows.forEach((row,i)=>{
   let li=list.children[i]
   if(li?.dataset.index!==row.id){li=item(row);list.insertBefore(li,list.children[i]||null)}
   const mine=!row.by_owner&&!!receipt(row.id)
   const who=row.by_owner?'站主':mine?'我':'游客'
   const when=li.querySelector('time'),del=li.querySelector('button')
   when.textContent=who+' · '+new Date(row.created_at).toLocaleString('zh-CN',{hour12:false})
   if(!account&&!mine)del?.remove()
   else if(!del){
    const button=document.createElement('button')
    button.type='button';button.textContent='删除';button.setAttribute('aria-label','删除这条公开留言')
    button.onclick=()=>remove(row,button)
    li.append(button)
   }
  })
  $('#mistMore').hidden=!more
 }
 async function load(append=false){
  if(writer)return
  reader?.abort()
  const job=reader=new AbortController(),list=history(),start=rows.length
  lastRead=Date.now()
  if(list){
   $('#mistRead').textContent=append?'正在加载更多…':'正在读取公开留言…'
   busy()
  }
  try{
   // Only refetch deeper pages while they are open; use the last seq, not offsets.
   const pages=append||!list?1:Math.max(1,Math.ceil(start/pageSize))
   const next=append?rows.slice():[],ids=new Set(next.map(row=>row.id))
   let hasMore=false
   for(let i=0;i<pages;i++){
    const before=next.at(-1)?.seq??null
    const batch=await rpc(job,'shimei_mist_list',{p_before:before})
    if(reader!==job)return
    if(!Array.isArray(batch)||batch.length>pageSize)throw Error()
    for(const row of batch){
     if(!valid(row)||ids.has(row.id)||row.seq>=(next.at(-1)?.seq??Infinity))throw Error()
     ids.add(row.id);next.push(row)
    }
    hasMore=batch.length===pageSize
    if(!hasMore||!history())break
   }
   rows=next;more=hasMore
   const move=list&&history()===list&&document.activeElement===$(append?'#mistMore':'#mistRetry')
   paint()
   if(list&&history()===list){
    $('#mistRead').textContent=!rows.length?'还没有公开留言。':more?'':'已显示全部公开留言。'
    $('#mistRetry').hidden=true
    if(move)(list.children[append?start:0]||$('#mistRead')).focus()
   }
  }catch{
   if(reader!==job||!list||history()!==list)return
   $('#mistRead').textContent=navigator.onLine===false?'当前离线，请联网后重试。':'未能更新公开留言，请重试。'
   $('#mistMore').hidden=true
   const retry=$('#mistRetry')
   retry.hidden=false;retry.onclick=()=>{if(!reader&&!writer)load(append)}
  }finally{
   if(reader===job){reader=null;busy()}
  }
 }
 function begin(){
  reader?.abort();reader=null
  writer=new AbortController()
  busy()
  return writer
 }
 const errors={
  mist_invalid:'请输入 1–22 个字的单行留言',
  mist_receipt_required:'删除凭据未确认，请检查浏览器存储',
  mist_identity_changed:'身份已变化，请核实后重试',
  mist_repeat:'一分钟内已有相同留言，请稍后再试',
  mist_busy:'留言较多，请一分钟后再试',
  mist_conflict:'留言状态有变化，请查看历史核对'
 }
 async function post(){
  if(composing||writer||modal.open)return
  const draft=quickText.value,body=draft.trim()
  if(!visibleText(body))return say('请先写下留言，不能只留空白',true)
  if(!singleLine(body))return say('请写成一行，不含控制字符',true)
  if(length(body)>22)return say('留言最多 22 个字，请缩短后发送',true)
  if(navigator.onLine===false)return say('当前离线，请联网后再发送',true)
  if(!confirm('公开这条留言？所有人都能看见。\n「'+body+'」'+(account?'':'\n请保留此浏览器的网站数据，以便自行删除。')))return
  const retry=pending.has(body)
  let params
  try{params=prepare(body)}catch{
   return say(account?'无法安全发送，请检查浏览器':'无法保存删除凭据，请开启网站存储',true)
  }
  const job=begin()
  say('正在公开…')
  try{
   const row=await rpc(job,'shimei_mist_post',params)
   if(writer!==job)return
   if(!valid(row)||row.id!==params.p_id||row.by_owner!==!!account||row.body!==body)throw Error()
   pending.delete(body)
   rows=[row,...rows.filter(d=>d.id!==row.id)].sort((a,b)=>b.seq-a.seq)
   if(quickText.value===draft){
    quickText.value=''
    quickText.dispatchEvent(new Event('input',{bubbles:true}))
   }
   writer=null
   paint();say('留言已公开')
   if(!account)thoughts.queue('posted',350)
  }catch(e){
   if(writer!==job)return
   writer=null
   const code=e?.message
   // Only release an unused key after an explicit rejection, never after a timeout.
   if(Object.hasOwn(errors,code)){
    pending.delete(body)
    if(!retry&&!account&&code!=='mist_conflict')forget(params.p_id)
    say(errors[code],true)
   }else say('未确认是否公开，请查历史或重试',true)
  }
  busy();load()
 }
 async function remove(row,button){
  if(writer||reader||!history()||!button.isConnected)return
  const proof=account?null:receipt(row.id)
  if(!account&&(row.by_owner||!proof)){
   showAction('此浏览器无法自行删除这条留言。');paint();return
  }
  if(navigator.onLine===false)return showAction('当前离线，无法删除。')
  if(!confirm('删除公开留言「'+row.body+'」？\n删除后所有人都看不到，不可撤销。'))return
  const job=begin()
  showAction('正在删除…')
  let removed
  try{removed=await rpc(job,'shimei_mist_delete',{p_id:row.id,p_receipt:proof})}catch{}
  if(writer!==job)return
  writer=null
  if(removed===true){
   forget(row.id)
   if(pending.get(row.body)===row.id)pending.delete(row.body)
   rows=rows.filter(d=>d.id!==row.id)
   paint();showAction('留言已删除')
  }else showAction(removed===false?'未删除，留言已移除或没有删除权限。':'删除结果未确认，请刷新核对。')
  busy();load()
 }
 $('#mistHistory').onclick=()=>{
  if(modal.open)return
  $('#mistHistory').focus({preventScroll:true})
  const note=account?'站主可以删除所有公开留言。':'只有站主和发布者可以删除。换浏览器或清除网站数据后，将无法自行删除，只能由站主管理。'
  const legacy=account?'<button type="button" id="oldMistHistory">旧留言·仅自己可见</button>':''
  show(`<div class="pad"><h2 id="mistHeading" tabindex="-1">公开留言历史</h2><p class="hint">${note}</p>${legacy}
   <p class="hint" id="mistAction" role="status"></p><ol id="publicMistList"></ol>
   <p class="hint" id="mistRead" tabindex="-1" role="status">正在读取公开留言…</p>
   <button type="button" class="secondary" id="mistMore" hidden>加载更多</button>
   <button type="button" class="secondary" id="mistRetry" hidden>重试</button></div>`)
  $('#mistHeading').focus({preventScroll:true})
  if(account)$('#oldMistHistory').onclick=mist.history
  $('#mistMore').onclick=()=>{if(!writer&&!reader&&more)load(true)}
  rows=rows.slice(0,pageSize)
  load()
 }
 quickText.addEventListener('compositionstart',()=>composing=true)
 quickText.addEventListener('compositionend',()=>{composing=false;count()})
 quickText.addEventListener('input',()=>{count();if(!writer)say()})
 quickText.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!composing&&!e.isComposing&&e.keyCode!==229)e.preventDefault()
 })
 quickText.addEventListener('paste',e=>{
  if(/[\r\n]/.test(e.clipboardData?.getData('text/plain'))){e.preventDefault();say('请粘贴单行留言',true)}
 })
 send.onclick=e=>{
  e.preventDefault()
  // A keyboard activation on the arrow is explicit; implicit Enter in the input is not.
  if(e.isTrusted&&!e.detail&&document.activeElement===quickText)return
  post()
 }
 function reset(){
  reader?.abort();writer?.abort();reader=writer=null
  pending.clear();composing=false
  quickText.value='';quickText.defaultValue=''
  quickText.dispatchEvent(new Event('input',{bubbles:true}))
  if(history())modal.close()
  rows=rows.slice(0,pageSize)
  busy();load()
 }
 addEventListener('shimei-role',reset)
 addEventListener('storage',e=>{if(history()&&(!e.key||e.key.startsWith(prefix)))paint()})
 addEventListener('online',()=>load())
 addEventListener('focus',()=>{if(!document.hidden&&!reader&&Date.now()-lastRead>1000)load()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()})
 addEventListener('pageshow',e=>{if(e.persisted)load()})
 setInterval(()=>{
  if(!document.hidden&&!$('#hero').hidden&&!modal.open&&!reader&&!writer&&!form.matches(':focus-within')&&!quickText.value&&Date.now()-lastRead>30000)load()
 },60000)
 count();load()
})()
