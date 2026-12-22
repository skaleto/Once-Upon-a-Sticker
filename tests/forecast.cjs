const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const R=require('../src/rules'),D=require('../src/tales'),{open}=require('./play.cjs'),starting=require('./rainbow-start.cjs')
const out=process.argv.includes('--stills')?path.resolve(__dirname,'../dist/stills'):process.env.TESTDIR

// Every trial is compared against a real transfer followed by scoring. Include the purchase
// price, the abacus, discounts, thin and double editions, echoes and all six paper types.
function allCards(){
 let legal=0,rejected=0
 for(let book=0;book<3;book++)for(let page=0;page<6;page++)for(const item of D.list){
  for(const [idx,ed] of ['','thin','double','gold'].entries()){
   const r=R.start(book,10);r.open=6;r.page=page
   r.board.push(R.nextCard(r,'abacus'))
   r.gold=idx===3?1:11
   const offered=R.nextCard(r,item.id,ed)
   const from=idx===1?'bag':'shop'
   r[from]=[offered]
   const initial=structuredClone(r),s=R.offer(r,offered,from)
   assert.deepEqual(r,initial)
   const success=R.transfer(r,from,offered.uid,'board',{x:.23,y:.85,r:202,s:1.6})
   assert.equal(s.ok,success,item.id)
   if(success){
    const score=R.score(r)
    assert.deepEqual([s.damage,s.used,s.cap],[score.damage,score.used,score.cap])
    assert.ok(R.settle(r));assert.equal(s.damage,r.result.damage)
    legal++
   }else{assert.deepEqual(r,initial);rejected++}
  }
 }
 assert.equal(legal+rejected,5184)
 return {legal,rejected}
}
async function test(){
 const counts=allCards()
 const b=await chromium.launch({args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
 try{
  const g=await open(b,1600,900),{p,field,state,act,ready,unlock,pos,store,wait}=g
  const mouse=p.mouse
  const shot=async n=>{if(out)await p.screenshot({path:path.join(out,n+'.jpg'),type:'jpeg',quality:95})}
  const restart=async r=>{
   await p.evaluate(r=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(r)),r)
   await p.reload();await ready();await act('continue');await unlock();await wait(370)
  }
  const check=async (n,trial=false)=>{
   const info=await field('#stats').evaluate(el=>{
    const txt=k=>el.querySelector(k)?.textContent
    const rect=k=>el.querySelector(k).getBoundingClientRect()
    const list=['.heading','.meter','.rule-text','.folio-index','.forecast','#attack'].map(rect)
    const links=[...el.querySelectorAll('.leaf-link')]
    return {links:links.map(a=>a.textContent),inline:links[0].offsetTop===links[1].offsetTop,
      actual:txt('#forecast'),label:txt('#forecastTitle'),body:el.innerText,over:list.some((r,i)=>i&&r.top+1<list[i-1].bottom),
      fit:rect('#forecast').width<=rect('.forecast').width+1&&rect('.rule-text span').height<rect('.rule-text').height-rect('.rule-text strong').height+1}
   })
   assert.deepEqual(info.links,['已贴','回看'])
   assert.ok(info.inline)
   assert.equal(info.label,trial?'贴后伤害':'预计伤害',info.body)
   assert.equal(info.actual,n.toLocaleString('en-US'),info.body)
   assert.ok(!info.over&&info.fit,JSON.stringify(info))
   assert.doesNotMatch(info.body,/可击败|还差|伤害不变|倍率|已达标|预计能/)
   assert.equal(await p.locator('#damage,#bolts,#fire,#hits,#compare').count(),0)
   if(!trial)assert.equal(n,R.score(await state()).damage)
  }
  const move=async (x,y)=>mouse.move(...await pos(x,y),{steps:8})
  const grip=async (sel,x,y)=>{
   const bb=await field(sel).boundingBox()
   await mouse.move(bb.x+bb.width/2,Math.min(bb.y+bb.height*.5,854));await mouse.down()
   await move(x,y);await wait(260)
  }
  const cancel=async()=>{await p.keyboard.press('Escape');await mouse.up();await wait(140)}
  const slot=i=>'#shop-stock .card:nth-child('+i+')'
  await restart(starting());await store(false);await g.flip(0);await check(62)
  await act('layers');await field('.layerlist').waitFor();await act('close')
  await act('archive');await field('.leafbook').waitFor();await act('close');await unlock()
  await store()
  const before=await state()
  await field(slot(2)).hover();await wait(386);await check(62)
  await grip(slot(2),728,281);await check(94,true)
  await move(415,217);await p.keyboard.press('e');await check(94,true)
  await move(755,837);await check(62)
  await move(769,324);await check(94,true)
  await cancel();await check(62);assert.deepEqual(await state(),before)
  await g.buy('shop',13,826,247);await check(94)
  await store();await grip(slot(4),632,371);await check(155,true)
  await wait(120);await shot('32-彩虹试贴')
  assert.equal((await state()).gold,5)
  await mouse.up();await wait(510);await check(155)
  await act('undo');await unlock();await check(94)
  await store();await g.drop(slot(4),810,825);await check(94)
  await store(false);await grip('#hand [data-card="15"]',632,371)
  await check(155,true);await mouse.up();await wait(310);await check(155)
  await g.flip(1);await check(142);await g.flip(0);await check(155)
  await g.drop('[data-piece="15"]',160,794);await check(94)
  await act('undo');await check(155)
  for(const [width,height] of [[844,390],[1024,768],[1440,900],[1600,900]]){
   await p.setViewportSize({width,height});await wait(123);await check(155)
  }
  // Capacity and same-name errors must never advertise an impossible number.
  const full=await state();full.gold=12;full.shop=[...['sun','lotus','crane','moon','bell','bridge'].map(id=>R.nextCard(full,id))]
  await restart(full)
  for(const i of [1,2]){
   await store();await grip(slot(i),312,318);await check(155)
   assert.equal(await p.locator('.ghost.blocked').count(),1)
   await mouse.up();await wait(190);await check(155);assert.deepEqual(await state(),full)
  }
  const ab=R.start(2,787);ab.gold=11;ab.board.push(R.nextCard(ab,'abacus'))
  ab.shop[0]=R.nextCard(ab,'fire')
  await restart(ab);await check(R.score(ab).damage)
  const offer=R.offer(ab,ab.shop[0],'shop')
  assert.ok(offer.ok);assert.notEqual(R.score(ab,ab.board.concat(ab.shop[0])).damage,offer.damage)
  await store();await grip(slot(1),731,361);await check(offer.damage,true)
  await mouse.up();await wait(256);await check(offer.damage)
  await store();await act('roll');await wait(500)
  await check(R.score(await state()).damage)
  for(let i=0;i<3;i++){
   const r=R.start(i,99)
   r.board=[];await restart(r)
   await check(R.score(r).damage)
   assert.equal(await p.locator('.leaf-link.waiting[aria-disabled=true]').count(),1)
  }
  assert.deepEqual(g.errors,[])
  console.log('PASS 5,184 previews',counts,'current 62 → 94 → 155, return, cancel, undo, repeat, capacity, hand, sale, paper, abacus, three books and four sizes')
 }finally{await b.close()}
}
test().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1})
