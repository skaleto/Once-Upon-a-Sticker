// 对准真实出售区域，检查拖动中和松手后的样式、金币与撤回。只读取正常的存档。
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const {open}=require('./play.cjs'),R=require('../src/rules')
async function main(){
 const b=await chromium.launch()
 try{
  const g=await open(b,1600,900),{act,field,state,store,unlock,p,pos,wait,drop,fight}=g,m=p.mouse
  const capture=async name=>{
   if(!process.argv.includes('--stills'))return
   await wait(340)
   await p.screenshot({path:path.join(__dirname,'../dist/stills/',name+'.jpg'),type:'jpeg',quality:96})
  }
  const move=async(x,y)=>{await m.move(...await pos(x,y),{steps:8});await wait(135)}
  const take=async s=>{
   const r=await field(s).boundingBox()
   await m.move(r.x+r.width/2,Math.min((await pos(0,865))[1],r.y+r.height/2));await m.down()
  }
  const onSale=async zone=>{
   const st=await p.evaluate(()=>{
    const q=s=>document.querySelector(s),dock=q('#dock'),t=q('.sell-target'),label=q('#drag .sale-tag')
    const g=getComputedStyle(t),b=label?.getBoundingClientRect(),v=q('#drag .ghost')?.getBoundingClientRect()
    return {dock:dock.classList.contains('catching'),shop:q('#market').classList.contains('selling'),
     label:label?.innerText,image:g.backgroundImage,color:g.backgroundColor,priceVisible:b&&b.bottom<innerHeight&&b.left>0,
     covered:b&&v&&v.bottom>=b.top,veil:!!q('.sellVeil:not([hidden])')}
   })
   assert.equal(st.dock,zone==='dock');assert.equal(st.shop,false)
   assert.equal(st.image,'none');assert.equal(st.color,'rgba(0, 0, 0, 0)')
   if(zone){
    assert.match(st.label,/松手出售.*\+\d+ 铜钱/);assert.ok(st.priceVisible);assert.ok(!st.veil)
    if(zone==='dock')assert.ok(!st.covered,'coupon covered by sticker')
   }else assert.ok(!st.label)
  }
  const clear=async()=>{
   await wait(170)
   assert.equal(await p.locator('body.can-sell,#drag .ghost,#dock.catching,#market.selling,.sale-tag').count(),0)
  }
  await act('book:0');await unlock();await wait(435)
  const first=await state(),hero='#stickers [data-piece="1"]'
  await take(hero);await move(140,787);await onSale('dock');await capture('01-拖到钱袋')
  await move(301,701);await onSale('');await p.keyboard.press('Escape');await m.up();await clear()
  assert.deepEqual(await state(),first)
  await drop(hero,117,823);await clear()
  assert.equal((await state()).gold,first.gold+R.sale(first.board[0]))
  assert.ok(!await field('#dialog').isVisible())
  await act('undo');assert.deepEqual(await state(),first)
  // 大幅贴纸放进手牌；商店开、合两种状态下，取消或只出售一次。
  await store();await drop('.store-row .card:nth-child(3)',730,844)
  const before=await state(),scene=before.bag[0];assert.equal(scene.id,'orchard')
  const hand='#hand [data-card="'+scene.uid+'"]'
  for(const openShop of [false,true]){
   await store(openShop);await wait(430)
   await take(hand);await move(147,802);await onSale('dock')
   await m.up();await clear()
   const after=await state()
   assert.equal(after.gold,before.gold+R.sale(scene));assert.equal(after.bag.length,0)
   assert.equal(await field('#market').isVisible(),openShop)
   await act('undo');assert.deepEqual(await state(),before)
  }
  // 路过钱袋不会卖出，移到原商店的位置，卷轴让开，显示贴放预览。
  await store();await take(hand);await move(147,802);await onSale('dock')
  await move(148,710);await onSale('')
  await move(630,326);await onSale('')
  assert.equal(await field('#market').isVisible(),false)
  assert.ok(await field('.scene-surface').isVisible())
  assert.doesNotMatch(await field('.dragmsg').innerText(),/出售/)
  await capture('02-从手牌直接试贴场景')
  await p.keyboard.press('Escape');await m.up();await clear()
  assert.ok(await field('#market').isVisible())
  assert.deepEqual(await state(),before)
  await store();await take('.store-row .card:nth-child(1)');await move(131,821);await onSale('')
  await m.up();await clear();assert.deepEqual(await state(),before,'未买的货不能直接卖出')
  await store()
  // 花足开局的八钱，再留一张暂时买不起的卡。跨战斗和刷新都保留版本、价格和货位。
  await drop('.store-row .card:nth-child(2)',731,339)
  await store();const cell='#shop-stock .card:nth-child(5)'
  const beforePin=await state();assert.equal(beforePin.gold,1)
  const held=beforePin.shop[4]
  await field(cell).click();await wait(430)
  assert.ok(await field('.cardinfo .penniless').isVisible())
  await capture('03-点开卡片留货')
  await act('reserve');await wait(240)
  const pin=await state();assert.equal(pin.gold,beforePin.gold);assert.equal(pin.reserved,held.uid)
  assert.equal(await p.locator('#shop-stock .reserved').count(),1)
  await act('roll');await wait(650)
  assert.equal((await state()).gold,0);assert.deepEqual((await state()).shop[4],held)
  await store(false)
  await p.reload();await g.ready();await act('continue');await unlock()
  assert.equal((await state()).reserved,held.uid)
  const victory=await fight()
  assert.equal(victory.phase,'reward')
  await act('pass');await unlock();await store()
  const second=await state()
  assert.deepEqual(second.shop[4],held);assert.ok(second.gold>=R.price(held))
  assert.match(await field('#restock').textContent(),/免费/)
  await m.move(1100,694);await wait(540);await capture('04-留货与免费换货')
  await act('roll');await wait(110);assert.equal(await p.locator('.reserved.dealing').count(),0)
  await wait(680)
  assert.deepEqual((await state()).shop[4],held);assert.equal((await state()).gold,second.gold)
  assert.equal(await field('#restock b').textContent(),'2')
  await field(cell).click();await wait(360);await act('reserve')
  assert.equal((await state()).reserved,null)
  await act('undo');await store();assert.equal((await state()).reserved,held.uid)
  await field(cell).click();await wait(360);await act('buyhand')
  const paid=await state()
  assert.equal(paid.reserved,null);assert.equal(paid.shop[4],null)
  assert.equal(paid.gold,second.gold-R.price(held));assert.deepEqual(paid.bag.at(-1),held)
  await act('undo');assert.equal((await state()).reserved,held.uid)
  assert.deepEqual(g.errors,[]);console.log('PASS 书页、手牌、大场景、开关店、取消与直接出售，留货跨刷新、重启、过关、购买和撤回')
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1024));process.exitCode=1})
