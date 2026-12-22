// A deliberately older local copy of this reader must be able to reach the signed release.
'use strict'
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const assert=require('node:assert/strict'),crypto=require('node:crypto')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const {number}=require('../src/update-channel')
const root=path.join(__dirname,'../dist')
const build=require('../dist/update/build.json')
const rawBook=fs.readFileSync(path.join(root,'update/parts/book.json'))
function priorReader(){
 const n=number(build.version)-1
 const version=[Math.floor(n/1e6),Math.floor(n/1e3)%1e3,n%1e3].join('.')
 const {html,...info}=structuredClone(build)
 const data=fs.readFileSync(path.join(root,'h5/index.html'),'utf8')
 const book=JSON.parse(rawBook)
 book.program+=';document.documentElement.dataset.prior="true";'
 const changed=JSON.stringify(book).replace(/</g,'\\u003c')
 const newInfo=JSON.stringify(info)
 info.version=version
 info.parts.book={bytes:Buffer.byteLength(changed),sha256:crypto.createHash('sha256').update(changed).digest('hex')}
 assert.ok(data.includes(newInfo)&&data.includes(rawBook.toString()))
 return data.replace(newInfo,()=>JSON.stringify(info)).replace(rawBook.toString(),()=>changed)
}
async function run(){
 const live=process.argv.includes('--public')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sticker-channel-'))
 const b=await chromium.launch()
 try{
  const file=path.join(dir,'reader.html')
  fs.writeFileSync(file,priorReader())
  const p=await b.newPage({viewport:{width:1440,height:810}})
  p.setDefaultTimeout(35000)
  const errors=[],traffic=[],responses=[]
  const snap=()=>p.evaluate(()=>StickerUpdate.snapshot())
  const act=k=>p.locator('[data-do="'+k+'"]').first().click()
  const ready=()=>p.waitForSelector('#loader[hidden]',{state:'attached'})
  const shot=async name=>{
   if(process.env.TESTDIR)await p.screenshot({path:path.join(process.env.TESTDIR,name+'.png'),animations:'disabled'})
  }
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(/^https:/.test(r.url()))responses.push(r.status())})
  await p.route(/^https?:/,route=>{
   const req=route.request(),u=new URL(req.url())
   const isApi=u.origin==='https://api.github.com',isRaw=u.origin==='https://raw.githubusercontent.com'
   const kind=u.pathname.endsWith('/stable.json')?'manifest':'part'
   if(!(isApi||isRaw)||req.method()!=='GET'||req.headers().cookie||req.headers().referer||req.headers().authorization){
    errors.push('Unexpected outgoing request')
    return route.abort()
   }
   traffic.push(kind)
   if(live)return route.continue()
   const bytes=kind==='manifest'?fs.readFileSync(path.join(root,'update/stable.json')):rawBook
   const body=kind==='manifest'?JSON.stringify({encoding:'base64',content:bytes.toString('base64'),
    html_url:'https://github.com/fixture/Once-Upon-a-Sticker/blob/updates/stable.json'}):bytes
   return route.fulfill({body,headers:{'Access-Control-Allow-Origin':'*'}})
  })
  await p.goto(pathToFileURL(file).href);await ready()
  assert.equal(await p.locator('html').getAttribute('data-prior'),'true')
  assert.ok(number((await snap()).version)<number(build.version))
  await act('prefs');await act('updates');await act('checkUpdate')
  await p.waitForFunction(()=>!['checking','idle'].includes(StickerUpdate.snapshot().status))
  const offered=await snap()
  assert.equal(offered.status,'available',offered.message)
  assert.equal(offered.next,build.version)
  assert.equal(offered.bytes,rawBook.length)
  await shot('offered')
  await act('downloadUpdate')
  await p.waitForFunction(()=>['ready','error'].includes(StickerUpdate.snapshot().status))
  const downloaded=await snap()
  assert.equal(downloaded.status,'ready',downloaded.message)
  assert.equal(downloaded.received,rawBook.length)
  await shot('downloaded')
  await p.context().setOffline(true)
  await Promise.all([p.waitForEvent('load'),act('applyUpdate')])
  await ready()
  assert.equal((await snap()).version,build.version)
  assert.equal(await p.locator('html').getAttribute('data-prior'),null)
  assert.equal(await p.locator('#shelf .vol').count(),3)
  await shot('applied')
  await p.reload();await ready()
  assert.equal((await snap()).version,build.version)
  await act('prefs');await act('updates');await shot('offline-relaunch')
  assert.deepEqual(errors,[])
  assert.deepEqual(traffic,['manifest','part'])
  assert.deepEqual(responses,[200,200])
  console.log('PASS',live?'public':'local','signed reader upgrade to',build.version,'·',rawBook.length,'bytes · offline relaunch OK')
 }finally{await b.close();fs.rmSync(dir,{recursive:true,force:true})}
}
module.exports={priorReader}
if(require.main===module)run().catch(e=>{console.error(e.stack?.slice(0,660));process.exitCode=1})
