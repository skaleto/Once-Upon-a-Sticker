// Automated purchasing heuristic, not a measurement of human win rate.
// node tests/balance.cjs 50
const R=require('../src/rules'),D=require('../src/tales')
const games=+process.argv[2]||40
const q=(a,r)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*r)]||0
function best(r,stickers=r.board,money=r.gold){
 let page=R.opened(r)[0],top=R.score(r,stickers,money,page)
 for(const k of R.opened(r).slice(1)){
  const s=R.score(r,stickers,money,k)
  if(s.damage>top.damage||(s.damage>=r.hp&&k===2)){top=s;page=k}
 }
 return {...top,page}
}
function play(book,seed,hard=false,trace=false){
 const r=R.start(book,seed,hard)
 const results=[],actions=[]
 const log=(...v)=>{if(trace)console.log(...v)}
 for(let attempts=0;attempts<10;attempts++){
  log('Round',r.ch+1,r.gold,'coins',r.limit,'cap',r.hp,'target',r.shop.map(p=>D.cards[p.id].name))
  for(let turn=0;turn<25;turn++){
   const current=best(r)
   if(current.damage>=r.hp)break
   const candidates=[]
   for(const from of ['shop','bag'])for(const p of r[from]){
    if(!p)continue
    const cost=from==='shop'?R.price(p):0
    if(cost>r.gold||!R.weight(r,[...r.board,p]).ok)continue
    const s=best(r,[...r.board,p],r.gold-cost)
    const delta=s.damage-current.damage
    const space=Math.max(0,s.free-current.free)
    if(delta<=0&&!space)continue
    const value=(s.damage>=r.hp?1800:0)+(delta+(current.free<2?15:1)*space)/Math.pow(cost||.7,.76)
    candidates.push({value,p,from,damage:s.damage})
   }
   const choice=candidates.sort((a,b)=>b.value-a.value)[0]
   if(!choice){
    if(r.gold>=R.rollCost(r)+2&&r.refresh<4){R.reroll(r);continue}
    break
   }
   R.transfer(r,choice.from,choice.p.uid,'board')
   log(' ',D.cards[choice.p.id].name,choice.damage)
   actions.push(choice.p.id)
  }
  let s=best(r)
  r.page=s.page
  const gold=R.score(r,r.board,r.gold,2)
  if(r.open>=3&&gold.damage>=r.hp){r.page=2;s=gold}
  R.settle(r);log(' ',s.damage,'vs',r.hp,'hp',r.phase,r.gold,'coins')
  results[r.ch]=s.damage
  if(r.phase==='lost'||r.phase==='victory')break
  let index=-1,value=-1
  if(r.awards.length)for(let j=0;j<r.awards.length;j++){
   const p=r.awards[j]
   const temp={...r,limit:r.limit+1},b=[...r.board,p]
   const measure=best(temp,b)
   const val=(measure.ok?measure.damage-best(temp).damage:-1)+Math.max(0,measure.free-s.free-1)*12
   if(val>value){value=val;index=j}
  }
  R.advance(r,index)
 }
 return {win:r.phase==='victory',life:r.life,results,actions}
}
if(require.main===module){
 for(let i=0;i<3;i++){
  const all=Array.from({length:games},(_,k)=>play(i,0x10257333+k*1023,process.argv[3]==='hard'))
  const dmg=Array.from({length:6},(_,k)=>all.map(r=>r.results[k]).filter(n=>n!=null))
  console.log(D.books[i].name,'cleared '+all.filter(g=>g.win).length+'/'+games,'perfect '+all.filter(g=>g.life===3).length,'reach '+dmg.map(a=>a.length).join('/'),'med '+dmg.map(a=>q(a,.5)).join('/'),'boss p10,p50,p90', [.1,.5,.9].map(t=>q(dmg[5],t)))
 }
}
module.exports={best,play}
