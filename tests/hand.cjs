// Use the public save schema to exercise configurations that are expensive to build by hand.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {open}=require('./play.cjs'),R=require('../src/rules'),D=require('../src/tales')
async function main(){
 const b=await chromium.launch()
 const g=await open(b,1600,900),{p,act,field,wait,unlock,state,shot,drop,store}=g
 try{
  const r=R.start(0,735)
  const copies=['nezha','hill','silk','crane','fox','scroll','lamp','mirror','bird','knot'].map(k=>R.nextCard(r,k))
  r.bag=copies
  r.gold=19
  const snap=v=>JSON.parse(JSON.stringify(v))
  r.leaves=[{...r,score:R.score(r).damage,leaves:undefined,board:snap(r.board)}]
  const k=r.shop[1].uid
  R.transfer(r,'shop',k,'board',{x:.478,y:.41,r:22,s:1.2})
  r.leaves.push({...r,score:R.score(r).damage,page:0,leaves:undefined,board:snap(r.board)})
  r.board[0].x=.38
  r.board[0].y=.41
  r.page=1
  r.turns=2
  await p.evaluate(v=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(v)),r)
  await p.reload();await g.ready();await act('continue');await unlock();await wait(315)
  assert.equal(await p.locator('#hand .card').count(),7)
  await shot('fan')
  const card=k=>'#hand [data-card="'+copies[k].uid+'"]'
  // The lifted card must still cover the lower edge of the viewport.
  await p.mouse.move(813,894);await wait(537)
  for(let i=0;i<3;i++){
   assert.equal(await p.evaluate(()=>document.elementFromPoint(813,894)?.closest('[data-card]')?.dataset.card),String(copies[3].uid))
   await wait(81)
  }
  await p.mouse.move(813,840);await wait(357)
  await shot('fan-peek')
  await field(card(3)).click()
  assert.match(await field('.cardinfo').innerText(),/纸鹤/)
  assert.equal(await p.evaluate(()=>document.querySelector('#stage').scrollTop),0)
  await p.keyboard.press('Escape')
  await p.mouse.move(502,92);await wait(310)
  await act('shelf:1')
  assert.equal(await p.locator('#hand .card').count(),3)
  await wait(241)
  await drop(card(9),108,791)
  assert.equal((await state()).bag.length,9)
  assert.equal((await state()).gold,r.gold+R.sale(copies[9]))
  await act('undo')
  assert.deepEqual(await state(),snap(r))
  await act('shelf:-1')
  await store()
  await drop(card(1),585,393)
  const placed=await state()
  assert.equal(placed.bag.length,9)
  assert.equal(placed.gold,r.gold)
  assert.equal(placed.board.at(-1).uid,copies[1].uid)
  assert.equal(await field('#dialog').isVisible(),false)
  assert.equal(await field('[data-do=shop]').getAttribute('aria-expanded'),'false')
  // 这页已经贴满。再从打开的商店下方拖哪吒，不能卖掉或覆盖上一步撤回。
  await store()
  await drop(card(0),633,368)
  assert.deepEqual(await state(),placed)
  assert.ok(await field('#market').isVisible())
  await p.keyboard.press('Control+z');await store(false)
  assert.deepEqual(await state(),snap(r))
  await act('archive');await wait(430)
  assert.match(await field('.leafbook').innerText(),/36 伤害/)
  const read=()=>field('.archivePaper .press-sheet').getAttribute('aria-label')
  assert.match(await read(),/3张/)
  await act('leafprev');await wait(376)
  assert.ok(await field('.archiveFold canvas').isVisible())
  await shot('archive-roll');await unlock()
  assert.match(await read(),/2张/)
  await p.keyboard.press('ArrowRight');await unlock()
  assert.match(await read(),/3张/)
  const archivedDrag=async (dir,amount,cancel=false)=>{
   const box=await field('.leafbook .corner-tab.'+(dir===-1?'curl-back':'curl-go')).boundingBox()
   assert.ok(box,'a past page should be turnable by its corner')
   const x=box.x+box.width*.7,y=box.y+box.height*.7
   await p.mouse.move(x,y)
   await p.mouse.down()
   await p.mouse.move(x-dir*amount*1108,y-amount*198,{steps:5})
   await wait(80)
   assert.ok(await field('.archiveFold .moving-leaf').isVisible())
   if(amount>.38&&!cancel)await shot('past-finger-'+dir)
   if(cancel)await p.keyboard.press('Escape')
   await p.mouse.up();await unlock();await wait(90)
   assert.deepEqual(await state(),snap(r))
  }
  await archivedDrag(-1,.17)
  assert.match(await read(),/3张/)
  await archivedDrag(-1,.5,true)
  assert.match(await read(),/3张/)
  await archivedDrag(-1,.43)
  assert.match(await read(),/2张/)
  await archivedDrag(1,.47)
  assert.match(await read(),/3张/)
  await shot('archive-cut')
  const rect=await field('.archivePaper').boundingBox()
  await p.mouse.click(rect.x+rect.width*.478,rect.y+rect.height*.41)
  await wait(451)
  assert.ok(await field('.cardinfo').isVisible(),'old stickers have a readable card')
  assert.match(await field('.cardinfo').innerText(),/炼丹炉/)
  assert.equal(await p.locator('.cardinfo [data-do=carry]').count(),0)
  await p.keyboard.press('Escape')
  assert.match(await read(),/3张/)
  await p.keyboard.press('Escape')
  assert.deepEqual(await state(),snap(r))
  assert.deepEqual(g.errors,[])
  console.log('PASS fan of ten with paging, dock sale, placement through open shop, undo, archival turns and read-only inspection')
 }catch(e){await shot('fan-error');throw e}
 finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
