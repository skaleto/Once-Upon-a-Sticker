const {chromium}=require('playwright'),assert=require('node:assert/strict'),{open}=require('./play.cjs')
async function inspect(){
 const b=await chromium.launch({args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
 try{
  const g=await open(b,1600,900),{act,p,unlock,store,field,state,wait}=g
  await act('book:0');await unlock()
  const base=await state()
  const sizes=[[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1080],[844,390]]
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.mouse.move(20,20)
   await store()
   await wait(65)
   const info=await p.evaluate(()=>{
     const checks=[],row=document.querySelector('#shop-stock')
     const cards=[...row.children]
     const l=document.querySelector('.roller.left').getBoundingClientRect().right
     const r=document.querySelector('.roller.right').getBoundingClientRect().left
     const rect=s=>s.getBoundingClientRect()
     for(const el of cards){
      const b=rect(el)
      const item={enabled:!el.disabled,inBounds:b.left>l&&b.right<r&&b.top>0&&b.bottom<innerHeight}
      for(const cls of ['.pic','.family','.card-limit','.cost','.summary']){
       const e=el.querySelector(cls),m=rect(e),over=document.elementFromPoint(m.x+m.width/2,m.y+m.height/2)
       item[cls]=el.contains(over)&&(!e.dataset.tip||over.closest('[data-tip]')===e)
      }
      checks.push(item)
     }
     return checks
   })
   assert.equal(info.length,6)
   assert.ok(info.every(o=>Object.values(o).every(Boolean)),JSON.stringify({width,height,info}))
   const slot=field('#shop-stock .card:nth-child(5) .cost')
   await slot.click()
   await p.waitForSelector('.cardinfo')
   assert.match(await field('.card-notes').innerText(),/小戏台/)
   await p.keyboard.press('Escape')
   await p.mouse.click(...await g.pos(50,413))
   await field('#market').waitFor({state:'hidden'})
   assert.deepEqual(await state(),base)
  }
  assert.deepEqual(g.errors,[])
  console.log('PASS 7 aspect ratios, 42 card targets, 126 badges, click to inspect and blank to retract')
 }finally{await b.close()}
}
inspect().catch(e=>{console.error(e.stack.slice(0,660));process.exitCode=1})
