// A physical spread consists of ink, printed cuts and a single lighting pass.
// The transparent DOM hit targets never draw a second, independently moving print.
const pressArt=new Map(),cutCache=new Map(),leafCache=new Map()
// A single reference rectangle drives the printed artwork, all hit tests, the
// fold mesh, archived sheets and the save-file's normalised coordinates.
const PW=1252,PH=632,PAD=148,DP=1.5
const bookX=8,bookY=91,edgeX=62,edgeY=34
const areaW=PW-edgeX*2,areaH=PH-edgeY*2,areaX=bookX+edgeX,areaY=bookY+edgeY
const centerX=bookX+PW/2,centerY=bookY+PH/2
for(const [prop,v] of Object.entries({areaX,areaY,areaW,areaH,edgeX,edgeY,centerX,centerY,pressPad:PAD,sheetWidth:PW+PAD*2,sheetHeight:PH+PAD*2})){
 stage.style.setProperty('--'+prop,v+'px')
}
const paperFx=$('#paperfx')
paperFx.width=areaW;paperFx.height=areaH
const plate=(w,h,scale=1)=>{const c=document.createElement('canvas');c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);return c}
const pageMask=Atelier.pageShape(PW,PH)
const hitPath=plate(1,1).getContext('2d')
const onLeaf=v=>hitPath.isPointInPath(pageMask,v.x-bookX,v.y-bookY)
function cutOf(c){
 const key=prefs.painted&&pressArt.has('painted-'+c.art)?'painted-'+c.art:c.art
 if(cutCache.has(key))return cutCache.get(key)
 const img=pressArt.get(key),wide=c.type===10
 const w=wide?1032:400,h=wide?560:400
 const cv=plate(w,h),g=cv.getContext('2d',{willReadFrequently:true})
 g.imageSmoothingQuality='high'
 g.drawImage(img,0,0,w,h)
 const data=g.getImageData(0,0,w,h).data
 const a=new Uint8Array(w*h)
 for(let i=0;i<a.length;i++)a[i]=data[4*i+3]
 g.globalCompositeOperation='source-atop';g.globalAlpha=wide?.042:.064
 g.drawImage(pressArt.get('note'),0,0,w,h)
 const result={cv,a,w,h}
 cutCache.set(key,result)
 return result
}
function touchInk(v,items){
 // Ignore transparent corners. A panorama never hides a character, even if
 // the scene was bought last. Reading and editing use the same hit test.
 const sorted=printOrder(items)
 for(let i=sorted.length-1;i>=0;i--){
  const p=sorted[i],c=C[p.id],o=deskPoint(p),r=-p.r*Math.PI/180
  if(isScene(p)&&!onLeaf(v))continue
  const {w,h,a}=cutOf(c),s=w/(artSize(c)*p.s)
  const x=Math.floor(w/2+((v.x-o.x)*Math.cos(r)-(v.y-o.y)*Math.sin(r))*s)
  const y=Math.floor(h/2+((v.x-o.x)*Math.sin(r)+(v.y-o.y)*Math.cos(r))*s)
  if(x<0||x>=w||y<0||y>=h||a[y*w+x]<42)continue
  return p
 }
 return null
}
function inkAt(v,preferred){
 const piece=touchInk(v,run.board)
 return piece?board.querySelector('[data-piece="'+piece.uid+'"]'):preferred?.dataset.type==='10'?null:preferred
}
function pressCut(g,p,d,lift=0){
 const c=C[p.id],size=artSize(c)*p.s,height=artHeight(c)*p.s,im=cutOf(c).cv
 g.save()
 if(isScene(p))g.clip(pageMask)
 g.translate(edgeX+areaW*p.x,edgeY+areaH*p.y);g.rotate(p.r*Math.PI/180)
 // Only the paper thickness produces a shadow; there is no hovering halo.
 g.shadowOffsetY=d*(.92+lift*.87);g.shadowOffsetX=d*(.24+lift*.33)
 g.shadowBlur=d*(1.08+lift);g.shadowColor=lift?'#402c2361':'#41271879'
 g.drawImage(im,-size/2,-height/2,size,height)
 g.shadowColor='transparent'
 if(p.ed){
  g.translate(size*.277,height*.327);g.rotate(-.129)
  g.scale(p.s,p.s)
  g.fillStyle={thin:'#616687',gold:'#94672d',double:'#a4533c'}[p.ed]
  g.fill(new Path2D('M-25 -11 L14 -12 L24 -2 L24 10 L-23 12 Z'))
  g.lineWidth=.7;g.strokeStyle='#fff0c475'
  g.stroke(new Path2D('M-22 -8 L12 -9 M-21 9 L21 7'))
  g.textBaseline='middle';g.textAlign='center';g.font='16px Ink,serif';g.fillStyle='#fff6db'
  g.fillText(editions[p.ed].name,-2,1)
 }
 g.restore()
}
function renderLeaf(cv,leaf,ignore=0,stamp=false,d=DP,flying=false){
 const w=PW+2*PAD,h=PH+2*PAD
 if(!cv)cv=plate(w,h,d)
 if(cv.width!==Math.ceil(w*d)||cv.height!==Math.ceil(h*d)){cv.width=Math.ceil(w*d);cv.height=Math.ceil(h*d)}
 const g=cv.getContext('2d'),sheet=pressArt.get('page'+leaf.page)
 if(flying&&!leafCache.has(leaf.page))leafCache.set(leaf.page,Atelier.turning(sheet))
 g.setTransform(d,0,0,d,d*PAD,d*PAD);g.clearRect(-PAD,-PAD,w,h)
 g.save();g.imageSmoothingQuality='high'
 g.drawImage(flying?leafCache.get(leaf.page):sheet,0,0,PW,PH)
 // Print onto transparent stock before laying the thin cut paper onto the illustration.
 if(leaf.board.length){
  const print=plate(w,h,d),k=print.getContext('2d')
  k.setTransform(d,0,0,d,d*PAD,d*PAD)
  k.imageSmoothingQuality='high'
  for(const p of printOrder(leaf.board))if(p.uid!==ignore)pressCut(k,p,d)
  k.globalCompositeOperation='source-atop'
  k.globalAlpha=leaf.page===3?.08:.10
  k.drawImage(sheet,0,0,PW,PH)
  k.globalAlpha=1
  const binding=k.createLinearGradient(PW/2-58,0,PW/2+58,0)
  for(const [at,color] of [[0,'#00000000'],[.23,'#56331c09'],[.431,'#452e1944'],[.491,'#35251878'],[.512,'#3d261c77'],[.554,'#52362751'],[.692,'#eabf7615'],[1,'#ffdfb200']])binding.addColorStop(at,color)
  k.fillStyle=binding;k.fillRect(PW/2-58,0,116,PH)
  // Compress printed material into the gutter. Far from the spine, paper remains perfectly flat.
  const seam=PW/2
  const render=(a,b,shift=0)=>{
   const dx=PAD+a,dw=b-a
   g.drawImage(print,dx*d,0,dw*d,print.height,a,-PAD+shift,dw,h)
  }
  render(-PAD,seam-28)
  for(let x=-28;x<28;x+=2){
    const drop=5.3*Math.pow(1-Math.abs(x+1)/28,2.25)
    render(seam+x,seam+x+2,drop)
  }
  render(seam+28,PW+PAD)
 }
 if(stamp){
  g.save();g.translate(PW-128,PH-103);g.rotate(-.145)
  g.globalCompositeOperation='multiply';g.globalAlpha=.79
  g.strokeStyle='#af6241';g.fillStyle='#a75135';g.lineWidth=2.2;g.beginPath();g.roundRect(-32,-27,64,54,4);g.stroke()
  g.lineWidth=1;g.strokeRect(-28,-23,56,46)
  g.font='23px Ink,serif';g.textAlign='center';g.textBaseline='middle';g.fillText(leaf.score>=leaf.hp?'寻回':'再战',0,0)
  g.restore()
 }
 // A single directional wash runs over the completed sheet, including the white cutlines.
 g.globalCompositeOperation='source-atop'
 const light=g.createLinearGradient(5,0,PW-73,PH-14)
 for(const [p,col] of [[0,'#7e56380f'],[.22,'#ffeac115'],[.53,'#ffffee02'],[.77,'#ffedd20a'],[1,'#72533719']])light.addColorStop(p,col)
 g.fillStyle=light;g.fillRect(-PAD,-PAD,w,h)
 // Shared falloff on the curved sections keeps the white rims seated on the page.
 const roll=g.createLinearGradient(0,0,PW,0)
 for(const [t,a] of [[0,'#2c180d0e'],[.055,'#4b2c1714'],[.095,'#fff4da0d'],[.295,'#4d392009'],[.412,'#fff7d913'],[.491,'#482a1907'],[.5,'#311a0a14'],[.54,'#fff8e213'],[.76,'#4a372706'],[.903,'#ffffea0d'],[.945,'#351a1010'],[1,'#4323100b']])roll.addColorStop(t,a)
 g.fillStyle=roll;g.fillRect(0,0,PW,PH)
 g.restore()
 return cv
}
function pressPage(ignore=0){
 $('#album .seating')?.remove()
 if(!run||!pressArt.size)return
 renderLeaf($('#inked'),run,ignore)
}
function settleInk(p){
 const el=board.querySelector('[data-piece="'+p.uid+'"]')
 if(!el||prefs.reduce)return
 if(isScene(p)){sceneSurface(p).seat(p);return}
 // After contact the leading edge is pressed down, then the far edge unrolls.
 const stamp=el.querySelector('.stick')
 stamp.style.transformOrigin='12% 84%'
 anim(stamp,[
  {opacity:1,transform:'perspective(440px) rotateX(14deg) rotateY(-17deg) translateY(-3px)',filter:'drop-shadow(3px 5px 4px #422d2245)'},
  {opacity:1,transform:'perspective(440px) rotateX(3deg) rotateY(-5deg)',filter:'drop-shadow(1px 2px 1px #422d2229)',offset:.54},
  {opacity:0,transform:'perspective(440px) rotateX(0deg) rotateY(0deg)',filter:'drop-shadow(0 0 0 transparent)'}],118)
}
function bookCanvas(leaf,stamp=false){
 const canvas=renderLeaf(null,leaf,0,stamp)
 canvas.className='press-sheet';canvas.setAttribute('aria-label',papers[leaf.page].name+'，已贴'+leaf.board.length+'张')
 return canvas
}
function showPieces(){
 board.innerHTML=printOrder(run.board).map(p=>piece(p)).join('')
 pressPage()
}

// A light temporary ink pass for wide scenery. Cut holes where foreground
// stickers sit. This preserves the exact saved pixels over a moving scene.
function sceneSurface(p){
 const cv=plate(PW,PH),ctx=cv.getContext('2d'),front=plate(PW,PH),mask=front.getContext('2d')
 cv.className='scene-surface';cv.setAttribute('aria-hidden','true')
 const order=printOrder(run.board),start=playing?order.findIndex(item=>item.uid===p.uid)+1:0
 for(const item of order.slice(start))if(playing||!isScene(item))pressCut(mask,item,1)
 const shade=ctx.createLinearGradient(PW/2-40,0,PW/2+40,0)
 for(const [u,y] of [[0,0],[.41,.10],[.498,.59],[.522,.39],[.6,.13],[1,0]])shade.addColorStop(u,'rgba(49,32,18,'+y+')')
 const draw=(q,energy=0,lift=0)=>{
   ctx.clearRect(0,0,PW,PH)
   ctx.save()
   if(energy)ctx.filter='brightness('+(1+energy*3)+')'
   pressCut(ctx,q,1,lift)
   ctx.restore()
   ctx.globalCompositeOperation='source-atop'
   ctx.fillStyle=shade;ctx.fillRect(PW/2-40,0,80,PH)
   ctx.globalCompositeOperation='destination-out'
   ctx.drawImage(front,0,0)
   ctx.globalCompositeOperation='source-over'
 }
 alb.insertBefore(cv,$('#paperfx'))
 return {
  cv,draw,
  // The moving highlight follows the actual long axis of the die cut.
  // Only the temporary light moves. The printed paper and foreground ink stay still.
  seat(q){
   cv.classList.add('seating')
   cv.classList.remove('scene-surface')
   draw(q)
   const shape=plate(PW,PH)
   shape.getContext('2d').drawImage(cv,0,0)
   const rad=q.r*Math.PI/180,nx=Math.cos(rad),ny=Math.sin(rad)
   const x=edgeX+q.x*areaW,y=edgeY+q.y*areaH,span=artSize(C[q.id])*q.s
   const width=clip(span*.20,54,168),start=performance.now()
   const frame=now=>{
    const u=clip((now-start)/202,0,1)
    if(u===1||!cv.isConnected){cv.remove();return}
    const at=(span+2*width)*(1-(1-u)**1.52)-span/2-width
    const offset=d=>[x+nx*d,y+ny*d]
    const light=ctx.createLinearGradient(...offset(at-width),...offset(at+width))
    for(const [point,col] of [[0,'#fff4d300'],[.31,'#fff6d634'],[.51,'#fffce773'],[.68,'#61351720'],[1,'#61351700']])light.addColorStop(point,col)
    ctx.clearRect(0,0,PW,PH);ctx.drawImage(shape,0,0)
    ctx.globalCompositeOperation='source-in';ctx.fillStyle=light;ctx.fillRect(0,0,PW,PH)
    ctx.globalCompositeOperation='source-over'
    requestAnimationFrame(frame)
   }
   frame(start)
  },
  pulse(q,amount,duration,alive){
   const time=performance.now()
   const frame=now=>{
    const u=clip((now-time)/duration,0,1)
    if(u===1||!alive()||!cv.isConnected){cv.remove();return}
    const strength=amount*Math.sin(u*Math.PI)
    draw({...q,s:q.s*(1+strength*.54),r:q.r+strength*14*Math.sin(4*Math.PI*u)},strength)
    requestAnimationFrame(frame)
   }
   frame(time)
  }
 }
}
