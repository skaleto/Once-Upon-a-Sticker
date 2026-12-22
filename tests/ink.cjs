// Contrast regression for the desktop paper stocks. This is a spot check, not a conformance audit.
// Sample behind each visible line with text paint hidden. At least 90% of the box should have
// a 4.5:1 ratio to the foreground for body type, or 3:1 for type of 24 CSS pixels or larger.
const {chromium}=require('playwright'),sharp=require('sharp')
const {open}=require('./play.cjs')
const assert=require('node:assert/strict')
const lum=rgb=>{
 const [r,g,b]=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)})
 return .2126*r+.7152*g+.0722*b
}
async function measure(p,title){
 const texts=await p.evaluate(()=>{
   const it=document.createTreeWalker(document.querySelector('#proof-cards')||document.querySelector('#dialog:not([hidden])')||document.querySelector('#market:not([hidden])')||document.querySelector('#stage'),NodeFilter.SHOW_TEXT)
   const list=[]
   let t
   while(t=it.nextNode()){
    const s=t.nodeValue.trim()
    if(!s)continue
    const el=t.parentElement
    if(el.closest('svg')||!el.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))continue
    const computed=getComputedStyle(el)
    if(computed.visibility!=='visible'||+(computed.opacity)<.7)continue
    const r=document.createRange()
    r.selectNodeContents(t)
    for(const box of r.getClientRects()){
     if(box.width<4||box.height<4||box.top<0||box.bottom>innerHeight+1)continue
     list.push([(el.closest('.card')?.querySelector('.print')?.alt||'')+' '+s.slice(0,12),computed.color,parseFloat(computed.fontSize),box.left,box.top,box.width,box.height])
    }
   }
   return list
 })
 const style=await p.addStyleTag({content:'*{-webkit-text-fill-color:transparent!important;text-shadow:none!important;transition:none!important}'})
 await p.waitForTimeout(68)
 const buf=await p.screenshot({type:'png'})
 await style.evaluate(el=>el.remove())
 const {data,info}=await sharp(buf).removeAlpha().raw().toBuffer({resolveWithObject:true})
 const out=[]
 for(const [name,color,size,x,y,w,h] of texts){
   const values=[]
   const ink=lum(color.match(/\d+/g).slice(0,3).map(Number))
   for(let j=Math.floor(y+h*.15);j<y+h*.85;j++)for(let i=Math.floor(x+2);i<x+w-1;i++){
    const k=(j*info.width+i)*3,body=lum([data[k],data[k+1],data[k+2]])
    values.push((.05+Math.max(body,ink))/(.05+Math.min(body,ink)))
   }
   values.sort((a,b)=>a-b)
   out.push({name,color,size,min:values[Math.floor(values.length*.10)],median:values[Math.floor(values.length*.5)]})
 }
 const low=out.filter(o=>o.min<(o.size>=24?3:4.5)).sort((a,b)=>a.min-b.min)
 assert.ok(out.length>=12,title+' lacks visible labels')
 assert.deepEqual(low,[],title+' needs a darker ink or a quieter backing')
 console.log('PASS',title,out.length,'text regions')
}
module.exports={measure}
if(require.main===module)(async()=>{
 const b=await chromium.launch({headless:true})
 try{
  {
  const {p,act,unlock,wait,ctx}=await open(b,1600,900)
  await wait(620);await measure(p,'library')
  await act('book:0');await unlock();await p.mouse.move(450,90);await wait(920)
  await measure(p,'opening')
  await act('shop');await wait(955);await measure(p,'shop')
  await act('shop');await wait(395)
  await act('prefs');await wait(556)
  await measure(p,'preferences')
  await ctx.close()
  }
  for(const i of [1,2]){
    const g=await open(b,1600,900),{p,act,wait,unlock}=g
    await act('book:'+i);await unlock();await p.mouse.move(450,90);await wait(810);await measure(p,'book'+i)
    await g.ctx.close()
  }
  const g=await open(b,1600,900),{p,act,wait,unlock}=g
  await act('collection');await wait(510);await measure(p,'log')
  await act('atlas');await wait(610);await measure(p,'guide')
  await act('studyMode');await wait(488);await measure(p,'gold')
  await p.evaluate(v=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(v)),require('./final-round.json'))
  await p.reload();await g.ready();await act('continue');await unlock();await p.mouse.move(440,93);await wait(2782)
  await measure(p,'boss')
  await act('paper');await wait(480);await measure(p,'papers')
  assert.deepEqual(g.errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,1129));process.exitCode=1})
