// Open a book, buy its real first scene and prove the scene goes behind the
// existing hero. Exercise the new canvas at the crease and in a saved replay.
const {chromium}=require('playwright'),{open}=require('./play.cjs')
const assert=require('node:assert/strict'),path=require('node:path')
const R=require('../src/rules'),D=require('../src/tales')
const output=process.argv.includes('--stills')?path.join(__dirname,'../dist/stills'):process.env.TESTDIR
const names=['花果山','断桥','昆仑']
async function tour(){
 const b=await chromium.launch({headless:true})
 try{
  for(let k=0;k<3;k++){
   const g=await open(b,1600,900),{p,act,store,wait,errors,state,unlock,field,drop,buy}=g
   const m=p.mouse
   const photo=async(n,after=390)=>{
     await wait(after)
     if(output)await p.screenshot({type:'jpeg',quality:96,path:path.join(output,n+'.jpg')})
   }
   const idle=()=>m.move(1544,126)
   await act('book:'+k);await unlock();await idle()
   const before=await state()
   const scene=before.shop.find(x=>D.cards[x.id].type===10)
   const sel='#shop-stock [data-card="'+scene.uid+'"]'
   const piece='#stickers [data-piece="'+scene.uid+'"]'
   assert.equal(D.cards[scene.id].name,names[k])
   if(!k)await photo('25-初入画册')
   await store()
   await field(sel).click();await idle();await wait(398)
   assert.ok(await field('.cardinfo.wide-scene .landscape-proof img').isVisible())
   const dim=await field('.cardinfo').boundingBox()
   assert.ok(dim.y>10&&dim.y+dim.height<890,JSON.stringify(dim))
   if(k===0)await photo('26-大幅卡面')
   await act('close');await wait(275)
   const rect=await field(sel).boundingBox(),page=await field('#album').boundingBox()
   const from=before.board[0]
   const tx=page.x+page.width*from.x,ty=page.y+page.height*from.y
   const x=page.x+page.width*.25,y=ty-(k===0?47:60)
   const begin=async()=>{
    await m.move(rect.x+rect.width*.5,rect.y+rect.height*.5)
    await m.down()
    await m.move(x,y,{steps:8});await wait(210)
    assert.ok(await field('.scene-surface').isVisible())
    assert.ok(!await field('#market').isVisible())
    assert.deepEqual(await state(),before)
   }
   await p.evaluate(()=>{
    window.seats=0
    new MutationObserver(events=>{
     for(const e of events)for(const elem of e.addedNodes)if(elem.classList?.contains('seating'))window.seats++
    }).observe(document.querySelector('#album'),{childList:true})
   })
   await begin()
   if(!k){
    await photo('27-场景试贴')
    await p.keyboard.press('Escape');await m.up();await wait(513)
    assert.deepEqual(await state(),before)
    assert.equal(await p.locator('.scene-surface').count(),0)
    assert.ok(await field('#market').isVisible(),'release after cancelling must leave shop open')
    await begin()
   }
   await m.up();await idle()
   const placed=await state(),item=placed.board.at(-1)
   assert.equal(placed.gold,before.gold-R.price(scene));assert.equal(item.uid,scene.uid)
   assert.ok(Math.abs(item.x-.25)<.002&&Math.abs(page.y+page.height*item.y-y)<1.2)
   assert.equal(await p.locator('.scene-surface').count(),0)
   const s=await field(piece).boundingBox()
   assert.ok(s.width>page.width*.44&&s.width<page.width*.51&&s.height>page.height*.44)
   await photo((28+k)+'-'+names[k]+'入册')
   assert.equal(await p.evaluate(()=>window.seats),1,'one press on release, none on cancel')
   assert.equal(await p.locator('.seating').count(),0)
   const read=async(x,y,name)=>{
    await m.click(x,y);await wait(423)
    assert.equal(await field('.cardinfo .card-notes h2').innerText(),name)
    await act('close');await wait(319)
   }
   await read(tx,ty,D.cards[from.id].name)
   await read(x+157,y+24,names[k])
   assert.deepEqual(await state(),placed)
   if(k===0){
    await m.move(x+157,y+24)
    await m.down();await m.move(634+157,378+24,{steps:7})
    await p.keyboard.press('e');await p.keyboard.press('+');await m.up();await idle()
    const rotated=await state(),q=rotated.board.at(-1)
    assert.ok(Math.abs(q.x-.5)<.002&&q.r===15&&q.s>1)
    assert.equal(R.score(placed).damage,R.score(rotated).damage)
    await photo('31-跨缝旋转')
    const flip=await field('.corner-tab.curl-go').boundingBox()
    await m.move(flip.x+flip.width*.7,flip.y+flip.height*.7)
    await m.down();await m.move(772,480,{steps:12})
    await photo('32-场景翻页',130)
    await p.keyboard.press('Escape');await m.up();await unlock()
    assert.deepEqual(await state(),rotated)
    await act('undo')
    assert.deepEqual(await state(),placed)
    await m.move(x+157,y+24);await m.down();await m.move(page.x+160,page.y+33,{steps:7});await m.up()
    const edge=(await state()).board.at(-1)
    assert.ok(edge.x<.02&&edge.y<.04)
    await act('undo');assert.deepEqual(await state(),placed)
    // The top curve of the paper stands above the rectangular save coordinates.
    await m.move(x+157,y+24);await m.down();await m.move(557,135,{steps:8});await m.up()
    const high=(await state()).board.at(-1)
    assert.ok(high.y<-.015,'the real upper curve accepts a stamp')
    await act('undo');assert.deepEqual(await state(),placed)
    await p.reload();await g.ready();await act('continue');await unlock()
    assert.deepEqual(await state(),placed)
    const monkey=placed.shop.find(x=>x?.id==='monkey')
    await buy('shop',monkey.uid,933,550)
    const now=await state()
    const end=await g.fight()
    assert.equal(end.result.damage,R.score(now).damage)
    assert.ok(end.result.steps.some(step=>step.id===scene.id))
    assert.ok(end.phase==='reward')
    await g.field('.giftRow .card').click();await unlock();await wait(585);await store(false)
    await act('archive');await idle();await photo('33-场景留页',435)
    const a=await field('.archivePaper').boundingBox()
    await read(a.x+a.width*.25+157,a.y+a.height*item.y+24,names[k])
    assert.ok(await field('.leafbook').isVisible())
   }
   assert.deepEqual(errors,[])
   console.log('PASS',names[k],s.width,s.height,'hero and scene both selectable')
   await g.ctx.close()
  }
 }finally{await b.close()}
}
tour().catch(e=>{console.error(e.stack.slice(0,812));process.exitCode=1})
