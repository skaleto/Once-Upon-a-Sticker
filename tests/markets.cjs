// Three opening markets, and a settings sheet from this build. No saved progress is entered.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const {open}=require('./play.cjs'),{measure}=require('./ink.cjs')
async function run(){
 const browser=await chromium.launch()
 const seen=new Set(),images=new Set()
 try{
  for(let k=0;k<3;k++){
   const g=await open(browser,1600,900),{p,ctx,act,wait,errors}=g
   const save=async name=>{
    if(process.argv.includes('--stills'))await p.screenshot({type:'jpeg',quality:96,path:path.join(__dirname,'../dist/stills/',name+'.jpg')})
   }
   if(!k){
    await act('prefs');await p.mouse.move(102,171);await wait(630);await save('24-书案设置');await act('close')
   }
   await act('book:'+k);await g.unlock();await g.store();await p.mouse.move(644,667);await wait(452)
   const surfaces=await p.evaluate(async()=>{
    const imgs=[...document.querySelectorAll('#market img')]
    await Promise.all(imgs.map(i=>i.decode()))
    const row=document.querySelector('#shop-stock')
    return {base:getComputedStyle(document.querySelector('#market')).backgroundImage,
     n:row.querySelectorAll('.card .view .world').length,ptr:row.querySelectorAll('img.print').length,
     stock:row.querySelectorAll('.card .view .stock').length,meta:document.querySelector('#table').dataset.book}
   })
   assert.equal(surfaces.n,6);assert.equal(surfaces.stock,6);assert.equal(surfaces.ptr,6);assert.equal(+surfaces.meta,k)
   seen.add(surfaces.meta)
   const data=await p.evaluate(async()=>{
    const shell=document.querySelector('#stage').getBoundingClientRect()
    const market=document.querySelector('#market'),bounds=market.getBoundingClientRect()
    const shade=document.querySelector('.shop-shade'),wash=getComputedStyle(shade)
    const shopImage=getComputedStyle(market.querySelector('.scroll-cloth')).backgroundImage
    const img=new Image()
    img.src=getComputedStyle(document.documentElement).getPropertyValue('--shopmat').trim().slice(5,-2)
    await img.decode()
    const fronts=[...document.querySelectorAll('#shop-stock .card')]
    const clickable=fronts.every(c=>{
     const b=c.getBoundingClientRect()
     return c.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
    })
    const scene=market.querySelector('.card[data-type="10"]')
    return {src:img.src.startsWith('blob:')&&shopImage.includes(img.src),w:bounds.width/shell.width,h:bounds.height/shell.height,
     opacity:Number(wash.backgroundColor.replace(')','').split(',').at(-1)),page:getComputedStyle(document.querySelector('#album')).opacity,
     blur:wash.backdropFilter,clickable,scene:scene.querySelector('.pname').innerText}
   })
   assert.ok(data.src&&data.clickable,'all card centres must be interactive')
   assert.equal(surfaces.base,'none')
   assert.ok(data.w<.94&&data.h<.7&&data.opacity>0&&data.opacity<.3)
   assert.equal(data.blur,'none');assert.equal(data.page,'1')
   assert.equal(data.scene,['花果山','断桥','昆仑'][k])
   images.add(data.scene)
   const name=['21-西游贴纸商店','22-白蛇贴纸商店','23-山海贴纸商店'][k]
   await save(name)
   await measure(p,name)
   await p.setViewportSize({width:983,height:600})
   await p.mouse.move(195,222);await wait(335)
   await p.locator('#market .card').nth(1).click()
   await wait(408);assert.ok(await p.locator('.cardinfo').isVisible())
   await act('close');await wait(320)
   await p.mouse.click(...await g.pos(27,363));await g.field('#market').waitFor({state:'hidden'})
   assert.equal(await g.field('#market').isVisible(),false)
   await g.store();await act('shutMarket');await g.field('#market').waitFor({state:'hidden'})
   assert.equal(await g.field('#market').isVisible(),false)
   assert.deepEqual(errors,[]);await ctx.close()
  }
  assert.equal(seen.size,3);assert.equal(images.size,3)
  console.log('PASS three floating shops with a light veil, 18 complete cards, compact screens and detail inspection')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,580));process.exitCode=1})
