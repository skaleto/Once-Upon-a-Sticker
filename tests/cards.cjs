// Generate a print proof from the actual 72 shop faces. The DOM is collected from the in-game gallery.
const {chromium}=require('playwright'),{open}=require('./play.cjs')
const path=require('node:path'),assert=require('node:assert/strict')
async function main(){
 const b=await chromium.launch({headless:true})
 try{
  const g=await open(b,1600,900),{p,act,wait}=g
  const painted=process.argv.includes('--painted')
  if(painted){await act('prefs');await wait(392);await act('art:1');await wait(405);await act('close');await wait(416)}
  await act('collection');await wait(381)
  await act('atlas');await wait(387)
  await act('studyMode')
  // Use an isolated browsing profile and the existing UI buttons. No position or unlock data are written.
  await p.evaluate(async()=>{
   const root=document.createElement('main')
   root.id='proof-cards'
   const t=document.createElement('header')
   t.innerHTML='<div><span class="stamp">贴纸</span><b>贴纸商店</b>七十二张卡面</div><small>图案下方依次为类别、同名上限和容量　∞ 表示同名不限张数</small>'
   root.append(t)
   for(let k=0;k<11;k++){
    document.querySelector('[data-do="group:'+k+'"]').click()
    for(const btn of document.querySelectorAll('.sample-grid .sample-btn')){
     btn.click()
     const card=document.querySelector('#proof .card').cloneNode(true)
     card.classList.remove('faint')
     const price=card.querySelector('.price')
     if(!price)throw Error('No price')
     root.append(card)
    }
   }
   const note=document.createElement('section')
   note.innerHTML='<img src="'+ART.swallow+'" alt=""><div>从前有张贴纸 · Once Upon a Sticker</div>'
   // All twelve rows are full in this edition.
   document.body.append(root)
   await Promise.all([...root.querySelectorAll('img')].map(im=>im.decode()))
  })
  await p.addStyleTag({content:`
  #stage,#tilt{display:none!important}
  body{background:var(--cloth);background-blend-mode:multiply}
  #proof-cards{display:grid;grid-template-columns:repeat(6,234px);grid-template-rows:90px repeat(12,397px);gap:23px 22px;position:absolute;left:0;top:0;padding:25px 42px 40px;width:1598px;transform-origin:top left;transform:scale(1.25)}
  #proof-cards header{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;color:#fff0d8;position:relative;isolation:isolate}
  #proof-cards header:before{content:'';position:absolute;inset:-25px -42px -19px;background:linear-gradient(110deg,#192a48ed,#213756d6 78%,#142a49ea);box-shadow:0 2px 0 #f7cf866b,0 4px 8px #16213547;z-index:-1}
  #proof-cards header>div{display:flex;gap:14px;align-items:center;font:23px var(--song);letter-spacing:2px}
  #proof-cards header b{font:57px var(--brush);letter-spacing:6px}
  #proof-cards header small{font:19px var(--song);letter-spacing:1px}
  #proof-cards header .stamp{padding:4px 4px 2px;font-size:17px}
  #proof-cards section{grid-column:5/7;display:flex;align-items:center;justify-content:center;margin-left:0;gap:8px;white-space:nowrap;font:26px var(--brush);letter-spacing:1.2px;color:var(--lit-ink)}
  #proof-cards section img{width:79px;transform:rotate(-6deg)}
  `})
  await p.setViewportSize({width:1998,height:6409})
  await p.evaluate(()=>document.fonts.ready)
  await wait(285)
  const check=await p.evaluate(async()=>{
   const all=[...document.querySelectorAll('#proof-cards .card')]
   const bad=[],dupes=new Set(),probe=document.createElement('canvas')
   const ctx=probe.getContext('2d',{willReadFrequently:true})
   for(const c of all){
    const pic=c.querySelector('.print'),family=c.querySelector('.family')
    const id=pic.alt,style=getComputedStyle(c),bounds=c.getBoundingClientRect()
    if(style.borderWidth!=='0px'||c.querySelector('.corner-foil'))bad.push([id,'framed'])
    if(dupes.has(id))bad.push([id,'duplicate'])
    dupes.add(id)
    const view=c.querySelector('.view').getBoundingClientRect()
    if(Math.abs(view.x-bounds.x)>.5||Math.abs(view.width-bounds.width)>.5)bad.push([id,'inset'])
    const text=['.pname','.summary','.price','.cost','.family','.rank-gems','.card-limit'].map(s=>c.querySelector(s))
    if(family.textContent.trim()||!family.querySelector('.suit')?.naturalWidth||!c.querySelector('.card-limit img')?.naturalWidth||!c.querySelector('.cost img')?.naturalWidth)bad.push([id,'icons'])
    if(text.some(el=>el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2))bad.push([id,'text',text.filter(el=>el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2).map(el=>el.className)])
    const boxes=text.map(t=>t.getBoundingClientRect())
    for(let i=0;i<boxes.length;i++){
     const a=boxes[i]
     if(a.top<bounds.top-.5||a.bottom>bounds.bottom+.5||a.left<bounds.left-.5||a.right>bounds.right+.5)bad.push([id,text[i].className,'outside'])
     for(let j=0;j<i;j++){
      const b=boxes[j]
      if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)bad.push([id,text[i].className,text[j].className])
     }
    }
    // Check actual die cut pixels rather than the transparent square around each image.
    const im=pic.getBoundingClientRect()
    probe.width=Math.ceil(im.width);probe.height=Math.ceil(im.height)
    ctx.drawImage(pic,0,0,probe.width,probe.height)
    const px=ctx.getImageData(0,0,probe.width,probe.height).data
    for(let i=0;i<boxes.length;i++){
     const rect=boxes[i]
     let count=0
     for(let y=Math.max(0,Math.ceil(rect.top-im.top));y<Math.min(probe.height,Math.floor(rect.bottom-im.top));y++)
      for(let x=Math.max(0,Math.ceil(rect.left-im.left));x<Math.min(probe.width,Math.floor(rect.right-im.left));x++)
       if(px[4*(x+y*probe.width)+3]>180)count++
     if(count>2)bad.push([id,text[i].className,'ink overlap',count])
    }
   }
   return {n:all.length,bad}
  })
  if(!painted&&process.argv.includes('--poster')){
   await require('./ink.cjs').measure(p,'72 full cards + print header')
   await wait(235)
   await p.screenshot({type:'jpeg',quality:97,path:path.join(__dirname,'../dist/stills/七十二张卡面.jpg')})
  }
  assert.equal(check.n,72)
  assert.deepEqual(check.bad,[])
  assert.deepEqual(g.errors,[])
  console.log('PASS all 72 borderless faces, full bleed, text and art separation.',painted?'彩绘':'纸绘 + poster')
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,980));process.exitCode=1})
