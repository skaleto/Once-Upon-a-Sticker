// 纸绘印样。人物、纸边和小小的纸签合成同一张贴纸，拖放和结算不换图。
const Atelier=(()=>{
'use strict'
const grades=[
 {name:'良品',tone:'蓝',rim:'#9bb6c9',ink:'#3b596f',deep:'#344f68',mid:'#56728c',thin:'#cadbe3',light:'#e0ebef',shine:'#fafbf7'},
 {name:'珍品',tone:'紫',rim:'#bda6c8',ink:'#70557f',deep:'#624d76',mid:'#81678f',thin:'#d9c7e1',light:'#ebe2ef',shine:'#fff6f3'},
 {name:'绝品',tone:'金',rim:'#d7aa60',ink:'#89612b',deep:'#775129',mid:'#986731',thin:'#eacb8c',light:'#f3e5cb',shine:'#fff8da'}
]
const frames=['云头','梅花','菱角','符尾','莲瓣','画卷','八芒','双叶','琴桥','雨滴','峰峦']
const scene={sun:0,bai:8,deer:5,xu:7,fan:0,red:3,nezha:1,erlang:2,thunder:5,monkey:7,crane:8,bird:8,birdfire:3,fox:1,dog:5,cat:6,fish:8,rod:0,bell:1,palm:2,lotus:1,ripple:8,fire:3,bolt:5,knot:6,feather:2,kiln:3,gourd:4,abacus:4,mask:6,umbrella:1,lamp:6,hill:3,peak:2,boat:8,moon:5,star:5,sea:8,theatre:6,scroll:4,mirror:2,silk:1,twin:1,brush:5,seal:0,ox:3,qing:8,kuafu:2,heron:4,peach:1,bamboo:7,reishi:3,osmanthus:4,pine:7,warDrum:6,pipe:7,pipa:1,xun:5,chimes:4,rain:8,meteor:5,gale:0,snow:2,rainbow:7,quill:6,orchard:1,bridge:8,kunlun:0,palace:7,fair:6,sunrise:3}
// Painted scenery seen through the narrow portrait crop. The title stays in the shaded margin.
const vista={sun:10,bai:3,deer:12,xu:2,fan:6,red:6,nezha:13,erlang:4,thunder:14,
 monkey:7,crane:0,bird:12,birdfire:11,fox:12,dog:4,cat:15,fish:1,
 rod:13,bell:4,palm:7,lotus:1,ripple:17,fire:6,bolt:14,knot:3,feather:10,drum:11,
 kiln:8,gourd:2,abacus:9,mask:16,umbrella:12,lamp:15,
 hill:6,peak:7,boat:17,moon:4,star:11,sea:8,theatre:15,scroll:10,mirror:3,silk:0,twin:1,brush:13,seal:5,ox:6,qing:3,kuafu:7,heron:0,peach:1,bamboo:12,reishi:6,osmanthus:9,pine:7,warDrum:15,pipe:17,pipa:3,xun:4,chimes:8,rain:14,meteor:11,gale:10,snow:5,rainbow:12,quill:9,orchard:1,bridge:17,kunlun:7,palace:12,fair:15,sunrise:6}
const focus=[.289,.012,.09,.08,.41,.073,.81,.92,.06,.049,.946,.72,.987,.011,.759,.928,0,0]
const faceArt=c=>['vista'+vista[c.id],'stock'+[1,4,5][c.rare]]
const grade=c=>grades[c.rare]
const stars=tier=>'✦'.repeat(tier+1)
function vars(c){
 const g=grade(c),view=vista[c.id]
 return ['rim','ink','deep','mid','thin','light','shine'].map(key=>'--q-'+key+':'+g[key]).join(';')+';--scene:var(--land-'+(scene[c.id]??4)+');--focus:'+Math.round(focus[view]*100)+'%;'
}
function make(w,h=w){
 const f=document.createElement('canvas');f.width=w;f.height=h;return f
}
function border(c,mask,r,col,n=36){
 const ring=make(mask.width,mask.height),b=ring.getContext('2d')
 b.drawImage(mask,0,0)
 for(let j=0;j<n;j++){
  const a=j*Math.PI*2/n
  b.drawImage(mask,Math.cos(a)*r,Math.sin(a)*r)
 }
 b.globalCompositeOperation='source-in';b.fillStyle=col;b.fillRect(0,0,ring.width,ring.height)
 c.drawImage(ring,0,0)
}
// Only the tiny end of the die cut changes between families.
// The crop follows the printed figure all the way round, with no backing shield.
const signs=[
 'M-31 9 C-45 -1 -34 -16 -20 -12 Q-1 -32 17 -14 C34 -16 43 0 29 9 Q17 16 -5 13 T-31 9Z',
 'M-30 2 C-48 -10 -26 -29 -13 -16 C-15 -31 16 -30 14 -15 C34 -29 47 -5 31 2 C41 19 18 24 11 14 Q-2 28 -15 13 C-23 21 -41 13 -30 2Z',
 'M-39 0 L-23 -13 L0 -22 L23 -13 L39 0 L21 12 L0 19 L-21 12Z',
 'M-31 -16 Q-1 -13 31 -17 L31 16 L3 9 L-31 17Z',
 'M0 20 Q-33 13 -39 -12 Q-22 -14 -18 -9 L0 -23 L17 -10 Q32 -16 40 -11 Q34 11 0 20Z',
 'M-35 -17 L-26 -17 L-26 -13 L26 -13 L26 -17 L35 -17 L35 16 L26 16 L26 13 L-26 13 L-26 16 L-35 16 Z',
 'M-35 -5 L-25 -7 L-25 -18 L-11 -13 L0 -21 L11 -13 L26 -17 L26 -7 L37 0 L26 7 L26 17 L11 13 L0 21 L-11 13 L-25 18 L-25 7 L-37 0Z',
 'M-37 -14 Q-12 -19 0 -12 Q15 -21 37 -14 Q32 13 3 18 Q-32 18 -37 -14Z',
 'M-36 -16 L-26 -11 Q0 -16 26 -11 L36 -16 L30 17 L19 13 Q0 17 -19 13 L-30 17Z',
 'M0 -20 Q16 -16 31 -14 Q43 -3 29 10 Q16 12 0 21 Q-16 12 -29 10 Q-43 -3 -31 -14 Q-10 -16 0 -20Z',
 'M-40 0 L-27 -14 L-16 -9 L0 -23 L18 -9 L31 -16 L41 1 L30 13 Q0 24 -30 13Z'
]
// A panoramic piece is a wide die cut. The coloured edge and seal are the
// same physical thickness as those of the smaller actors.
function panorama(card,subject){
 const W=1032,H=560,stock=make(W,H),c=stock.getContext('2d')
 const face=make(W,H),f=face.getContext('2d'),g=grade(card)
 const scale=Math.min(998/subject.width,477/subject.height)
 const w=subject.width*scale,h=subject.height*scale
 const left=(W-w)/2,top=(H-h)/2-12
 f.imageSmoothingQuality='high'
 f.drawImage(subject,left,top,w,h)
 const a=f.getImageData(0,0,W,H).data
 let y=H-1
 while(y>10&&a[(y*W+W/2)*4+3]<110)y--
 const tag=new Path2D(signs[10])
 f.save();f.translate(W/2,y+4);f.scale(1.4,1.36);f.fillStyle=g.mid;f.fill(tag);f.restore()
 border(c,face,14,'#594b383e',56)
 border(c,face,13,'#fff8e8',52)
 border(c,face,7,g.rim,38)
 border(c,face,3,'#fffaf0',22)
 c.drawImage(face,0,0)
 c.translate(W/2,y+4);c.scale(1.4,1.36);c.lineWidth=5;c.lineJoin='round'
 c.strokeStyle='#fff8e3';c.stroke(tag);c.fillStyle=g.mid;c.fill(tag)
 c.fillStyle='#fff8dd'
 for(let i=0;i<=card.rare;i++){
  c.save();c.translate(15.4*(i-card.rare/2),0)
  c.fill(new Path2D('M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9Z'));c.restore()
 }
 return stock
}
function print(card,subject,density=2){
 if(card.type===10)return panorama(card,subject)
 const size=256*density,g=grade(card),output=make(size),c=output.getContext('2d')
 const face=make(size),f=face.getContext('2d')
 const scale=Math.min(219/subject.width,208/subject.height)
 const width=subject.width*scale,height=subject.height*scale
 f.scale(density,density)
 f.imageSmoothingQuality='high'
 f.drawImage(subject,128-width/2,119-height/2,width,height)
 const mask=make(size),b=mask.getContext('2d'),m=f.getImageData(0,0,size,size)
 let baseY=0,baseX=128,weight=-1e5
 for(let i=3;i<m.data.length;i+=4){
  if(m.data[i]<96){m.data[i]=0;continue}
  m.data[i]=255
  const x=(i>>2)%size/density,y=Math.floor((i>>2)/size)/density
  const rank=y-.023*(x-128)**2
  if(rank>weight){baseY=y;baseX=x;weight=rank}
 }
 const x=Math.max(83,Math.min(173,baseX)),y=Math.min(222,baseY+2)
 const tag=new Path2D(signs[card.type])
 b.putImageData(m,0,0)
 b.save();b.scale(density,density);b.translate(x,y);b.scale(.68+card.rare*.1,.74);b.fill(tag);b.restore()
 border(c,mask,12*density,'#78644a39',54)
 border(c,mask,11*density,'#fffaf0',52)
 border(c,mask,6*density,g.rim,30)
 border(c,mask,2.6*density,'#fff7e6',22)
 c.drawImage(face,0,0)
 c.scale(density,density)
 c.translate(x,y);c.save()
 c.scale(.68+card.rare*.1,.74)
 c.lineWidth=5;c.lineJoin='round';c.strokeStyle='#fff9e9';c.stroke(tag)
 c.fillStyle=g.mid;c.fill(tag);c.restore()
 c.fillStyle='#fffbeb'
 for(let i=0;i<=card.rare;i++){
  c.save();c.translate((i-card.rare/2)*15,0)
  c.fill(new Path2D('M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9Z'));c.restore()
 }
 return output
}

// Trace only the top leaf. The inner fold, loose thread and cloth boards stay visible.
// Trace follows the uppermost page only. The fore-edge, cloth and lower leaves
// never travel with a lifted corner. The paper spine is at x=892.
const outline='M93 52 Q94 27 127 31 C292 39 398 39 504 27 C708 2 844 9 892 48 C943 5 1093 9 1255 24 C1390 37 1554 43 1674 38 Q1699 36 1697 62 Q1692 231 1696 370 T1696 810 Q1699 837 1678 839 C1527 843 1396 841 1268 835 C1082 826 968 820 892 845 C843 821 683 824 507 834 C357 841 228 840 116 836 Q88 837 91 811 C97 638 86 531 92 366 Q94 231 93 52Z'
function mask(ctx,w,h){
 ctx.save();ctx.scale(w/1784,h/887)
 ctx.fill(new Path2D(outline));ctx.restore()
}

function pageShape(w,h){
 const shape=new Path2D()
 shape.addPath(new Path2D(outline),new DOMMatrix().scale(w/1784,h/887))
 return shape
}
function turning(book){
 const output=make(book.width,book.height),ctx=output.getContext('2d')
 mask(ctx,output.width,output.height)
 ctx.globalCompositeOperation='source-in';ctx.drawImage(book,0,0)
 return output
}
function vellum(book,design,n){
 const w=1784,h=book.height
 const output=make(w,h),c=output.getContext('2d')
 const art=make(w,h),a=art.getContext('2d')
 c.drawImage(book,0,0)
 // The overprint and the light share one paper base; do not screen the fibres to white.
 if(!design)return stock(output,book,6)
 // Paint is held mainly at the edges. Leave the spine, inner thread and uneven curl unprinted.
 a.imageSmoothingQuality='high'
 // Split the landscape at the centre of the book. Each strip follows the
 // photographed arch of its page, without stretching the material beneath it.
 const curve=(u,t)=>Math.pow(Math.sin(Math.PI*u),1.55)*(t?11:18)-Math.pow(1-u,13)*(t?12:17)
 for(let x=82;x<w-82;x+=2){
   const u=Math.min(1,Math.abs(x+1-w/2)/800)
   const y=34-curve(u,0),bottom=840-curve(u,1)
   a.drawImage(design,(x-82)*design.width/(w-164),0,2*design.width/(w-164),design.height,x,y,2,bottom-y)
 }
 a.globalCompositeOperation='destination-in'
 const falloff=a.createRadialGradient(w*.5,h*.45,0,w*.5,h*.45,w*.5)
 const strength=[.032,.115,.11,.78,.10,.135][n]
 for(const [pos,value] of [[0,strength],[.36,strength+.015],[.66,strength*.5+.25],[.97,.96],[1,1]])
  falloff.addColorStop(pos,'rgba(0,0,0,'+value+')')
 a.fillStyle=falloff;a.fillRect(0,0,w,h)
 const cut=make(w,h),q=cut.getContext('2d')
 mask(q,w,h)
 q.save();q.lineJoin='round';q.lineCap='round';q.globalCompositeOperation='destination-out'
 const rim=new Path2D(outline)
 for(let size=125;size>=1;size-=2){
  q.lineWidth=size;q.strokeStyle='rgba(0,0,0,'+Math.min(1,.002+.7*Math.exp(-size/15)+.032*Math.exp(-size/54))+')';q.stroke(rim)
 }
 q.restore()
 const fold=q.createLinearGradient(0,0,w,0)
 for(const [p,alpha] of [[0,0],[.415,0],[.476,.23],[.494,.87],[.498,1],[.502,.92],[.515,.26],[.56,0],[1,0]])fold.addColorStop(p,'rgba(0,0,0,'+alpha+')')
 q.globalCompositeOperation='destination-out';q.fillStyle=fold;q.fillRect(0,0,w,h)
 a.drawImage(cut,0,0)
 c.globalCompositeOperation='multiply';c.globalAlpha=[.68,.59,.64,.62,.54,.60][n]
 c.drawImage(art,0,0)
 c.globalCompositeOperation='source-over';c.globalAlpha=[.09,.14,.13,.10,.26,.14][n]
 c.drawImage(art,0,0)
 return stock(output,book,n)
}
// Both stationary pages and the turning leaf sample this same illuminated spread.
function stock(canvas,book,n){
 const w=canvas.width,h=canvas.height,c=canvas.getContext('2d')
 c.globalAlpha=1
 c.globalCompositeOperation='multiply'
 // Autumn vellum, silk, gold flecks, brocade, snow, wisteria, blank index.
 c.fillStyle=['#fffdf8','#ebf8ff','#fff7e7','#ebeaff','#e7f2ff','#fff6ff','#fffefb'][n]
 c.fillRect(0,0,w,h)
 c.globalCompositeOperation='destination-in'
 c.drawImage(book,0,0)
 c.globalCompositeOperation='source-atop'
 // Window on the left, curved paper into the binding, a soft shadow on the fore edge.
 const day=c.createRadialGradient(.22*w,.2*h,0,.22*w,.2*h,.78*w)
 day.addColorStop(0,'#fff5dd16');day.addColorStop(.52,'#ffefd10a');day.addColorStop(1,'#fff3e100')
 c.fillStyle=day;c.fillRect(0,0,w,h)
 const falloff=c.createLinearGradient(.24*w,0,.62*w,h*1.58)
 falloff.addColorStop(0,'#322a3500');falloff.addColorStop(.52,'#362a3405');falloff.addColorStop(1,'#362d3b14')
 c.fillStyle=falloff;c.fillRect(0,0,w,h)
 const roll=c.createLinearGradient(0,0,w,0)
 for(const [x,a] of [[0,.05],[.049,.09],[.071,.01],[.14,0],[.29,.035],[.395,0],[.463,.012],[.491,.054],[.499,.165],[.501,.095],[.518,.019],[.55,0],[.64,.022],[.77,.043],[.93,0],[.96,.046],[1,.11]])
  roll.addColorStop(x,'rgba(57,41,36,'+a+')')
 c.fillStyle=roll;c.fillRect(0,0,w,h)
 c.globalCompositeOperation='source-over'
 return canvas
}
return {grades,grade,faceArt,frames,stars,vars,print,scene,vellum,turning,pageShape}
})()
