// Six real scenes on three pairs of pages. Only the normal start seed is fixed.
// All stamps and rewards come from actual actions in the built game.
const {chromium}=require('playwright'),{open}=require('./play.cjs')
const assert=require('node:assert/strict'),path=require('node:path')
const R=require('../src/rules'),D=require('../src/tales')
const dest=process.argv.includes('--stills')?path.join(__dirname,'../dist/stills'):process.env.TESTDIR
const pairs=[
 {seed:6,first:'orchard',second:'palace',hero:[329,455],gift:[1071,482],
  left:[351,347],right:[913,360],buys:[['monkey',833,485]],extra:['scroll',717,536]},
 {seed:1767,first:'bridge',second:'fair',hero:[239,452],gift:[487,482],
  left:[350,349],right:[915,349],buys:[['lotus',805,489],['ripple',1087,469]],extra:['warDrum',965,543]},
 {seed:873,first:'kunlun',second:'sunrise',hero:[364,465],gift:[1083,267],
  left:[352,347],right:[916,361],buys:[['bolt',523,435]],extra:['peach',750,484]}
]
async function run(){
 const browser=await chromium.launch()
 try{
  for(const [k,v] of pairs.entries()){
   const g=await open(browser,1600,900),{p,state,act,field,drop,wait,unlock,store,errors}=g
   const start=R.start(k,v.seed)
   const image=async n=>{if(dest)await p.screenshot({type:'jpeg',quality:97,path:path.join(dest,n+'.jpg')})}
   await p.evaluate(r=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(r)),start)
   await p.reload();await g.ready();await act('continue');await unlock()
   const loc=(r,zone,id)=>r[zone].find(p=>p?.id===id)
   const order=async([id,x,y])=>{
    const stamp=loc(await state(),'shop',id)
    assert.ok(stamp,id+' must appear in shop')
    await g.buy('shop',stamp.uid,x,y)
   }
   await drop('[data-piece="1"]',...v.hero)
   await drop('[data-piece="2"]',...v.gift)
   await store()
   const a=loc(start,'shop',v.first)
   await field('#shop-stock [data-card="'+a.uid+'"]').click()
   await act('carry');await p.mouse.move(...v.left,{steps:12})
   assert.ok(await field('.scene-surface').isVisible())
   await p.mouse.click(...v.left);await wait(360)
   assert.ok(loc(await state(),'board',v.first),'click-to-stamp scene')
   for(const item of v.buys)await order(item)
   const r=await state(),s=R.score(r)
   assert.equal(s.damage,[48,36,138][k])
   const end=await g.fight()
   assert.ok(end.phase==='reward')
   const index=end.awards.findIndex(p=>p.id===v.second)
   assert.ok(index>=0,'Check the first reward in '+k)
   await p.locator('.giftRow .card').nth(index).click()
   await unlock();await wait(624)
   const u=await state(),scene=loc(u,'bag',v.second)
   assert.ok(scene)
   await order(v.extra)
   await g.buy('bag',scene.uid,...v.right)
   await p.mouse.move(1593,660);await wait(950)
   const now=await state(),stats=R.score(now)
   const view=now.board.filter(p=>D.cards[p.id].type===10)
   assert.deepEqual(view.map(p=>p.id),[v.first,v.second])
   assert.ok(stats.ok)
   await image((34+k)+'-'+D.cards[v.first].name+'与'+D.cards[v.second].name)
   const name=D.cards[v.second].name
   await p.mouse.click(v.right[0]+103,v.right[1])
   await wait(408)
   assert.equal(await field('.card-notes h2').innerText(),name)
   await act('close');await wait(244)
   assert.deepEqual(await state(),now)
   await p.evaluate(()=>{
    window.scenePulses=0
    const watch=new MutationObserver(list=>{
      for(const rec of list)for(const el of rec.addedNodes)if(el.classList?.contains('scene-surface'))window.scenePulses++
    })
    watch.observe(document.querySelector('#album'),{childList:true})
   })
   await act('fight')
   await p.waitForSelector('.outcome',{timeout:25000})
   const last=await state()
   assert.equal(last.result.damage,stats.damage)
   assert.equal(last.leaves.length,2)
   assert.equal(await p.locator('.scene-surface').count(),0)
   const pulses=await p.evaluate(()=>window.scenePulses)
   const display=last.result.steps.filter(e=>e.id&&D.cards[e.id].type===10)
   assert.ok(display.some(e=>e.id===v.second&&e.kind!=='off'))
   assert.equal(pulses,display.length)
   assert.deepEqual(errors,[])
   await g.ctx.close()
   console.log('PASS',D.books[k].name,view.map(a=>D.cards[a.id].name).join(' + '),pulses,'real combat pulses, 2 archives')
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,875));process.exitCode=1})
