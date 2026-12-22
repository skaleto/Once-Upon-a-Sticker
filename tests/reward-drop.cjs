// 战后领取贴纸，商店自动展开。拿起手牌直接贴，不能把整张卷轴当成出售区。
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {open}=require('./play.cjs')
async function main(){
 const b=await chromium.launch()
 try{
  const g=await open(b,1366,768),{act,field,state,store,unlock,drop,fight,p,wait}=g
  const isOpen=async()=>await field('[data-do=shop]').getAttribute('aria-expanded')==='true'
  await act('book:0');await unlock();await store()
  await drop('#shop-stock .card:nth-child(2)',470,353)
  const win=await fight()
  assert.equal(win.phase,'reward')
  const prize=win.awards[0].uid
  await field('.giftRow [data-card="'+prize+'"]').click()
  await unlock();await field('#market').waitFor({state:'visible'})
  assert.ok(await isOpen(),'领完奖励应自动开店')
  const start=await state(),hand='#hand [data-card="'+prize+'"]'
  assert.equal(start.bag[0].uid,prize)
  // 卷轴刚展开就拿牌。实际松手的位置在原来的商店中间。
  await drop(hand,634,407)
  const after=await state()
  assert.equal(after.gold,start.gold,'战后把奖励往书页拖，不能换成铜钱')
  assert.equal(after.bag.length,0)
  const placed=after.board.find(c=>c.uid===prize)
  assert.ok(placed&&Math.abs(placed.x-.5)<.003&&Math.abs(placed.y-.5)<.003,'刚领到的贴纸应落在书页中间')
  assert.deepEqual(after.shop,start.shop)
  assert.equal(await isOpen(),false)
  await act('undo');assert.deepEqual(await state(),start)
  // 卷轴右侧底下是数值栏。那里不能贴，也不能卖。
  await store();await drop(hand,1370,403)
  assert.deepEqual(await state(),start)
  assert.ok(await isOpen())
  await drop(hand,152,801)
  const sold=await state()
  assert.ok(sold.gold>start.gold)
  assert.equal(sold.bag.length,0)
  assert.deepEqual(sold.board,start.board)
  await p.keyboard.press('Control+z');await wait(120)
  assert.deepEqual(await state(),start)
  assert.deepEqual(g.errors,[])
  console.log('PASS 战后选牌、自动开店、直接贴到原卷轴位置、无效落点、左下角卖出与撤回')
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1})
