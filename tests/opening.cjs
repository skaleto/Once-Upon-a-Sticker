const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {open}=require('./play.cjs')
;(async()=>{
 const b=await chromium.launch()
 try{
  const g=await open(b,1600,900),{act,field,wait,shot,unlock,p}=g
  await p.evaluate(()=>{
   const animate=Element.prototype.animate
   window.flight=[]
   Element.prototype.animate=function(frames,opts){
    if(this.matches('#movie .flying'))window.flight.push(frames.map(x=>new DOMMatrix(x.transform)).map(m=>Math.hypot(m.a,m.b)/Math.hypot(m.c,m.d)))
    return animate.call(this,frames,opts)
   }
  })
  for(let i=0;i<3;i++){
   await act('book:'+i)
   if(i)await act('confirm')
   await field('#album.opening .moving-leaf').waitFor({timeout:1960})
   assert.equal(await field('#stickers').evaluate(n=>getComputedStyle(n).visibility),'hidden')
   assert.ok(await p.evaluate(()=>window.flight.at(-1).every(r=>Math.abs(r-1)<.03)),'The binding must not stretch the cover flat before it opens')
   if(!i){await wait(142);await shot('jacket-start');await wait(156);await shot('jacket-end')}
   else await wait(115)
   await unlock()
   assert.equal(await p.locator('#album.opening').count(),0)
   assert.equal(await p.locator('.moving-leaf').count(),0)
   assert.equal(await p.locator('#stickers .piece').count(),2)
   await act('home');await wait(467)
  }
  assert.deepEqual(g.errors,[])
  console.log('PASS 3 covers open with the flexible binding, no stale layers')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,390));process.exitCode=1})
