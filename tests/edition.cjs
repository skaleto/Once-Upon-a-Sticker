// Cover every type, print, card face and rarity. Capture only real screens.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const D=require('../src/tales'),R=require('../src/rules'),{open}=require('./play.cjs')
const collect=process.argv.includes('--shots')
const out=path.join(__dirname,'../dist/stills')
async function main(){
 const browser=await chromium.launch({headless:true})
 const g=await open(browser,1600,900)
 const {p,field,wait,state,act,unlock}=g
 const save=async name=>{
  if(!collect)return
  await p.mouse.move(28,56);await wait(515)
  await p.screenshot({type:'jpeg',quality:96,path:path.join(out,name+'.jpg')})
 }
 const record=()=>p.evaluate(()=>localStorage.getItem('shiyi.album.1:record'))
 try{
   const before=await record()
   await act('collection');await wait(446);await act('atlas');await wait(471)
   assert.equal(await p.locator('.overview button').count(),11)
   assert.equal(await p.locator('.overview button[data-grade="2"]').count(),1)
   await save('11-纸签图录')
   await act('studyMode')
   await save('12-绝品卡面')
   const seen=new Set(),issues=[]
   for(let k=0;k<D.types.length;k++){
    await act('group:'+k)
    if(k===0)await save('13-人物贴纸')
    if(k===6)await save('14-奇物贴纸')
    const set=D.list.filter(c=>c.type===k)
    assert.equal(await p.locator('.sample-grid [data-type="'+k+'"]').count(),set.length)
    for(const c of set){
     await act('look:'+c.id)
     const q=await p.evaluate(async()=>{
      const item=document.querySelector('#proof')
      const b=item.querySelector('.card'),t=b.querySelector('.summary'),f=item.querySelector('.print')
      const scenes=[...b.querySelectorAll('.view img')]
      await Promise.all([f,...scenes].map(i=>i.decode()))
      return {scene:scenes.map(i=>[i.className,i.naturalWidth]),name:f.alt,w:f.naturalWidth,cost:b.querySelector('.cost b')?.textContent||0,
       grade:+b.dataset.grade,type:+b.dataset.type,stars:b.querySelector('.rank-gems').textContent.length,
       price:b.querySelector('.price').textContent,
       family:b.querySelector('.family .suit').alt,badge:b.querySelector('.family').textContent,
       copies:b.querySelector('.card-limit').textContent,costIcon:!!b.querySelector('.cost img').naturalWidth,
       clipping:t.scrollWidth>t.clientWidth+1||t.scrollHeight>t.clientHeight+2,
       color:getComputedStyle(t).color,legend:item.querySelector('.quality').textContent,
       main:item.querySelector(':scope>p').textContent}
     })
     if(q.clipping)issues.push(c.id)
     assert.equal(q.name,c.name);assert.equal(q.grade,c.rare);assert.equal(q.type,c.type);assert.equal(q.stars,c.rare+1)
     assert.equal(q.family,D.types[k]);assert.equal(q.main,c.desc)
     assert.equal(q.badge,'');assert.equal(q.copies,c.stack?'∞':'1');assert.ok(q.costIcon)
     assert.equal(q.color,'rgb(249, 246, 235)')
     assert.deepEqual(q.scene,[['world',724],['stock',600]])
     assert.equal(+q.price,c.price);assert.equal(+q.cost,c.cost)
     assert.ok(q.w>330,c.name)
     seen.add(c.id)
    }
   }
   assert.equal(seen.size,D.list.length)
   assert.deepEqual(issues,[],'compact text does not fit')
   await act('studyMode')
   await p.keyboard.press('ArrowRight')
   assert.equal(await field('.print-large img').getAttribute('alt'),'花果山')
   await p.keyboard.press('ArrowLeft')
   assert.equal(await field('.print-large img').getAttribute('alt'),'扶桑')
   await act('close');await wait(391);assert.ok(await field('.collection').isVisible())
   await act('close')
   assert.equal(await record(),before,'browsing records no cards')
   assert.equal(await state(),null)
   await act('book:0');await unlock()
   const original=await state(),oldRecord=await record()
   await act('help');await wait(398);await act('atlas');await wait(394)
   await act('group:3');await act('look:fire');await act('studyMode');await act('close')
   assert.ok(await field('.help').isVisible())
   await act('close');assert.deepEqual(await state(),original);assert.equal(await record(),oldRecord)
   await g.store()
   const start=original.shop[1],shop=field('.store-row .card:nth-child(2)')
   const a=await shop.locator('.print').getAttribute('src')
   const bb=await shop.boundingBox()
   await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await p.mouse.down()
   await p.mouse.move(832,452,{steps:6});await wait(330)
   assert.equal(await field('#drag .print').getAttribute('src'),a)
   assert.equal(await field('#drag .piece').getAttribute('data-type'),'4')
   await saveDrag()
   async function saveDrag(){
    if(collect)await p.screenshot({type:'jpeg',quality:96,path:path.join(out,'15-揭下炼丹炉.jpg')})
   }
   await p.mouse.up();await wait(309)
   assert.equal(await field('#stickers [data-piece="'+start.uid+'"] img').getAttribute('src'),a)
   assert.equal(R.score(await state()).damage,36)
   await g.fight();await wait(417)
   assert.equal(await p.locator('.giftRow .card .rank-gems').count(),3)
   assert.deepEqual(g.errors,[])
   console.log('PASS 11 tabs, 72 illustrated cards, 3 quality colors, all names, stats, stars, legibility, prev/next, unchanged collection and save, consistent print through purchase, reward')
 }catch(err){await g.shot('edition-error');throw err}
 finally{await browser.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1100));process.exitCode=1})
