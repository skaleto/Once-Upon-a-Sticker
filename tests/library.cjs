// 多页画册的隔离检查。用真正的规则先生成九本没有购买行为的灯尽记录。
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const R=require('../src/rules'),D=require('../src/tales'),{open}=require('./play.cjs')
const key='shiyi.album.1:'
function volume(i){
 const r=R.start(i%3,4203+i,i%2>0)
 r.board[0].x=.16+.06*i
 for(let j=0;j<8;j++){
  assert.ok(R.settle(r))
  if(r.phase==='lost')break
  assert.ok(R.advance(r))
 }
 assert.equal(r.phase,'lost')
 return {now:1797768000000-60000*i,id:'qa-'+i,won:false,best:r.best,leaves:r.leaves}
}
;(async()=>{
 const entries=Array.from({length:9},(_,i)=>volume(i))
 const b=await chromium.launch({headless:true})
 try{
  const g=await open(b,1024,576),{p,act,state,ready,field,wait,unlock}=g
  const save=R.start(1,921)
  assert.ok(R.reserve(save,save.shop[3].uid))
  await p.evaluate(({key,entries,save})=>{
   localStorage.setItem(key+'record',JSON.stringify({bound:true}))
   localStorage.setItem(key+'save',JSON.stringify(save))
   for(const e of entries)localStorage.setItem(key+'volume:'+e.id,JSON.stringify(e))
  },{key,entries,save})
  const start=async()=>{
   await p.reload();await ready();await act('collection');await act('volumes')
   await field('.bound-book').waitFor()
  }
  const page=async index=>{
   await wait(390)
   const display=await p.locator('.bound-book').allTextContents()
   const items=entries.slice(index*4,index*4+4)
   assert.equal(await p.locator('.bound-book canvas').count(),items.length)
   assert.equal(display.length,items.length)
   assert.match(await field('.bindings .lead').innerText(),/共 9 本/)
   assert.equal(await field('[data-do="volpage:-1"]').isDisabled(),index===0)
   assert.equal(await field('[data-do="volpage:1"]').isDisabled(),index===2)
   items.forEach((e,j)=>{
    assert.ok(display[j].includes(D.books[e.leaves[0].book].name))
    assert.ok(display[j].includes(e.leaves.length+' 战'))
   })
   const frame=await field('.bindings').boundingBox()
   assert.ok(frame.x>=0&&frame.y>=0&&frame.x+frame.width<=1025&&frame.y+frame.height<=577,JSON.stringify(frame))
  }
  await start();await page(0)
  await act('volpage:1');await page(1)
  await act('bound:6')
  assert.match(await field('.leafbook').innerText(),/西游记/)
  const round=entries[6]
  for(let i=1;i<round.leaves.length;i++){await act('leafnext');await unlock();await wait(195)}
  assert.ok((await field('.leafbook .foot').innerText()).includes(round.leaves.length+' 战'))
  await act('close');await page(1)
  await act('volpage:1');await page(2);await act('bound:8')
  assert.match(await field('.leafbook').innerText(),/山海经/)
  await act('close');await page(2)
  await act('volpage:-1');await page(1)
  await act('volpage:-1');await page(0)
  await start();await page(0)
  assert.equal(await p.evaluate(key=>Object.keys(localStorage).filter(k=>k.startsWith(key+'volume:')).length,key),0)
  assert.deepEqual(await state(),save)
  assert.deepEqual(g.errors,[])
  console.log('PASS 9 册跨三页、回看所有交锋、跨页返回、重开无重复、1024×576 与未完存档的留货互不影响')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,920));process.exitCode=1})
