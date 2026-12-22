const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const D=require('../src/tales'),R=require('../src/rules')
const {score,weight,offer,transfer}=R
const unit=(book,ids,page=0,limit=7)=>{
 const r=R.start(book,300)
 r.board=ids.map(s=>R.nextCard(r,...s.split('/')))
 r.page=page;r.limit=limit;return r
}
assert.equal(D.list.length,72)
assert.equal(new Set(D.list.map(c=>c.id)).size,72)
for(const c of D.list){
 assert.ok(fs.existsSync(path.join(__dirname,'../src/print/sticker-'+c.id+'.webp')),c.id)
 const r=unit(0,['sun','monkey','fire','lotus',c.id],0,100)
 const p=r.board.at(-1)
 assert.ok(score(r).steps.some(e=>e.uid===p.uid),'Missing cue '+p.id)
}
// The tutorial purchase and its ever-growing combo
const r=R.start(0,3)
assert.equal(score(r).damage,24)
for(const [id,dmg] of [['kiln',36],['monkey',57],['crane',62]]){
 const p=r.shop.find(x=>x?.id===id)
 const prev=offer(r,p,'shop')
 assert.equal(prev.damage,dmg)
 assert.equal(prev.ok,true)
 assert.ok(transfer(r,'shop',p.uid,'board',{x:.5,y:.5,r:227.3}))
 assert.equal(score(r).damage,dmg)
 assert.equal(transfer(r,'shop',p.uid,'board'),false)
}
assert.equal(r.gold,0)
assert.equal(offer(r,r.shop[2],'shop').ok,false)
assert.equal(transfer(r,'shop',r.shop[2].uid,'bag'),false)
assert.equal(transfer(r,'board',r.board.at(-1).uid,'bag'),true)
assert.equal(r.gold,0)
assert.equal(score(r).damage,57)
assert.equal(transfer(r,'bag',r.bag[0].uid,'board'),true)
assert.equal(score(r).damage,62)
const first=score(r)
R.settle(r);assert.equal(r.result.damage,first.damage);assert.equal(r.phase,'reward')
assert.equal(R.settle(r),false)
const id=r.awards[1].uid
R.advance(r,1);assert.equal(r.bag.at(-1).uid,id);assert.equal(r.ch,1);assert.equal(r.limit,8);assert.equal(r.page,2)
assert.equal(R.advance(r,0),false)
const fail=R.start(0,9)
fail.board=[]
for(let i=0;i<3;i++){assert.ok(R.settle(fail));assert.equal(fail.life,2-i);if(i<2)R.advance(fail,-1)}
assert.equal(fail.phase,'lost')
// The three opening alternatives described in the player guide.
for(const [book,plan,used] of [
 [0,[['theatre',24],['kiln',36]],2],
 [1,[['lotus',30],['xu',57]],7],
 [2,[['bolt',46],['fire',58],['bell',123]],7]
]){
 const opening=R.start(book,10)
 for(const [id,damage] of plan){
  const card=opening.shop.find(p=>p?.id===id)
  assert.ok(transfer(opening,'shop',card.uid,'board'))
  assert.equal(score(opening).damage,damage)
 }
 assert.equal(weight(opening).used,used)
}
const hit=R.start(0,10)
R.settle(hit);assert.equal(hit.hp,12);assert.equal(hit.phase,'wound')
R.advance(hit,-1);assert.equal(hit.hp,12);assert.equal(hit.life,2)
R.settle(hit);assert.equal(hit.phase,'reward')
const b=unit(0,['sun','sun','theatre','mirror','monkey','monkey','crane','crane','crane','scroll'],0,4)
assert.ok(weight(b).ok);assert.equal(weight(b).used,5);assert.equal(weight(b).cap,6)
const addMonkey=R.nextCard(b,'monkey')
assert.equal(weight(b,[...b.board,addMonkey]).free,0)
assert.ok(!weight(b,[...b.board,R.nextCard(b,'sun')]).ok)
assert.ok(!weight(b,b.board.filter(p=>p.id!=='mirror')).ok)
assert.ok(!weight(b,b.board.filter(p=>p.id!=='theatre')).ok)
assert.ok(!weight(b,b.board.filter(p=>p.id!=='scroll')).ok)
for(const tool of ['scroll','mirror','theatre']){
 const x=structuredClone(b),u=x.board.find(p=>p.id===tool).uid
 assert.ok(transfer(x,'board',u,'bag'))
 assert.ok(weight(x).ok)
 assert.equal(x.board.length+x.bag.length,b.board.length)
 assert.ok(x.bag.length>1)
 if(tool==='mirror')assert.equal(x.board.filter(p=>p.id==='sun').length,1)
}
assert.equal(weight(unit(1,['bai','lotus','lotus','lotus','silk'])).used,4)
assert.equal(weight(unit(0,['sun','crane','monkey','monkey','monkey','monkey','star/thin'])).used,7)
const echoes=unit(1,['bai','lotus','lotus/double','twin'],1,9)
assert.equal(score(echoes).active.find(c=>c.ed==='double').times,6)
assert.equal(score(echoes).damage,36)
assert.equal(score(unit(0,['monkey','fire','kiln','hill'])).damage,45)
assert.equal(score(unit(0,['sun','bolt','drum','thunder'])).thunder,96)
assert.equal(score(unit(2,['bird','bird','sun'],0,7)).factor,1.3)
// Fifteen copies of the same bird on autumn xuan. 90 × 1.15 = 103.5 exactly.
const rounding=unit(2,Array(15).fill('bird'),0,18)
assert.equal(score(rounding).base,90)
assert.equal(score(rounding).damage,104)
assert.equal(score(unit(2,['bird','bird','sun'],3,5)).factor,2.34)
assert.equal(score(unit(0,['sun','abacus'],2)).gold,4)
assert.equal(score(unit(0,['sun','cat/gold'],2)).gold,8)
assert.equal(score(unit(0,['sun','cat/gold'],4)).damage,70)
// Order, position, rotation, scale, z and insertion ID are not part of the score.
let rng=1633513471,checks=0
const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/2**32}
const signature=s=>[s.damage,s.base,s.hits,s.fire,s.thunder,s.factor,s.gold,s.used,s.cap,s.zero,s.repeat,s.unique,s.steps.map(({uid,...x})=>x)]
for(let book=0;book<3;book++)for(let page=0;page<6;page++)for(let round=0;round<160;round++){
 let rr=unit(book,['sun','bird','fire','kiln','crane'],page,15)
 for(let j=0;j<17;j++){
  const c=D.list[Math.floor(rand()*D.list.length)]
  const v=rand()<.3?(c.type===6?'gold':['thin','double','gold'][Math.floor(rand()*3)]):''
  const p=R.nextCard(rr,c.id,v)
  if(weight(rr,[...rr.board,p]).ok)rr.board.push(p)
 }
 const original=score(rr), snap=JSON.stringify(rr)
 assert.equal(original.steps.at(-1).total,original.damage)
 assert.equal(original.steps.reduce((t,e)=>t+e.add,0),original.damage)
 const expected=signature(original)
 assert.equal(JSON.stringify(rr),snap)
 for(const mode of [0,1]){
  const clone=structuredClone(rr),pool=[...clone.board]
  clone.board=[]
  while(pool.length){
   const p=pool.splice(Math.floor(rand()*pool.length),1)[0]
   clone.board.push({...p,uid:clone.nextId++,x:mode?.5:rand(),y:mode?.5:rand(),r:rand()*360,s:.5+rand(),z:rand()})
  }
  assert.deepEqual(signature(score(clone)),expected)
  checks++
 }
 const clone=structuredClone(rr)
 assert.ok(R.settle(clone))
 assert.equal(clone.result.damage,original.damage)
 assert.deepEqual(clone.result.steps,original.steps)
}
const demo=require('./final-round.json'), final=score(demo)
assert.deepEqual([final.used,final.cap,final.hits,final.fire,final.base,final.factor,final.damage],[12,12,38,456,4244,1.8,7639])
assert.equal(final.steps.filter(s=>s.kind==='off'&&s.id==='thunder').length,2)
const win=structuredClone(demo);R.settle(win);assert.equal(win.phase,'victory')
console.log('PASS',D.list.length,'card cues, capacity and transfer, win/loss,',checks,'layout permutations,',checks/2,'settlements')
