// The binding fixes one edge. A cone rolls up from the outside corner, then
// pivots around the thread. Arc lengths are preserved along and across the sheet.
const FW=1548,FH=970,FX0=FW/2,FY0=FH/2,FX=48,FY=26,ROW=FX+1
const SW=PW+2*PAD,SH=PH+2*PAD,VA=8
let renderer=null,fingerTurn=null,past=null
class FoldRenderer{
 constructor(){
  const node=this.cv=plate(FW,FH,Math.min(1.5,devicePixelRatio||1))
  node.className='moving-leaf'
  const flat=this.flat=plate(FW,FH,.54)
  flat.className='fold-shadow'
  this.vertices=new Float32Array(ROW*(FY+1)*VA)
  this.world=new Float32Array(ROW*(FY+1)*3)
  const ix=[]
  for(let j=0;j<FY;j++)for(let i=0;i<FX;i++){
   const a=j*ROW+i,b=a+1,c=a+ROW,d=c+1
   ix.push(a,b,d,a,d,c)
  }
  this.index=new Uint16Array(ix)
  // A single reusable context serves both the play table and the archive.
  try{
   const gl=node.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true,preserveDrawingBuffer:true})
   if(gl){this.setup(gl);this.gl=gl}
  }catch{}
  if(!this.gl){
   this.cv=plate(FW,FH,1)
   this.cv.className=node.className
  }
 }
 setup(gl){
  const vertex=`
   attribute vec3 pos;
   attribute vec2 uv;
   attribute vec3 light;
   varying vec2 tc;
   varying vec3 wash;
   void main(){
    float q=1.-pos.z/2140.;
    gl_Position=vec4(pos.x/774.,-(pos.y-.065*pos.z)/485.,-.0007*pos.z,q);
    tc=uv;
    wash=light;
   }`
  const frag=`
   precision mediump float;
   uniform sampler2D front;
   uniform sampler2D back;
   varying vec2 tc;
   varying vec3 wash;
   void main(){
    vec4 ink=gl_FrontFacing?texture2D(front,tc):texture2D(back,vec2(1.-tc.x,tc.y));
    if(ink.a<.006)discard;
    float brush=gl_FrontFacing?wash.x:wash.y;
    vec3 lit=ink.rgb*brush + ink.a*wash.z*vec3(1.,.948,.862);
    gl_FragColor=vec4(lit,ink.a);
   }`
  const p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
   const sh=gl.createShader(type)
   gl.shaderSource(sh,src);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(p,sh)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('纸面材质未就绪')
  gl.useProgram(p)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,this.vertices.byteLength,gl.DYNAMIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,this.index,gl.STATIC_DRAW)
  for(const [n,s,x] of [['pos',3,0],['uv',2,3],['light',3,5]]){
   const loc=gl.getAttribLocation(p,n)
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,s,gl.FLOAT,false,4*VA,4*x)
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  for(let i=0;i<2;i++){
   gl.activeTexture(gl.TEXTURE0+i)
   gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.uniform1i(gl.getUniformLocation(p,i?'back':'front'),i)
  }
  gl.clearColor(0,0,0,0)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
  gl.viewport(0,0,this.cv.width,this.cv.height)
 }
 attach(root,front,back,dir,paper){
  this.dir=dir;this.stock=paper
  this.face=[front,back]
  root.replaceChildren(this.flat,this.cv)
  const gl=this.gl
  if(gl&&!gl.isContextLost()){
   gl.frontFace(dir>0?gl.CW:gl.CCW)
   for(let i=0;i<2;i++){
    gl.activeTexture(gl.TEXTURE0+i)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.face[i])
   }
  }
 }
 geometry(t,grip){
  const rise=Math.pow(Math.sin(Math.PI*t),.76)
  const flex=[1.022,1.059,.995,.974,1.043,1.012,.739][this.stock]
  const alpha=Math.PI/2-(flex+grip*.032)*rise
  const sa=Math.sin(alpha),ca=Math.cos(alpha),apex=PH+192-clip(grip,-1,1)*55+(1-rise)*110
  const d=apex-PH,tip=Math.hypot(d,PW/2)*sa,tipAngle=Math.atan2(PW/2,d)/sa
  const bias=Math.atan2(tip*(1-Math.cos(tipAngle))*ca,tip*Math.sin(tipAngle))
  const angle=Math.PI*t-bias*Math.pow(t,.86)
  return {co:Math.cos(angle),si:Math.sin(angle),sa,ca,rise,apex}
 }
 pull(f,grip){
  // Invert the projected position of the fore-edge so the held corner travels
  // with the pointer even when the paper is almost edge-on to the viewer.
  const x=areaW/2,y=PH-edgeY,goal=x*(1-2*f)
  let low=0,high=1
  for(let n=0;n<13;n++){
   const t=(low+high)/2
   const {co,si,sa,ca,apex}=this.geometry(t,grip)
   const h=apex-y,r=Math.hypot(x,h)*sa,b=Math.atan2(x,h)/sa
   const dx=r*Math.sin(b),dz=r*(1-Math.cos(b))*ca
   const projected=(dx*co-dz*si)/(1-(dx*si+dz*co)/2140)
   if(projected>goal)low=t
   else high=t
  }
  const fade=clip(32*Math.min(f,1-f),0,1)
  return f*(1-fade)+fade*(low+high)/2
 }
 render(t,grip=0){
  t=clip(t,0,1)
  const a=this.vertices,v=this.world,s=this.dir
  const {co,si,sa,ca,rise,apex}=this.geometry(t,grip)
  for(let j=0;j<=FY;j++){
   const y=SH*j/FY-PAD,h=apex-y
   for(let i=0;i<=FX;i++){
    const x=SW*.5*i/FX,n=j*ROW+i,k=n*3,m=n*VA
    const len=Math.hypot(x,h),r=len*sa,beta=Math.atan2(x,h)/sa
    const dx=r*Math.sin(beta),fold=r*(1-Math.cos(beta))
    const dy=apex-len+fold*sa,dz=fold*ca
    a[m]=v[k]=s*(dx*co-dz*si)
    a[m+1]=v[k+1]=dy-PH/2
    a[m+2]=v[k+2]=dx*si+dz*co
    a[m+3]=.5+s*x/SW
    a[m+4]=(y+PAD)/SH
   }
  }
  // Two-sided lighting from the upper left, based on the deformed tangents.
  for(let j=0;j<=FY;j++)for(let i=0;i<=FX;i++){
   const n=j*ROW+i,m=n*VA
   const l=(n-(i?1:0))*3,r=(n+(i<FX?1:0))*3,u=(n-(j?ROW:0))*3,b=(n+(j<FY?ROW:0))*3
   const xx=v[r]-v[l],xy=v[r+1]-v[l+1],xz=v[r+2]-v[l+2],yx=v[b]-v[u],yy=v[b+1]-v[u+1],yz=v[b+2]-v[u+2]
   const nx=xy*yz-xz*yy,ny=xz*yx-xx*yz,nz=xx*yy-xy*yx
   const inv=s/(Math.hypot(nx,ny,nz)||1)
   const day=(-.56*nx-.37*ny+.74*nz)*inv
   const gloss=Math.abs((-.297*nx-.191*ny+.935*nz)*inv)
   a[m+5]=1+rise*(-.224+.317*day)
   a[m+6]=1+rise*(-.214-.315*day)
   a[m+7]=rise*(.031+Math.pow(gloss,21)*.14)
  }
  if(this.transfer)this.transfer(t)
  this.shadow(rise)
  const gl=this.gl
  if(gl&&!gl.isContextLost()){
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.bufferSubData(gl.ARRAY_BUFFER,0,a)
   gl.drawElements(gl.TRIANGLES,this.index.length,gl.UNSIGNED_SHORT,0)
  }else this.drawTriangles()
 }
 shadow(lift){
  const c=this.flat,g=c.getContext('2d'),v=this.world,ratio=c.width/FW
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height)
  g.setTransform(ratio,0,0,ratio,c.width/2,c.height/2)
  g.beginPath()
  const at=(i,j)=>{
   const k=(j*ROW+i)*3,z=v[k+2]
   g.lineTo(v[k]+z*.32,v[k+1]+z*.19+4)
  }
  for(let i=0;i<=38;i++)at(i,5)
  for(let j=5;j<=21;j++)at(38,j)
  for(let i=38;i>=0;i--)at(i,21)
  g.closePath()
  g.fillStyle='rgba(39,25,20,'+(.39*lift)+')';g.fill()
  c.style.filter='blur('+(2+lift*15)+'px)'
 }

 // Low-power WebViews may have no GL. Texture-map the same folded sheet in
 // back-to-front order, including its existing ink, with affine UV triangles.
 drawTriangles(){
  if(this.gl){
   const replacement=plate(FW,FH)
   replacement.className=this.cv.className
   this.cv.replaceWith(replacement);this.cv=replacement;this.gl=null
  }
  const g=this.cv.getContext('2d'),a=this.vertices
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,FW,FH)
  const faces=[],pt=n=>{
   const k=n*VA,q=1/(1-a[k+2]/2140)
   return [FX0+a[k]*q,FY0+(a[k+1]-a[k+2]*.065)*q,a[k+2],a[k+3],a[k+4],k]
  }
  for(let j=0;j<FY;j+=2)for(let i=0;i<FX;i+=2){
   const l=i+j*ROW,r=l+2,x=l+ROW*2,y=x+2
   for(const [aa,bb,cc] of [[l,r,y],[l,y,x]]){
    const p=pt(aa),q=pt(bb),r=pt(cc)
    faces.push([p[2]+q[2]+r[2],p,q,r])
   }
  }
  faces.sort((l,r)=>l[0]-r[0])
  for(const [,p,q,r] of faces){
   const x=q[0]-p[0],y=q[1]-p[1],w=r[0]-p[0],h=r[1]-p[1]
   const back=(x*h-y*w)*this.dir<0?1:0
   const im=this.face[back],u=t=>im.width*(back?1-t[3]:t[3]),v=t=>im.height*t[4]
   const l=u(p),t=v(p),du=u(q)-l,dv=v(q)-t,eu=u(r)-l,ev=v(r)-t
   const det=du*ev-dv*eu
   const m=(x*ev-w*dv)/det,n=(y*ev-h*dv)/det,o=(w*du-x*eu)/det,b=(h*du-y*eu)/det
   const cx=(p[0]+q[0]+r[0])/3,cy=(p[1]+q[1]+r[1])/3
   g.save();g.beginPath()
   for(const s of [p,q,r]){
    const dx=s[0]-cx,dy=s[1]-cy,len=Math.hypot(dx,dy)||1
    g.lineTo(s[0]+1.25*dx/len,s[1]+1.25*dy/len)
   }
   g.closePath();g.clip()
   g.setTransform(m,n,o,b,p[0]-l*m-t*o,p[1]-l*n-t*b)
   g.drawImage(im,0,0)
   const dark=1-a[p[5]+5+back]-a[p[5]+7]
   if(Math.abs(dark)>.012){
    g.globalCompositeOperation='source-atop';g.fillStyle=dark>0?'#261c13':'#fff9de';g.globalAlpha=Math.abs(dark)
    g.fillRect(0,0,im.width,im.height)
   }
   g.restore()
  }
 }
 animate(from,to,ms,grip=0){
  if(prefs.reduce)return Promise.resolve()
  return new Promise(done=>{
   const start=performance.now()
   let id,timer
   const stop=()=>{clearTimeout(timer);cancelAnimationFrame(id);done()}
   const frame=now=>{
    const f=clip((now-start)/ms,0,1)
    if(f>=1||!this.cv.isConnected)return stop()
    const ease=from===0?.5-.5*Math.cos(Math.PI*f):1-Math.pow(1-f,2.35)
    this.render(from+(to-from)*ease,grip*(1-f));id=requestAnimationFrame(frame)
   }
   timer=setTimeout(stop,ms+180)
   id=requestAnimationFrame(frame)
  })
 }
}
function warmBinding(){
 if(renderer||locked||library.hidden||prefs.reduce)return
 // Compile the shader once while the reader is choosing a book. The same
 // two canvas nodes will be mounted on the first spread when needed.
 const cv=plate(2,2),leaf=new FoldRenderer()
 leaf.attach(document.createDocumentFragment(),cv,cv,1,0)
 if(leaf.gl)leaf.render(0)
 leaf.face=[];renderer=leaf
}
function prepareFold(root,host,cv,front,back,dir,archive=false){
 lock(true);clearFocus()
 host.classList.add('flipping')
 const before=renderLeaf(null,front,0,archive),after=renderLeaf(null,back,0,archive)
 const g=cv.getContext('2d'),w=cv.width,h=cv.height
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h)
 const left=dir===1?before:after,right=dir===1?after:before
 g.drawImage(left,0,0,w/2,h,0,0,w/2,h)
 g.drawImage(right,w/2,0,w/2,h,w/2,0,w/2,h)
 const handle={root,host,cv,front,back,dir,archive,before,after}
 if(!prefs.reduce){
  const faces=[front,back].map(leaf=>renderLeaf(null,leaf,0,archive,1.25,true))
  renderer??=new FoldRenderer()
  renderer.attach(root,...faces,dir,front.page)
  // When a player changes the kind of paper the same collection is passed
  // through the fold. Ink leaves the waiting halves as the rolling surface
  // takes it over. Historical pages, by contrast, really have two separate prints.
  if(!archive&&front.board.length){
   const empty=[front,back].map(leaf=>renderLeaf(null,{...leaf,board:[]}))
   const state=[-1,-1]
   renderer.transfer=t=>{
    for(let side=0;side<2;side++){
     const k=dir>0?side:1-side,x=side*w/2
     const u=clip((t-(k?.315:.40))/(k?.087:.102),0,1)
     const a=Math.round((k?u:1-u)*45)/45
     if(a===state[side])continue
     state[side]=a
     g.clearRect(x,0,w/2,h)
     if(a<1)g.drawImage(empty[k],x,0,w/2,h,x,0,w/2,h)
     if(a>0){
      g.globalAlpha=a
      g.drawImage(k?after:before,x,0,w/2,h,x,0,w/2,h)
      g.globalAlpha=1
     }
    }
   }
  }
  renderer.render(0)
 }
 sound.play('page',dir)
 return handle
}
function closeFold(handle,commit){
 const {root,host,cv,archive,before,after}=handle
 const g=cv.getContext('2d')
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height)
 g.drawImage(commit?after:before,0,0)
 if(renderer){renderer.face=[];renderer.transfer=null}
 root.replaceChildren()
 host.classList.remove('flipping')
 if(archive&&commit)showPastIndex(handle)
 if(!archive&&commit){run.page=handle.back.page;spread();stats();save()}
 lock(false)
}
function leafBy(dir){
 if(!run||shopOpen||currentDialog)return
 const seq=Q.opened(run)
 return turn(seq[seq.indexOf(run.page)+dir])
}
function tableFold(target,old){
 const seq=Q.opened(run)
 lastDir=seq.indexOf(target)>seq.indexOf(old)?1:-1
 $('#edges').innerHTML=''
 return prepareFold($('#leaffx'),alb,$('#inked'),{...run,page:old},{...run,page:target},lastDir)
}
async function turn(target,forcedFrom=null){
 if(!run||locked||playing||held||!Q.opened(run).includes(target))return
 const old=forcedFrom??run.page
 if(target===old)return
 const handle=tableFold(target,old)
 try{
  if(!prefs.reduce)await renderer.animate(0,1,1000)
 }finally{closeFold(handle,true)}
}
function beginPageDrag(v,e,target,archive=false){
 if(target?.disabled)return false
 const action=target?.dataset.do
 let dir=['prev','corner-prev'].includes(action)?-1:['next','corner-next'].includes(action)?1:0
 if(!archive&&!target&&v.y>areaY+areaH-73&&v.y<areaY+areaH+23){
  if(v.x>areaX+areaW-56&&v.x<areaX+areaW+42)dir=1
  if(v.x>areaX-42&&v.x<areaX+56)dir=-1
 }
 if(!dir)return false
 let to
 if(archive){
  to=past.index+dir
  if(!past.leaves[to])return false
 }else{
  const seq=Q.opened(run)
  to=seq[seq.indexOf(run.page)+dir]
  if(to==null)return false
 }
 fingerTurn={id:e.pointerId,from:v,dir,to,t:0,dy:0,archive}
 try{stage.setPointerCapture(e.pointerId)}catch{}
 e.preventDefault()
 return true
}
function movePageDrag(e){
 const drag=fingerTurn
 if(!drag||e.pointerId!==drag.id)return
 const v=pt(e),dx=drag.dir*(drag.from.x-v.x)
 if(!drag.handle&&dx<7)return
 if(!drag.handle)drag.handle=drag.archive?archiveFold(drag.to):tableFold(drag.to,run.page)
 drag.f=clip(dx/areaW,0,.9999)
 drag.dy=clip((drag.from.y-v.y)/174,-1,1)
 drag.t=prefs.reduce?drag.f:renderer.pull(drag.f,drag.dy)
 if(!prefs.reduce)renderer.render(drag.t,drag.dy)
}
async function endPageDrag(e,cancel){
 const drag=fingerTurn
 if(!drag||e&&e.pointerId!==drag.id)return
 fingerTurn=null;tapShield=performance.now()+88
 if(!drag.handle){
  if(!cancel)await (drag.archive?pastStep(drag.dir):turn(drag.to))
  return
 }
 const commit=!cancel&&drag.f>.286
 try{
  if(!prefs.reduce)await renderer.animate(drag.t,commit?1:0,230+515*Math.abs((commit?1:0)-drag.t),drag.dy)
 }finally{closeFold(drag.handle,commit)}
}
function pastCaption(){
 const {leaves,index}=past,leaf=leaves[index]
 return '<span>第'+numCN[leaf.ch]+'回 · '+enemies[leaf.ch].name+'</span><i></i><span>'+papers[leaf.page].name+'</span><i></i><span>'+leaf.board.length+' 张贴纸</span><i></i><b>'+num(leaf.score)+' 伤害</b>'
}
function pastFooter(){
 return action('leafprev',ico('next')+'前一页','page-step back',!past.index?'disabled':'')+
 '<span>第 '+(past.index+1)+' 战　/　'+past.leaves.length+' 战</span>'+
 action('leafnext','后一页'+ico('next'),'page-step',past.index+1===past.leaves.length?'disabled':'')
}
function pastPages(k,at){
 const leaves=k==null||k===-3?run?.leaves:k===-2?historyFocus?.leaves:k===-1?record.latest:record.keeps[k]?.leaves
 if(!leaves?.length)return
 past={leaves,index:at??leaves.length-1,source:k}
 const leaf=leaves[past.index]
 sheet('leafbook','回看 · '+books[leaf.book].name,
  '<div class="relicCaption">'+pastCaption()+'</div>'+
  '<div class="archivePaper"><div class="spread"></div><div class="archiveFold"></div></div>'+
  '<div class="imprint"><i>拓</i><span>'+imprint(leaf)+'</span></div><div class="foot">'+pastFooter()+'</div>')
 $('.archivePaper .spread').appendChild(bookCanvas(leaf,true))
 pastCorners()
 returnDialog=k==null?'':k===-3?'outcome':k===-2?'volumes':k===-1?'collection':'memory:'+k
}
function pastCorners(){
 const paper=$('.leafbook .archivePaper')
 paper.querySelectorAll('.corner-tab').forEach(el=>el.remove())
 paper.insertAdjacentHTML('beforeend',
  (past.index>0?action('corner-prev','','corner-tab curl-back','tabindex="-1" aria-label="拖动左页角"'):'')+
  (past.index+1<past.leaves.length?action('corner-next','','corner-tab curl-go','tabindex="-1" aria-label="拖动右页角"'):''))
}
function archiveFold(to){
 const {leaves,index}=past,layer=$('.leafbook .archivePaper')
 const handle=prepareFold(layer.querySelector('.archiveFold'),layer,layer.querySelector('.press-sheet'),leaves[index],leaves[to],Math.sign(to-index),true)
 handle.to=to
 return handle
}
function showPastIndex(handle){
 past.index=handle.to
 const leaf=handle.back
 handle.cv.setAttribute('aria-label',papers[leaf.page].name+'，已贴'+leaf.board.length+'张')
 $('.leafbook .relicCaption').innerHTML=pastCaption()
 $('.leafbook .imprint span').textContent=imprint(leaf)
 $('.leafbook .foot').innerHTML=pastFooter()
 pastCorners()
}
async function pastStep(dir){
 if(!past||locked||fingerTurn||currentDialog!=='leafbook')return
 const to=past.index+dir
 if(!past.leaves[to])return
 const handle=archiveFold(to)
 try{
  if(!prefs.reduce)await renderer.animate(0,1,951)
 }finally{closeFold(handle,true)}
}
// A sewn cover has a stiffer bend than the sheets inside. Its reverse is the
// actual first page, including all the cuts already on it when a game resumes.
function jacketPlate(book,complete){
 const cv=plate(SW,SH,1.25),g=cv.getContext('2d')
 const w=PW/2-14,h=PH-34,spine=w*.08
 g.scale(1.25,1.25);g.translate(SW/2,PAD+15)
 g.fillStyle=book.tone;g.beginPath();g.roundRect(0,0,w,h+8,[3,14,12,4]);g.fill()
 g.fillStyle='#ebe0cd';g.fillRect(2,11,w-7,h-6)
 g.save();g.beginPath();g.roundRect(0,0,w,h,[3,14,12,4]);g.clip()
 g.imageSmoothingQuality='high'
 g.drawImage(pressArt.get('cover'+run.book),0,0,w,h)
 g.fillStyle='#6b442811';g.fillRect(0,0,w,h)
 g.fillStyle=book.tone;g.fillRect(0,0,spine,h)
 const edge=g.createLinearGradient(0,0,spine,0)
 for(const [x,y] of [[0,'#11182b44'],[.14,'#fff0ce22'],[.28,'#120e212c'],[.44,'#120e210a'],[.91,'#12111a40'],[1,'#f7eee64f']])edge.addColorStop(x,y)
 g.fillStyle=edge;g.fillRect(0,0,spine,h)
 g.strokeStyle='#f6eee2';g.lineWidth=2.2
 g.beginPath();g.moveTo(.54*spine,.06*h);g.lineTo(.54*spine,.94*h);g.stroke()
 for(const y of [.06,.18,.4,.61,.83,.94]){
  g.beginPath();g.moveTo(0,h*y+2);g.lineTo(.54*spine,h*y);g.stroke()
  g.fillStyle='#7a533b';g.beginPath();g.arc(.54*spine,h*y,3.6,0,Math.PI*2);g.fill()
 }
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#353b49';g.font='68px Ink,serif'
 g.save();g.translate(w*.528,79);g.scale(1.57,1)
 for(const [i,ch] of [...book.name].entries())g.fillText(ch,(i-1)*76,0)
 g.restore()
 if(complete){
  g.translate(w-60,h-70);g.rotate(.106)
  g.fillStyle='#975642';g.fillRect(-20,-28,40,56)
  g.font='23px Ink,serif';g.fillStyle='#fff6da';g.fillText('通',0,-11);g.fillText('关',0,12)
 }
 g.restore();return cv
}
async function openBinding(book,fly){
 const cv=$('#inked'),root=$('#leaffx'),g=cv.getContext('2d')
 if(prefs.reduce){fly.hidden=true;alb.style.opacity='';return}
 alb.classList.add('opening','flipping')
 try{
  const front=jacketPlate(book,record.books[run.book]>0)
  const back=renderLeaf(null,run,0,false,1.25)
  renderer??=new FoldRenderer()
  renderer.attach(root,front,back,1,6)
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width/2,cv.height)
  renderer.render(0)
  fly.hidden=true
  alb.style.opacity=''
  // The portrait cover first clears the fore-edge. Only then does the
  // spread widen to its readable size, with the sewn spine kept fixed.
  const spread=anim(alb,[{transform:'scaleX(.7332)'},{offset:.31,transform:'scaleX(.76)'},{transform:'scaleX(1)'}],535,{easing:'cubic-bezier(.39,.03,.35,1)'})
  try{await renderer.animate(0,1,864)}finally{spread?.cancel()}
 }finally{
  if(renderer)renderer.face=[]
  pressPage();root.replaceChildren()
  alb.classList.remove('opening','flipping')
  fly.hidden=true;alb.style.opacity=''
 }
}
