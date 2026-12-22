const {chromium}=require('playwright')
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
async function test(){
 const b=await chromium.launch()
 try{
  const p=await b.newPage({viewport:{width:1024,height:576},hasTouch:true})
  p.setDefaultTimeout(7800)
  await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/h5/index.html')).href)
  await p.waitForSelector('#loader[hidden]',{state:'attached'})
  const distance=await p.evaluate(()=>{
   const trace=key=>{
    document.querySelector('[data-do="'+key+'"]').click()
    const el=document.querySelector('#dialog .sheet')
    const a=el.getAnimations()[0]
    if(!a)throw Error('No entrance motion')
    const tab=el.querySelector('button[data-do="close"]')
    const start=tab.getBoundingClientRect()
    a.pause()
    const points=[0,.05,.18,.32,.75,1].map(t=>{
      a.currentTime=t*a.effect.getTiming().duration
      const r=tab.getBoundingClientRect()
      return [r.x+r.width/2,r.y+r.height/2]
    })
    const end=points.at(-1)
    const drift=Math.max(...points.map(([x,y])=>Math.hypot(x-end[0],y-end[1])))
    a.finish();tab.click()
    return [key,drift]
   }
   return ['prefs','help','collection'].map(trace)
  })
  for(const [key,d] of distance)assert.ok(d<1,key+' close target moves '+d.toFixed(1)+' px during opening')
  for(let i=0;i<8;i++){
   await p.locator('[data-do=prefs]').tap()
   await p.locator('#dialog .round[data-do=close]').tap()
   await p.locator('#dialog').waitFor({state:'hidden'})
  }
  console.log('PASS ribbon holds still during opening animation and closes on touch')
 }finally{await b.close()}
}
test().catch(e=>{console.error(e.stack.slice(0,350));process.exitCode=1})
