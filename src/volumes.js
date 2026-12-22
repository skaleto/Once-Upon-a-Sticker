// 只有开战后的事实可以进入题记。书页上的位置和叠放顺序不参与挑选。
function imprint(leaf,settled){
 const result=settled||Q.score(leaf)
 const {steps,hits,fire}=result
 const scenes={orchard:'花果山上',bridge:'断桥边',kunlun:'昆仑山下',palace:'龙宫里',fair:'灯市中',sunrise:'扶桑树下'}
 const ids=new Set(leaf.board.map(p=>p.id))
 const scene=Object.keys(scenes).find(id=>ids.has(id))
 const where=scene?scenes[scene]+'，':''
 const strikes=steps.filter(s=>s.kind==='hit'&&s.strikes>0)
 const cast=[...new Set(strikes.map(s=>s.id))]
 const main=cast.find(id=>id===books[leaf.book].hero)||cast[0]
 const friend=cast.find(id=>id!==main&&C[id].type===0)||cast.find(id=>id!==main)
 const who=main?C[main].name:''
 let lead=friend?who+'和'+C[friend].name+'一起出战':main?who+(hits===1?'打出一击':'打出 '+hits+' 击'):''
 if(!lead&&leaf.board.length)lead=C[[...ids].sort()[0]].name+'留在书页上'
 if(!leaf.board.length)return '书页空空，'+enemies[leaf.ch].name+'从纸缝里溜了过去。'
 const bursts=steps.reduce((n,s)=>n+(s.pops||0),0)
 const veil=steps.findLast(s=>s.id&&s.kind==='mult'&&s.mul>1)
 const thunder=result.bolts||steps.at(-1)?.bolts||0
 const echo=steps.filter(s=>s.echo>0).length
 let end=bursts?'炼丹炉爆炸 '+bursts+' 次':fire&&thunder?'一共生了 '+fire+' 团火':fire?fire+' 团火落在纸上':
   thunder?thunder+' 道雷落下':echo?'贴纸又发动了 '+echo+' 次':friend?'这一页共打出 '+hits+' 击':leaf.score>=leaf.hp?'打败了敌人':'还没打败敌人'
 if(bursts===1)end='炼丹炉爆炸了 1 次'
 if(steps.some(s=>s.id==='rainbow'&&s.kind==='mult'))end=fire+' 团火和 '+thunder+' 道雷触发了彩虹'
 else if(veil&&!bursts&&veil.add>0)end=onPaperStory(veil)+'，多打了 '+num(veil.add)+' 点伤害'
 return where+lead+'，'+end+'。'
}
const editionKey=':volume:'
let historyEntries=[],historyPage=0,historyFocus=null,volumeDB
function getVolumes(){
 if(volumeDB)return volumeDB
 volumeDB=new Promise(resolve=>{
  try{
   const req=indexedDB.open(key+'.bindings',1)
   req.onupgradeneeded=()=>{req.result.createObjectStore('books',{keyPath:'id'})}
   req.onsuccess=()=>resolve(req.result)
   req.onerror=req.onblocked=()=>resolve(null)
  }catch{resolve(null)}
 })
 return volumeDB
}
// 先同步落一份小快照，数据库写入完成才能移除。文件浏览器禁用 IndexedDB 时仍可用本机存档。
function bindVolume(r){
 const now=Date.now(),id=now+'-'+r.seed,entry={id,now,won:r.phase==='victory',best:r.best,leaves:r.leaves.slice()}
 record.bound=true
 write(editionKey+id,entry)
 storeBound(entry)
}
async function storeBound(entry){
 const db=await getVolumes()
 if(!db)return
 try{
  const tx=db.transaction('books','readwrite')
  tx.objectStore('books').put(entry)
  tx.oncomplete=()=>{
   volatileStore.delete(editionKey+entry.id)
   try{localStorage.removeItem(key+editionKey+entry.id)}catch{}
  }
 }catch{} // 保留同步写入的那份
}
async function catalog(){
 const bookcase=new Map(),db=await getVolumes()
 const take=row=>{
  if(row?.id&&Array.isArray(row.leaves)&&row.leaves.length&&row.leaves.every(l=>books[l.book]&&papers[l.page]&&Array.isArray(l.board)&&l.board.every(p=>C[p.id])))
   bookcase.set(row.id,row)
 }
 if(db)await new Promise(resolve=>{
  try{
   const req=db.transaction('books').objectStore('books').getAll()
   req.onsuccess=()=>{req.result.forEach(take);resolve()}
   req.onerror=()=>resolve()
  }catch{resolve()}
 })
 const names=new Set(volatileStore.keys())
 try{
  for(let i=0;i<localStorage.length;i++){
   const full=localStorage.key(i)
   if(full?.startsWith(key+editionKey))names.add(full.slice(key.length))
  }
 }catch{}
 for(const name of names)if(name.startsWith(editionKey)){
  const row=read(name,null)
  if(row&&!bookcase.has(row.id)){take(row);if(db&&bookcase.has(row.id))storeBound(row)}
 }
 return [...bookcase.values()].sort((a,b)=>b.now-a.now)
}
async function openVolumes(){
 sheet('bindings','我的画册','<p class="lead">正在加载画册…</p>')
 returnDialog='collection'
 const view=$('.bindings')
 const rows=await catalog()
 if(!view.isConnected)return
 historyEntries=rows
 volumeList(0)
}
function volumeList(page=historyPage){
 const n=4,total=historyEntries.length,max=Math.max(1,Math.ceil(total/n))
 historyPage=clip(page,0,max-1)
 const offset=n*historyPage
 const rows=historyEntries.slice(offset,offset+n)
 const times=x=>('0'+x).slice(-2)
 const cards=rows.map((entry,i)=>{
  const t=new Date(entry.now),leaves=entry.leaves,v=leaves.at(-1)
  const title=books[v.book].name,mark=entry.won?'通关':'打到第'+numCN[v.ch]+'回'
  const date=(t.getMonth()+1)+' 月 '+t.getDate()+' 日　'+times(t.getHours())+':'+times(t.getMinutes())
  return action('bound:'+(i+offset),'<div class="little-spread"></div><div><b>'+title+'</b><em>'+mark+'</em><p>'+
   (v.hard?'挑战':'普通')+' · '+leaves.length+' 战　最高 '+num(entry.best)+' 伤害</p><small>'+date+'</small></div>',
   'bound-book','aria-label="'+title+'，'+mark+'，'+date+'"')
 }).join('')
 const nav=action('volpage:-1',ico('next')+'前一页','page-step back',!historyPage?'disabled':'')+
   '<span>第 '+(historyPage+1)+' 页　/　'+max+' 页</span>'+
   action('volpage:1','后一页'+ico('next'),'page-step',historyPage+1>=max?'disabled':'')
 sheet('bindings','我的画册','<p class="lead">'+(total?'共 '+total+' 本。点开一本，看看每次战斗时贴了什么。':'还没有画册。每玩完一局，就会自动保存一本。')+'</p>'+
  '<div class="bound-grid">'+cards+'</div><div class="foot">'+nav+'</div>')
 $$('.little-spread').forEach((el,i)=>el.appendChild(renderLeaf(null,rows[i].leaves.at(-1),0,true,.5)))
 returnDialog='collection'
}
