// Free placement on both facing pages. Keep the offset between the cursor and the point picked up.
// The narrow tolerance accepts the deckle of the outer leaf. Never snap the user's point.
const onPaper=v=>(v.x>=areaX-6&&v.x<=areaX+areaW+6&&v.y>=areaY-10&&v.y<=areaY+areaH+3)||onLeaf(v)
let touchMode=false,cancelledPress=false
const onHand=v=>v.x>=302&&v.x<=1336&&v.y>=717&&v.y<=900
const pointOnPage=v=>({x:(v.x-areaX)/areaW,y:(v.y-areaY)/areaH})
const deskPoint=p=>({x:areaX+p.x*areaW,y:areaY+p.y*areaH})
const norm=r=>Math.round((r%360+360)%360*10)/10
function findPiece(uid,from='board'){return run?.[from]?.find(p=>p?.uid===+uid)}
function pose(p){return {x:p.x,y:p.y,r:p.r,s:p.s}}
function showTip(el,html){
 const t=$('#inspect'),b=box(el)
 t.className='miniTip';t.innerHTML=html;t.hidden=false
 const w=t.offsetWidth,h=t.offsetHeight
 t.style.left=clip(b.cx-w/2,16,1584-w)+'px'
 t.style.top=clip(b.y-h-10>14?b.y-h-10:b.y+b.h+10,12,884-h)+'px'
}
function hover(el){
 if(held||playing||locked||el===hoverCard?.el||el.closest('.dealing:disabled'))return
 hideTip()
 const text=el.dataset.tip
 if(text)hoverCard={el,timer:setTimeout(()=>{if(el.isConnected)showTip(el,text)},el.closest('.card')?270:410)}
}
function removePiece(uid,to,from='board'){
 const p=findPiece(uid,from)
 if(!p)return
 const affected=from==='board'?Q.takeOff(run,uid).out:[]
 clearFocus();hideDialog();snap()
 if(!Q.transfer(run,from,uid,to))return
 if(affected.length||to==='bag')shelfPage=Math.floor((run.bag.length-1)/perFan)
 showPieces();market();stats();save()
 sound.play(to==='sold'?'coin':'hand')
 if(to==='bag')arrive(uid)
 const tail=affected.length?'　'+affected.length+' 张关联贴纸已回到手牌':''
 if(to==='sold')tell('售出「'+C[p.id].name+'」　+'+Q.sale(p)+' 铜钱'+tail,1600)
 else if(tail)tell(tail)
}
function startLift(el,v,e,carry=false){
 if(!run||run.phase!=='shop'||playing||locked||held)return
 const from=el.dataset.from||'board',uid=+(el.dataset.piece||el.dataset.card)
 const p=findPiece(uid,from)
 if(!p||!['board','shop','bag'].includes(from))return
 hideTip()
 const b=deskPoint(p),off=from==='board'?{x:v.x-b.x,y:v.y-b.y}:{x:0,y:0}
 held={p,from,start:v,cur:v,id:e?.pointerId||0,off,touch:touchMode,carry,down:!carry,move:false,el,pose:pose(p),wasOpen:shopOpen,
  test:from==='board'?{ok:true}:Q.offer(run,p,from)}
 if(carry)liftNow()
}
function liftNow(){
 if(!held||held.lifted)return
 const h=held,p=h.p
 if(h.from==='shop'&&run.gold<Q.price(p)){
  tell('还缺 '+(Q.price(p)-run.gold)+' 枚铜钱');sound.play('no');jolt(h.el)
  held=null;return
 }
 clearFocus();$('#edges').innerHTML=''
 h.lifted=true
 if(h.from!=='board')h.currentDamage=Q.score(run).damage
 sound.play('peel')
 if(h.from==='shop'||h.carry)setStore(false,false)
 h.sellInShop=shopOpen&&h.from==='bag'
 if(h.sellInShop)h.tray=box($('#market'))
 document.body.classList.add('is-dragging')
 document.body.classList.toggle('can-sell',h.from!=='shop')
 const root=$('#drag')
 root.innerHTML=piece(p,'ghost')+'<div class="dragmsg"></div>'
 root.firstElementChild.setAttribute('tabindex','-1')
 h.el.classList.add(h.from==='board'?'source':'grabbed')
 if(h.from==='board')pressPage(p.uid)
 if(h.from!=='shop')$('.sell-target b').textContent='出售　+'+Q.sale(p)
 moveGhost(h.cur)
 const node=root.querySelector('.stick')
 anim(node,[{transform:'perspective(580px) translateY(0) rotateX(1deg) rotateZ(0deg)',scale:.98},
  {transform:'perspective(580px) translateY(-5px) rotateX(-22deg) rotateZ(3deg)',scale:1.04,offset:.47},
  {transform:'perspective(580px) translateY(-7px) rotateX(-7deg) rotateZ(0deg)',scale:1}],164,{fill:'forwards'})
}
// 同一判断供预览和落下使用。左下钱袋和打开的铺面只响应各自的命中区。
function saleZone(h,v){
 if(h.from==='shop')return ''
 if(v.x>=8&&v.x<=290&&v.y>=702&&v.y<901)return 'dock'
 if(h.sellInShop&&v.x>=h.tray.x+12&&v.x<=h.tray.x+h.tray.w-12&&v.y>=h.tray.y+.08*h.tray.h&&v.y<=h.tray.y+.917*h.tray.h)return 'market'
 return ''
}
function moveGhost(v){
 const h=held
 if(!h)return
 h.cur=v
 if(!h.lifted)return
 const x=v.x-h.off.x,y=v.y-h.off.y
 const ghost=$('#drag .ghost'),label=$('#drag .dragmsg')
 ghost.style.left=x+'px';ghost.style.top=y+'px'
 ghost.style.setProperty('--rot',h.pose.r+'deg');ghost.style.setProperty('--size',h.pose.s)
 const sale=saleZone(h,v),inPage=onPaper({x,y})&&!shopOpen,inHand=onHand(v),bad=!h.test.ok&&inPage&&!sale
 ghost.classList.toggle('blocked',bad);label.classList.toggle('bad',bad)
 previewHand(h,inHand)
 tryOnPage(h,inPage&&!inHand&&!sale&&!bad)
 label.hidden=inHand&&h.from!=='bag'
 ghost.classList.toggle('tucking',inHand&&h.from!=='bag')
 const atDock=sale==='dock'
 $('#dock').classList.toggle('catching',atDock)
 $('#market').classList.toggle('selling',sale==='market')
 label.classList.toggle('sale-tag',!!sale)
 ghost.classList.toggle('over-purse',atDock)
 // 大幅场景和人物都缩到价签上方。原来的落点、角度和大小只在正常贴放时写回。
 if(atDock){
  ghost.style.left=(152+(v.x-152)*.24)+'px';ghost.style.top=(748+(v.y-800)*.13)+'px'
  ghost.style.setProperty('--size',Math.min(h.pose.s,98/artSize(C[h.p.id])))
 }
 if(isScene(h.p)){
  const preview=inPage&&!sale&&!inHand&&!bad
  ghost.classList.toggle('laid-below',preview)
  if(preview){
   h.scene??=sceneSurface(h.p)
   h.scene.cv.hidden=false
   h.scene.draw({...h.p,...h.pose,...pointOnPage({x,y})},0,prefs.reduce?2:5)
  }else if(h.scene)h.scene.cv.hidden=true
 }
 const action=sale?'松手出售　+'+Q.sale(h.p)+' 铜钱':inHand?(h.from==='shop'?'买入手牌':'放回手牌'):bad?h.test.error:
   inPage?(h.from==='board'?'松手贴回':h.from==='shop'?'买下并贴好':'松手贴下'):h.sellInShop?'拖到商店出售':'移到书页上'
 const orientation=h.touch?'双指旋转或缩放':'滚轮或 Q / E 旋转'
 label.textContent=action+(bad||sale||h.sellInShop?'':'　·　'+orientation+(h.pose.r?' '+h.pose.r+'°':'')+(h.touch?'':'　＋ / − 缩放'))
 if(atDock){label.style.left='153px';label.style.top='809px';return}
 label.style.left=clip(x,label.offsetWidth/2+22,1578-label.offsetWidth/2)+'px'
 label.style.top=clip(y+artHeight(C[h.p.id])*h.pose.s/2+9,22,837)+'px'
}
function unhold(){
 if(!held)return
 const h=held;held=null
 tryOnPage(h,false)
 h.scene?.cv.remove()
 h.el.classList.remove('source','grabbed')
 $('#drag').innerHTML='';document.body.classList.remove('is-dragging','can-sell')
 previewHand(h,false);$('#hand').classList.remove('fresh');$('#dock').classList.remove('catching');$('#market').classList.remove('selling')
 hideTip()
 return h
}
function returnLift(h){
 if(!h?.lifted)return
 if(h.from==='board'){sound.play('place');pressPage()}
 if(h.wasOpen&&!shopOpen)setStore(true,false)
}
function abort(){
 if(fingerTurn){endPageDrag(null,true);return}
 if(!held)return
 cancelledPress=held.down
 returnLift(unhold())
}
function land(v){
 const h=unhold()
 if(!h)return
 if(saleZone(h,v)){removePiece(h.p.uid,'sold',h.from);return}
 const xy={x:v.x-h.off.x,y:v.y-h.off.y},handDrop=onHand(v),paper=onPaper(xy)&&!shopOpen
 if(!paper&&!handDrop){returnLift(h);return}
 if(handDrop&&h.from==='board'){removePiece(h.p.uid,'bag');return}
 if(handDrop&&h.from==='bag'){
  const items=$$('#hand .held-card'),xs=items.map(el=>box(el).cx)
  const pos=xs.reduce((best,x,i)=>Math.abs(x-v.x)<Math.abs(xs[best]-v.x)?i:best,0)+perFan*shelfPage
  const src=run.bag.indexOf(h.p)
  if(src!==pos){snap();run.bag.splice(src,1);run.bag.splice(pos,0,h.p);market();stats();save()}
  sound.play('hand');return
 }
 if(paper&&!h.test.ok){returnLift(h);sound.play('no');jolt($('#stats'));tell(h.test.error);return}
 const stamp=paper?{...h.pose,...pointOnPage(xy)}:{}
 snap()
 if(!Q.transfer(run,h.from,h.p.uid,handDrop?'bag':'board',stamp)){returnLift(h);tell('这张暂时贴不上');return}
 record.taught=true
 if(handDrop){
  shelfPage=Math.floor((run.bag.length-1)/perFan)
  if(h.wasOpen)setStore(true,false)
 }
 // Schedule the contact at mouse-up, before layout and high-resolution paper compositing.
 if(handDrop)sound.play('hand')
 else{
  sound.play('place')
  if(h.from==='shop')sound.play('buy')
 }
 save();market();stats()
 if(handDrop){arrive(h.p.uid,{cx:v.x,cy:v.y});return}
 showPieces()
 settleInk(h.p)
}
function jolt(el){anim(el,[{translate:'0 0'},{translate:'-6px 0'},{translate:'5px 0'},{translate:'-3px 0'},{translate:'0 0'}],245)}
function pulse(el){anim(el,[{scale:1},{scale:1.22,color:'#a66438',offset:.28},{scale:1}],335)}
function resizeTouch(origin,finger){
 const x=finger.x-origin.x,y=finger.y-origin.y
 return {len:Math.max(6,Math.hypot(x,y)),angle:Math.atan2(y,x)*180/Math.PI}
}
function pinchPose(h){
 const p=h.pinch
 if(!p)return
 const delta=resizeTouch(h.cur,p.tip)
 h.pose.s=clip(p.base.s*delta.len/p.start.len,.48,1.7)
 h.pose.r=norm(p.base.r+delta.angle-p.start.angle)
}
function pressed(e){
 if(e.isPrimary&&e.button===0)cancelledPress=false
 if(locked||playing||e.button!==0||fingerTurn)return
 touchMode=e.pointerType==='touch'
 if(!e.isPrimary){
  if(touchMode&&held?.down&&held.touch&&!held.pinch&&held.id!==e.pointerId){
    e.preventDefault()
    const tip=pt(e)
    held.move=true;liftNow()
    if(!held)return
    held.pinch={id:e.pointerId,tip,start:resizeTouch(held.cur,tip),base:{...held.pose}}
    try{stage.setPointerCapture(e.pointerId)}catch{}
  }
  return
 }
 const v=pt(e)
 if(held){
  if(held.carry&&held.lifted){held.down=true;held.second=true;held.id=e.pointerId;moveGhost(v)}
  e.preventDefault();return
 }
 if(currentDialog==='leafbook'){
  const corner=e.target.closest('.leafbook .corner-tab')
  if(corner)beginPageDrag(v,e,corner,true)
  return
 }
 if(currentDialog||!run||run.phase!=='shop')return
 let target=e.target.closest('.card[data-card],#stickers .piece,[data-do]')
 if(target?.disabled)return
 if(target?.dataset.piece)target=inkAt(v,target)
 if(target?.matches('.card[data-card],#stickers .piece')){
  e.preventDefault();startLift(target,v,e)
  try{stage.setPointerCapture(e.pointerId)}catch{}
  return
 }
 if(!shopOpen&&beginPageDrag(v,e,target))return
}
function tiltFace(e){
 if(!shopOpen||prefs.reduce||!e.isPrimary||e.pointerType==='touch'||currentDialog)return
 const el=e.target.closest('#shop-stock .card')
 if(!el||el.disabled)return
 const box=el.getBoundingClientRect()
 const offset=clip((e.clientX-box.left)/box.width,0,1)-.5
 el.style.setProperty('--turn',(offset*4.6).toFixed(2)+'deg')
 el.style.setProperty('--sunlight',Math.round(50+offset*96)+'%')
 el.style.setProperty('--nudge',(offset*4).toFixed(2)+'px')
}
function moved(e){
 if(fingerTurn){movePageDrag(e);return}
 if(!held){tiltFace(e);return}
 if(held.pinch?.id===e.pointerId){
   held.pinch.tip=pt(e);pinchPose(held);moveGhost(held.cur);return
 }
 if(!e.isPrimary||(!held.carry&&held.id!==e.pointerId))return
 const v=pt(e)
 if(held.pinch){held.cur=v;pinchPose(held)}
 if(Math.hypot(v.x-held.start.x,v.y-held.start.y)>6){held.move=true;liftNow()}
 moveGhost(v)
}
function released(e){
 if(fingerTurn){endPageDrag(e,false);return}
 if(held?.pinch?.id===e.pointerId){held.pinch=null;return}
 if(!held||!held.down||e.pointerId!==held.id)return
 tapShield=performance.now()+65
 const v=pt(e),h=held
 if(h.second||h.move||Math.hypot(v.x-h.start.x,v.y-h.start.y)>6){
  if(!h.lifted)liftNow()
  if(held)land(v)
 }else{
  unhold()
  inspectTicket(h.p.uid,h.from)
 }
}
function wheel(e){
 if(!held?.lifted||locked||playing||currentDialog)return
 const delta=(e.deltaY||e.deltaX)
 if(!delta)return
 e.preventDefault()
 if(e.shiftKey)held.pose.s=clip(held.pose.s-Math.sign(delta)*.06,.48,1.7)
 else held.pose.r=norm(held.pose.r+clip(delta*.2,-15,15))
 moveGhost(held.cur)
}
