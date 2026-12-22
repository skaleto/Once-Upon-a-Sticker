// All purchased cards and rewards go straight into the fan. 'bag' remains the save-file field.
let shopOpen=false,shelfPage=0,selectedCard=null
const perFan=7,fanStep=n=>Math.min(141,753/Math.max(1,n-1))
function miniDeck(){
 return '<span class="shop-cards" aria-hidden="true">'+img('pin-deck')+'</span>'
}
function hand(){
 const n=run.bag.length,pages=Math.max(1,Math.ceil(n/perFan))
 shelfPage=clip(shelfPage,0,pages-1)
 const handCards=run.bag.slice(shelfPage*perFan,(shelfPage+1)*perFan)
 const count=handCards.length,step=fanStep(count)
 const full=handCards.map((p,i)=>{
   const v=i-(count-1)/2
   return '<div class="held-card" style="--offset:'+(v*step)+'px;--pitch:'+(v*3.2)+'deg;--sag:'+(v*v*3.2)+'px;--stagger:'+(i*34)+'ms">'+card(p,'bag')+'</div>'
 }).join('')
 $('#hand').innerHTML='<div class="fan-base"><i></i><span>手牌'+(n?'　'+n:'')+(pages>1?'　·　'+(shelfPage+1)+' / '+pages:'')+'</span><b>松手收下</b><i></i></div>'+
   (count?'<div class="fan">'+full+'</div>':'<div class="fan-blank">'+img('handfan')+'<span>拖到这里留作手牌</span></div>')+
   (pages>1?action('shelf:-1',ico('fast'),'fan-prev','aria-label="前一组手牌" '+(!shelfPage?'disabled':''))+action('shelf:1',ico('fast'),'fan-next','aria-label="后一组手牌" '+(shelfPage>=pages-1?'disabled':'')):'')+
   '<div class="landing" aria-hidden="true"></div>'
 $('#hand').classList.toggle('filled',!!count)
}
function market(shuffle=false){
 const fee=Q.rollCost(run)
 $('#dock').innerHTML='<div class="purse">'+img('r8')+'<b>'+run.gold+'</b></div>'+
  action('shop',miniDeck()+'<span>商店</span>','shop-toggle','aria-expanded="'+shopOpen+'" aria-controls="market" aria-label="商店"')+
  '<div class="sell-target">'+img('pin-purse')+'<b>出售</b></div>'
 $('#shop-stock').innerHTML=run.shop.map((p,i)=>card(p,'shop',i)).join('')
 const charge=fee?img('r8')+'<b>'+fee+'</b>':'<span class="free-turn">免费</span>'
 $('#restock').innerHTML=action('roll',ico('roll')+' 换一批 '+charge,'redraw','aria-label="换一批，'+(fee?'花费'+fee+'枚铜钱':'本关首次免费')+'" '+(run.gold<fee?'disabled':''))
 const reserved=run.shop.find(p=>p&&p.uid===run.reserved)
 $('.shop-hint').textContent=reserved?'已为你留好「'+C[reserved.id].name+'」　·　点开这张牌可取消':'拖到书页或手牌购买　·　点牌可留货　·　点空白处收起'
 $('.shut-store img').src=src('pin-close')
 $('#stockmoney').innerHTML=img('r8')+'<b>'+run.gold+'</b>'
 hand()
 setStore(shopOpen,false)
 if(shuffle&&shopOpen)dealRow($('#shop-stock'))
}
function setStore(show,noisy=true){
 const switched=show!==shopOpen
 shopOpen=!!show
 hideTip()
 const shop=$('#market')
 shop.inert=!shopOpen
 if(switched||!show)moveStore(shop,shopOpen,switched&&noisy&&!prefs.reduce)
 for(const [el,visible] of [[$('#stockmoney b'),shopOpen],[$('#dock .purse b'),!shopOpen]]){
  if(!el)continue
  if(visible)el.id='money'
  else el.removeAttribute('id')
 }
 $('#table').classList.toggle('shopping',shopOpen)
 if($('#dock [data-do=shop]'))$('#dock [data-do=shop]').setAttribute('aria-expanded',String(shopOpen))
 for(const el of [$('#story'),$('#pageTools'),$('#stats'),board,$('#tools'),$('#lights')])el.inert=shopOpen
 if(switched&&noisy)sound.play(show?'deal':'draw')
 if(switched&&show)$('#edges').innerHTML=''
}
function inspectTicket(uid,from,returnTo='',historic=null){
 const p=historic?historic.board.find(c=>c.uid===uid):findPiece(uid,from)
 if(!p)return
 const c=C[p.id],shop=from==='shop',onPage=from==='board'
 const units=historic||onPage?Q.weight(historic||run).units[uid]:Q.cost(p)
 const cost=Q.price(p),canBuy=shop&&run.gold>=cost
 const slot=historic?'回看 · 第'+numCN[historic.ch]+'回':shop?'商店':onPage?'画册':'手牌'
 selectedCard=historic?null:{uid:p.uid,from}
 clearFocus()
 const ed=p.ed?'<div class="ticket-stamp"><b>'+editions[p.ed].name+'</b> '+editions[p.ed].effect+'</div>':''
 const toFan=action(shop?'buyhand':'tohand',img('handfan')+'<span>'+(shop?'买入手牌':'收回手牌')+'</span>','folio-verb stash')
 const value=shop?(canBuy?toFan: '<span class="penniless">还缺 '+(cost-run.gold)+' 枚铜钱</span>'):
 (onPage?toFan:'')
 const saved=shop&&run.reserved===uid
 const pin=shop?action('reserve','<i aria-hidden="true">留</i>'+(saved?'取消留货':run.reserved?'改留这张':'为我留货'),'reserve-note','aria-pressed="'+saved+'" data-tip="可留 1 张，占一个货位。换货和下一关都还在。"'):''
 const detail='<div class="full-card">'+card(p,shop?'offer':'detail',0,historic||run)+'</div><div class="card-notes">'+
 pin+'<span class="from-place">'+slot+'　·　'+(isScene(p)?'大幅场景':types[c.type])+'　·　'+Atelier.grade(c).name+'</span>'+
 '<h2>'+c.name+'</h2><div class="tags"><b>'+(units===Q.cost(p)?units?'占用 '+units+' 点容量':'不占容量':'本页实占 '+units+' 点容量')+'</b><i></i>'+canRepeat(c,historic||run)+'</div>'+
 (isScene(p)?'<div class="landscape-proof">'+img(c.art,'',c.name)+'</div>':'')+
 '<p>'+highlighted(description(c))+'</p>'+ed+
 '<div class="reading">'+copy[c.id][1]+'</div>'+(isScene(p)?'<div class="scene-tip">贴好后垫在人物和小贴纸下方，可自由缩放。</div>':'')+
 '<div class="ticket-actions">'+(historic?plaque('close','返回记录'):value+action('carry',img(c.art)+'<span>'+(shop?'直接贴上':onPage?'拿起':'贴上书页')+'</span>','folio-verb adhere',shop&&!canBuy?'disabled':''))+'</div>'+
 '</div>'
 sheet('cardinfo','',detail)
 $('.cardinfo').classList.toggle('wide-scene',isScene(p))
 $('.cardinfo').setAttribute('aria-label',c.name+'贴纸详情')
 $('.cardinfo').style.cssText=Atelier.vars(c)
 returnDialog=returnTo
}
function handleTicket(what){
 const info=selectedCard
 if(!info||currentDialog!=='cardinfo')return
 const {uid,from}=info,p=findPiece(uid,from)
 if(!p)return closeDialog()
 if(what==='reserve'&&from==='shop'){
  snap()
  if(!Q.reserve(run,uid))return
  const saved=run.reserved===uid
  hideDialog();market();stats();save()
  sound.play(saved?'tap':'draw')
  tell(saved?'「'+C[p.id].name+'」已留货，换货和下一关都还在':'已取消留货',1600)
 }else if(what==='buyhand'){
  const fromBox=box($('.cardinfo .full-card .card'))
  snap()
  if(!Q.transfer(run,from,uid,'bag'))return tell('铜钱不足')
  hideDialog()
  shelfPage=Math.floor((run.bag.length-1)/perFan)
  market();stats();record.taught=true;save();sound.play('hand')
  arrive(uid,fromBox)
 }else if(what==='tohand'){
  hideDialog();removePiece(uid,'bag',from)
 }else{
  const el=from==='board'?board.querySelector('[data-piece="'+uid+'"]'):$('.card[data-from="'+from+'"][data-card="'+uid+'"]')
  if(!el)return closeDialog()
  hideDialog()
  const v=from==='board'?deskPoint(p):{x:775,y:391}
  startLift(el,v,null,true)
 }
}
function arrive(uid,origin=null){
 const el=$('#hand [data-card="'+uid+'"]')
 if(!el||prefs.reduce)return
 const target=box(el),dx=origin?(origin.cx-target.cx):0,dy=origin?(origin.cy-target.cy):-91
 anim(el,[{opacity:.8,scale:origin?1.08:.83,translate:dx+'px '+dy+'px',rotate:'-9deg'},{offset:.78,opacity:1,scale:.97,translate:'0 5px',rotate:'1deg'},{opacity:1,scale:1,translate:'0 0',rotate:'0deg'}],origin?339:212,{easing:'cubic-bezier(.26,.67,.34,1)'})
}
// 整备和出战都读同一个结算函数。只展示整页的数，连击和每张的贡献仍留到战斗。
function forecastNumber(damage){
 const digits=num(damage)
 return '<b id="forecast" class="damage'+(digits.length>8?' long':digits.length>5?' wide':'')+'">'+digits+'</b>'
}
function tryOnPage(h,over){
 // 不随鼠标位置重复结算，也不预先改变手牌、余额、贴纸顺序或存档。
 const trial=over&&h.from!=='board'&&h.test.ok
 if(!!h.trial===trial)return
 h.trial=trial
 const label=$('#forecastTitle'),line=$('#forecast')
 if(!label||!line)return
 label.textContent=trial?'贴后伤害':'预计伤害'
 line.outerHTML=forecastNumber(trial?h.test.damage:h.currentDamage)
}
function stats(s=Q.score(run),live=false){
 const b=books[run.book],hasLeaves=!!run.leaves?.length
 const t=$('#stats')
 t.classList.toggle('live',live)
 t.innerHTML='<div class="pin" aria-hidden="true"></div>'+meter(s)+
 (live?'<div id="currentStep" class="onstage">开始战斗</div><i class="line"></i><div class="counter">'+amount({hits:0,fire:0,bolts:0})+'</div>'+
 '<div class="damageTitle">本次伤害</div><b id="damage" class="damage">0</b><div class="compare" id="compare">正在结算</div>'+
 '<div class="actionsLive">'+plaque('fast',ico('fast')+'加速',true)+action('skip','跳过','smalllink')+'</div>':
 action('story','<strong>'+ornament()+b.mark+ornament(true)+'</strong><span>'+b.rule+'</span>','rule-text','aria-label="本书效果，'+b.mark+'，'+b.rule+'"')+
 '<div class="folio-index">'+action('layers',ico('layers')+'已贴','leaf-link','aria-label="查看已贴的贴纸"')+
 (hasLeaves?action('archive',ico('open')+'回看','leaf-link','aria-label="回看战斗"'):'<span class="leaf-link waiting" aria-disabled="true" data-tip="打完第一场就能回看">'+ico('open')+'回看</span>')+'</div>'+
 '<div class="forecast" aria-live="polite" aria-atomic="true"><div id="forecastTitle" class="damageTitle">预计伤害</div>'+forecastNumber(s.damage)+'</div>'+
 '<button id="attack" data-do="fight" class="plaque">'+ico('sword')+'出战</button>')
 $('#commands').innerHTML=action('undo',ico('back')+' 撤回','undo-link','aria-label="撤回上一次调整" '+(!undoState?'disabled':''))
}
function storage(){
 clearFocus();returnDialog=''
 const arr=printOrder(run.board).reverse()
 sheet('layers','本页贴纸','<p class="lead">从最上面的一张开始。点开卡牌可查看效果，也能拿起被盖住的贴纸。</p>'+
 '<div class="layerlist">'+(arr.length?arr.map(p=>card(p,'layers')).join(''):'<p class="lead">书页是空的，去商店挑选贴纸吧。</p>')+'</div>')
}

// A held sticker becomes a card in the next visible slot. This is purely a
// preview. A cancelled drag must never change the save, paging or purchase.
function previewHand(h,over){
 const show=over&&h.from!=='bag'
 if(!!h.slot===show)return
 const root=$('#hand')
 root.classList.toggle('catching',show)
 if(!show){
  root.querySelector('.landing').replaceChildren()
  for(const el of root.querySelectorAll('.held-card'))el.style.removeProperty('--make-room')
  h.slot=false
  return
 }
 h.slot=true
 const shown=root.querySelectorAll('.held-card'),n=shown.length+1,step=fanStep(n)
 const next=n>perFan||Math.floor(run.bag.length/perFan)!==shelfPage
 root.classList.toggle('fresh',next)
 const count=next?1:n
 if(!next)shown.forEach((el,i)=>{
   const v=i-(count-1)/2,was=(i-(count-2)/2)*fanStep(count-1)
   el.style.setProperty('--make-room',Math.round(v*step-was)+'px')
 })
 const landing=root.querySelector('.landing')
 landing.style.setProperty('--offset',((count-1)*.5*step)+'px')
 landing.style.setProperty('--pitch',((count-1)*1.6)+'deg')
 landing.innerHTML=card(h.p,'detail')
 if(!prefs.reduce)anim(landing,[{opacity:0,translate:'0 56px'},{opacity:.88,translate:'0 -7px',offset:.76},{opacity:1,translate:'0 0'}],190)
}
