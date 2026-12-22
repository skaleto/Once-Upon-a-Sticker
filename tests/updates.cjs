// Real packaged game, disposable signing key, simulated HTTPS. No production key or network required.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto')
const {pathToFileURL}=require('node:url')
const home=path.resolve(__dirname,'..')
const html=fs.readFileSync(path.join(home,'dist/h5/index.html'),'utf8')
const config=require('../dist/update/build.json')
const book=require('../dist/update/parts/book.json')
const {parts,number}=require('../src/update-channel')
const {privateKey,publicKey}=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'})
const key=publicKey.export({type:'spki',format:'der'}).toString('base64')
const api='https://api.github.com/repositories/'+config.repository+'/'
const meta=api+'contents/stable.json?ref=updates'
const cdn='https://raw.githubusercontent.com/fixture/Once-Upon-a-Sticker/updates/'
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
const blob='a'.repeat(40),url=api+'git/blobs/'+blob
const base=number(config.version),v=i=>[Math.floor(i/1e6),Math.floor(i/1000)%1000,i%1000].join('.')
const marker='document.documentElement.dataset.loadedEdition="updated";'
function fixture(id=base+1,program=marker+book.program,runtime=config.runtime){
 const content=Buffer.from(JSON.stringify({...book,program}))
 const files=Object.fromEntries(parts.map(k=>[k,{...config.parts[k],blob}]))
 files.book={bytes:content.length,sha256:hash(content),blob}
 const data=Buffer.from(JSON.stringify({schema:1,app:'once-upon-a-sticker',channel:'stable',version:v(id),runtime,
  notes:'测试 <img src=x onerror=alert()> 新贴纸。',files}))
 const envelope={payload:data.toString('base64'),signature:crypto.sign('sha256',data,{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')}
 return {content,envelope}
}
function metadata(envelope){
 return JSON.stringify({content:Buffer.from(JSON.stringify(envelope)).toString('base64'),encoding:'base64',
   html_url:'https://github.com/fixture/Once-Upon-a-Sticker/blob/updates/stable.json'})
}
async function test(){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'sticker-updates-'))
 const b=await chromium.launch()
 try{
  const file=path.join(directory,'index.html')
  assert.equal(html.split(config.publicKey).length,2)
  fs.writeFileSync(file,html.replace(config.publicKey,key))
  const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
  p.setDefaultTimeout(9000)
  let mode='offline',data=fixture(),slow
  const errors=[],requests=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('dialog',d=>{errors.push('unexpected dialog');return d.dismiss()})
  await p.route(/^https?:/,async route=>{
   const r=route.request(),to=r.url()
   requests.push(to)
   if(r.method()!=='GET'||r.headers().cookie||r.headers().authorization||r.headers().referer)errors.push('unexpected outbound data')
   const serve=(body,status=200)=>route.fulfill({status,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body}).catch(()=>{})
   if(![meta,url,cdn+'stable.json',cdn+'parts/book.json'].includes(to))errors.push(to)
   if(mode==='offline')return route.abort()
   if(mode==='rate')return serve('{}',403)
   if(to.endsWith('stable.json')||to===meta){
    const envelope=mode==='signature'?{...data.envelope,signature:'AQID'}:data.envelope
    return serve(to===meta?metadata(envelope):JSON.stringify(envelope))
   }
   if(mode==='slow')return new Promise(resolve=>{slow=()=>{route.abort().catch(()=>{});resolve()}})
   const bytes=Buffer.from(data.content)
   if(mode==='corrupt'||mode==='stale'&&to!==url)bytes[1]^=1
   return serve(bytes)
  })
  const button=name=>p.locator('[data-do="'+name+'"]').first()
  const act=name=>button(name).click()
  const ready=()=>p.waitForSelector('#loader[hidden]',{state:'attached'})
  const status=name=>p.locator('.updates[data-status="'+name+'"]').waitFor()
  const snap=()=>p.evaluate(()=>StickerUpdate.snapshot())
  const open=async()=>{await act('prefs');await act('updates')}
  const shot=async name=>{
   if(process.env.TESTDIR)await p.screenshot({animations:'disabled',path:path.join(process.env.TESTDIR,'update-'+name+'.png')})
  }
  const reboot=async()=>{
   await Promise.all([p.waitForEvent('load'),act('applyUpdate')])
   await ready()
  }
  const saved=()=>p.evaluate(()=>localStorage.getItem('shiyi.album.1:save'))
  await p.goto(pathToFileURL(file).href)
  await ready()
  assert.deepEqual(requests,[],'本地 H5 默认离线')
  assert.equal((await snap()).auto,false)
  await open()
  await act('checkUpdate');await status('error')
  assert.deepEqual(requests,[meta])
  await act('close');await act('close')
  assert.equal(await p.locator('#shelf .vol').count(),3)
  await open()
  mode='rate';await act('checkUpdate');await status('error')
  assert.match((await snap()).message,/繁忙/)
  mode='signature';await act('checkUpdate');await status('error')
  assert.match((await snap()).message,/校验/)
  assert.ok(requests.every(to=>to===meta),'拒绝错误签名后不下载，也不记住地址')
  mode='ok';data=fixture(base+1,book.program,'0'.repeat(64))
  await act('checkUpdate');await status('full')
  assert.equal(await button('downloadUpdate').count(),0)
  data=fixture()
  await act('checkUpdate');await status('available')
  assert.equal(requests.at(-1),cdn+'stable.json')
  assert.equal(await p.locator('.edition-notes img').count(),0)
  assert.equal((await snap()).bytes,data.content.length)
  mode='slow';await act('downloadUpdate');await status('downloading')
  await act('cancelUpdate');await status('available')
  slow?.()
  mode='corrupt';await act('downloadUpdate');await status('error')
  assert.match((await snap()).message,/校验/)
  assert.deepEqual(requests.slice(-2),[cdn+'parts/book.json',url])
  await act('close');await act('close')
  await act('book:0')
  await p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked')&&localStorage.getItem('shiyi.album.1:save'))
  const progress=await saved()
  assert.equal(JSON.parse(progress).phase,'shop')
  mode='stale'
  await open();await act('checkUpdate');await status('available')
  await act('downloadUpdate');await status('ready')
  assert.deepEqual(requests.slice(-2),[cdn+'parts/book.json',url])
  assert.equal(await button('applyUpdate').isDisabled(),true)
  await shot('in-game')
  await act('close');await act('close');await act('home')
  assert.equal(await saved(),progress)
  const notice=button('newEdition')
  assert.equal(await notice.locator('span').textContent(),'更新已下载')
  await p.evaluate(()=>document.fonts.ready)
  const fits=await notice.evaluate(el=>{
   const span=el.querySelector('span'),label=span.textContent
   const range=document.createRange()
   const results=[label,'正在检查文件'].map(text=>{
    span.textContent=text
    range.selectNodeContents(span)
    return range.getBoundingClientRect().height<el.getBoundingClientRect().height*.7 &&
     el.scrollWidth<=el.clientWidth && span.scrollWidth<=span.clientWidth
   })
   span.textContent=label
   return results
  })
  assert.deepEqual(fits,[true,true],'首页下载提示和最长的检查提示都应完整显示在一行')
  await shot('notice')
  await act('newEdition');await status('ready')
  assert.notEqual(await p.locator('.sheet.updates').evaluate(el=>getComputedStyle(el,'::before').backgroundColor),
   'rgba(0, 0, 0, 0)','纸纹加载期间更新窗口也应有底色')
  assert.equal(await button('applyUpdate').isDisabled(),true,'回到首页仍保护未完成的一局')
  await p.evaluate(()=>StickerUpdate.apply())
  assert.equal(await saved(),progress)
  mode='offline'
  const before=requests.length
  await p.reload();await ready()
  await act('newEdition');await status('ready')
  assert.equal(await button('applyUpdate').isDisabled(),true)
  assert.equal(await saved(),progress)
  // Replace only this isolated test save with an ended run.
  await p.evaluate(()=>{
   const key='shiyi.album.1:save'
   const s=JSON.parse(localStorage.getItem(key))
   s.phase='victory'
   localStorage.setItem(key,JSON.stringify(s))
  })
  const ended=await saved()
  const collection=await p.evaluate(()=>localStorage.getItem('shiyi.album.1:record'))
  await act('close');await act('newEdition');await status('ready')
  await shot('ready')
  await reboot()
  assert.equal(await p.locator('html').getAttribute('data-loaded-edition'),'updated')
  assert.ok((await p.locator('#toasts').innerText()).includes(v(base+1)),'重启后告诉玩家已经更新到哪一版')
  assert.equal((await snap()).version,v(base+1))
  assert.equal(await saved(),ended)
  assert.equal(await p.evaluate(()=>localStorage.getItem('shiyi.album.1:record')),collection)
  await p.reload();await ready()
  assert.equal((await snap()).version,v(base+1))
  assert.equal(await p.locator('#toasts').innerText(),'','之后启动不重复提醒')
  assert.equal(requests.length,before,'离线启动时不需要重下更新')
  mode='ok';data=fixture(base)
  await open();await act('checkUpdate');await status('current')
  assert.equal((await snap()).version,v(base+1),'不允许倒退到旧版')
  data=fixture(base+2,'StickerUpdate.failed()')
  await act('checkUpdate');await status('available')
  const start=requests.length
  await act('downloadUpdate');await status('ready')
  assert.deepEqual(requests.slice(start),[cdn+'parts/book.json'],'仅需下载发生变化的部分')
  await reboot()
  assert.equal((await snap()).version,v(base+1),'启动失败时恢复到最近能打开的版本')
  assert.equal((await snap()).status,'rollback')
  assert.equal(await saved(),ended)
  await act('newEdition');await act('checkUpdate');await status('rollback')
  await act('toggleUpdates')
  assert.equal((await snap()).auto,true)
  await act('toggleUpdates')
  assert.equal((await snap()).auto,false)
  await p.evaluate(async prefix=>{
   // Simulate silent corruption on disk. A previously verified cache is not trusted on the next boot.
   const id=JSON.parse(localStorage.getItem(prefix)).active
   const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('sticker.updates',1)
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
   })
   await new Promise((resolve,reject)=>{
    const tx=db.transaction('packs','readwrite'),store=tx.objectStore('packs'),k=prefix+'-'+id
    const get=store.get(k)
    get.onsuccess=()=>{const pack=get.result;pack.data.book+=' ';store.put(pack,k)}
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)
   })
   db.close()
  },'sticker.reader.'+config.runtime)
  mode='offline'
  await p.reload();await ready()
  assert.equal((await snap()).version,config.version)
  assert.equal((await snap()).status,'rollback')
  assert.equal(await saved(),ended)
  assert.equal(await p.locator('html').getAttribute('data-loaded-edition'),null)
  assert.equal((await snap()).auto,false)
  const native=await b.newPage({userAgent:'StickerAndroid/1',viewport:{width:960,height:540}})
  let checks=0
  await native.route(/^https?:/,route=>{
   assert.equal(route.request().url(),meta)
   checks++
   return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},body:metadata(fixture().envelope)})
  })
  await native.goto(pathToFileURL(file).href)
  assert.equal(await native.evaluate(()=>StickerUpdate.snapshot().auto),true)
  await native.waitForSelector('#library .updates-entry',{timeout:9000})
  assert.equal(checks,1)
  assert.equal(await native.locator('#dialog[hidden]').count(),1,'不弹窗打断玩家')
  await native.locator('[data-do=newEdition]').click()
  await native.locator('[data-do=toggleUpdates]').click()
  await native.reload();await native.waitForSelector('#loader[hidden]',{state:'attached'})
  await native.waitForTimeout(1800)
  assert.equal(await native.evaluate(()=>StickerUpdate.snapshot().auto),false)
  assert.equal(checks,1)
  const limited=await b.newPage()
  await limited.addInitScript(()=>{
   Object.defineProperty(globalThis,'indexedDB',{value:undefined})
   Object.defineProperty(globalThis,'localStorage',{get(){throw Error('Storage unavailable')}})
  })
  await limited.goto(pathToFileURL(file).href)
  await limited.waitForSelector('#loader[hidden]',{state:'attached'})
  assert.equal(await limited.locator('#shelf .vol').count(),3,'即使不能缓存也能启动游戏')
  await limited.evaluate(()=>StickerUpdate.check())
  assert.equal(await limited.evaluate(()=>StickerUpdate.snapshot().status),'error')
  assert.deepEqual(errors,[])
  console.log('PASS update prompts, cancellation, integrity, CDN fallback, safe saves, offline restart and automatic rollback')
 }finally{await b.close();fs.rmSync(directory,{recursive:true,force:true})}
}
test().catch(e=>{console.error(e.stack?.slice(0,1150));process.exitCode=1})
