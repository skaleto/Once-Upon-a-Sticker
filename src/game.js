(function(){
'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const stage=$('#stage'), library=$('#library'),table=$('#table'),dialog=$('#dialog')
const Q=FolioRules,D=FolioData,{list,cards:C,papers,books,editions,types,enemies}=D
const sound=new FolioAudio(),fx=new Inks()
let scale=1,run=null,locked=false,playing=false,skip=false,fast=false
let currentDialog='',returnDialog='',held=null,activeCut=0,popTimer=0,hoverCard=null
let undoState=null,tapShield=0,lastDir=1
const key='shiyi.album.1'
const volatileStore=new Map()
function read(k,fallback){
 if(volatileStore.has(k))return JSON.parse(volatileStore.get(k))
 try{let val=JSON.parse(localStorage.getItem(key+k));return val==null?fallback:val}catch{return fallback}
}
let canStore=true
function write(k,data){
 const json=JSON.stringify(data)
 try{localStorage.setItem(key+k,json);volatileStore.delete(k)}catch{canStore=false;volatileStore.set(k,json)}
}
const prefs={tone:1,music:true,sfx:true,volume:1,fxLevel:1,painted:false,reduce:!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,speed:1,...read(':options',{})}
const record={keeps:[null,null,null],books:[0,0,0],hard:[0,0,0],high:[0,0,0],seen:[],taught:false,...read(':record',{})}
function restore(){
 const r=read(':save',null)
 if(!r||r.v!==1||!books[r.book]||!enemies[r.ch]||!papers[r.page]||!['shop','wound','reward','lost','victory'].includes(r.phase))return null
 try{
   if(![...r.board,...r.bag,...r.awards,...r.shop].every(p=>!p||C[p.id]))return null
   if(!Q.weight(r).ok)return null
  if(!Q.opened(r).includes(r.page))r.page=Q.opened(r)[0]
   return r
 }catch{return null}
}
function save(){
 if(run){
  for(const p of [...run.board,...run.bag])if(!record.seen.includes(p.id))record.seen.push(p.id)
  write(':save',run)
 }
 write(':record',record)
}
const snap=()=>{if(run&&run.phase==='shop')undoState=JSON.stringify(run)}
function undo(){
 if(!undoState||run.phase!=='shop')return tell('还没有可撤回的贴放')
 run=JSON.parse(undoState);undoState=null;clearFocus();hideDialog();paint();save();sound.play('peel');tell('已撤回上一次调整')
}
const num=n=>Number(n||0).toLocaleString('en-US')
const numCN='一二三四五六七八九十'
// All card sources are already local. Show ink and type on the same first paint in WKWebView.
const img=(s,cls='',alt='')=>'<img draggable="false" decoding="sync" loading="eager" class="'+cls+'" src="'+src(s)+'" alt="'+alt+'">'
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const artURL={}
const src=n=>(prefs.painted&&artURL['painted-'+n])||artURL[n]||''
const duration=v=>prefs.reduce?Math.min(60,v):v
const artSize=c=>[180,136,132,121,134,155,132,136,132,143,516][c.type]
const artHeight=c=>c.type===10?280:artSize(c)
const isScene=p=>C[p.id]?.type===10
const printOrder=items=>[...items.filter(isScene),...items.filter(p=>!isScene(p))]
const clip=(n,min,max)=>Math.min(max,Math.max(min,n))
function resize(){
 scale=Math.min(innerWidth/1600,innerHeight/900)
 document.documentElement.style.setProperty('--scale',scale)
}
function pt(e){
 const b=stage.getBoundingClientRect()
 return {x:(e.clientX-b.left)/scale,y:(e.clientY-b.top)/scale}
}
function box(el){
 const b=el.getBoundingClientRect(),p=stage.getBoundingClientRect()
 const x=(b.left-p.left)/scale,y=(b.top-p.top)/scale,w=b.width/scale,h=b.height/scale
 return {x,y,w,h,cx:x+w/2,cy:y+h/2}
}
function anim(el,ks,ms,opt={}){
 if(!el)return null
 return el.animate(ks,{duration:duration(ms),easing:'cubic-bezier(.22,.69,.29,1)',...opt})
}
// An off-screen WebKit window can suspend its document timeline. A return
// from the background must never leave sheet navigation stuck in a transition.
async function finishLeaf(a,ms){
 if(!a)return
 let timer
 const safety=new Promise(resolve=>{timer=setTimeout(()=>{
   try{a.finish()}catch{}
   resolve()
 },duration(ms)+270)})
 try{await Promise.race([a.finished.catch(()=>{}),safety])}finally{clearTimeout(timer)}
}
function lock(state){
 locked=state;stage.classList.toggle('locked',locked)
}
function tell(text,ms=1850){
 const wrap=$('#toasts')
 clearTimeout(popTimer)
 wrap.innerHTML='<div class="notice">'+text+'</div>'
 popTimer=setTimeout(()=>{wrap.innerHTML=''},ms)
}
const pins={back:'back',home:'open-book',info:'help',gear:'gear',open:'map',mute:'muted',sound:'audio',close:'close',layers:'deck',redo:'replay',roll:'refresh',sword:'sword',go:'gate',eye:'view',stash:'chest',check:'check',fast:'fast'}
const paths={
 next:'m8 4 8 8-8 8',down:'m4 9 8 8 8-8',plus:'M4 12h16M12 4v16',minus:'M4 12h16',
 full:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5'
}
const ico=k=>pins[k]?img('pin-'+pins[k],'ico seal-ico'):'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const action=(act,text,cls='',attr='')=>'<button class="'+cls+'" data-do="'+act+'" '+attr+'>'+text+'</button>'
const circle=(act,icon,hint)=>action(act,ico(icon),'round','aria-label="'+hint+'" data-tip="'+hint+'"')
const plaque=(act,txt,pale=false,extra='')=>action(act,txt,'plaque '+(pale?'pale':''),extra)
const ornament=(flip=false)=>'<svg viewBox="0 0 164 52" class="orn '+(flip?'flip':'')+'" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 33h102c15-1 18-11 12-16-3-4-10-6-14-3C98 2 82 1 78 12c-8-4-18-1-20 10H37m92 11h29m-43 6H63m44-18c10 8-9 10-9 3s-13-12-18-3c-5-5-13 3-8 6h11M21 28h39"/><path fill="currentColor" d="m136 16 3 7 7 2-7 2-3 8-3-8-6-2 6-2zM37 11l2 5 4 1-4 1-2 6-2-6-4-1 4-1z"/></svg>'
function toolsView(){
 const muted=!prefs.sfx&&!prefs.music
 $('#tools').innerHTML=circle('help','info','玩法说明')+circle('mute',muted?'mute':'sound',muted?'恢复声音':'静音')+circle('prefs','gear','设置')
}
function applyOptions(){
 document.body.classList.toggle('reduced',!!prefs.reduce)
 fx.reduced=!!prefs.reduce;sound.prefs(prefs);toolsView();write(':options',prefs)
}
function cover(k){
 const b=books[k],beat=record.books[k]>0
 return '<div class="cover-stack"></div><div class="cover">'+img('cover'+k)+'<div class="spine">'+[6,18,40,61,83,94].map(y=>'<i style="top:'+y+'%"></i>').join('')+'</div><div class="cover-title">'+b.name+'</div>'+(beat?'<span class="cleared stamp">通关</span>':'')+'</div>'
}
function home(){
 if(!prefs.reduce&&!renderer){
  if(window.requestIdleCallback)requestIdleCallback(warmBinding,{timeout:800})
  else setTimeout(warmBinding,240)
 }
 setStore(false,false);shelfPage=0;clearFocus();hideDialog();lock(false);playing=false;run=null;undoState=null
 document.body.classList.remove('battle')
 table.hidden=true;library.hidden=false;fx.field(-1);sound.mode(-1);toolsView()
 const saved=restore(),hasSave=saved&&saved.phase!=='victory'&&saved.phase!=='lost'
 library.innerHTML='<div class="library-heading"><h1>'+img('swallow','wing')+'<span class="logo">从前有张贴纸</span></h1><div class="english-title" lang="en">Once Upon a Sticker</div><p>墨龙吃掉了故事的结局。选一本书，用贴纸帮主角找回结局。</p></div>'+
  '<div id="shelf">'+books.map((b,i)=>'<div class="petal-enter" style="--i:'+i+'">'+action('book:'+i,
   '<div class="book-space" style="--hue:'+b.tone+';--tilt:'+[-4,0,4][i]+'deg">'+cover(i)+'</div><div class="book-meta"><i>'+b.mark+'</i><span class="separator"></span>'+b.rule+'</div>',
   'vol','aria-label="翻开'+b.name+'"')+'</div>').join('')+'</div>'+
   '<div class="library-foot">'+(hasSave?plaque('continue','继续 · '+books[saved.book].name+'  第'+numCN[saved.ch]+'回',true):
    '<div class="filigree">点一本书开始</div>')+'</div>'+
   action('collection',img('pin-library')+'我的收藏 <span class="badge">'+record.books.filter(v=>v>0).length+' / 3</span>','sealbook')
 if(hasSave)$('#library [data-do=continue]').classList.add('continue')
 if(record.books.some(v=>v>0))library.insertAdjacentHTML('beforeend',action('hard',hard?'挑战模式':'普通模式','difficulty'))
 refreshUpdates()
}
let hard=false
function choose(i){
 const r=restore()
 if(r&&r.phase!=='victory'&&r.phase!=='lost'){
  ask('开始新游戏？','你上次玩到了《'+books[r.book].name+'》第'+numCN[r.ch]+'回。开始新游戏会覆盖这次进度。','开始新游戏',()=>enterBook(i))
 }else enterBook(i)
}


const alb=$('#album'), board=$('#stickers')
function spread(){
 const p=papers[run.page],ix=Q.opened(run).indexOf(run.page)
 $('#surface').dataset.paper=run.page
 fx.field(run.page)
 $('#pageTools').innerHTML=action('paper', '<b>'+p.name+'</b><i></i>'+p.short,'pageTag','aria-label="查看纸张效果"')+
   action('prev',ico('next'),'pageArrow prev','aria-label="上一页" '+(!ix?'disabled':''))+
   action('next',ico('next'),'pageArrow next','aria-label="下一页" '+(ix>=run.open-1?'disabled':''))+
   (!ix?'':action('corner-prev','','corner-tab curl-back','tabindex="-1" aria-label="拖动左页角"'))+
   (ix>=run.open-1?'':action('corner-next','','corner-tab curl-go','tabindex="-1" aria-label="拖动右页角"'))+
   '<div class="pageNumber">'+Array.from({length:run.open},(_,k)=>'<i class="'+(k===ix?'lit':'')+'"></i>').join('')+'</div>'
}
function topLine(){
 table.dataset.book=run.book
 const b=books[run.book],h=Q.maxhp(run),en=enemies[run.ch]
 $('#story').innerHTML=circle('home','home','保存并返回首页')+
 action('story','<div class="name">'+b.name+'<span class="index">'+(run.hard?'挑战 · ':'')+'第'+numCN[run.ch]+'回</span></div>'+
 '<p>'+b.chapters[run.ch][0]+'<span class="gems">'+enemies.map((_,i)=>'<i class="'+(i<run.ch?'taken':i===run.ch?'now':'')+'"></i>').join('')+'</span></p>','story-copy','aria-label="查看故事"')
 $('#opponent').innerHTML='<div class="fiend">'+img('enemy'+run.ch,'',en.name)+'</div><div class="enemyline'+(h>=1000?' long-health':'')+'"><header><b>'+en.name+'</b><em><span id="hp">'+num(run.hp)+'</span><small> / '+num(h)+'</small></em></header><div class="health"><span class="hp" style="width:'+100*run.hp/h+'%"></span></div></div>'
 $('#lights').innerHTML=action('lives','心灯 <span class="lamps">'+[0,1,2].map(k=>img('lantern',k>=run.life?'dim':'')).join('')+'</span>','','data-tip="未击败敌人会熄灭一盏心灯，保留已打出的伤害"')
}
function foil(c,serial){
 return '<i class="print-shine" aria-hidden="true" style="--mask:url('+src(c.art)+');--phase:'+(-(serial%9)*.62)+'s"></i>'
}
function gradeGuide(link=false){
 return '<div class="swatches">图标表示类型，星星表示品质'+Atelier.grades.map((label,i)=>'<span style="--q-mid:'+label.mid+';--q-light:'+label.light+'">'+Atelier.stars(i)+' '+label.name+'</span>').join('')+(link?action('atlas','贴纸图鉴 '+ico('next'),'smalllink atlas-entry'):'')+'</div>'
}
function qualityKey(c){
 const g=Atelier.grade(c)
 return '<span class="quality">'+Atelier.stars(c.rare)+' '+g.name+'</span>'
}
function pieceInfo(c){
 return 'data-type="'+c.type+'" data-grade="'+c.rare+'"'
}
function piece(p,more='',style=''){
 const c=C[p.id],size=artSize(c)
 return '<div class="piece '+more+'" data-piece="'+p.uid+'" '+pieceInfo(c)+' style="left:'+(p.x*100)+'%;top:'+(p.y*100)+'%;--rot:'+p.r+'deg;--sz:'+size+'px;--height:'+artHeight(c)+'px;--size:'+p.s+';'+style+'" role="button" aria-label="'+c.name+'，'+types[c.type]+'，'+Atelier.grade(c).name+'" tabindex="0">'+
  '<div class="stick">'+img(c.art,'print',c.name)+foil(c,p.uid)+'</div>'+edition(p)+'</div>'
}
function edition(p){
 return p.ed?'<i class="ed-mark '+p.ed+'">'+editions[p.ed].name+'</i>':''
}
/* include:printing */
/* include:cards */
/* include:counter */
/* include:shop */
function amount(s){
 return '<span class="cell"><b id="hits">'+s.hits+'</b>连击</span><span class="cell"><b id="fire">'+s.fire+'</b>火焰</span><span class="cell"><b id="bolts">'+s.bolts+'</b>落雷</span>'
}
function meter(s,old){
 return '<div class="heading '+(s.used>s.cap?'bad':'')+'">容量 <b>'+s.used+'<small> / '+s.cap+'</small></b>'+(s.cap>run.limit?'<em>+'+(s.cap-run.limit)+'</em>':'')+'</div>'+
 '<div class="meter">'+Array.from({length:Math.max(s.cap,s.used)},(_,k)=>'<i class="'+(k>=s.cap?'danger':k>=s.used?(k>=run.limit?'open':''):old&&k>=old.used?'plus':'full')+'"></i>').join('')+'</div>'
}
function paint(shuffle=false){
 hideTip();topLine();spread();showPieces();market(shuffle);stats();toolsView()
}
function clearFocus(){hideTip()}
function hideTip(){
 clearTimeout(hoverCard?.timer);hoverCard=null;$('#inspect').hidden=true
}
function hideDialog(){
 dialog.hidden=true;dialog.innerHTML='';currentDialog='';returnDialog='';hideTip()
}
async function enterBook(k,resume=false){
 if(locked)return
 hideDialog();clearFocus()
 run=resume?restore():Q.start(k,Math.floor(Math.random()*4294967295),hard)
 if(!run)return
 const index=run.book
 setStore(false,false);shelfPage=0;undoState=null
 lock(true);sound.mode(index);sound.play('open')
 const el=$$('.book-space')[index],mainBox=el&&!library.hidden?box(el):{cx:800,cy:420},bt=books[index]
 const movie=$('#movie')
 movie.innerHTML='<div class="flying" style="--hue:'+bt.tone+';left:0;top:0">'+cover(index)+'</div>'
 const fly=movie.firstElementChild
 fly.querySelector('.cover').classList.add('popCover')
 const oldPaper=fly.querySelector('.cover-stack');oldPaper.style.transform='translateZ(-1px)'
 const tilt=[-4,0,4][index]
 $('#edges').innerHTML=''
 table.hidden=false;table.style.opacity='0';paint()
 save()
 anim(library,[{opacity:1},{opacity:0}],270,{fill:'forwards'})
 const start='translate3d('+Math.round(mainBox.cx-171)+'px,'+Math.round(mainBox.cy-227)+'px,0) rotate('+tilt+'deg)'
 alb.style.opacity='0'
 const journey=anim(fly,[{transform:start},{offset:.63,transform:'translate3d(664px,170px,73px) rotate(-1deg) scale(1.23)'},{offset:1,transform:'translate3d(687px,178px,0px) rotate(0deg) scale(1.317)'}],509,{fill:'forwards',easing:'cubic-bezier(.33,.05,.33,.99)'})
 ;['#stats','#dock','#hand','#commands','#opponent','#story','#lights','#pageTools'].forEach((sel,i)=>anim($(sel),[{opacity:0,translate:['#dock','#hand'].includes(sel)?'0 48px':'0 -10px'},{opacity:1,translate:'0 0'}],356,{fill:'backwards',delay:duration(881+22*i)}))
 table.style.opacity=''
 await wait(duration(264))
 library.hidden=true;library.getAnimations().forEach(a=>a.cancel())
 await finishLeaf(journey,314)
 await openBinding(bt,fly)
 fx.burst(205,394,'#ffcf76',14)
 await wait(duration(120))
 movie.innerHTML='';lock(false)
 if(run.phase!=='shop')resultView()
 else if(!resume)welcome()
}
function welcome(){
 const book=books[run.book],e=document.createElement('div')
 e.className='first-note'
 e.innerHTML='<b>'+book.chapters[0][0]+'</b><p>'+book.goal+'</p>'+(record.taught?'':'<span>点左下角商店，把贴纸拖到书页上</span>')
 $('#edges').appendChild(e)
 const time=record.taught?2700:7400
 setTimeout(()=>{if(!e.isConnected)return;anim(e,[{opacity:1},{opacity:0}],420,{fill:'forwards'});setTimeout(()=>e.remove(),450)},time)
}
/* include:volumes */
/* include:leaves */
/* include:touch */

let confirmAction=null,abortAction=null
function sheet(id,title,body,close=true){
 hideTip()
 $('#toasts').innerHTML=''
 currentDialog=id
 dialog.hidden=false
 dialog.innerHTML='<div class="sheet '+id+'" role="dialog" aria-modal="true" aria-label="'+(title||'战斗结果')+'">'+
 (close?circle('close','close','关闭'):'')+
 (title?'<h2>'+ornament()+title+ornament(true)+'</h2>':'')+body+'</div>'
}
function closeDialog(){
 if(!currentDialog)return
 if(currentDialog==='outcome')return
 const to=returnDialog,fn=abortAction,ask=currentDialog==='ask'
 hideDialog()
 if(ask){confirmAction=null;abortAction=null;fn?.()}
 if(to==='layers')storage()
 else if(to==='past')pastPages(past.source,past.index)
 else if(to==='volumes')volumeList()
 else if(to.startsWith('memory:'))memory(+to.split(':')[1])
 else if(to==='outcome')resultView(false)
 else if(to==='prefs')settings()
 else if(to==='collection')collection()
 else if(to==='help')help()
}
function ask(title,msg,yes,then,back='',abort=null){
 confirmAction=then;abortAction=abort;returnDialog=back
 sheet('ask',title,'<p>'+msg+'</p><div class="foot">'+plaque('close','返回',true)+plaque('confirm',yes)+'</div>')
}
function help(){
 const rows=[
  ['pin-open-book','怎么赢','每本书有 6 关。把贴纸拖到书上，点「出战」，打败墨龙就能找回结局。每次战斗都会在画册里留下一页，贴纸可以接着用。'],
  ['r1','怎么买贴纸','把卡拖到书页或手牌就能买下。图标依次表示类型、同名上限和容量。点牌可留货 1 张，换货时也会保留。从第二关起，每关首次换货免费。'],
  ['r0','怎么贴','只要容量够，贴在哪儿、叠几层都行。位置和大小不影响伤害。场景会铺在小贴纸下面。贴上小戏台，还能让一张人物不占容量。'],
  ['r3','怎么打出高伤害','人物和精灵负责攻击。贴上火符，每击生 1 团火。贴上雷符，每 4 击落 1 道雷。再加一张彩虹，只要火和雷都出现，整页伤害就提高 65%。'],
  ['t10','怎么调整','拖页角就能换纸。点「已贴」找被盖住的贴纸，拖到左下角可以卖掉。没打赢会少一盏灯，敌人不会回血，你还能拿到 3 枚铜钱再试。']
 ]
 sheet('help','玩法说明',rows.map(([a,t,p])=>'<div class="guide-row">'+img(a)+'<div><b>'+t+'</b><p>'+p+'</p></div></div>').join('')+
 '<div class="line"></div>'+gradeGuide(true)+'<div class="howto">Esc 放下或返回　 ·　 ⌘ / Ctrl + Z 撤回一步　 ·　 方向键翻页</div>')
}
function optTitle(pin,title){
 return '<b>'+img('pin-'+pin,'opt-pin')+title+'</b>'
}
function levelChoice(option,title,key){
 const group=['轻','中','强'].map((s,i)=>action(key+':'+i,s,prefs[option]&&prefs[key]===i?'yes':'','aria-label="'+title+'音量'+s+'" aria-pressed="'+(prefs[option]&&prefs[key]===i)+'"')).join('')
 return '<div class="opt loudness">'+optTitle(option==='music'?'feather':'audio',title)+'<div>'+group+action('toggle:'+option,prefs[option]?'静音':'恢复',prefs[option]?'mute-off':'yes','aria-label="'+title+'静音" aria-pressed="'+!prefs[option]+'"')+'</div></div>'
}
function settings(){
 sheet('prefs','游戏设置','<div class="opts">'+toneControls()+
  levelChoice('music','配乐','volume')+levelChoice('sfx','音效','fxLevel')+
  '<div class="opt">'+optTitle('view','减少动态效果')+action('toggle:reduce',prefs.reduce?'开启':'关闭',prefs.reduce?'yes':'','aria-pressed="'+prefs.reduce+'"')+'</div>'+
  '<div class="opt art-mode">'+optTitle('brush','角色原画')+'<div>'+['纸绘','彩绘'].map((name,i)=>action('art:'+i,
    '<img alt="" src="'+artURL[i?'painted-a13':'a13']+'">'+name,+prefs.painted===i?'yes':'','aria-pressed="'+(+prefs.painted===i)+'"')).join('')+'</div></div>'+
  '<div class="opt">'+optTitle('fast','结算速度')+'<div>'+[1,1.5,2.5].map(v=>action('speed:'+v,v+' 倍',prefs.speed===v?'yes':'')).join('')+'</div></div>'+
  (navigator.userAgent.includes('StickerAndroid/')?'':'<div class="opt">'+optTitle('gate','画面')+action('full',window.webkit?.messageHandlers?.readerScreen?'切换全屏':document.fullscreenElement?'退出全屏':'进入全屏')+'</div>')+'</div>'+
  '<div class="foot">'+(run?plaque('restart','重新开始',true):'')+plaque('close','好了')+'</div>'+
  '<div class="howto">'+action('updates',ico('roll')+'游戏更新 · '+StickerUpdate.snapshot().version,'smalllink')+
   action('audioCredit','录音与配乐','smalllink')+'<span>'+(canStore?'本机自动存档':'浏览器限制了存档<br>关闭后不会保留进度')+'</span></div>')
}

/* include:updates */

function paperList(){
 sheet('papers','选择纸张','<p class="lead">每种纸都有不同的效果。换纸会保留所有贴纸。每过一关就能解锁一种新纸，最多六种。</p>'+
  '<div class="parchments">'+books[run.book].order.map((i,rank)=>{
   const p=papers[i],can=rank<run.open,using=i===run.page
   return action('paper:'+i,img('page'+i)+'<b>'+p.name+'</b><p>'+p.effect+'</p>'+(using?'<i class="stamp">当前</i>':'')+
   '<div class="paper-state">'+(can?(using?'正在使用':'换这张纸'):('第'+numCN[rank-2]+'回后解锁'))+'</div>',using?'current':'',!can||using?'disabled':'')
  }).join('')+'</div>')
}
function story(){
 const b=books[run.book]
 const rows=b.chapters.map(([n,t],i)=>'<div class="passage '+(i===run.ch?'here':'')+'"><b>第'+numCN[i]+'回 · '+n+'</b><span>'+(i<run.ch?t:i===run.ch?'打败'+enemies[i].name+'，找回这段故事。':'还没解锁。')+'</span></div>').join('')
 sheet('tale',b.name,'<p class="lead">'+b.intro+'<br>'+b.goal+'</p>'+
 '<div class="passive">'+b.mark+'　·　'+b.rule+'</div>'+rows+'<div class="foot">'+plaque('close','继续游戏')+'</div>')
}
function formula(){
 const s=run.result
 if(!s)return
 const rows=s.steps.map((x,i)=>{
  const tip=x.kind==='bonus'?'准备':x.kind==='off'?'未生效':'+'+num(x.add)
  const line=x.kind==='mult'?onPaperStory(x)+' · +'+Math.round((x.mul-1)*100)+'%':x.msg
  return '<div class="mathrow '+x.kind+'"><small>'+String(i+1).padStart(2,'0')+'</small>'+
   img(x.id?C[x.id].art:'c14')+'<b>'+x.name+'</b><span>'+line+'</span><strong>'+tip+'</strong><em>'+num(x.total)+'</em></div>'
 }).join('')
 sheet('math','伤害明细',
  '<p class="lead">每张贴纸的伤害和触发条件都在这里。伤害按实际数值计算，显示时取整。</p>'+
  '<div class="mathrow mathhead"><small></small><i></i><b>来源</b><span>效果</span><strong>变化</strong><em>合计</em></div>'+
  '<div class="scrollBox mathbody'+(s.steps.length>7?' compact':'')+'">'+rows+'</div>'+
  '<div class="mathend">'+(s.damage>s.base?'基础伤害 '+num(s.base)+'　额外伤害 '+num(s.damage-s.base)+'　':'')+'总伤害　<b>'+num(s.damage)+'</b></div>')
 if(run.phase!=='shop')returnDialog='outcome'
}
function collection(){
 returnDialog=''
 const finished=record.books.filter(v=>v).length
 const relics=books.map((b,i)=>'<div class="keepsake">'+img('cover'+i)+'<div><b>'+b.name+'</b>'+
  (record.books[i]?'<span class="stamp">'+b.seal+'</span><p>'+b.ending+'</p>':'<p>'+b.goal+'</p>')+
  '<small>通关 '+record.books[i]+' 次 · 最高 '+num(record.high[i])+' 伤害</small>'+
  (record.keeps[i]?action('view:'+i,ico('open')+'查看上次战斗','smalllink viewAlbum'):'')+'</div></div>').join('')
 const heading='贴纸图鉴　'+record.seen.length+' / '+list.length
 const index=examples.map(id=>{
  const c=C[id]
  return action('atlas:'+id,img(c.art)+types[c.type],'index-type','aria-label="查看'+types[c.type]+'贴纸"')
 }).join('')
 sheet('record','我的收藏','<div class="scrollBox collection"><div class="relics">'+relics+'</div>'+
  '<p class="lead">'+(finished===3?'<b>归 · 逢 · 名</b>　三个字都找回来了，三本书都有了结局。':'每本书通关后能找回一个字。已找回 '+finished+' / 3 个。')+'</p>'+
  '<div class="shelf-ways">'+(record.latest?.length?action('archived:-1',ico('open')+' 上次战斗　·　'+record.latest.length+' 战','smalllink latest'):'')+
  (record.bound?action('volumes',ico('layers')+' 我的画册','smalllink latest'):'')+'</div>'+
  '<div class="line"></div><div class="index-title">'+action('atlas',heading+ico('next'),'open-index')+'</div><div class="index-types">'+index+'</div></div>')
}

// Full-colour specimens can be studied before they are found. Browsing never changes the collection or the current run.
const examples=['sun','monkey','rod','fire','mask','star','twin','peach','pipa','rain','orchard']
let galleryType=-1,galleryChoice=null,galleryMode=false
function albumGroup(){return galleryType===-1?examples.map(id=>C[id]):list.filter(c=>c.type===galleryType)}
function albumOpen(id){
 returnDialog=currentDialog==='help'?'help':'collection'
 galleryType=id&&C[id]?C[id].type:-1
 galleryChoice=C[id]||C.star
 galleryMode=false
 sheet('albumGuide','','<div class="atlas-left"><div class="guide-heading"><h3>贴纸图鉴</h3><em>已收 '+record.seen.length+' / '+list.length+'</em></div>'+
  '<div class="guide-tabs">'+['总览',...types].map((s,i)=>action('group:'+(i-1),s)).join('')+'</div>'+
  '<div class="sample-grid"></div>'+gradeGuide()+'</div><div class="atlas-right">'+
  '<div id="proof"></div><div class="proof-tools">'+action('studyBack',ico('next'),'study-arrow back','aria-label="上一张"')+
  action('studyMode','看卡面','study-btn')+action('studyNext',ico('next'),'study-arrow','aria-label="下一张"')+'</div></div>')
 $('#dialog .albumGuide').setAttribute('aria-label','贴纸图鉴')
 albumSamples()
}
function albumSamples(){
 const group=albumGroup()
 const grid=$('.sample-grid')
 grid.classList.toggle('overview',galleryType<0)
 grid.innerHTML=group.map((c,i)=>{
   const text=galleryType<0?types[c.type]:c.name
   return action('look:'+c.id,img(c.art,'',c.name)+'<b>'+text+'</b>'+(record.seen.includes(c.id)?'<i class="got">'+ico('check')+'</i>':''),
      'sample-btn',pieceInfo(c)+' style="--pitch:'+[-4,4,1.5,-2,3,-1,-4,3,2,-2,2,-3][i%12]+'deg;'+Atelier.vars(c)+'" aria-label="'+text+'，'+Atelier.grade(c).name+'"')
 }).join('')
 $$('.guide-tabs button').forEach((el,n)=>el.setAttribute('aria-pressed',String(galleryType===n-1)))
 albumProof()
}
function albumProof(){
 const c=galleryChoice
 const found=record.seen.includes(c.id)
 const info=(c.type===10?'大幅场景':types[c.type])+'　·　'+Atelier.frames[c.type]+'纸签'
 const slot=$('#proof')
 const face=galleryMode?
   '<div class="card-print">'+card({id:c.id,uid:700+c.n},'sample')+'</div>':
   '<div class="print-large">'+img(c.art,'print',c.name)+foil(c,c.n)+'</div>'
 slot.style.cssText=Atelier.vars(c)
 slot.dataset.grade=c.rare;slot.dataset.type=c.type
 slot.innerHTML='<div class="proof-top"><span>'+info+'</span><i></i>'+qualityKey(c)+'</div>'+
   '<div class="proof-mid">'+face+'</div>'+
   '<h3>'+c.name+(found?'<small class="found">已收集</small>':'<small>未收集</small>')+'</h3>'+
   '<div class="sample-stats">'+img('r8')+c.price+' 钱<i></i>占用 '+c.cost+'<i></i>'+(c.stack?'可叠贴':'同名限 1 张')+'</div>'+
   '<p>'+c.desc+'</p>'
 $$('.sample-btn').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.do==='look:'+c.id)))
 $('.study-btn').textContent=galleryMode?'看贴纸':'看卡面'
 anim($('.proof-mid'),[{rotate:'-4deg',scale:.83,opacity:.34},{rotate:'1deg',scale:1.035,opacity:1,offset:.73},{rotate:'0deg',scale:1,opacity:1}],310)
}
function albumWalk(d){
 const group=albumGroup()
 galleryChoice=group[(group.indexOf(galleryChoice)+d+group.length)%group.length]
 albumProof()
}

// 战斗时间轴只播放规则产生的步骤。跳过、倍速、减少动画均不会改动伤害。
const fxColors={hit:'#deae61',flame:'#d98d61',blast:'#cf784b',bolt:'#9387bd',mult:'#e4ab48',bonus:'#e6ab7a',off:'#bf9f92',add:'#dabc75'}
function battleClock(ms){
 return (prefs.reduce?0.62:1)*ms/(fast?3.6:prefs.speed)
}
async function beat(ms){
 let t=performance.now(),left=ms
 while(!skip&&left>0){
  await wait(Math.max(1,Math.min(34,battleClock(left))))
  const now=performance.now()
  left-=(now-t)*1/battleClock(1)
  t=now
 }
}
function fxLabel(x,y,html,cls=''){
 const t=document.createElement('div')
 t.className='flytext '+cls;t.innerHTML=html;t.style.left=x+'px';t.style.top=y+'px'
 $('#battleText').append(t)
 return t
}
function flurry(el,frames,ms,opts={}){
 const a=anim(el,frames,battleClock(ms),{fill:'forwards',...opts})
 if(a)a.finished.then(()=>el.remove()).catch(()=>{})
}
function blinkHit(x,y,level=1,color='#ffcb45'){
 const z=document.createElement('div')
 z.className='blink';z.style.cssText='--flare:'+color+';left:'+x+'px;top:'+y+'px;width:'+290*level+'px;height:'+290*level+'px'
 $('#drops').appendChild(z)
 flurry(z,[{opacity:.35,scale:.28,rotate:'0deg'},{opacity:.9,scale:.87,offset:.32},{opacity:0,scale:1.15,rotate:'17deg'}],530)
}
function paintSwipe(kind,center,size,ms=650){
 if(prefs.reduce)return
 const k={hit:0,flame:1,bolt:2,mult:3,add:3,bonus:4,blast:5}[kind]
 if(k==null)return
 const layer=document.createElement('div')
 layer.className='paint-swipe effect-'+kind
 layer.style.cssText='left:'+center.x+'px;top:'+center.y+'px;width:'+size+'px;height:'+size+'px'
 layer.innerHTML=img('vfx'+k)
 $('#drops').appendChild(layer)
 const ang=[90,37,18,12,33,6][k]
 flurry(layer,[{scale:.56,opacity:0,rotate:-ang+'deg'},
  {opacity:.97,offset:.16},{scale:1.02,opacity:1,rotate:'0deg',offset:.42},
  {opacity:.88,offset:.65},{scale:1.23,opacity:0,rotate:(ang*.48)+'deg'}],ms)
}
// The ribbon contains only events that have already occurred.
function collectEcho(step,idx,f){
 const rail=$('#echoes')
 const tile=document.createElement('div')
 tile.className='echo '+step.kind
 const asset=step.id?C[step.id].art:step.name===books[run.book].name?'c14':'brushes'
 tile.innerHTML=img(asset)+'<b>'+step.name+'</b><em>'+(f||step.msg)+'</em>'
 if(rail.children.length===7)rail.firstElementChild.remove()
 for(const node of rail.children)anim(node,[{translate:'57px 0'},{translate:'0 0'}],battleClock(248))
 rail.appendChild(tile)
 anim(tile,[{translate:'30px -36px',rotate:'-11deg',scale:1.23,opacity:0},{opacity:1,translate:'0 3px',scale:1.06,rotate:'3deg',offset:.69},{translate:'0 0',rotate:'0deg',scale:1}],battleClock(285))
}
// 只在满足条件、已经触发时叙述这一张贴纸带来的变化。战报保留每一步的算法。
function onPaperStory(step){
 const notes={
  pine:'还空着至少 3 点容量',chimes:'凑齐 3 种兵器或乐器',rainbow:'火和雷触发彩虹',umbrella:'贴了同名贴纸',
  peak:'凑齐 5 种贴纸',boat:'打满 12 击',moon:'剩余容量不超过 1 点',star:'凑齐 3 种人物',sea:'贴了 3 张同名贴纸'
 }
 if(notes[step.id])return notes[step.id]
 if(step.name===books[2].name)return '不同贴纸加成'
 if(step.name===papers[3].name)return '容量用满了'
 return '额外伤害'
}
function showStep(step,idx,lastValue){
 const p=findPiece(step.uid)
 const dst=box($('#damage'))
 const tint=fxColors[step.kind]
 const strong=step.kind==='mult'||step.kind==='blast'&&step.add>0
 let source=p?deskPoint(p):{x:step.name===books[run.book].name?289:648,y:244}
 if(p&&isScene(p)){
  const serial=++activeCut
  // Restore the preceding cut when a rapid pulse interrupts its delayed reprint.
  pressPage()
  const layer=sceneSurface(p)
  paintSwipe(step.kind,source,297,548)
  layer.pulse(p,step.kind==='off'?.026:.073,battleClock(518),()=>serial===activeCut&&playing)
 }else if(p){
  const copy=document.createElement('div')
  const size=artSize(C[p.id])*p.s
  if(step.kind!=='bonus'||step.uid)paintSwipe(step.kind,source,clip(size*(strong?2.64:2.03),191,380),strong?740:560)
  copy.className='burst-piece '+step.kind
  copy.style.cssText='left:'+source.x+'px;top:'+source.y+'px;width:'+size+'px;height:'+size+'px;--glow:'+tint+';--a:'+p.r+'deg'
  copy.innerHTML=img(C[p.id].art)
  $('#drops').appendChild(copy)
  flurry(copy,[{rotate:'0deg',scale:1,translate:'0 0'},
   {rotate:'-9deg',scale:1.24,translate:'-6px -10px',offset:.16},
   {rotate:'8deg',scale:1.32,translate:'6px -17px',offset:.29},
   {rotate:'-4deg',scale:1.24,translate:'-4px -14px',offset:.42},
   {rotate:'1deg',scale:1.18,translate:'0 -9px',offset:.68},
   {rotate:'0deg',scale:1,translate:'0 0'}],strong?605:488,{easing:'ease-out'})
  const serial=++activeCut
  pressPage(p.uid)
  setTimeout(()=>{if(serial===activeCut&&playing)pressPage()},battleClock(strong?521:410))
 }else{
   const sel=step.name===books[run.book].name?'#story':'.pageTag'
   anim($(sel),[{scale:1},{scale:1.13,filter:'brightness(1.8)'},{scale:1}],battleClock(400))
 }
 const phrase=step.kind==='mult'?onPaperStory(step):step.msg
 const f=step.kind==='off'?'未触发':step.add>0?'+'+num(step.add):''
 collectEcho(step,idx,f)
 let yy=p?source.y-artHeight(C[p.id])*p.s*.62-41:source.y
 if(p&&yy<145)yy=source.y+artHeight(C[p.id])*p.s*.65+59
 const xx=clip(source.x+(idx%2?10:-10),178,1088)
 const label=fxLabel(xx,clip(yy,152,600),'<span>'+(step.kind==='mult'?phrase:step.name+' · '+phrase)+'</span>'+(f?'<b>'+f+'</b>':''),step.kind)
 flurry(label,[{scale:.47,opacity:0,translate:'0 12px'},{scale:1.12,opacity:1,translate:'0 -6px',offset:.16},{scale:1,opacity:1,translate:'0 -15px',offset:.72},{scale:.96,opacity:0,translate:'0 -44px'}],strong?802:668)
 if(step.kind!=='off'){
  fx.burst(source.x,source.y,tint,strong?42:p?21:10,strong?1.73:p?1:.64)
  if(p)blinkHit(source.x,source.y,strong?1.29:.9,tint)
  if(step.add>0)fx.fly(source.x,source.y,dst.cx,dst.cy,tint,battleClock(330),strong)
 }
 sound.play('step',idx,step.kind,(source.x/800-1)*.75,p?C[p.id]:null)
 if(step.kind==='blast'&&step.add>0)shakeBoard(5)
 $('#currentStep').innerHTML='<strong>'+step.name+'</strong>'+(step.kind==='off'?' · 未触发':step.echo?' · 再发动':'')
 $('#compare').textContent=step.kind==='mult'?num(lastValue)+' → '+num(step.total):phrase
 for(const id of ['hits','fire','bolts']){
  const el=$('#'+id),n=step[id]||0
  if(el.textContent===String(n))continue
  el.textContent=n;el.classList.toggle('wide',n>=10000);pulse(el)
 }
 if(step.total!==lastValue){
  rollDigits($('#damage'),lastValue,step.total,battleClock(265))
  anim($('#damage'),[{scale:.95},{scale:strong?1.38:1.2,color:'#b26935',offset:.23},{scale:1}],battleClock(410))
  $('#damage').classList.toggle('wide',step.total>=10000)
 }
}
let digitSerial=0
function rollDigits(el,start,end,ms){
 const id=++digitSerial,t0=performance.now()
 const loop=()=>{
  if(!el.isConnected||id!==digitSerial)return
  const phase=skip||prefs.reduce?1:clip((performance.now()-t0)/ms,0,1)
  el.textContent=num(Math.round(start+(end-start)*(1-(1-phase)**3)))
  if(phase<1)requestAnimationFrame(loop)
 }
 loop()
}
function shakeBoard(level){
 if(prefs.reduce)return
 const values=[0,-1,.87,-.7,.49,-.34,.19,-.08,0]
 anim(table,values.map((v,i)=>({translate:(i%2?1:-.8)*level*v*.46+'px '+level*v+'px'})),battleClock(388),{easing:'linear'})
}
async function attack(){
 if(!run||run.phase!=='shop'||locked||held||playing||currentDialog)return
 const s=Q.score(run)
 if(!s.ok)return tell(s.error)

 await battle(s)
}
async function battle(s,rewatch=false){
 setStore(false,false);playing=true;skip=false;fast=false;lock(true);undoState=null
 clearFocus();hideDialog();$('#edges').innerHTML='';$('#toasts').innerHTML=''
 const originalHP=run.hp
 $('#echoes').replaceChildren()
 document.body.classList.add('battle')
 sound.mode(run.book,true);sound.play('start')
 stats(s,true)
 const count=s.steps.length
 await beat(270)
 let acc=0
 for(let i=0;i<count&&!skip;i++){
  const step=s.steps[i]
  showStep(step,i,acc)
  acc=step.total
  const surge=step.kind==='mult'||step.kind==='blast'&&step.add>0
  await beat((step.kind==='bonus'?(step.uid?385:310):surge?656:550)*Math.max(.61,1-Math.max(0,count-10)*.022))
 }
 digitSerial++
 const damage=s.damage,remain=Math.max(0,originalHP-damage)
 $('#damage').textContent=num(damage)
 $('#currentStep').innerHTML='<strong>总伤害</strong>'
 $('#compare').textContent=s.damage>s.base?'额外伤害 '+num(s.damage-s.base):'攻击结束'
 if(!skip){
   await beat(170)
   const t=fxLabel(627,382,'<i>总伤害</i><b>'+num(damage)+'</b>','final-hit')
   anim(t,[{scale:.28,opacity:0},{scale:1.28,opacity:1,offset:.5},{scale:1,opacity:1}],battleClock(412),{easing:'ease-out'})
   sound.play('rush')
   paintSwipe('blast',{x:627,y:382},510,774)
   blinkHit(627,382,2.9,'#ffe16f')
   fx.burst(627,382,'#ffd557',80,2)
   for(const p of run.board){
    const {x,y}=deskPoint(p)
    fx.fly(x,y,627,382,'#eac576',battleClock(334))
   }
   await beat(565)
   const enemy=box($('.fiend'))
   fx.fly(627,382,enemy.cx,enemy.cy,'#e29e57',battleClock(243),true)
   flurry(t,[{scale:1,opacity:1},{scale:.68,opacity:.8,translate:'0 -140px',offset:.72},{scale:.21,opacity:0,translate:'0 -265px'}],305)
   await beat(237)
 }
 $('.health .hp').style.width=(100*remain/Q.maxhp(run))+'%'
 rollDigits($('#hp'),originalHP,remain,battleClock(346))
 if(!skip){
   sound.play('impact')
   const impact=box($('.fiend'))
   paintSwipe('blast',{x:impact.cx,y:impact.cy},286,570)
   fx.burst(impact.cx,impact.cy,'#db8b55',85,2.21)
   blinkHit(impact.cx,impact.cy,2.6,'#d8964e')
   shakeBoard(15)
   if(!prefs.reduce)anim($('.desk'),[{filter:'brightness(1)'},{filter:'brightness(1.12)',offset:.12},{filter:'brightness(1)'}],battleClock(358))
   anim($('.fiend'),[{scale:1},{scale:1.19,rotate:'11deg',filter:'brightness(3.2)',translate:'0 -5px',offset:.24},{scale:.9,rotate:'-9deg',offset:.5},{scale:remain?1:.65,opacity:remain?1:.34,filter:'grayscale(.77)'}],battleClock(480),{fill:'forwards'})
   const res=fxLabel(801,204,'<b>−'+num(damage)+'</b><span>'+(remain?'还剩 '+num(remain):'打赢了')+'</span>','impact')
   flurry(res,[{opacity:0,scale:.3},{opacity:1,scale:1.2,offset:.2},{scale:1,opacity:1,offset:.77},{opacity:0,translate:'0 -35px'}],830)
   await beat(832)
 }
 if(!rewatch){
  if(run.ch===5&&s.damage>=originalHP&&s.damage>=(record.keeps[run.book]?.score||0)){
   // Capture the pre-hit purse too. Counting money after applying a reward would
   // make the saved abacus stronger than it was when the player fought.
   const {book,ch,gold,hp,hard,life,board,limit,page,open}=run
   record.keeps[book]={printVersion:8,book,ch,gold,hp,hard,life,board:JSON.parse(JSON.stringify(board)),limit,page,open,score:s.damage}
  }
  Q.settle(run)
  if(run.phase==='victory'&&record.keeps[run.book]?.score===s.damage)record.keeps[run.book].leaves=run.leaves.slice()
  record.latest=run.leaves.slice()
  if(run.phase==='victory'||run.phase==='lost')bindVolume(run)
  record.high[run.book]=Math.max(record.high[run.book],run.best)
  if(run.phase==='victory'){record.books[run.book]++;if(run.hard)record.hard[run.book]++}
  record.taught=true
  save()
 }
 activeCut++;pressPage();playing=false;lock(false)
 sound.mode(run.book);sound.play(rewatch||run.result.win?'win':'loss')
 document.body.classList.remove('battle')
 $('#echoes').replaceChildren()
 $('#drops').innerHTML='';$('#battleText').innerHTML=''
 fx.pool=[]
 if(rewatch){const k=run.book;home();memory(k);return}
 resultView()
}


function resultView(reveal=true){
 const b=books[run.book],r=run.result,chapter=b.chapters[run.ch],victory=run.phase==='victory',lost=run.phase==='lost'
 if(!r)return
 const leaf=run.leaves?.at(-1)||run
 // Old saves only recorded fire and hits. Restore the count without changing the saved reward.
 const bolts=r.bolts??r.steps?.at(-1)?.bolts??Q.score(leaf).bolts
 const scoreLine='<div class="resultsum"><span>'+num(r.hits)+' 击</span><i></i><span>'+num(r.fire)+' 团火</span><i></i>'+(bolts?'<span>'+num(bolts)+' 道雷</span><i></i>':'')+'<b>'+num(r.damage)+' 伤害</b>'+action('recap','伤害明细 '+ico('next'),'smalllink')+'</div>'
 if(run.phase==='reward'){
   sheet('outcome','胜利 · '+chapter[0],
    '<p class="verse">'+chapter[1]+'</p><div class="imprint"><i>拓</i>'+imprint(leaf,{...r,bolts})+'</div>'+scoreLine+
    '<div class="prizes">'+img('r8')+' 铜钱 +'+r.prize+
    (r.extra?'<small>含额外 '+r.extra+'</small>':'')+'<i>·</i> 容量 +1'+
    (run.open<papers.length?'<i>·</i> 解锁'+papers[books[run.book].order[run.open]].name:'')+'</div>'+
    '<div class="pickheader">选一张贴纸带到下一关</div>'+
    '<div class="giftRow">'+run.awards.map((p,i)=>'<div class="rewardPick"><div class="giftFlag '+(p.ed||'')+'">'+(p.ed?editions[p.ed].name+' · '+({double:'多发动一次',thin:'不占容量',gold:'获胜多得 2 枚铜钱'}[p.ed]):'')+'</div>'+card(p,'awards',i)+'</div>').join('')+'</div>'+
    '<div class="foot">'+action('pass','不拿贴纸，改领 4 枚铜钱 '+ico('next'),'smalllink')+'</div>',false)
   if(reveal)dealRow($('.giftRow'),64)
   return
 }
 if(run.phase==='wound'){
   sheet('outcome','这次没打赢',
    '<div class="result-pic">'+img('enemy'+run.ch)+'</div><p class="verse">'+enemies[run.ch].name+' 还剩 '+num(run.hp)+' 点血。再试一次吧。</p>'+
    scoreLine+'<div class="prizes">'+img('r8')+' 铜钱 +3 <i>·</i> 还剩 '+run.life+' 盏心灯</div>'+
    '<p class="lead">敌人不会回血，商店也补了新货。</p>'+
    '<div class="foot">'+plaque('recover','再试一次')+'</div>',false);return
 }
 if(victory||lost){
  const all=record.books.every(v=>v)
  sheet('outcome',victory?'通关 · '+b.name:'游戏结束',
   '<div class="endstory"><div class="endbook" style="--hue:'+b.tone+'">'+cover(run.book)+'</div>'+
   '<div class="bookEnding">'+(victory?'<span class="stamp">'+b.seal+'</span>':'')+
    '<h3>'+(victory?chapter[1]:'最后一盏灯熄灭了。')+'</h3>'+
    '<p>'+(victory?b.ending:'这次找回了 '+run.ch+' 段故事。每次战斗都保存在「我的画册」里，随时可以回看。')+'</p>'+
    '<small>'+(victory?(all?'三个字都找回来了，三本书都有了结局！':'找回「'+b.seal+'」字 · 解锁挑战模式'):'打到第 '+numCN[run.ch]+' 回')+'</small></div></div>'+
    scoreLine+'<p class="lead">本局最高 '+num(run.best)+' 伤害　·　贴纸 '+run.board.length+' 张　·　战斗 '+run.turns+' 次</p>'+
    '<div class="foot">'+plaque('endhome','返回首页',true)+plaque('boundNow','查看画册',true)+plaque('replay','再玩一次')+'</div>',false)
   if(victory)fx.burst(800,316,'#ddb370',92,2.6)
 }
}
async function onward(index){
 if(locked)return
 const old=run.page,win=run.phase==='reward',award=run.awards[index]
 if(!Q.advance(run,index))return
 hideDialog();clearFocus();save();if(!award)sound.play(win?'coin':'roll')
 if(award)shelfPage=Math.floor((run.bag.length-1)/perFan)
 paint()
 if(run.page!==old)await turn(run.page,old)
 setStore(true)
 if(award){
   sound.play('hand');arrive(award.uid)
   tell('「'+C[award.id].name+'」已收入手牌',1550)
 }else if(win)tell('多领 4 枚铜钱 · 第'+numCN[run.ch]+'回')
 else tell('伤害已保留，还剩 '+run.hp+' 点血')
}

async function perform(act,e){
 const [what,arg]=act.split(':'),k=+arg
 if(playing){
  if(what==='skip')skip=true
  if(what==='fast'){fast=!fast;const btn=$('[data-do=fast]');if(btn)btn.innerHTML=ico('fast')+(fast?'原速':'加速')}
  return
 }
 if(locked||held||!what)return
 if(!['fight','book','roll','prev','next','continue','toggle','mute','volume','fxLevel','shop','shutMarket','recover','pass','undo','tohand','shelf','leafnext','leafprev','carry','buyhand','reserve'].includes(what))sound.play('tap')
 const close=()=>{clearFocus();hideDialog()}
 switch(what){
 case 'book':choose(k);break
 case 'continue':enterBook(0,true);break
 case 'hard':hard=!hard;$('[data-do=hard]').textContent=hard?'挑战模式':'普通模式';tell(hard?'挑战模式 · 敌人血量更高，最多 11,800 点':'普通模式');break
 case 'help':help();break
 case 'prefs':settings();break
 case 'updates':case 'newEdition':showUpdates();break
 case 'checkUpdate':StickerUpdate.check();break
 case 'downloadUpdate':StickerUpdate.download();break
 case 'cancelUpdate':StickerUpdate.cancel();break
 case 'applyUpdate':StickerUpdate.apply();break
 case 'toggleUpdates':StickerUpdate.toggle();break
 case 'audioCredit':recordingNotes();break
 case 'soundList':{
  sheet('thankSounds','录音鸣谢','<div class="scrollBox source-notes"></div><div class="foot">'+plaque('audioCredit','返回录音与配乐')+'</div>')
  $('.source-notes').textContent=$('#soundSources').textContent
  returnDialog='prefs'
  break
 }
 case 'tone':setTone(k);break
 case 'toggle':prefs[arg]=!prefs[arg];applyOptions();settings();sound.play('tap');break
 case 'volume':case 'fxLevel':{
   prefs[what]=k;prefs[what==='volume'?'music':'sfx']=true
   applyOptions();settings()
   if(what==='fxLevel')sound.play('place')
   break
 }
 case 'art':
   if(prefs.painted!==!!k){
    prefs.painted=!!k;applyOptions()
    if(run&&!table.hidden){clearFocus();showPieces();market()}
    settings()
   }
   break
 case 'speed':prefs.speed=k;applyOptions();settings();break
 case 'full':try{
   if(window.webkit?.messageHandlers?.readerScreen){window.webkit.messageHandlers.readerScreen.postMessage('toggle');break}
   if(document.fullscreenElement)await document.exitFullscreen()
   else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
   else{tell('可使用浏览器的全屏按钮');break}
   settings()
  }catch{tell('请在浏览器菜单中进入全屏')}break
 case 'mute':{
   if(prefs.sfx||prefs.music){prefs.beforeMute=[prefs.sfx,prefs.music];prefs.sfx=false;prefs.music=false}
   else [prefs.sfx,prefs.music]=prefs.beforeMute||[true,true]
   applyOptions();sound.play('tap');hideTip();break
 }
 case 'home':save();home();break
 case 'collection':collection();break
 case 'volumes':openVolumes();break
 case 'volpage':volumeList(historyPage+k);break
 case 'bound':historyFocus=historyEntries[k];pastPages(-2,0);break
 case 'boundNow':pastPages(-3,0);break
 case 'atlas':albumOpen(arg);break
 case 'group':galleryType=k;galleryChoice=galleryType===-1?C.star:albumGroup()[0];albumSamples();break
 case 'look':galleryChoice=C[arg];albumProof();break
 case 'studyMode':galleryMode=!galleryMode;albumProof();break
 case 'studyNext':albumWalk(1);break
 case 'studyBack':albumWalk(-1);break
 case 'view':memory(k);break
 case 'watch':watch(k);break
 case 'lives':tell('心灯剩 '+run.life+' 盏。没打赢会少一盏灯，敌人不会回血。');break
 case 'corner-prev':case 'prev':leafBy(-1);break
 case 'corner-next':case 'next':leafBy(1);break
 case 'paper':if(arg==null)paperList();else{close();turn(k)}break
 case 'story':story();break
 case 'shutMarket':setStore(false);break
 case 'shop':setStore(!shopOpen);break
 case 'shelf':shelfPage+=k;hand();sound.play('draw');break
 case 'layers':storage();break
 case 'reserve':case 'buyhand':case 'carry':case 'tohand':handleTicket(what);break
 case 'archive':pastPages();break
 case 'archived':pastPages(k);break
 case 'leafnext':pastStep(1);break
 case 'leafprev':pastStep(-1);break
 case 'roll':
   clearFocus()
   if(Q.reroll(run)){
    undoState=null;save();market(true);stats();sound.play('roll')
   }else tell('铜钱不足')
   break
 case 'recap':formula();break
 case 'undo':undo();break
 case 'close':closeDialog();break
 case 'confirm':{const cb=confirmAction;confirmAction=null;abortAction=null;hideDialog();cb?.();break}
 case 'fight':attack();break
 case 'endhome':home();break
 case 'pass':case 'recover':onward(-1);break
 case 'restart':ask('重新开始？','本局进度会被覆盖。已收集的贴纸和画册都会保留。','重新开始',()=>{const i=run.book;hard=run.hard;close();enterBook(i)},'prefs');break
 case 'replay':{const i=run.book;hard=run.hard;close();enterBook(i);break}
 }
}
/* include:controls */
function memory(k){
 const m=record.keeps[k]
 if(!m)return
 const s=Q.score(m),title=books[k].name
 sheet('keepsheet','战斗记录 · '+title,
  '<div class="relicCaption"><span>'+papers[m.page].name+'</span><i></i><span>容量 '+s.used+' / '+s.cap+'</span><i></i><span>'+m.board.length+' 张贴纸</span><i></i><b>'+num(m.score)+' 伤害</b></div>'+
  '<div class="archivePaper"><div class="spread"></div></div>'+
  '<div class="foot">'+plaque('close','返回收藏',true)+(m.leaves?.length?plaque('archived:'+k,'回看战斗',true):'')+plaque('watch:'+k,'重看最后一击')+'</div>')
 $('.archivePaper').dataset.memory=k
 $('.archivePaper .spread').appendChild(bookCanvas(m,true))
 returnDialog='collection'
}

async function watch(k){
 if(playing||locked||!record.keeps[k])return
 clearFocus();hideDialog()
 run={...record.keeps[k],shop:Array(6).fill(null),phase:'replay',bag:[],refresh:0}
 library.hidden=true;table.hidden=false
 $('#edges').innerHTML=''
 document.body.classList.add('spectating')
 paint()
 try{await battle(Q.score(run),true)}
 finally{document.body.classList.remove('spectating')}
}



// Assets are local data in the offline file. Keep the DOM small by using local blob URLs.
// Only utility icons get a simple cutline. Every collectible already has a printed border.
async function hydrate(){
 for(const [k,value] of Object.entries(ART)){
  const bin=atob(value.slice(value.indexOf(',')+1))
  const bytes=new Uint8Array(bin.length)
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}))
  artURL[k]=url
 }
 artURL.r8=artURL['pin-coin']
 const cssImages={vellumGuide:'guide',desk:'desk',note:'note',sprig:'sprig',swallow:'swallow',brushes:'brushes'}
 for(let i=0;i<9;i++)cssImages['land-'+i]='land'+i
 for(const k of Object.keys(ART))if(/^(?:hanging|brocade|shopmat|verso|handfan|bazaar\d+|skyband|ribbonlines|silk\d+|stock\d+|vista\d+|halofoil|veilnight|lune|jewel)$/.test(k))cssImages[k]=k
 for(const [name,id] of Object.entries(cssImages))document.documentElement.style.setProperty('--'+name,'url("'+src(id)+'")')
 const stickers=new Set([...list.map(c=>c.art),'lantern','c14','r8'])
 // Original stat sprites come from a page with a very faint translucent paper wash.
 // Drop only that wash before painting the icons on dark silk.
 const pinMask=new Set(['pin-sword','pin-mana','pin-heart','pin-impact','pin-star'])
 const cuts=[]
 // Some mobile WebViews reject decode() when too many blob requests start at once.
 const images=[...new Set([...pinMask,...stickers,...list.map(c=>'painted-'+c.art).filter(k=>artURL[k]),...Object.values(cssImages),'cover0','cover1','cover2','enemy0','page0','page1','page2','page3','page4','page5','vfx0','vfx1','vfx2','vfx3','vfx4','vfx5'])]
 async function decodeAsset(k){
  const el=new Image();el.src=artURL[k];await el.decode()
  pressArt.set(k,el)
  if(pinMask.has(k)){
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   canvas.width=el.width;canvas.height=el.height;ctx.drawImage(el,0,0)
   const material=ctx.getImageData(0,0,el.width,el.height)
   for(let a=3;a<material.data.length;a+=4)material.data[a]=(material.data[a]-80)*1.47
   ctx.putImageData(material,0,0)
   artURL[k]=canvas.toDataURL()
   return
  }
  if(!['lantern','c14'].includes(k))return
  const density=.038*Math.max(el.width,el.height),edge=Math.ceil(density+3)
  const canvas=document.createElement('canvas');canvas.width=el.width+edge*2;canvas.height=el.height+edge*2
  const c=canvas.getContext('2d')
  for(let j=0;j<32;j++)c.drawImage(el,edge+Math.cos(j*Math.PI/16)*density,edge+Math.sin(j*Math.PI/16)*density)
  c.globalCompositeOperation='source-in';c.fillStyle='#fff7e7';c.fillRect(0,0,canvas.width,canvas.height)
  c.globalCompositeOperation='source-over';c.drawImage(el,edge,edge)
  cuts.push(new Promise(resolve=>canvas.toBlob(blob=>{
   if(blob){URL.revokeObjectURL(artURL[k]);artURL[k]=URL.createObjectURL(blob)}
   resolve()
  })))
 }
 let next=0
 await Promise.all(Array.from({length:8},async()=>{
  while(next<images.length)await decodeAsset(images[next++])
 }))
 await Promise.all(cuts)
}
async function boot(){
 resize();addEventListener('resize',resize)
 setTone(prefs.tone);applyOptions()
 await Promise.all([hydrate(),document.fonts.load('60px Ink'),document.fonts.load('25px Song'),document.fonts.load('18px Body')])
 home()
 document.addEventListener('pointerdown',()=>sound.unlock(),{passive:true,capture:true})
 document.addEventListener('keydown',()=>sound.unlock(),{passive:true,capture:true})
 document.addEventListener('visibilitychange',()=>{
   if(!sound.ctx)return
   if(document.hidden)sound.ctx.suspend().catch(()=>{})
   else sound.ctx.resume().catch(()=>{})
 })
 const loader=$('#loader')
 loader.style.opacity='0';loader.style.pointerEvents='none'
 setTimeout(()=>loader.hidden=true,420)
 const updated=StickerUpdate.booted(()=>!run&&!locked&&!playing&&!held&&!fingerTurn&&canStore,refreshUpdates)
 if(updated)tell('已更新到 '+StickerUpdate.snapshot().version,2600)
}
boot().catch(e=>{
 console.error(e);StickerUpdate.failed()
})
})()
