// 规则入口。书页预估与实际出战共用 score，试贴按成交后余钱计算。
// 排版数据 x、y、r、z、s 只交给渲染器，下方没有空间或相邻判定。
(function(root){
'use strict'
const D=typeof module!=='undefined'?require('./tales.js'):root.FolioData
const {cards:C,list,books,papers,enemies}=D
const byId=(a,b)=>C[a.id].n-C[b.id].n||cost(b)-cost(a)||String(a.ed||'').localeCompare(b.ed||'','en')||a.uid-b.uid
const cost=p=>p.ed==='thin'?0:C[p.id].cost
// 旧画册只读。重播时按当时占用和伤害走，当前对局沿用新版商店。
const earlier=r=>r.score!=null&&!r.printVersion
const oldSize={ox:3,kuafu:3,drum:2,sunrise:2}
const maxCopies=(c,mirror=false)=>c.stack?Infinity:c.type===0&&mirror?2:1
const opened=r=>books[r.book].order.slice(0,r.open)
const income=r=>5+Math.min(2,Math.floor(r.ch/2))
const weight=(r,stickers=r.board)=>{
 const sorted=[...stickers].sort(byId)
 const unitsOf=earlier(r)?p=>p.ed!=='thin'&&oldSize[p.id]||cost(p):cost
 const has=id=>sorted.some(p=>p.id===id)
 const theatre=has('theatre'),mirror=has('mirror'),silk=has('silk')
 const cap=r.limit+2*sorted.filter(p=>p.id==='scroll').length
 const highest=type=>sorted.filter(p=>C[p.id].type===type).sort((a,b)=>unitsOf(b)-unitsOf(a)||byId(a,b))[0]
 const free=theatre?highest(0):null,landscape=has('quill')?highest(5):null
 const counts={},units={},extra=[],countsByType=Array(D.types.length).fill(0)
 let used=0,unique=0,repeat=0,zero=0,saved=0
 for(const p of sorted){
   const c=C[p.id], n=counts[p.id]=(counts[p.id]||0)+1
   if(n===1){unique++;countsByType[c.type]++}else repeat++
   if(n>maxCopies(c,mirror)) extra.push(p)
   const size=units[p.uid]=p===free||p===landscape?0:Math.max(0,unitsOf(p)-(silk&&n>1?1:0))
   used+=size
   if(!size)zero++
   saved+=(earlier(r)?oldSize[c.id]||c.cost:c.cost)-size
 }
 const error=extra.length?(C[extra[0].id].name+'已达同名上限'+(C[extra[0].id].type===0&&!mirror?'，可用分身镜':''))
  :used>cap?'还缺 '+(used-cap)+' 点容量':''
 return {sorted,cap,used,free:cap-used,units,counts,countsByType,unique,repeat,zero,saved,extra,error,ok:!error}
}
function score(r,stickers=r.board,money=r.gold,page=r.page){
 const m=weight(r,stickers)
 const {counts,countsByType,unique,repeat,zero}=m
 const has=id=>counts[id]||0
 const dup=(r.book===1?2:0)+(page===1?1:0)+has('twin')
 const seen={}
 const flowers=countsByType[7],instruments=countsByType[8],skies=countsByType[9]
 const categories=countsByType.filter(Boolean).length
 const pairs=Object.values(counts).filter(n=>n>1).length
 const space=Math.max(0,m.free),chill=Math.min(5,space)*4,bamboo=Math.min(3,Math.floor(space/2))
 // 同一种场景限一张。先数实贴和朱印，再把次数传给同名贴或乐器。
 const sceneCount=id=>m.sorted.reduce((n,p)=>n+(p.id===id?(p.ed==='double'?2:1):0),0)
 const bridges=sceneCount('bridge'),fairs=sceneCount('fair')
 const active=m.sorted.map(p=>{
   const c=C[p.id]
   const second=seen[p.id]
   seen[p.id]=true
   // 同名回响只数实贴纸。所有额外次数相加，绝不递归。
   const copies=second?dup:(counts[p.id]>=2?bridges:0)
   const family=c.type===8?fairs:c.type===1?has('brush'):c.type===3?has('seal'):c.type===0&&page===5?1:0
   const times=c.type===6?1:1+copies+family+(p.ed==='double'?1:0)
   return {...p,c,times}
 })
 const hitsOf=id=>active.reduce((s,p)=>s+(p.id===id?p.times:0),0)
 // 竹笛只额外发动减免后不占容量的精灵。它本身不属于精灵。
 const flute=hitsOf('pipe')
 if(flute)for(const p of active)if(p.c.type===1&&m.units[p.uid]===0)p.times+=flute
 const actorPlus=(r.book===0?1:0)+hitsOf('palm')*2+hitsOf('xun')*pairs+hitsOf('orchard')
 const beastPlus=hitsOf('bell')+hitsOf('orchard')
 const attackPlus=(page===0?1:0)+hitsOf('rod')*3+hitsOf('lotus')+hitsOf('ripple')*repeat+hitsOf('knot')*countsByType[0]+has('mirror')+hitsOf('bamboo')*bamboo+hitsOf('warDrum')*instruments+hitsOf('kunlun')*categories
 const boltsEvery=has('drum')?3:4
 const fam=n=>active.filter(p=>p.c.type===n).length
 const companions=earlier(r)?0:Math.max(0,fam(1)-1)
 const orchardPower=hitsOf('orchard')*companions
 const steps=[]
 let base=0,factor=1,hits=0,fire=0,bolts=0,thunder=0,kiln=0,gold=(page===2?4:0)
 // Score multipliers are in hundredths. Multiply integer factors exactly and round
 // the full result once. A value such as 50 × 1.15 must yield 58, not 57.
 let total=0,coefficient=1n,unit=1n
 function evt(p,msg,add=0,mul=1,kind='add',extra={}){
   base+=add
   if(mul!==1){
     coefficient*=BigInt(Math.round(mul*100));unit*=100n
     factor=Number(coefficient)/Number(unit)
   }
   const value=unit===1n?base:Number((2n*BigInt(base)*coefficient+unit)/(2n*unit))
   steps.push({uid:p?.uid||0,id:p?.id||'',name:p?.c?.name||p?.name||'',msg,add:mul===1?add:value-total,mul,kind,total:value,hits,fire,bolts,...extra})
   total=value
 }
 const passive=(p,msg)=>evt(p,msg,0,1,'bonus')
 if(r.book!==2)passive(books[r.book],r.book===0?'人物多打 1 击':'同名再响 2 次')
 if([0,1,2,5].includes(page))passive(papers[page],papers[page].short)
 for(const p of active){
   if(p.ed==='gold')gold+=2
   if(p.id==='fair')gold+=2*p.times
   const bonus={
    orchard:'全员 +1 击 · 小猴再 +2'+(companions?' · 精灵每击 +'+companions:''),bridge:pairs?'重贴首张再响':'未有重贴',kunlun:categories+' 类 · 每击 +'+categories,
    fair:'乐器再响 · 获胜 +2 钱',
    quill:'一张山水免占用',bamboo:'每击 +'+bamboo,warDrum:'每击 +'+instruments,
    xun:'人物多打 '+pairs+' 击',pipe:'零占精灵再响 1 次',
    theatre:'一位人物免占用',scroll:'容量 +2',mirror:'人物可重贴 · 每击 +1',
    silk:'同名余贴少占 1',twin:'重贴再响 1 次',brush:'精灵再响 1 次',seal:'符咒再响 1 次',
    rod:'每击 +3',bell:'精灵多打 1 击',palm:'人物多打 2 击',lotus:'每击 +1',
    ripple:'每击 +'+repeat,knot:'每击 +'+countsByType[0]
   }[p.id]
   if(bonus)for(let j=0;j<p.times;j++)passive(p,bonus)
 }
 for(const p of active){
   const c=p.c
   if(c.type>1)continue
   for(let n=0;n<p.times;n++){
     let h=c.hits+(c.type===0?actorPlus:beastPlus)
     if(p.id==='xu')h+=repeat
     if(p.id==='erlang')h+=countsByType[1]
     if(p.id==='fox')h+=Math.max(0,countsByType[3]-1)*3
     if(p.id==='monkey')h+=hitsOf('orchard')*2
     if(p.id==='qing')h+=2*pairs
     if(p.id==='kuafu')h+=flowers+skies
     if(p.id==='heron')h+=2*instruments
     let single=c.hit+attackPlus+(p.id==='ox'?countsByType[5]*6:0)+(p.id==='dog'?unique*4:0)+(p.id==='fish'?repeat*2:0)
     if(c.type===1)single+=orchardPower
     const selfFire=p.id==='red'?6:p.id==='birdfire'?3:0
     fire+=selfFire
     hits+=h
     if(p.id==='cat')gold+=2
     evt(p,h+' 击 × '+single+(selfFire?' ＋ '+selfFire+' 火':''),h*single+selfFire,1,'hit',{strikes:h,each:single,echo:n})
   }
 }
 for(const p of active)for(let i=0;i<p.times;i++){
   if(p.id==='palace'){
     const n=Math.floor(hits/6)
     fire+=n*3;bolts+=n;thunder+=n*16
     evt(p,n?n+' 雷 ＋ '+(3*n)+' 火':'未满 6 击',n*19,1,n?'bolt':'off')
   }
   if(p.id==='sunrise'){
     fire+=flowers*4
     evt(p,flowers?'生火 '+flowers*4:'还需花木',flowers*4,1,flowers?'flame':'off')
   }
   if(['fire','feather','reishi','gale'].includes(p.id)){
     const f=p.id==='fire'?hits:p.id==='feather'?4*fam(1):p.id==='reishi'?zero*2:3*(fam(2)+fam(8))
     fire+=f;evt(p,'生火 '+f,f,1,'flame')
   }
   if(p.id==='bolt'||p.id==='drum'||p.id==='rain'){
     const z=p.id==='rain'?skies:p.id==='drum'?1:Math.floor(hits/boltsEvery)
     bolts+=z
     thunder+=z*16
     evt(p,z?'落雷 '+z+' 次':'未满 '+boltsEvery+' 击',16*z,1,z?'bolt':'off')
   }
 }
 // 流星与霜花只数落雷的次数。雷伤的变化不会再触发流星。
 for(const p of active)for(let i=0;i<p.times;i++){
   if(p.id==='meteor'){
     const f=bolts*3;fire+=f
     evt(p,bolts?bolts+' 雷生 '+f+' 火':'还没落雷',f,1,bolts?'flame':'off')
   }
   if(p.id==='snow'){
     const extra=bolts*chill;thunder+=extra
     evt(p,!bolts?'还没落雷':!chill?'没有空位':bolts+' 道雷 ×'+chill,extra,1,extra?'bolt':'off')
   }
 }
 for(const p of active){
   if(p.id==='sunrise'&&flowers>=3)for(let i=0;i<p.times;i++){
     const inc=fire;fire+=inc;evt(p,'扶桑照日 ×2',inc,1,'flame')
   }
   if(p.id==='fan')for(let i=0;i<p.times;i++){
     const inc=fire;fire+=inc;evt(p,inc?'风助火势 ×2':'还没生火',inc,1,inc?'flame':'off')
   }
   if(p.id==='thunder')for(let i=0;i<p.times;i++){
     const inc=thunder;thunder+=inc;evt(p,inc?'雷伤翻倍':'还没落雷',inc,1,inc?'bolt':'off')
   }
 }
 for(const p of active)for(let i=0;i<p.times;i++){
   switch(p.id){
    case 'peach':{const empty=Math.min(5,space);evt(p,empty?empty+' 点空位 ×6':'没有空位',empty*6,1,empty?'add':'off');break}
    case 'pipa':{const bars=Math.floor(hits/4);evt(p,bars?bars+' 轮 ×'+(instruments*5):'未满 4 击',bars*instruments*5,1,bars?'add':'off');break}
    case 'osmanthus':{const inc=Math.min(4,flowers);gold+=inc;passive(p,'获胜多得 '+inc+' 钱');break}
    case 'kiln':{const pops=Math.floor(fire/3);kiln+=pops*12;evt(p,pops?pops+' 次炉爆':'未满 3 团火',pops*12,1,pops?'blast':'off',{pops});break}
    case 'gourd':evt(p,fire+' 团火 ×3',fire*3,1,'flame');break
    case 'abacus':{const rate=earlier(r)?3:5;evt(p,'余钱 ×'+rate,Math.min(Math.max(0,money)*rate,75));break}
    case 'mask':evt(p,unique+' 种 ×6',unique*6);break
    case 'lamp':{const value=earlier(r)?14:18;evt(p,zero+' 张免占 ×'+value,zero*value);break}
   }
 }
 for(const p of active)if(p.id==='hill')for(let i=0;i<p.times;i++){
   evt(p,kiln?'炉爆 ×3':'尚未炉爆',kiln*2,1,kiln?'blast':'off')
   kiln*=3
 }
 if(page===4)evt(papers[4],'空余 '+Math.max(0,m.free)+' 点',Math.max(0,m.free)*16)
 function mult(p,cond,n,need){
   if(cond)evt(p,'×'+Number(n.toFixed(2)),0,n,'mult')
   else evt(p,need,0,1,'off')
 }
 for(const p of active)for(let j=0;j<p.times;j++){
   switch(p.id){
    case 'pine':mult(p,space>=3,1.9,'至少空出 3 点容量');break
    case 'chimes':mult(p,countsByType[2]+instruments>=3,1.75,'兵器和乐器未满 3 种');break
    case 'rainbow':mult(p,fire>0&&bolts>0,1.65,fire?'还没落雷':'还没生火');break
    case 'umbrella':mult(p,repeat>0,1+0.3*repeat,'缺少同名贴纸');break
    case 'peak':mult(p,unique>=5,1.6,'未满 5 种');break
    case 'boat':mult(p,hits>=12,1.6,'未满 12 击');break
    case 'moon':mult(p,m.free>=0&&m.free<=1,1.8,'空位超过 1 点');break
    case 'star':mult(p,countsByType[0]>=3,2.5,'人物不足 3 种');break
    case 'sea':mult(p,Object.values(counts).some(n=>n>=3),2,'同名不足 3 张');break
   }
 }
 if(r.book===2)mult(books[2],true,1+unique*0.15,'')
 if(page===3)mult(papers[3],m.free===0,1.8,'还没贴满')
 return {...m,active,steps,damage:total,hits,fire,bolts,thunder,kiln,base,gold,factor:Number(factor.toFixed(12))}
}
function takeOff(r,uid){
 // 如果取走提供空间的贴纸，先找出失去资格的同名贴，再尽量少收起几张。
 let kept=r.board.filter(p=>p.uid!==uid),m=weight(r,kept),out=[]
 while(!m.ok&&kept.length){
   let release=m.extra[0]
   if(!release){
     release=kept.map(p=>({p,m:weight(r,kept.filter(x=>x!==p))}))
       .sort((a,b)=>(a.m.extra.length-b.m.extra.length)||
         (Math.max(0,-a.m.free)-Math.max(0,-b.m.free))||
         (a.m.free-b.m.free)||(b.p.uid-a.p.uid))[0].p
   }
   out.push(release);kept=kept.filter(p=>p!==release);m=weight(r,kept)
 }
 return {kept,out}
}
function rand(r){
 r.seed=(Math.imul(1664525,r.seed)+1013904223)>>>0
 return r.seed/4294967296
}
function pick(r,arr){return arr[Math.floor(rand(r)*arr.length)]}
function nextCard(r,id,ed=''){
 return {id,ed,uid:r.nextId++,x:0.5,y:0.5,r:0,s:1}
}
const sale=p=>Math.max(1,Math.floor(C[p.id].price/2))
const price=p=>C[p.id].price+(p.ed==='double'?2:p.ed?1:0)
// 留货只保留这一张实物。换货时仍占原货位，不加新格、不复制，也不预收钱。
function reserve(r,uid){
 if(r.phase!=='shop'||!r.shop.some(p=>p&&p.uid===uid))return false
 r.reserved=r.reserved===uid?null:uid
 return true
}
// 只用实贴图案确定搭档。相同的系列出现一次即可，不会因叠了很多张而垄断全铺。
const series=[
 'fire kiln hill fan gourd red birdfire feather',
 'bolt thunder drum rain meteor snow palace rainbow',
 'monkey orchard brush bell crane pipe bird',
 'xu qing ripple bridge umbrella fish sea silk twin lotus xun',
 'nezha erlang knot palm star mirror theatre ox',
 'warDrum heron chimes pipa fair xun pipe gale',
 'bamboo pine peach snow osmanthus reishi sunrise kuafu',
 'kunlun mask dog peak quill moon boat ox',
 'crane silk lamp pipe reishi quill',
 'fire bolt feather knot drum seal fox gale'
].map(line=>line.split(' '))
function partners(m){
 const names=new Set()
 for(const ids of series)if(ids.some(id=>m.counts[id]))for(const id of ids)if(!m.counts[id])names.add(id)
 return names
}
function roll(r,reward=false){
 const selected=[],owned=[...r.board,...r.bag],has=id=>owned.some(p=>p.id===id),m=weight(r)
 const b=books[r.book]
 const offerCount=reward?3:6
 const keep=reward?-1:r.shop.findIndex(p=>p&&p.uid===r.reserved)
 const pin=r.shop[keep]
 const canKeep=pin&&owned.filter(p=>p.id===pin.id).length<maxCopies(C[pin.id],has('mirror'))
 const previous=new Set(!reward&&r.refresh?r.shop.filter(Boolean).map(p=>p.id):[])
 const links=partners(m)
 for(let k=0;k<offerCount;k++){
  if(canKeep&&k===keep){selected.push(pin);continue}
  let choices=[]
  for(const c of list){
   if((canKeep&&c.id===pin.id)||selected.some(p=>p.id===c.id))continue
   if(!c.stack&&owned.filter(p=>p.id===c.id).length>=maxCopies(c,has('mirror')))continue
   let w=[1,.74,.36][c.rare]
   if(b.kin.includes(c.id))w*=1.75
   if(has(c.id))w*=r.book===1?3.2:1.48
   if(c.type===6&&c.cost===0&&m.free<2)w*=2
   if(['fire','kiln','hill','gourd','fan','feather'].includes(c.id)&&['fire','kiln','birdfire','red','feather'].some(has))w*=1.45
   if(['bolt','drum','thunder'].includes(c.id)&&['bolt','drum','thunder'].some(has))w*=1.7
   if(c.type===10&&!m.countsByType[10])w*=1.27
   if((c.id==='fair'&&m.countsByType[8])||(c.id==='sunrise'&&m.countsByType[7]))w*=1.65
   if(c.type===7&&(m.free>=3||m.countsByType[7]))w*=1.34
   if((c.type===8||c.id==='heron')&&(m.countsByType[8]||has('heron')))w*=1.6
   if((c.id==='pipe'||c.id==='reishi')&&(has('crane')||has('silk')))w*=1.42
   if((c.type===9||c.id==='bolt'||c.id==='thunder')&&['rain','bolt','thunder','meteor','drum','snow'].some(has))w*=1.52
   if((c.id==='quill'&&m.countsByType[5])||(c.type===5&&has('quill')))w*=1.7
   if(c.type===0&&has('mirror')&&has(c.id))w*=5
   if(reward&&c.rare>0)w*=1.65
   if(c.id==='scroll'&&m.free>=3&&has('scroll'))w*=.45
   choices.push([c,w])
  }
  const focus=reward?[c=>c.type<=1,c=>c.type===6||c.type===5||c.type===10,c=>c.type>=2&&c.type!==6][k]
    :[c=>c.type<=1,c=>c.stack&&c.cost<=1,c=>c.type===2||c.type===3||c.type===8,c=>c.type===4||c.type===5||c.type===9||c.type===7||c.type===10,c=>c.type===6||c.cost===0,c=>c.cost<=1||c.rare>0][k]
  // 白蛇每批和其余两卷首次换货优先给实贴同名；末格找能补进来的搭档。
  const reprise=!reward&&k===1&&(r.book===1||r.refresh===1)
  const match=!reward&&k===5
  const base=choices.filter(([c])=>focus(c))
  const special=choices.filter(([c])=>reprise?m.counts[c.id]>0&&c.type!==6:match&&links.has(c.id))
  choices=special.length?special:base.length?base:choices
  // 换货优先避开刚才还在架上的图案，留货除外。
  const fresh=choices.filter(([c])=>!previous.has(c.id))
  if(fresh.length)choices=fresh
  let roll=rand(r)*choices.reduce((s,e)=>s+e[1],0),c=choices.find(e=>(roll-=e[1])<=0)?.[0]||choices[0][0]
  let ed=''
  if(rand(r)<(reward?.7:.11)){
    const variants=['gold']
    if(c.cost)variants.push('thin')
    if(c.type!==6)variants.push('double')
    ed=pick(r,variants)
  }
  selected.push(nextCard(r,c.id,ed))
 }
 return selected
}
function start(book=0,seed=Date.now()>>>0,hard=false){
 const b=books[book]
 const r={v:1,book,seed,hard,ch:0,gold:8,limit:7,hp:enemies[0].hp,page:b.order[0],open:2,life:3,board:[],bag:[],leaves:[],shop:[],reserved:null,nextId:1,phase:'shop',awards:[],result:null,best:0,refresh:0,turns:0}
 r.hp=maxhp(r)
 const left=nextCard(r,b.hero),right=nextCard(r,b.gift)
 Object.assign(left,{x:book===0 ? .268 : .236,y:.54,r:-8,s:1.24})
 Object.assign(right,{x:.728,y:.51,r:8,s:1.08})
 r.board=[left,right]
 r.shop=b.first.map(id=>nextCard(r,id))
 return r
}
function maxhp(r){return r.hard?enemies[r.ch].hard:enemies[r.ch].hp}
function resetShop(r){
 r.refresh=0;r.shop=roll(r)
 if(!r.shop.some(p=>p.uid===r.reserved))r.reserved=null
}
// 第二回起每回首换免费。补战沿用本回是否已经用过的记录。
const rollCost=r=>r.ch>0&&r.freeUsed!==r.ch?0:r.refresh?2:1
function reroll(r){
 const fee=rollCost(r)
 if(r.gold<fee||r.phase!=='shop')return false
 if(!fee)r.freeUsed=r.ch
 r.gold-=fee;r.refresh++;r.shop=roll(r)
 if(!r.shop.some(p=>p.uid===r.reserved))r.reserved=null
 return true
}
function offer(r,p,from){
 if(!p)return {ok:false,error:'这张贴纸已经拿走了'}
 const pay=from==='shop'?price(p):0
 const preview=score(r,from==='board'?r.board:[...r.board,p],r.gold-pay)
 if(r.gold<pay){preview.ok=false;preview.error='还缺 '+(pay-r.gold)+' 枚铜钱'}
 return preview
}
function transfer(r,from,uid,to,pose={}){
 if(r.phase!=='shop'||!['shop','bag','board'].includes(from)||!['board','bag','sold'].includes(to))return false
 const list=r[from],i=list.findIndex(p=>p?.uid===uid)
 if(i<0)return false
 const p=list[i]
 if(from==='shop'&&(r.gold<price(p)||to==='sold'))return false
 if(to==='board'&&from!=='board'&&!weight(r,[...r.board,p]).ok)return false
 if(from==='shop'){r.gold-=price(p);list[i]=null;if(r.reserved===uid)r.reserved=null}
 if(from==='bag')list.splice(i,1)
 if(from==='board'){
   if(to==='board')list.splice(i,1)
   else{
    const {kept,out}=takeOff(r,p.uid)
    r.board=kept;r.bag.push(...out)
   }
 }
 if(to==='sold')r.gold+=sale(p)
 else{Object.assign(p,pose);r[to].push(p)}
 return true
}
function settle(r){
 if(r.phase!=='shop')return false
 const s=score(r)
 if(!s.ok)return false
 // A leaf records a single attempt, including losses. Copy poses before applying any rewards.
 const {book,ch,page,limit,open,hard,gold,hp,life}=r
 ;(r.leaves??=[]).push({printVersion:8,book,ch,page,limit,open,hard,gold,hp,life,score:s.damage,board:r.board.map(p=>({...p}))})
 const win=s.damage>=r.hp
 r.hp=Math.max(0,r.hp-s.damage);r.turns++
 r.best=Math.max(r.best,s.damage)
 const extra=win?s.gold:0
 const prize=win?income(r)+extra:3
 r.result={damage:s.damage,hits:s.hits,fire:s.fire,bolts:s.bolts,factor:s.factor,win,prize,extra,base:s.base,steps:s.steps}
 if(!win)r.life--
 const done=win&&r.ch===enemies.length-1
 if(done)r.phase='victory'
 else if(!r.life)r.phase='lost'
 else if(win){r.phase='reward';r.awards=roll(r,true)}
 else r.phase='wound'
 if(r.phase!=='lost')r.gold+=prize
 return true
}
function advance(r,index=-1){
 if(r.phase==='reward'){
  if(index>=0&&!r.awards[index])return false
  if(index>=0)r.bag.push(r.awards[index])
  else r.gold+=4
  r.awards=[];r.ch++;r.limit++;r.hp=maxhp(r)
  r.open=Math.min(papers.length,r.ch+2)
  if(r.ch<5)r.page=opened(r).at(-1)
 }else if(r.phase!=='wound')return false
 r.phase='shop';resetShop(r)
 return true
}
const rule={opened,maxCopies,weight,score,cost,takeOff,nextCard,roll,reserve,price,sale,start,offer,transfer,settle,advance,reroll,maxhp,rollCost,income}
root.FolioRules=rule
if(typeof module!=='undefined')module.exports=rule
})(globalThis)
