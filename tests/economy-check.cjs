const R=require('../src/rules'),D=require('../src/tales'),assert=require('node:assert/strict')
const pin=(r,n)=>{const id=r.shop[n].uid;assert.ok(R.reserve(r,id));assert.equal(r.reserved,id);return id}
const roll=r=>{const cash=r.gold,due=R.rollCost(r);assert.ok(R.reroll(r));assert.equal(r.gold,cash-due)}
const valid=r=>{
 assert.equal(r.shop.length,6)
 assert.equal(new Set(r.shop.map(x=>x.id)).size,6)
 assert.equal(new Set([...r.board,...r.bag,...r.shop].map(x=>x.uid)).size,r.board.length+r.bag.length+6)
 assert.ok(!r.reserved||r.shop.filter(p=>p.uid===r.reserved).length===1)
}
for(const card of D.list){
 for(const ed of ['',...(card.cost?['thin']:[]),...(card.type===6?[]:['double']),'gold']){
  const r=R.start(0,719)
  const p=r.shop[3]=R.nextCard(r,card.id,ed)
  const cost=R.price(p),sale=R.sale(p)
  assert.equal(cost,card.price+(ed==='double'?2:ed?1:0))
  assert.ok(cost>=2&&sale<cost&&sale===Math.max(1,Math.floor(card.price/2)))
  r.gold=cost-1
  pin(r,3);const snapshot=structuredClone(r)
  assert.ok(!R.transfer(r,'shop',p.uid,'bag'))
  assert.ok(!R.transfer(r,'shop',p.uid,'sold'))
  assert.ok(!R.reserve(r,-1));assert.deepEqual(r,snapshot)
  r.gold++
  assert.ok(R.transfer(r,'shop',p.uid,'bag'));assert.equal(r.gold,0);assert.equal(r.reserved,null)
  assert.ok(R.transfer(r,'bag',p.uid,'sold'));assert.equal(r.gold,sale)
  assert.ok(!R.transfer(r,'bag',p.uid,'sold'));assert.equal(r.gold,sale)
 }
}
for(let k=0;k<3;k++)for(let i=0;i<100;i++){
 const r=R.start(k,11503+i)
 valid(r);assert.equal(R.rollCost(r),1)
 r.gold=20
 const slot=i%6,keep=structuredClone(r.shop[slot])
 pin(r,slot);pin(r,(slot+1)%6);pin(r,slot)
 for(let j=0;j<4;j++){
  const clone=structuredClone(r)
  roll(r);valid(r);assert.equal(R.rollCost(r),2)
  assert.deepEqual(keep,r.shop[slot]);roll(clone)
  assert.deepEqual(r,clone)
 }
 assert.ok(R.reserve(r,keep.uid));assert.equal(r.reserved,null)
 r.ch=1;r.gold=0;r.refresh=0;r.hp=R.maxhp(r)
 assert.equal(R.rollCost(r),0);roll(r)
 assert.equal(R.rollCost(r),2);assert.ok(!R.reroll(r))
 assert.ok(R.settle(r));assert.equal(r.phase,'wound')
 assert.ok(!R.reserve(r,r.shop[1].uid));assert.ok(R.advance(r))
 assert.equal(R.rollCost(r),1,'补战不能再次免费刷新');roll(r)
 assert.equal(r.gold,2)
}
const r=R.start(0,1130)
const want=r.shop[2];pin(r,2)
R.transfer(r,'shop',r.shop[1].uid,'board')
R.settle(r);assert.equal(r.phase,'reward')
assert.equal(R.income(r),5)
assert.equal(r.gold,10)
const saved=structuredClone(r)
R.advance(r,-1);valid(r);assert.equal(r.gold,14);assert.deepEqual(r.shop[2],want)
assert.equal(R.rollCost(r),0);roll(r);assert.equal(R.rollCost(r),2)
saved.awards[0]=R.nextCard(saved,want.id,'thin')
R.advance(saved,0);assert.equal(saved.reserved,null,'已经从战利品拿到的唯一图案应释放货位')
assert.ok(!saved.shop.some(v=>v.id===want.id));valid(saved)
function alone(ids,money=8){
 const q=R.start(0,315);q.board=ids.map(id=>R.nextCard(q,id));q.gold=money;return q
}
for(let n=0;n<45;n++){
 const calc=alone(['abacus'],n)
 assert.equal(R.score(calc).damage,Math.min(75,n*5))
 assert.equal(R.score({...calc,score:0}).damage,Math.min(75,n*3),'旧档仍按旧上限')
}
assert.equal(R.score(alone(['lamp','scroll','theatre'])).damage,36)
assert.equal(R.score({...alone(['lamp','scroll','theatre']),score:28}).damage,28)
for(const [id,then,now] of [['ox',3,2],['kuafu',3,2],['sunrise',2,1],['drum',2,1]]){
 const q=alone([id])
 assert.equal(R.weight(q).used,now)
 assert.equal(R.weight({...q,score:0}).used,then)
}
const troop=alone(['monkey','monkey','crane','orchard'])
assert.deepEqual(R.score(troop).steps.filter(s=>s.kind==='hit').map(s=>[s.strikes,s.each]),[[6,4],[6,4],[2,6]])
assert.deepEqual(R.score({...troop,score:1}).steps.filter(s=>s.kind==='hit').map(s=>s.each),[2,2,4])
troop.board[3].ed='double'
assert.deepEqual(R.score(troop).steps.filter(s=>s.kind==='hit').map(s=>s.each),[6,6,8])
const w=R.start(1,725)
for(const id of ['lotus','scroll','peach'])assert.ok(R.transfer(w,'shop',w.shop.find(p=>p?.id===id).uid,'board'))
assert.equal(w.gold,0);assert.equal(R.score(w).damage,48)
console.log('PASS 72 款及特殊版买卖、留货与取消、300 种货架换货、补战、同名冲突、旧版回看、白蛇开局')
