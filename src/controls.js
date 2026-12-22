const toneLabels=['暮蓝','天青','杏绢','藤紫'],dots=['#4f596d','#91a2ad','#b39981','#a299ab']
function setTone(n){
 if(!Number.isInteger(n)||n<0||n>3)n=1
 prefs.tone=n
 document.documentElement.dataset.tone=String(n)
 const backing=n?document.body:$('#stage')
 if($('.desk').parentElement!==backing)backing.prepend($('.desk'),$('.halo'))
 $('meta[name="theme-color"]').content=dots[n]
 for(const btn of $$('.colors button')){
  const active=btn.dataset.do==='tone:'+n
  btn.setAttribute('aria-pressed',String(active))
  btn.classList.toggle('yes',active)
 }
 write(':options',prefs)
}
function toneControls(){
 return '<div class="opt colors">'+optTitle('map','背景颜色')+'<div>'+toneLabels.map((v,j)=>{
  const i=[1,2,3,0][j]
  return action('tone:'+i,'<i style="--dot:'+dots[i]+'"></i>'+toneLabels[i],prefs.tone===i?'yes':'','aria-pressed="'+(prefs.tone===i)+'"')
 }).join('')+'</div></div>'
}
function clicked(e){
 if(held||fingerTurn||(e.detail&&(cancelledPress||e.target===stage&&performance.now()<tapShield)))return
 if(locked&&!playing)return
 if(e.target===dialog){closeDialog();return}
 const paper=e.target.closest('.archivePaper')
 if(paper){
  const corner=e.target.closest('.corner-tab')
  if(corner){
   if(e.detail===0)pastStep(corner.classList.contains('curl-go')?1:-1)
   return
  }
  const {leaf,ink,back}=inspectInk(paper,e)
  if(ink)inspectTicket(ink.uid,'archive',back,leaf)
  return
 }
 const el=e.target.closest('[data-do],.card[data-card],#stickers .piece')
 if(!el){
  if(shopOpen&&!currentDialog&&!playing)setStore(false)
  return
 }
 if(el.disabled||currentDialog&&!el.closest('#dialog'))return
 if(el.dataset.do){perform(el.dataset.do,e);return}
 if(locked||playing)return
 const uid=+(el.dataset.card||el.dataset.piece),from=el.dataset.from||'board'
 if(from==='awards'&&currentDialog==='outcome'){
  const index=run.awards.findIndex(p=>p.uid===uid)
  if(index>=0)onward(index)
 }else if(from==='layers'&&currentDialog==='layers')inspectTicket(uid,'board','layers')
 else if(!currentDialog&&e.detail===0)inspectTicket(uid,from)
}
function keys(e){
 if(e.metaKey||e.ctrlKey){
  if(e.key.toLowerCase()==='z'&&run&&!playing&&!held&&!locked&&run.phase==='shop'&&!currentDialog){e.preventDefault();undo()}
  return
 }
 if(e.key==='Escape'){
  if(held||fingerTurn)abort()
  else if(playing)skip=true
  else if(locked)return
  else if(currentDialog)closeDialog()
  else if(shopOpen)setStore(false)
  return
 }
 if(playing){if(e.code==='Space'){e.preventDefault();perform('fast')}return}
 if(locked)return
 if(currentDialog){
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   const dir=e.code==='ArrowLeft'?-1:1
   if(currentDialog==='albumGuide'){e.preventDefault();albumWalk(dir)}
   if(currentDialog==='leafbook'){e.preventDefault();pastStep(dir)}
  }
  if(e.code==='Enter'&&currentDialog==='ask'&&!document.activeElement?.matches('button'))perform('confirm')
  return
 }
 if(!run)return
 if(held){
  if(!held.lifted)return
  const step=e.shiftKey?1:15
  const change={q:-step,e:step,r:step}[e.key.toLowerCase()]
  if(change!==undefined)held.pose.r=norm(held.pose.r+change)
  else if(['-','+','='].includes(e.key))held.pose.s=clip(held.pose.s+(e.key==='-'?-.1:.1),.48,1.7)
  else if(e.key==='Enter'){e.preventDefault();land(held.cur);return}
  else return
  e.preventDefault();moveGhost(held.cur);return
 }
 if(shopOpen)return
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();attack()}
 if(e.code==='ArrowLeft')leafBy(-1)
 if(e.code==='ArrowRight')leafBy(1)
 if(e.key==='Enter'&&e.target.dataset?.piece)inspectTicket(+e.target.dataset.piece,'board')
}
document.addEventListener('click',clicked)
document.addEventListener('pointerdown',pressed)
document.addEventListener('pointermove',moved)
document.addEventListener('pointerup',released)
document.addEventListener('pointercancel',abort)
document.addEventListener('keydown',keys)
// The Android system back gesture closes the topmost panel first.
document.addEventListener('sticker-back',e=>{
 if(currentDialog==='outcome')return
 if(held||fingerTurn||playing||locked||currentDialog||shopOpen){
  e.preventDefault()
  keys({key:'Escape'})
 }else if(run&&!table.hidden){
  e.preventDefault()
  perform('home')
 }
})
document.addEventListener('pointerover',e=>{
 if(e.pointerType==='touch')return
 const el=e.target.closest('[data-tip]')
 if(el&&!el.contains(e.relatedTarget))hover(el)
})
document.addEventListener('pointerout',e=>{
 if(!held&&hoverCard?.el.contains(e.target)&&!hoverCard.el.contains(e.relatedTarget))hideTip()
})
document.addEventListener('wheel',wheel,{passive:false})
document.addEventListener('contextmenu',e=>{
 e.preventDefault()
 if(held||fingerTurn){abort();return}
 if(!run||playing||locked||currentDialog||shopOpen)return
 const target=e.target.closest('#stickers .piece')
 const ink=target&&inkAt(pt(e),target)
 if(ink)removePiece(+ink.dataset.piece,'bag')
})
addEventListener('blur',()=>{if(held||fingerTurn)abort();hideTip()})
function recordingNotes(){
 sheet('audioSheet','录音与配乐','<div class="songlist"><h3>贴纸与手牌</h3><p>揭起贴纸　Ignitor · postit-remove-2.ogg · CC BY 3.0<br>贴纸　xenognosis、PhilllChabbb　　手牌　Vrymaa、MellowAudio</p>'+
 '<h3>战斗与结算</h3><p>古琴　xserra · Guqin-4.wav · CC BY 4.0<br>引火　hnhnh、Za-Games　　雷声　Fission9<br>拨弦　spt3125、Versilian Studios　·　VCSL、VSCO 2</p>'+
 '<h3>配乐</h3><p>PeriTune　·　むつき醒　·　CC BY 4.0<br>首页　Recollection　　 西游记　Dark Moon<br>白蛇传　Minamo　　　 山海经　Memories6<br>录音均经剪辑与音量调整。完整来源与许可请看鸣谢。</p></div><div class="foot">'+action('soundList','录音鸣谢','smalllink')+plaque('close','返回设置')+'</div>')
 returnDialog='prefs'
}
function inspectInk(paper,e){
 const rect=box(paper),pos=pt(e)
 const memory=paper.dataset.memory
 const leaf=memory==null?past.leaves[past.index]:record.keeps[memory]
 const ink=touchInk({x:areaX+pos.x-rect.x,y:areaY+pos.y-rect.y},leaf.board)
 return {ink,leaf,back:memory==null?'past':'memory:'+memory}
}
document.addEventListener('pointermove',e=>{
 if(!currentDialog||locked)return
 const paper=e.target.closest('.archivePaper')
 if(paper)paper.style.cursor=inspectInk(paper,e).ink?'pointer':'default'
})
