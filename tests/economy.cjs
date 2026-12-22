// 固定种子的桌面试玩。只看已经翻出的货、手牌、价格、纸性与场上图案。
// 默认按卡面搭配，不读种子挑牌。enough 每次选牌前看预计伤害，能过关就收手。
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const source=path.resolve(process.env.EDITION||path.join(__dirname,'..'),'src')
const R=require(path.join(source,'rules')),D=require(path.join(source,'tales')),C=D.cards
const plans=[
 ['炉火 kiln fire fan hill gourd red birdfire orchard','猴群 monkey orchard brush bell crane pipe bird','人物 nezha palm knot star mirror theatre fan','乐器 warDrum heron fair chimes pipa xun palm'],
 ['重奏 lotus ripple bridge xu umbrella sea qing','双鲤 fish bridge umbrella silk ripple bell brush','同名人物 xu mirror knot twin qing palm xun','断桥 bridge lotus umbrella ripple xun chimes qing'],
 ['雷火 bolt fire meteor thunder palace rainbow drum','精灵 bird dog brush bell fox birdfire crane','山水 kunlun mask peak moon quill ox boat','百相 kunlun mask peak dog rain bolt kuafu']
].map(rows=>rows.map(row=>row.split(' ')))
const sum=a=>a.reduce((v,n)=>v+n,0),mean=a=>a.length?sum(a)/a.length:0
const pct=(n,d)=>d?Math.round(n*1000/d)/10:0,round=n=>Math.round(n*100)/100
const median=a=>a.length?[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)/2)]:null
const every=(rows,key)=>sum(rows.map(row=>+row[key]||0))
const regular=0x10257333
function counts(pieces){
 const copies={},types=D.types.map(()=>0)
 for(const {id} of pieces)if((copies[id]=(copies[id]||0)+1)===1)types[C[id].type]++
 return {copies,types,pairs:Object.values(copies).filter(n=>n>=2).length}
}
// 以组合偏好和是否满足牌面条件分档。分数只用于挑牌，和伤害没有换算关系。
function like(r,p,list,plan){
 const {id,ed}=p,c=C[id],{copies:t,types:a,pairs}=counts(list),n=t[id]||0
 const any=(...ids)=>ids.some(k=>t[k]),size=list.length,distinct=Object.keys(t).length,repeat=size-distinct
 const fire=any('fire','red','birdfire','palace','gale','reishi','feather','sunrise'),bolt=any('bolt','rain','palace','drum')
 const attacks=list.filter(v=>C[v.id].type<=1).length
 const values={
  sun:4,bai:4,deer:4,xu:repeat?6:4,fan:fire?7:3,red:4+(any('kiln','gourd')?2:0),nezha:6,erlang:4+a[1],thunder:bolt?7:3,
  monkey:t.orchard?7:4,crane:4,bird:3,birdfire:4,fox:a[3]>1?6:3,dog:distinct>=5?6:3,cat:r.ch<4?5:3,fish:repeat?6:3,
  rod:attacks>=2?6:4,bell:a[1]?3+a[1]:1,palm:a[0]>=2?7:4,lotus:4,ripple:repeat?4+Math.min(4,repeat):1,
  fire:any('kiln','fan','gourd')?7:4,bolt:attacks>=2?6:4,knot:3+a[0],feather:a[1]?4:0,drum:t.bolt?6:3,
  kiln:fire?7:0,gourd:fire?6:0,abacus:r.gold>=6?5:2,mask:distinct>=4?6:4,umbrella:repeat?6+Math.min(3,repeat):1,
  lamp:list.filter(v=>!R.cost(v)).length>=2?6:3,hill:t.kiln&&fire?9:0,peak:distinct>=4?8:2,boat:attacks>=3?8:3,
  moon:size>=6?8:3,star:a[0]>=3?10:a[0]===2?4:0,sea:Object.values(t).some(k=>k>=3)?9:pairs?4:0,
  theatre:a[0]?7:1,scroll:7,mirror:5,silk:repeat||r.book===1?7:2,twin:repeat?6:1,brush:a[1]>=2?8:a[1]?5:0,seal:a[3]?5+a[3]:0,
  ox:a[5]?6:3,qing:pairs?7:4,kuafu:4+Math.min(3,a[7]+a[9]),heron:a[8]?4+a[8]:2,
  peach:r.ch<2?4:1,bamboo:3,reishi:any('kiln','gourd')?5:2,osmanthus:r.ch<3?4:1,pine:size<6?4:2,
  warDrum:4+a[8],pipe:any('crane','silk')?5:0,pipa:a[8]?5:3,xun:pairs?5+a[0]:1,chimes:a[2]+a[8]>=2?8:2,
  rain:4+a[9],meteor:bolt?4:0,gale:a[8]+a[2]?4:0,snow:bolt?4:0,rainbow:fire&&bolt?8:1,
  quill:a[5]?7:4,orchard:t.monkey?8:4+Math.min(3,attacks),bridge:pairs?7:1,kunlun:size>=4?8:5,palace:attacks>=2?6:3,
  fair:a[8]?7:3,sunrise:a[7]>=2?7:1
 }
 assert.ok(id in values,id)
 let mark=values[id]+(plan.includes(id)?2:0)+(ed==='double'?2:ed==='thin'||ed==='gold'&&r.ch<4?1:0)
 if(n&&c.type!==6)mark+=r.book===1?2:r.book===2?-1:1
 if(n>=3)mark-=2
 if(!R.cost(p))mark+=1
 return mark
}
function wish(r,plan){
 const {copies}=counts([...r.board,...r.bag])
 return plan.slice(1).filter(id=>(copies[id]||0)<Math.min(3,R.maxCopies(C[id],!!copies.mirror))).slice(0,5)
}
function paper(r){
 const has=k=>R.opened(r).includes(k),m=R.weight(r),actors=r.board.filter(p=>C[p.id].type===0).length
 if(!m.free&&has(3))return 3
 if(has(5)&&actors>=2)return 5
 if(has(1)&&m.repeat>=2)return 1
 if(has(4)&&m.free>=3&&r.ch<4)return 4
 if(has(2)&&r.gold<=2&&r.ch<4&&r.life>=2)return 2
 if(has(5)&&actors)return 5
 return m.repeat&&has(1)?1:0
}
function play(book,seed,build,kind='standard',hard=false,trace=false){
 const plan=plans[book][build],r=R.start(book,seed,hard),rounds=[]
 const careful=kind==='planner',casual=kind==='casual',hunter=kind==='chase'
 const transfer=(from,p,to)=>assert.ok(R.transfer(r,from,p.uid,to),[from,p.id,to])
 for(let attempt=1;attempt<=8;attempt++){
  assert.equal(r.phase,'shop')
  const target=wish(r,plan)
  const row={ch:r.ch+1,retry:r.hp!==R.maxhp(r),cash:r.gold,target,seen:false,afford:false,fit:false,got:false,rolls:0,fees:0,paid:0,buy:[],sold:0,credit:0,shops:[]}
  if(trace)row.entry={book,ch:r.ch,board:r.board.slice(),bag:r.bag.slice(),gold:r.gold,page:r.page,limit:r.limit,open:r.open,hp:r.hp}
  const survey=()=>{
   const wants=r.shop.filter(p=>p&&target.includes(p.id)),can=wants.filter(p=>R.price(p)<=r.gold)
   row.seen||=!!wants.length;row.afford||=!!can.length
   row.fit||=can.some(p=>R.weight(r,[...r.board,p]).ok)
   row.shops.push({cash:r.gold,wants:wants.map(p=>[p.id,R.price(p)]),goods:r.shop.filter(Boolean).map(p=>[p.id,R.price(p),p.ed,p.uid])})
  }
  survey()
  // 留一张有需求却没能马上买下的货，最多占一格。不会为它强制换掉牌面。
  function saveForLater(){
   if(!R.reserve||r.reserved!=null||row.got||r.ch===5&&r.life===1)return
   const p=r.shop.find(v=>v&&target.includes(v.id)&&R.price(v)>r.gold)
   if(p){assert.ok(R.reserve(r,p.uid));row.pinned=p.uid;row.kept=p.id}
  }
  const moved=new Set()
  for(let k=0;k<24;k++){
   if(kind==='enough'&&R.score(r,r.board,r.gold,paper(r)).damage>=r.hp)break
   const items=[],on=r.board,cur=R.weight(r)
   const dispensable=on.filter(v=>v.uid!==1&&!moved.has(v.uid)&&cur.units[v.uid]>0)
     .map(v=>({v,keep:like(r,v,on.filter(x=>x!==v),plan)})).sort((a,b)=>a.keep-b.keep)
   for(const from of ['bag','shop'])for(const p of r[from]){
    if(!p||moved.has(p.uid))continue
    const price=from==='shop'?R.price(p):0
    const rank=like(r,p,on,plan)+(hunter&&target.includes(p.id)?2:0)
    if(rank<(price?4:2))continue
    let drop=null,penalty=0
    if(!R.weight(r,[...on,p]).ok){
     if(casual)continue
     const swap=dispensable.find(({v,keep})=>rank>=keep+2&&R.weight(r,[...on.filter(x=>x!==v),p]).ok)
     if(!swap)continue
     drop=swap.v;penalty=swap.keep*.68
    }
    // 缺一两枚钱时卖出将换下的旧贴，或用闲置手牌补差。
    let sell=null
    if(price>r.gold){
     if(!casual)sell=[drop,...r.bag].find(v=>v&&v!==p&&R.sale(v)+r.gold>=price&&(drop===v||like(r,v,on,plan)<rank))
     if(!sell)continue
    }
    const priority=rank-penalty-price*(careful?.53:.36)+(from==='bag'?.35:0)
    items.push({from,p,price,drop,sell,priority})
   }
   const pick=items.sort((a,b)=>b.priority-a.priority)[0]
   const look=hunter&&r.ch>0&&!row.got&&!r.shop.some(p=>p&&target.includes(p.id))&&row.rolls===0
   if(look||!pick||pick.priority<2.3){
    const fee=R.rollCost(r)
    if(row.rolls<(casual?1:careful?3:2)&&r.gold>=fee+(careful?3:2)){
     saveForLater();assert.ok(R.reroll(r));row.rolls++;row.fees+=fee;survey();continue
    }
    if(!pick||pick.priority<2.3)break
   }
   const {from,p,price,drop,sell}=pick
   if(sell){transfer(sell===drop?'board':'bag',sell,'sold');row.sold++;row.credit+=R.sale(sell)}
   if(drop&&sell!==drop){transfer('board',drop,'bag');moved.add(drop.uid)}
   if(from==='shop'&&p.uid===r.reserved){row.claim=p.uid;row.collected=p.id}
   transfer(from,p,'board');moved.add(p.uid)
   if(from==='shop'){row.buy.push(p.id);row.paid+=price;if(target.includes(p.id))row.got=true}
  }
  saveForLater()
  assert.equal(r.gold,row.cash+row.credit-row.fees-row.paid)
  assert.ok(R.weight(r).ok&&r.gold>=0)
  r.page=paper(r);assert.ok(R.opened(r).includes(r.page))
  Object.assign(row,{left:r.gold,free:R.weight(r).free,cap:R.weight(r).cap,page:r.page,hp:r.hp,board:r.board.map(v=>v.id)})
  assert.ok(R.settle(r))
  if(trace){row.leaf=r.leaves.at(-1);row.options=r.awards.slice()}
  Object.assign(row,{damage:r.result.damage,beaten:r.result.win,extra:r.result.extra})
  rounds.push(row)
  if(['lost','victory'].includes(r.phase))break
  let choice=-1
  if(r.phase==='reward'){
   const best=r.awards.map((p,i)=>({i,p,v:like(r,p,r.board,plan)+(R.weight({...r,limit:r.limit+1},[...r.board,p]).ok?1:-2)})).sort((a,b)=>b.v-a.v)[0]
   if(best.v>=(casual?4:careful?7:6))choice=best.i
   row.award=r.awards[choice]?.id||'money'
   if(trace)row.rewardUid=r.awards[choice]?.uid
  }
  assert.ok(R.advance(r,choice))
 }
 assert.ok(['lost','victory'].includes(r.phase))
 const set=[...new Set(r.board.filter(p=>p.uid>2&&plan.slice(1).includes(p.id)).map(p=>p.id))]
 return {book,seed,build:plan[0],set,kind,hard,win:r.phase==='victory',end:r.ch+1,life:r.life,rounds}
}
function summary(batch){
 const all=batch.flatMap(x=>x.rounds),first=all.filter(t=>!t.retry),shops=first.filter(t=>t.ch>1&&t.target.length),n=batch.length
 const wins=every(batch,'win'),seen=every(shops,'seen'),afford=every(shops,'afford'),fit=every(shops,'fit'),got=every(shops,'got')
 const endings=batch.filter(x=>!x.win)
 const offered={},affordable={}
 for(const game of batch){
  const listed=new Set(),enough=new Set()
  for(const turn of game.rounds)for(const batch of turn.shops)for(const [id,cost,ed,uid] of batch.goods){
   if(!listed.has(uid)){listed.add(uid);offered[id]=(offered[id]||0)+1}
   if(!enough.has(uid)&&batch.cash>=cost){enough.add(uid);affordable[id]=(affordable[id]||0)+1}
  }
 }
 const stage=Array.from({length:6},(_,i)=>{
  const a=first.filter(t=>t.ch===i+1),final=endings.filter(t=>t.end===i+1)
  return {ch:i+1,reach:a.length,defeats:final.length,oneShot:every(a,'beaten'),dmg:median(a.map(t=>t.damage)),left:median(a.map(t=>t.left)),meanBuys:round(mean(a.map(t=>t.buy.length)))}
 })
 return {n,wins,winPct:pct(wins,n),perfect:batch.filter(g=>g.life===3).length,stage,shops:shops.length,
  absent:shops.length-seen,broke:seen-afford,crowded:afford-fit,ready:fit,got,
  missPct:pct(shops.length-seen,shops.length),brokePct:pct(seen-afford,seen),tightPct:pct(afford-fit,afford),gotPct:pct(got,shops.length),
  collected:batch.filter(g=>g.set.length>=3).length,collectedWin:batch.filter(g=>g.win&&g.set.length>=3).length,
  firstMiss:shops.filter(t=>!t.shops[0].wants.length).length,
  pinned:all.filter(t=>t.pinned).length,claimed:all.filter(t=>t.claim).length,spend:round(every(all,'paid')/n),buys:round(sum(all.map(t=>t.buy.length))/n),rolls:round(every(all,'rolls')/n),fees:round(every(all,'fees')/n),sales:round(every(all,'sold')/n),left:median(batch.map(g=>g.rounds.at(-1).left)),
  firstTryNoBuyPct:pct(shops.filter(t=>!t.buy.length).length,shops.length),
  offered,affordable,cards:Object.fromEntries(D.list.map(c=>[c.id,all.reduce((s,t)=>s+t.buy.filter(id=>id===c.id).length,0)]))}
}
function test(perBook=100,kind='standard',offset=0,hard=false,trace=false){
 const games=D.books.flatMap((b,book)=>Array.from({length:perBook},(_,i)=>play(book,(regular+(offset+i)*1023)>>>0,(i+offset)%4,kind,hard,trace)))
 return {kind,perBook,offset,hard,all:summary(games),byBook:D.books.map((b,j)=>summary(games.filter(g=>g.book===j))),games}
}
if(require.main===module){
 const [n,kind='standard',num,out]=process.argv.slice(2)
 assert.ok(['standard','casual','planner','chase','enough'].includes(kind))
 const result=test(+n||100,kind,+num||0,process.env.HARD==='1')
 if(out)fs.writeFileSync(out,JSON.stringify(result)+'\n')
 for(const [i,s] of [...result.byBook,result.all].entries()){
  console.log(D.books[i]?.name||'总计',s.wins+'/'+s.n,'满灯',s.perfect,'首战过',s.stage.map(x=>x.oneShot).join('/'),'淘汰',s.stage.map(x=>x.defeats).join('/'),'中位伤害',s.stage.map(x=>x.dmg).join('/'))
  console.log('  商店',s.shops,'缺货',s.absent,'钱不够',s.broke,'容量不足',s.crowded,'能贴',s.ready,'追到',s.gotPct+'%','均买/刷/卖/剩钱中位',s.buys,s.rolls,s.sales,s.left)
 }
}
module.exports={play,test,summary,plans,median}
