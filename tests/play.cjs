// Headless end-to-end. Reads the normal saved game and routes all input through visible controls.
// No test-only commands, coins or special decks are used by the shipped game.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const R=require('../src/rules'),D=require('../src/tales'),{best}=require('./balance.cjs')
const dest=process.env.TESTDIR||__dirname
const url=pathToFileURL(path.resolve(__dirname,'../dist/h5/index.html')).href
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function open(browser,width=1366,height=768){
 const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true})
 const p=await ctx.newPage(),errors=[]
 p.setDefaultTimeout(5500)
 p.on('pageerror',e=>errors.push(e.stack.slice(0,320)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 const wait=ms=>p.waitForTimeout(ms)
 const ready=async()=>{await p.waitForSelector('#loader[hidden]',{state:'attached'});await wait(330)}
 await p.goto(url);await ready()
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('shiyi.album.1:save')))
 const field=s=>p.locator(s).first()
 const pos=async (x,y)=>{
  const b=await field('#stage').boundingBox();return [b.x+b.width*x/1600,b.y+b.height*y/900]
 }
 const shot=async file=>p.screenshot({path:path.join(dest,file+'.png')})
 const tap=async s=>field(s).click()
 const act=k=>tap('[data-do="'+k+'"]')
 const unlock=async()=>p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
 const drop=async (el,x,y,rot=0)=>{
  await field(el).evaluate(el=>Promise.all(el.getAnimations().filter(a=>a.id==='stall-ready').map(a=>a.finished.catch(()=>{}))))
  await p.waitForFunction(s=>!document.querySelector(s)?.matches('.dealing:disabled'),el)
  const b=await field(el).boundingBox()
  assert.ok(b,el)
  const m=p.mouse
  const [_,endY]=await pos(0,865)
  await m.move(b.x+b.width/2,Math.min(endY,b.y+.5*b.height))
  await m.down()
  await m.move(...await pos(x,y),{steps:3})
  if(rot){await m.wheel(0,rot);await wait(70)}
  await m.up();await wait(130)
 }
 const store=async (on=true)=>{
  await unlock()
  if((await field('[data-do=shop]').getAttribute('aria-expanded')==='true')!==on){
   await act('shop');await wait(on?485:112)
  }
  if(!on)await field('#market').waitFor({state:'hidden'})
  if(on)await p.waitForFunction(()=>!document.querySelector('#market').getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect.getTiming().iterations!==Infinity))
 }
 const buy=async (from,uid,x,y)=>{
   await store(from==='shop')
   if(from==='bag'){
     const entries=(await state()).bag,page=Math.floor(entries.findIndex(c=>c.uid===uid)/7)
     let j=0
     while(await field('#hand [data-card="'+uid+'"]').count()===0&&j++<entries.length/7){
       const first=await field('#hand .card').getAttribute('data-card')
       const index=entries.findIndex(c=>String(c.uid)===first)
       await act('shelf:'+(page*7>index?'1':'-1'))
     }
   }
   await drop('.card[data-from="'+from+'"][data-card="'+uid+'"]',x,y)
   const r=await state()
   assert.ok(r.board.find(p=>p.uid===uid),'could not place '+from+' '+uid)
 }
 const flip=async k=>{
  await store(false)
  const before=await state()
  if(k===before.page)return
  await act('paper');await wait(150);await act('paper:'+k);await unlock();await wait(80)
  const r=await state()
  assert.equal(r.page,k)
 }
 const fight=async (capture=false)=>{
  await store(false)
  await p.mouse.move(...await pos(510,105))
  const r=await state(),s=R.score(r)
  assert.equal(await field('#damage').count(),0,'Animated hit counter belongs to combat')
  assert.equal(await field('#forecast').innerText(),s.damage.toLocaleString('en-US'),'Forecast must equal settlement')
  await act('fight')
  assert.equal(await field('.ask').count(),0,'Outcomes must never be predicted')
  await p.waitForSelector('.actionsLive')
  if(capture)await wait(580)
  await act('skip')
  await p.waitForSelector('.outcome')
  await wait(130)
  const done=await state()
  assert.equal(done.result.damage,s.damage,'combat')
  assert.equal(done.hp,Math.max(0,r.hp-s.damage))
  return done
 }
 return {p,ctx,errors,ready,state,shot,wait,pos,tap,act,field,drop,unlock,buy,flip,fight,store}
}
const targetXY=[[435,249],[701,305],[1015,472],[648,510],[270,490],[930,261],[294,256],[494,478],[148,382],[776,499],[1062,324],[446,357],[780,199],[380,547],[854,406],[621,209],[168,251],[1010,556]]
function choice(r){
 const base=best(r)
 if(base.damage>=r.hp)return null
 let options=[]
 for(const from of ['shop','bag'])for(const p of r[from]){
  if(!p)continue
  const cost=from==='shop'?R.price(p):0
  if(cost>r.gold||!R.weight(r,[...r.board,p]).ok)continue
  const score=best(r,[...r.board,p],r.gold-cost)
  const space=Math.max(0,score.free-base.free)
  const delta=score.damage-base.damage
  if(delta<=0&&!space)continue
  const val=(score.damage>=r.hp?1800:0)+(delta+space*(base.free<2?15:1))/Math.pow(cost||.7,.76)
  options.push({from,p,val})
 }
 return options.sort((a,b)=>b.val-a.val)[0]
}
function prize(r){
 let index=-1,value=-1
 if(r.awards.length)for(let j=0;j<r.awards.length;j++){
  const p=r.awards[j]
  const temp={...r,limit:r.limit+1},s=best(temp,[...r.board,p])
  const v=(s.ok?s.damage-best(temp).damage:-1)+Math.max(0,s.free-R.weight(r).free-1)*12
  if(v>value){value=v;index=j}
 }
 return index
}
async function complete(g,book){
 const {p,act,state,field,wait,unlock,shot,errors}=g
 await act('book:'+book)
 await unlock()
 let r=await state(),n=0,log=[]
 assert.equal(r.book,book)
 const seed=r.seed
 for(let attempts=0;attempts<9;attempts++){
  for(let k=0;k<26;k++){
   r=await state()
   const c=choice(r)
   if(c){
    const [x,y]=targetXY[n++%targetXY.length]
    await g.buy(c.from,c.p.uid,x,y)
   }else if(best(r).damage<r.hp&&r.refresh<4&&r.gold>=R.rollCost(r)+2){
    await g.store();await act('roll');await wait(510)
   }else break
  }
  r=await state()
  const page=(r.open>=3&&R.score(r,r.board,r.gold,2).damage>=r.hp)?2:best(r).page
  await g.flip(page)
  if(r.ch===5){await wait(300);await shot('bk'+book+'-boss')}
  const end=await g.fight()
  log.push([r.ch+1,r.board.length,end.result.damage,end.phase])
  if(end.phase==='victory'||end.phase==='lost'){
   await wait(340);await shot('bk'+book+'-end');await act('endhome');await wait(470)
   console.log(JSON.stringify({book,seed,log}))
   assert.deepEqual(errors,[])
   return end.phase==='victory'
  }
  if(end.phase==='wound')await act('recover')
  else{
   const k=prize(end)
   if(k<0)await act('pass')
   else await p.locator('.giftRow .card').nth(k).click()
  }
  await p.waitForSelector('.outcome',{state:'detached'});await unlock();await wait(190)
 }
 throw Error('no end')
}
async function main(){
 const b=await chromium.launch({headless:true})
 const g=await open(b)
 try{
  await g.act('prefs')
  await g.act('toggle:reduce')
  await g.act('speed:2.5')
  await g.act('close')
  for(const book of [0,1,2]){
   if(!await complete(g,book))assert.ok(await complete(g,book))
  }
  await g.act('collection')
  await g.wait(450)
  await g.shot('memories')
  const seals=await g.p.evaluate(()=>JSON.parse(localStorage.getItem('shiyi.album.1:record')).books)
  assert.ok(seals.every(n=>n>0))
  assert.deepEqual(g.errors,[])
  const before=await g.state()
  await g.act('view:0');await g.wait(330);await g.shot('album')
  await g.act('watch:0')
  await g.field('.actionsLive').waitFor()
  await g.act('skip')
  await g.field('.keepsheet').waitFor()
  assert.deepEqual(await g.state(),before)
  assert.deepEqual(g.errors,[])
  console.log('PASS all three books reached endings and replay left the run intact',seals)
 }catch(err){
  await g.shot('ui-failed')
  console.error(g.errors)
  console.error(err.stack?.slice(0,1300))
  process.exitCode=1
 }finally{await b.close()}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
module.exports={open,complete,choice,prize,targetXY}
