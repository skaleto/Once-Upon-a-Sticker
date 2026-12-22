// Immutable launcher. It owns the public key, cache, network paths and trial boot.
// A saved run and the album database stay on the original page origin.
;(async function(){
'use strict'
const {verify,part,parts,number,canSwitch}=StickerChannel
const config=JSON.parse(document.getElementById('sticker-config').textContent)
const base=number(config.version),api='https://api.github.com/repositories/'+config.repository+'/'
const prefix='sticker.reader.'+config.runtime
const onDevice=/Sticker(Android|Mac|Windows)\//.test(navigator.userAgent)
let storage=true
function get(key){
 try{return localStorage.getItem(key)}catch{storage=false;return null}
}
function put(key,value){
 try{localStorage.setItem(key,value)}catch{storage=false;throw Error('storage')}
}
function pointers(){
 let p
 try{p=JSON.parse(get(prefix))}catch{}
 const valid={}
 for(const key of ['active','previous','pending','trial','apply','blocked','notice']){
  if(Number.isSafeInteger(p?.[key])&&p[key]>base)valid[key]=p[key]
 }
 return valid
}
function remember(p){put(prefix,JSON.stringify(p))}
function safeSave(){
 const saved=get('shiyi.album.1:save')
 return storage&&canSwitch(saved)
}
const opt=get('sticker.auto')
const state={status:'idle',version:config.version,next:'',notes:'',bytes:0,received:0,
 auto:opt===null?onDevice||location.protocol==='https:':opt==='yes'}
let safeGame=()=>false,notify=()=>{},controller=null,offer=null
let current=config,localParts={},watchdog,activeNumber=base
const set=(status,fields={})=>{Object.assign(state,fields,{status});notify()}
const snapshot=()=>({...state,canApply:safeGame()&&safeSave()})
const encoder=new TextEncoder()
let connection
function openCache(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const req=indexedDB.open('sticker.updates',1)
  const timer=setTimeout(()=>reject(Error('storage')),7000)
  req.onupgradeneeded=()=>req.result.createObjectStore('packs')
  req.onsuccess=()=>{clearTimeout(timer);resolve(req.result)}
  req.onerror=req.onblocked=()=>{clearTimeout(timer);reject(Error('storage'))}
 })
 return connection
}
async function store(mode,job){
 const db=await openCache()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('packs',mode)
  const request=job(tx.objectStore('packs'))
  const timer=setTimeout(()=>{try{tx.abort()}catch{};reject(Error('storage'))},12000)
  tx.oncomplete=()=>{clearTimeout(timer);resolve(request?.result)}
  tx.onabort=tx.onerror=()=>{clearTimeout(timer);reject(Error('storage'))}
 })
}
function prune(){
 const p=pointers(),keep=new Set([p.active,p.previous,p.pending,p.trial].filter(Boolean).map(k=>prefix+'-'+k))
 return store('readwrite',s=>{
  const cursor=s.openKeyCursor()
  cursor.onsuccess=()=>{
   const c=cursor.result
   if(!c)return
   if(typeof c.key==='string'&&c.key.startsWith(prefix+'-')&&!keep.has(c.key))s.delete(c.key)
   c.continue()
  }
 })
}
async function checked(envelope){
 const data=await verify(envelope,config.publicKey)
 return {...data,id:number(data.version),envelope}
}
function changed(data,against){
 return parts.filter(k=>data.files[k].sha256!==(against.files||against.parts)[k].sha256)
}
async function cached(id){
 const pack=await store('readonly',s=>s.get(prefix+'-'+id))
 const data=await checked(pack.envelope)
 if(data.id!==id||data.runtime!==config.runtime)throw Error('invalid')
 const verified={}
 for(const k of changed(data,config)){
  if(typeof pack.data[k]!=='string')throw Error('invalid')
  verified[k]=await part(encoder.encode(pack.data[k]),data.files[k])
 }
 return {data,verified}
}
async function receive(url,max,signal,progress){
 const headers=url.startsWith(api+'git/blobs/')?{Accept:'application/vnd.github.raw+json'}:{}
 const res=await fetch(url,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',
  headers,referrerPolicy:'no-referrer',signal})
 if(res.status===403||res.status===429)throw Error('busy')
 if(!res.ok||!res.body)throw Error('network')
 const reader=res.body.getReader(),chunks=[]
 let bytes=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  bytes+=value.byteLength
  if(bytes>max){await reader.cancel();throw Error('invalid')}
  chunks.push(value);progress?.(bytes)
 }
 const result=new Uint8Array(bytes)
 let offset=0
 for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length}
 return result
}
// Resolve the public repository once by ID. Only cache its public path, never a token or a redirect.
const sourceKey='sticker.public.'+config.repository
function rawSource(){
 const owner=get(sourceKey)
 return owner&&/^[a-zA-Z0-9-]{1,39}$/.test(owner)?
  'https://raw.githubusercontent.com/'+owner+'/Once-Upon-a-Sticker/updates/':''
}
async function latest(signal){
 const raw=rawSource()
 if(raw){
  try{
   const bytes=await receive(raw+'stable.json',65536,signal)
   return await checked(JSON.parse(new TextDecoder().decode(bytes)))
  }catch{if(signal.aborted)throw Error('network')}
 }
 const bytes=await receive(api+'contents/stable.json?ref=updates',100000,signal)
 try{
  const response=JSON.parse(new TextDecoder().decode(bytes))
  const envelope=response.encoding==='base64'?JSON.parse(atob(response.content)):response
  const data=await checked(envelope)
  const owner=/^https:\/\/github\.com\/([a-zA-Z0-9-]{1,39})\/Once-Upon-a-Sticker\/blob\/updates\/stable\.json$/.exec(response.html_url||'')?.[1]
  if(owner&&!signal.aborted)put(sourceKey,owner)
  return data
 }catch{throw Error('invalid')}
}
async function fetchPart(key,ref,signal,progress){
 const raw=rawSource()
 if(raw){
  try{
   const file=await receive(raw+'parts/'+key+'.json',ref.bytes,signal,progress)
   return await part(file,ref)
  }catch{if(signal.aborted)throw Error('network')}
 }
 // The branch CDN may still have a previous file. Address the exact object in that case.
 return part(await receive(api+'git/blobs/'+ref.blob,ref.bytes,signal,progress),ref)
}
const info=data=>({next:data.version,notes:data.notes})
const errors={busy:'更新服务暂时繁忙，晚点再试。',storage:'无法保存更新，请检查可用空间。',invalid:'更新文件没通过校验，已保留原版。',unsupported:'当前浏览器不支持更新，请用新版浏览器打开。'}
async function task(action){
 if(controller)return
 const cancel=new AbortController()
 controller=cancel
 const timer=setTimeout(()=>cancel.abort(),action==='check'?12000:150000)
 const stale=()=>controller!==cancel||cancel.signal.aborted
 try{
  if(!storage||!globalThis.crypto?.subtle||!globalThis.indexedDB)throw Error('unsupported')
  if(action==='check'){
   if(pointers().pending)return
   set('checking',{next:'',notes:'',bytes:0,received:0})
   const candidate=await latest(cancel.signal)
   if(stale())throw Error('network')
   const p=pointers()
   put(prefix+'.checked',String(Date.now()))
   if(candidate.id<=activeNumber){
    if(candidate.id===activeNumber){
     if(candidate.runtime!==config.runtime)return set('full',info(candidate))
     if(changed(candidate,current).length)throw Error('invalid')
    }
    return set('current')
   }
   if(candidate.id<=(p.blocked||0))return set('rollback')
   if(candidate.runtime!==config.runtime)return set('full',info(candidate))
   offer=candidate
   const bytes=changed(offer,current).filter(k=>offer.files[k].sha256!==config.parts[k].sha256)
     .reduce((n,k)=>n+offer.files[k].bytes,0)
   set('available',{...info(offer),bytes})
  }else if(action==='download'&&offer&&state.status==='available'){
   const target=offer,data={}
   set('downloading',{received:0})
   let received=0,notified=-1
   for(const k of changed(target,config)){
    const ref=target.files[k]
    if(localParts[k]&&ref.sha256===current.files[k].sha256){
     data[k]=localParts[k]
     continue
    }
    data[k]=await fetchPart(k,ref,cancel.signal,n=>{
     const done=received+n,pct=Math.floor(done*100/Math.max(1,state.bytes))
     if(!stale()&&pct>notified){notified=pct;set('downloading',{received:done})}
    })
    if(stale())throw Error('network')
    received+=ref.bytes
   }
   if(stale())throw Error('network')
   set('verifying',{received})
   await store('readwrite',s=>s.put({envelope:target.envelope,data},prefix+'-'+target.id))
   await cached(target.id)
   const p=pointers()
   if(stale()||p.trial||p.pending||target.id<=Math.max(p.active||base,p.blocked||0))throw Error('network')
   p.pending=target.id
   remember(p)
   set('ready')
  }
 }catch(e){
  if(controller===cancel)set('error',{message:errors[e.message]||'暂时连不上更新服务，可以继续玩。'})
 }finally{
  clearTimeout(timer)
  if(controller===cancel)controller=null
 }
}
function cancel(){
 if(!controller||!['checking','downloading'].includes(state.status))return
 controller.abort();controller=null
 set(state.status==='checking'?'idle':'available',{received:0})
}
function apply(){
 const p=pointers()
 if(state.status!=='ready'||!p.pending||p.pending!==number(state.next)||p.pending<=Math.max(p.active||base,p.blocked||0)||
    !safeGame()||!safeSave()||p.trial)return
 try{
  p.apply=p.pending;remember(p);set('applying');location.reload()
 }catch{set('error',{message:errors.storage})}
}
function reject(id,reload=false){
 const p=pointers()
 if(id===p.active){p.active=p.previous;delete p.previous}
 if(id===p.pending)delete p.pending
 if(id===p.trial)delete p.trial
 delete p.apply
 p.blocked=Math.max(id,p.blocked||0)
 if(reload)p.notice=id
 remember(p)
 state.status='rollback'
}
let healthy=false
function failed(){
 if(healthy)return
 clearTimeout(watchdog)
 if(activeNumber>base){
  try{reject(activeNumber,true);location.reload();return}catch{}
 }
 document.body.textContent='这次没能打开画册，请重新打开游戏。'
}
function booted(available,change){
 if(healthy)return
 safeGame=available;notify=change
 const p=pointers()
 const activated=p.trial===activeNumber
 if(activated){
  p.previous=p.active;p.active=activeNumber
  delete p.trial;delete p.pending;delete p.apply
  remember(p)
 }
 healthy=true;clearTimeout(watchdog);window.removeEventListener('error',failed)
 if(p.active||p.blocked)prune().catch(()=>{})
 if(p.pending){
  cached(p.pending).then(pack=>set('ready',info(pack.data))).catch(()=>{
   const next=pointers()
   if(next.pending===p.pending){delete next.pending;delete next.apply;try{remember(next)}catch{}}
   set('error',{message:errors.invalid})
  })
 }else if(state.auto&&state.status!=='rollback'&&Date.now()-Number(get(prefix+'.checked')||0)>3600000){
  setTimeout(()=>{if(state.auto&&state.status==='idle')task('check')},1500)
 }
 notify()
 return activated
}
function toggle(){
 try{put('sticker.auto',state.auto?'no':'yes');state.auto=!state.auto;notify()}
 catch{set('error',{message:errors.storage})}
}
const update=Object.freeze({snapshot,booted,failed,apply,toggle,cancel,check:()=>task('check'),download:()=>task('download')})
Object.defineProperty(window,'StickerUpdate',{value:update})
function launch(){
 const read=k=>JSON.parse(localParts[k]??document.getElementById('part-'+k).textContent)
 const book=read('book'),fonts=read('fonts')
 window.ART=Object.assign({},...parts.filter(k=>k.startsWith('art')).map(read))
 window.SFX=Object.assign(read('sounds'),...parts.filter(k=>k.startsWith('music')).map(read))
 document.getElementById('book-style').textContent=book.style.replace(/src: ?font\(([\w-]+)\)/g,(_,name)=>'src:url("'+fonts[name]+'") format("woff2")')
 document.body.innerHTML=book.markup
 for(const [id,value] of [['soundSources',book.songs],['fontLicenses',book.lic]]){
  const el=document.createElement('script')
  el.type='text/plain';el.id=id;el.textContent=value;document.body.append(el)
 }
 if(activeNumber>base){
  watchdog=setTimeout(failed,45000)
  window.addEventListener('error',failed,{once:true})
 }
 const program=document.createElement('script')
 program.textContent=book.program
 document.body.append(program)
 program.remove()
}
async function prepare(){
 let p=pointers()
 if(p.notice){state.status='rollback';delete p.notice;remember(p)}
 if(p.trial){reject(p.trial);p=pointers()}
 if(p.apply&&p.apply===p.pending&&safeSave()){
  p.trial=p.pending;delete p.apply;remember(p)
 }
 for(let attempt=0;attempt<3&&(p.trial||p.active);attempt++){
  const id=p.trial||p.active
  try{
   const pack=await cached(id)
   current=pack.data;activeNumber=id;localParts=pack.verified
   state.version=current.version
   return
  }catch{
   reject(id);p=pointers()
  }
 }
}
try{await prepare()}catch{state.status='error';state.message=errors.storage}
try{launch()}catch{failed()}
})()
