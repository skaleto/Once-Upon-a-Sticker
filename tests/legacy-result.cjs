// A saved 0.8 reward does not contain a bolt count on each step. Use the
// previous step format to verify backward compatibility.
const assert=require('node:assert/strict'),{chromium}=require('playwright')
const R=require('../src/rules'),open=require('./play.cjs').open
async function check(){
 const b=await chromium.launch()
 try{
  const g=await open(b,1600,900),{p,ready,act,unlock,field,state,wait}=g
  const r=require('./rainbow-start.cjs')()
  r.page=0
  for(const [uid,x,y] of [[13,.78,.33],[15,.54,.59]])assert.ok(R.transfer(r,'shop',uid,'board',{x,y,r:0,s:1}))
  assert.ok(R.settle(r))
  assert.equal(r.phase,'reward');assert.equal(r.result.damage,155)
  delete r.result.bolts;for(const step of r.result.steps)delete step.bolts
  assert.equal(r.result.steps.at(-1).bolts,undefined)
  await p.evaluate(r=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(r)),r)
  await p.reload();await ready();await act('continue');await unlock();await wait(573)
  assert.match(await field('.outcome .imprint').innerText(),/8 团火和 2 道雷/)
  assert.match(await field('.resultsum').innerText(),/2 道雷/)
  assert.equal((await state()).gold,r.gold)
  assert.deepEqual((await state()).result,r.result)
  assert.deepEqual((await state()).leaves,r.leaves)
  await act('recap');await wait(362)
  assert.match(await field('.mathrow.mult').innerText(),/火和雷触发彩虹.*\+61/s)
  await act('close');await act('pass');await unlock();await g.store(false);await act('archive');await wait(482)
  assert.match(await field('.leafbook .imprint').innerText(),/8 团火和 2 道雷/)
  assert.deepEqual(g.errors,[])
  console.log('PASS','0.8 step format','reward, recap and archive agree on 2 bolts; save, damage and gold preserved')
 }finally{await b.close()}
}
check().catch(e=>{console.error(e.stack.slice(0,694));process.exitCode=1})
