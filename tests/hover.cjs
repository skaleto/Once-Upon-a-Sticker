// Scan the bottom edge where the old lifted hit area abandoned a stationary pointer.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{open}=require('./play.cjs')
async function run(){
 const b=await chromium.launch()
 try{
  const g=await open(b,1600,900),{p,act,field,wait,unlock,store,errors}=g
  await act('book:0');await unlock();await store()
  async function probe(s,x,y){
   await p.mouse.move(87,85)
   await wait(290)
   const elem=field(s),rect=await elem.boundingBox()
   const cursor=[rect.x+x*rect.width,Math.min(rect.y+y*rect.height,p.viewportSize().height-3)]
   await p.mouse.move(...cursor)
   const r=await elem.evaluate(async el=>{
    const a=el.getBoundingClientRect(),samples=[],events=[]
    const save=e=>events.push(e.type)
    el.addEventListener('pointerenter',save)
    el.addEventListener('pointerleave',save)
    const start=performance.now()
    while(performance.now()-start<555){
     await new Promise(resolve=>requestAnimationFrame(resolve))
     const c=el.getBoundingClientRect()
     samples.push([Math.max(Math.abs(c.x-a.x),Math.abs(c.y-a.y),Math.abs(c.width-a.width),Math.abs(c.height-a.height)),el.matches(':hover')])
    }
    el.removeEventListener('pointerenter',save)
    el.removeEventListener('pointerleave',save)
    return {max:Math.max(...samples.map(v=>v[0])),lost:samples.filter(v=>!v[1]).length,events:events.length}
   })
   assert.ok(r.max<.25&&!r.lost&&!r.events,JSON.stringify({s,x,y,r}))
  }
  const second='#shop-stock .card:nth-child(2)'
  await probe(second,.5,.996)
  await probe(second,.5,.004)
  await probe(second,.004,.4)
  await probe(second,.996,.6)
  // A one-way sweep along the lower edge must enter each card once, with no re-entry.
  await p.mouse.move(66,548);await wait(287)
  await p.evaluate(()=>{
   window.sweep=[]
   for(const el of document.querySelectorAll('#shop-stock .card')){
    el.addEventListener('pointerenter',()=>sweep.push(el.dataset.card))
   }
  })
  await p.mouse.move(1521,578,{steps:175})
  const order=await p.evaluate(()=>sweep)
  assert.deepEqual(order,(await g.state()).shop.map(x=>String(x.uid)))
  await p.setViewportSize({width:1280,height:800})
  await probe('#shop-stock .card:nth-child(5)',.5,.996)
  await p.setViewportSize({width:1600,height:900})
  await p.mouse.move(87,85);await wait(350)
  await g.drop(second,790,840)
  await store(false);await wait(350)
  await probe('#hand .card',.5,.45)
  await probe('#hand .card',.93,.04)
  assert.deepEqual(errors,[])
  console.log('hover / four edges, scaled window and lifted hand keep their targets')
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
