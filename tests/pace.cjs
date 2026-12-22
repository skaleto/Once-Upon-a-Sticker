// 用同一批随机种子，分别比较普通、挑战和“够打就停”。每关首次出战与补打分开统计。
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const {test,median}=require('./economy.cjs')
const source=path.resolve(process.env.EDITION||path.join(__dirname,'..'),'src')
const R=require(path.join(source,'rules')),D=require(path.join(source,'tales'))
const count=(a,f)=>a.filter(f).length
function firstShop(book){
 const seed=R.start(book,1),sets=[]
 // 不重抽、不卖初始牌。允许换纸，保留每种买法能打出的最高伤害。
 for(let k=0;k<(1<<seed.shop.length);k++){
  const cards=seed.shop.filter((p,i)=>k>>i&1),board=seed.board.concat(cards)
  const cash=seed.gold-cards.reduce((n,p)=>n+R.price(p),0)
  if(cash<0||!R.weight(seed,board).ok)continue
  sets.push(Math.max(...R.opened(seed).map(page=>R.score(seed,board,cash,page).damage)))
 }
 return {legal:sets.length,normal:count(sets,v=>v>=D.enemies[0].hp),hard:count(sets,v=>v>=D.enemies[0].hard),max:Math.max(...sets)}
}
function mark(game){
 let lastReward
 for(const row of game.rounds){
  const {entry,leaf}=row
  assert.equal(entry.hp,leaf.hp)
  // 只用原有书页。既不贴新手牌，也不买牌。
  const current=R.score(entry).damage
  const best=Math.max(...R.opened(entry).map(page=>R.score(entry,entry.board,entry.gold,page).damage))
  row.ready=current>=entry.hp
  row.canFlip=best>=entry.hp
  assert.ok(!row.ready||row.canFlip)
  const s=R.score(leaf)
  assert.equal(s.damage,row.damage)
  row.steps=s.steps.length
  row.still=entry.board.length===leaf.board.length&&entry.board.every((p,i)=>p.uid===leaf.board[i].uid)
  if(lastReward)lastReward.used=leaf.board.some(p=>p.uid===lastReward.rewardUid)
  lastReward=row.rewardUid?row:null
  if(!row.options.length)continue
  const next={...leaf,limit:leaf.limit+1}
  const fits=row.options.filter(p=>R.weight(next,[...leaf.board,p]).ok)
  row.fitCount=fits.length
  row.pickFits=!!row.rewardUid&&fits.some(p=>p.uid===row.rewardUid)
 }
}
function stats(games){
 const turns=games.flatMap(g=>g.rounds)
 const first=turns.filter(t=>!t.retry),retries=turns.filter(t=>t.retry)
 const rewards=turns.filter(t=>t.options.length)
 const picks=rewards.filter(t=>t.rewardUid)
 const rounds=D.enemies.map((_,i)=>{
  const a=first.filter(t=>t.ch===i+1)
  return {reach:a.length,hp:a[0]?.hp,cleared:count(a,t=>t.beaten),unchanged:count(a,t=>t.ready),
   flip:count(a,t=>t.canFlip),same:count(a,t=>t.still),damage:median(a.map(t=>t.damage)),
   steps:median(a.map(t=>t.steps)),twice:count(a,t=>t.damage>=2*t.hp),
   five:count(a,t=>t.damage>=5*t.hp),
   lastMoney:median(a.map(t=>t.left)),died:count(games,t=>!t.win&&t.end===i+1),
   changes:median(a.map(t=>t.leaf.board.filter(p=>!t.entry.board.some(q=>q.uid===p.uid)).length))}
 })
 return {n:games.length,won:count(games,g=>g.win),perfect:count(games,g=>g.life===3),rounds,
  retries:{n:retries.length,unchanged:count(retries,t=>t.ready),same:count(retries,t=>t.still)},
  gifts:{choice:rewards.length,noFit:count(rewards,t=>!t.fitCount),picks:picks.length,
   usable:count(picks,t=>t.pickFits),used:count(picks,t=>t.used)}}
}
function batch(n,kind,hard,offset=0){
 const result=test(n,kind,offset,hard,true)
 result.games.forEach(mark)
 const all=stats(result.games)
 assert.equal(all.won,result.all.wins)
 for(const [i,stage] of all.rounds.entries()){
  assert.equal(stage.cleared,result.all.stage[i].oneShot)
  assert.equal(stage.damage,result.all.stage[i].dmg)
  assert.ok(stage.unchanged<=stage.flip&&stage.flip<=stage.reach)
 }
 return {kind,hard,all,byBook:D.books.map((_,i)=>stats(result.games.filter(g=>g.book===i)))}
}
if(require.main===module){
 const n=Number(process.argv[2]||300),offset=Number(process.argv[3]||0)
 assert.ok(Number.isInteger(n)&&n>0&&Number.isInteger(offset)&&offset>=0)
 const regular=batch(n,'standard',false,offset)
 const enough=batch(n,'enough',false,offset)
 const challenge=batch(n,'standard',true,offset)
 const harder=batch(n,'enough',true,offset)
 console.log(JSON.stringify({n,offset,opening:D.books.map((_,i)=>firstShop(i)),regular,enough,challenge,harder},null,2))
}
module.exports={firstShop,batch}
