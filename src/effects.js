// Foliage clears most of the working surface. Draw the soft shadows once, independent of frame rate.
function bambooShade(){
 const f=document.createElement('canvas')
 f.width=1000;f.height=562
 const c=f.getContext('2d')
 c.scale(.625,.625)
 c.fillStyle=c.strokeStyle='#152034'
 c.lineCap='round'
 const branch=(width,d)=>{
  c.lineWidth=width;c.stroke(new Path2D(d))
 }
 const leaf=(x,y,u,v,width,sweep)=>{
  c.save()
  c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
  c.scale(Math.hypot(u-x,v-y),width)
  c.beginPath();c.moveTo(0,0)
  c.bezierCurveTo(.22,-.67+sweep*.8,.68,-.38+sweep,1,0)
  c.bezierCurveTo(.55,.38+sweep,.23,.72+sweep*.75,0,0)
  c.fill();c.restore()
 }
 branch(8,'M-50 5 Q82 5 170 61 Q209 86 247 92')
 branch(4,'M95 24 Q120 113 187 163 M133 39 Q223 16 287 44 M226 86 Q266 102 337 102')
 branch(3,'M-21 99 Q12 150 50 172 Q126 215 163 269')
 for(const v of [
  [217,83,379,184,27,-.45],[265,97,439,109,29,-.64],[300,103,413,67,20,-.25],
  [226,88,316,249,31,-.86],[218,60,243,264,37,.6],[206,31,371,1,34,-.29],[255,38,389,75,21,-.6],
  [87,8,75,145,20,.75],[116,73,143,224,31,-.15],[168,145,229,269,27,-.69],
  [119,72,89,211,19,.6],[40,163,110,356,25,-.82],[50,176,54,322,28,-.8],[77,189,211,288,22,-.85],
  [22,147,-29,306,31,-.53],[131,233,210,335,20,-.9]
 ])leaf(...v)
 c.save();c.translate(1600,900);c.scale(-.83,-.83)
 branch(6,'M-25 72 Q43 106 51 165 Q60 202 107 253')
 for(const v of [[36,137,38,319,29,-1],[50,151,175,272,30,-.3],[81,222,135,377,28,.8],[52,162,288,177,33,-.76],[19,121,178,134,23,-.39],[22,116,228,95,33,-1]])leaf(...v)
 c.restore()
 const shade=document.createElement('canvas')
 shade.width=f.width;shade.height=f.height;shade.id='bamboo'
 shade.setAttribute('aria-hidden','true')
 const pen=shade.getContext('2d')
 pen.shadowColor='#101b2d'
 pen.shadowBlur=8
 pen.shadowOffsetX=f.width
 pen.drawImage(f,-f.width,0)
 document.getElementById('stage').appendChild(shade)
}

class Inks{
 constructor(){
  bambooShade()
  this.sky=document.getElementById('dust').getContext('2d')
  this.page=document.getElementById('paperfx').getContext('2d')
  this.ctx=document.getElementById('fx').getContext('2d')
  this.paper=-1;this.reduced=false
  this.dialog=document.getElementById('dialog')
  this.album=document.getElementById('album')
  this.pool=[];this.dust=[];this.last=0;this.clean=true
  for(let i=0;i<70;i++)this.dust.push([Math.random(),Math.random(),Math.random(),Math.random()*6.28])
  this.draw=this.draw.bind(this)
  requestAnimationFrame(this.draw)
 }
 field(n){
   if(n!==this.paper)this.sky.clearRect(0,0,1600,900)
   this.paper=n;this.page.clearRect(0,0,this.page.canvas.width,this.page.canvas.height)
 }
 ambience(t){
  const c=this.sky
  if(!this.dialog.hidden||this.album.classList.contains('flipping'))return
  const ctx=this.page
  if(this.paper<0)c.clearRect(0,0,1600,900)
  else ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height)
  if(this.reduced)return
  let k=0
  for(const [x,y,v,f] of this.dust){
   k++
   const u=t*.001
   if(this.paper<0){
    const px=x*1600+Math.sin(u*.34+f)*24,py=((y*1100+16500-(u%1000)*(3+11*v))%1100)-100
    c.globalAlpha=Math.max(.025,.19+.16*Math.sin(f+u*(.52+v)))
    c.fillStyle='#fffff3'
    c.beginPath();c.arc(px,py,v*2+.6,0,Math.PI*2);c.fill()
    c.globalAlpha*=.15;c.beginPath();c.arc(px,py,v*5+3,0,Math.PI*2);c.fill()
    continue
   }
   if(k>30)break
   const m=this.paper
   ctx.save()
   const cy=(y*(ctx.canvas.height+54)+u*(m===4?16:9)+25)%(ctx.canvas.height+54)-27
   const cx=25+x*(ctx.canvas.width-50)+Math.sin(u*.6+f)*14
   const a=.5+.5*Math.sin(f+u*(.65+v))
   if(m===1){
    if(k<=8){
     const phase=(u*.32+v*5)%1
     ctx.globalAlpha=(1-Math.abs(phase*2-1))*.53
     ctx.strokeStyle='#fffef1';ctx.lineWidth=1.5
     ctx.beginPath();ctx.ellipse(cx,64+y*(ctx.canvas.height-98),5+phase*52,2+phase*16,0,0,Math.PI*2);ctx.stroke()
    }
   }else if(m===2||m===3){
    ctx.translate(cx,20+y*(ctx.canvas.height-42));ctx.rotate(f+u*.25)
    ctx.fillStyle=m===3?'#ffe6a5':'#ba9247'
    ctx.globalAlpha=a*.81
    const len=1+(v+.3)*a*6
    star(ctx,0,0,len)
   }else if(m===4){
    ctx.globalAlpha=a*.75;ctx.fillStyle='#fff';ctx.strokeStyle='#abc6df88';ctx.lineWidth=.5
    ctx.beginPath();ctx.arc(cx,cy,3.2*v+.7,0,Math.PI*2);ctx.fill();ctx.stroke()
   }else if(k<=10){
    ctx.translate(cx,cy);ctx.rotate(f+u*.36)
    ctx.scale(.34+v*.6,.42+v*.64)
    ctx.globalAlpha=Math.max(0,Math.min(1,cy/76,(ctx.canvas.height-cy)/100))*.61
    ctx.fillStyle=m===5?'#b491d6':'#c48458'
    ctx.beginPath();ctx.moveTo(0,7);ctx.quadraticCurveTo(-10,2,0,-9);ctx.quadraticCurveTo(10,4,0,7);ctx.fill()
   }
   ctx.restore()
  }
  c.globalAlpha=1
 }
 burst(x,y,color='#ffcf69',n=22,speed=1){
  if(this.reduced)return
  for(let i=0;i<n;i++){
   const a=Math.random()*Math.PI*2,d=(40+Math.random()*107)*speed
   this.pool.push({mode:i%5?'fleck':'star',x,y,dx:d*Math.cos(a),dy:d*Math.sin(a),r:Math.random()*5+3,start:performance.now()+Math.random()*34,life:340+Math.random()*480,color:i%3===0?'#fff9cd':color,a})
  }
  this.pool.push({mode:'ring',x,y,r:87*speed,start:performance.now(),life:375,color})
 }
 fly(x,y,tx,ty,color,ms=370,heavy=false){
  if(this.reduced)return
  this.pool.push({mode:'thread',x,y,tx,ty,r:heavy?19:7,heavy,color,start:performance.now(),life:ms})
 }
 draw(t){
  requestAnimationFrame(this.draw)
  if(t-this.last>40){this.last=t;this.ambience(t)}
  if(!this.pool.length&&this.clean)return
  const g=this.ctx
  g.clearRect(0,0,1600,900)
  this.clean=!this.pool.length
  if(this.reduced){this.pool=[];return}
  g.save()
  for(const p of this.pool){
   let u=(t-p.start)/p.life
   if(u<0||u>=1)continue
   const q=1-Math.pow(1-u,3)
   g.save()
   g.globalAlpha=Math.min(1,2*(1-u));g.fillStyle=g.strokeStyle=p.color
   if(p.mode==='thread'){
    const point=w=>[p.x+(p.tx-p.x)*w,p.y+(p.ty-p.y)*w-Math.sin(Math.PI*w)*(p.heavy?98:74)]
    const end=u*u*.53+u*.47
    g.lineCap='round'
    for(let i=1;i<17;i++){
     const [ax,ay]=point(Math.max(0,end-.018*(17-i))),[bx,by]=point(Math.max(0,end-.018*(16-i)))
     g.lineWidth=p.r*i/11;g.globalAlpha=i/19
     g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke()
    }
    const [bx,by]=point(end)
    g.shadowColor=p.color;g.shadowBlur=p.r*2
    g.fillStyle='#fff6be';g.globalAlpha=1;g.beginPath();g.arc(bx,by,p.r*.94,0,Math.PI*2);g.fill()
    star(g,bx,by,p.r*2)
   }else if(p.mode==='ring'){
    g.globalAlpha=(1-u)*.83;g.lineWidth=4*(1-u)+.4;g.beginPath()
    g.arc(p.x,p.y,p.r*q,0,Math.PI*2);g.stroke()
   }else{
    g.translate(p.x+p.dx*q,p.y+p.dy*q+u*u*65);g.rotate(p.a+u*4.3)
    if(p.mode==='star')star(g,0,0,p.r*1.8)
    else g.fillRect(-p.r,-1.2,2*p.r,3.4)
   }
   g.restore()
  }
  g.restore()
  this.pool=this.pool.filter(p=>t<p.start+p.life)
 }
}
function star(g,x,y,r){
 g.beginPath();g.moveTo(x-r,y)
 g.quadraticCurveTo(x,y,x,y-r*1.46)
 g.quadraticCurveTo(x,y,x+r,y)
 g.quadraticCurveTo(x,y,x,y+r*1.46)
 g.quadraticCurveTo(x,y,x-r,y);g.fill()
}
