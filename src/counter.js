// Animate the scroll and cards on the same document timeline, including WebKit.
const dealTiming={rise:389,stagger:38,turn:43,open:348,ready:222,fade:172}
const easeTurn=v=>{v=clip(v,0,1);return v*v*(3-2*v)}
function counterFilm(el,id,frames,duration,delay=0,fill='backwards'){
 const a=el.animate(frames,{duration,delay,fill,easing:'linear'})
 a.id='stall-'+id
 return a
}
// A hidden WKWebView can stop issuing frame callbacks. Release the controls
// on the animation's finished promise, even if the finish event is deferred.
// Only a suspended window may skip to the end. Paused cards remain paused.
function afterFilm(a,fn){
 const {duration,delay}=a.effect.getTiming()
 const done=()=>{if(a.playState==='finished')fn()}
 const fallback=setTimeout(()=>{
  if(!document.hidden||a.playState!=='running')return
  try{a.finish()}catch{}
 },duration+delay+90)
 a.finished.then(()=>{clearTimeout(fallback);done()},()=>clearTimeout(fallback))
}
const clearDeal=el=>{
 if(!el.classList.contains('dealing'))return
 el.classList.remove('dealing')
 el.disabled=false
 for(const s of el.querySelectorAll('.card-back,.gilt-edge,.card-sweep'))s.remove()
}
function turnCard(el,i,centre,delay){
 const timing=dealTiming,face=el.querySelector('.card-face')
 el.classList.add('dealing')
 el.disabled=true
 el.insertAdjacentHTML('beforeend','<i class="card-back" aria-hidden="true"></i><i class="gilt-edge" aria-hidden="true"></i>')
 face.insertAdjacentHTML('beforeend','<i class="card-sweep" aria-hidden="true"></i>')
 const reverse=el.querySelector('.card-back'),spine=el.querySelector('.gilt-edge')
 const front=[],back=[],edge=[]
 const signed=i-centre
 for(let k=0;k<=40;k++){
  const t=k/40,ms=t*timing.rise
  const remain=(1-t)**3,tilt=signed*.052*remain
  const flip=easeTurn((ms-timing.turn)/(timing.open-timing.turn)),fade=easeTurn(ms/timing.fade)
  const axis='translate3d('+(-signed*35*remain)+'px,'+(96*remain)+'px,0) rotateZ('+tilt+'rad) scale('+(1-.08*remain)+')'
  const stock='perspective(1130px) '+axis+' rotateY('
  front.push({transform:stock+((flip-1)*180)+'deg)',opacity:flip<.42?0:fade})
  back.push({transform:stock+(flip*180)+'deg)',opacity:flip>.58?0:fade})
  edge.push({transform:axis,opacity:Math.max(0,1-Math.abs(flip-.5)*9)})
 }
 const reveal=counterFilm(face,'front',front,timing.rise,delay)
 counterFilm(reverse,'back',back,timing.rise,delay)
 counterFilm(spine,'edge',edge,timing.rise,delay)
 counterFilm(face.querySelector('.card-sweep'),'glint',[
  {opacity:0,backgroundPosition:'100% 50%'},{opacity:.34,offset:.38},{opacity:0,backgroundPosition:'0% 50%'}
 ],184,delay+197)
 const release=counterFilm(el,'ready',{visibility:['visible','visible']},timing.ready,delay)
 afterFilm(release,()=>{el.disabled=false})
 afterFilm(reveal,()=>clearDeal(el))
}
function dealRow(row,delay=0){
 if(prefs.reduce||!row)return
 const slots=[...row.children],count=slots.length
 let placed=0
 slots.forEach((slot,i)=>{
  const el=slot.matches('.card')?slot:slot.querySelector('.card')
  const wait=delay+i*dealTiming.stagger
  if(!el){
   counterFilm(slot,'sold',[{opacity:0},{opacity:1}],258,wait)
   return
  }
  // 换货时纸签压住的牌留在原地。卷轴整铺展开时才随其它牌一起翻开。
  if(!delay&&el.classList.contains('reserved'))return
  placed++
  turnCard(el,i,(count-1)/2,wait)
  const flag=slot.querySelector('.giftFlag')
  if(flag)counterFilm(flag,'flag',[{opacity:0},{opacity:1}],145,wait+214)
 })
 sound.turnCards(delay,placed)
}
function stopCounter(shop,freezeCards=false){
 const row=$('#shop-stock')
 for(const a of shop.getAnimations({subtree:true})){
  if(!a.id.startsWith('stall-'))continue
  if(freezeCards&&a.effect.target!==row&&row.contains(a.effect.target))a.pause()
  else a.cancel()
 }
 if(!freezeCards)row.querySelectorAll('.dealing').forEach(clearDeal)
 shop.classList.remove('in-motion','retreat')
}
function moveStore(shop,show,motion){
 const row=$('#shop-stock'),left=shop.querySelector('.roller.left'),right=shop.querySelector('.roller.right')
 const travelling=shop.classList.contains('in-motion')
 if(!show&&shop.hidden)return
 const radius=shop.hidden?0:shop.offsetWidth*(.5-.022)
 const current=!travelling?(show?0:1):clip(1-Math.abs(new DOMMatrix(getComputedStyle(left).transform).m41)/radius,0,1)
 stopCounter(shop,!show&&motion)
 sound.stop('cards')
 shop.hidden=!show&&!motion
 if(!motion)return
 const width=shop.offsetWidth,length=width*(.5-.022)
 const duration=show?Math.max(245,460*(1-current)):Math.max(145,252*current)
 shop.classList.add('in-motion')
 shop.classList.toggle('retreat',!show)
 const cloth=[],east=[],west=[],title=[],hint=[],depart=[]
 for(let n=0;n<=40;n++){
  const t=n/40
  // A gentle tug, then a quick pull, a soft stop and a small recoil.
  const spring= t<=.78?easeTurn(t/.78):1-.005*Math.sin((t-.78)/.22*Math.PI)**2
  const wide=show?current+(1-current)*spring:current*(1-easeTurn((t-.13)/.82))
  const offset=(1-wide)*length
  west.push({transform:'translateX('+offset+'px)'})
  east.push({transform:'translateX('+(-offset)+'px)'})
  cloth.push({clipPath:'inset(0 '+(offset+width*.0205)+'px)'})
  title.push({clipPath:'inset(-12px '+Math.max(-14,offset-48)+'px)',opacity:easeTurn((wide-.09)*2.8)})
  hint.push({opacity:easeTurn((wide-.54)*2.3)})
  if(!show)depart.push({opacity:1-easeTurn(t/.48),transform:'translateY('+(72*t*t)+'px) scale(.89)',clipPath:'inset(-80px '+Math.max(-22,(offset-28)/.89)+'px)'})
 }
 const result=counterFilm(left,'roll',west,duration,0,'both')
 counterFilm(right,'roll',east,duration,0,'both')
 counterFilm(shop.querySelector('.scroll-cloth'),'silk',cloth,duration,0,'both')
 counterFilm(shop.querySelector('.market-top'),'header',title,duration,0,'both')
 const foot=shop.querySelector('.shop-hint')
 if(show)counterFilm(foot,'hint',[{opacity:0},{opacity:1}],169,Math.round(duration*.47)+344)
 else counterFilm(foot,'hint',hint,duration,0,'both')
 if(show){
  if(!travelling)counterFilm(shop,'raise',[{opacity:0,translate:'0 18px'},{opacity:1,translate:'0 0'}],126)
  dealRow(row,Math.round(duration*.47))
 }else{
  counterFilm(row,'depart',depart,duration,0,'both')
  counterFilm(shop,'sink',[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 10px'}],duration*.28,duration*.72,'both')
 }
 afterFilm(result,()=>{
  if(!show){shop.hidden=true;stopCounter(shop);return}
  shop.classList.remove('in-motion')
  // Return to CSS for idle rendering. Card clocks continue independently.
  for(const a of shop.getAnimations({subtree:true})){
   if(a.id.startsWith('stall-')&&a.id!=='stall-hint'&&!row.contains(a.effect.target))a.cancel()
  }
 })
}
