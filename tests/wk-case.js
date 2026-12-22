window.delay = ms=>new Promise(resolve=>setTimeout(resolve,ms))
// An alpha-zero test window is occluded in AppKit. Advance finite WAAPI transitions
// manually if WebKit has suspended the rendering clock in the background.
window.unfreeze = () => {
 if (!document.hidden) return
 for(const a of document.getAnimations())if(isFinite(a.effect.getTiming().iterations))try{a.finish()}catch{}
}
window.check = (ok,stage)=>{if(!ok)throw Error('WK validation failed: '+stage)}
window.get = s=>document.querySelector(s)
window.click = s=>get(s).click()
window.runNow = ()=>JSON.parse(localStorage.getItem('shiyi.album.1:save'))
await delay(1480);unfreeze();await delay(90)
check(get('#loader').hidden&&document.querySelectorAll('.vol').length===3,'library')
return [get('#loader').innerText,get('#loader').hidden,document.querySelectorAll('.vol').length,innerWidth,innerHeight]
// NEXT
click('[data-do="book:0"]')
await delay(1330);unfreeze();await delay(970)
check(get('#forecast')?.textContent==='24'&&!get('#damage')&&runNow()?.hp===36&&get('#market').hidden,'opening')
return [get('#hp').textContent,get('#money').innerText,get('#stage').className,document.visibilityState]
// NEXT
click('[data-do="shop"]')
await delay(928);unfreeze();await delay(60)
check(get('#shop-stock .card:enabled')&&!get('.card-back')&&!get('#market.in-motion'),'flip settled')
check(!get('#market').hidden&&get('#money').innerText==='8','shop')
return [get('.market-top').innerText]
// NEXT
click('.store-row .card:nth-child(2)')
await delay(461);unfreeze()
check(get('.cardinfo')?.innerText.includes('炼丹炉')&&runNow().gold===8,'details')
return [get('.cardinfo h2').innerText]
// NEXT
click('[data-do="buyhand"]')
click('[data-do="shop"]')
await delay(512);unfreeze()
check(runNow().bag.length===1&&runNow().gold===5,'hand')
return [get('#hand .pname').innerText]
// NEXT
click('#hand .card')
click('[data-do="carry"]')
const scale=innerWidth/1600
for(const type of ['pointerdown','pointerup'])get('#stickers').dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:1,bubbles:true,clientX:550*scale,clientY:330*scale,button:0}))
await delay(380);unfreeze();await delay(140)
check(get('#forecast')?.textContent==='36'&&!get('#damage')&&runNow().board.length===3&&runNow().gold===5,'place kiln')
return [get('#inked').width,runNow()?.board.length]
// NEXT
click('[data-do="next"]')
await delay(1720)
check(runNow().page===1&&get('#forecast')?.textContent==='32'&&!get('#damage'),'turn')
return [runNow().page,get('.pageTag b').innerText]
// NEXT
click('[data-do="prev"]')
await delay(1750)
check(runNow().page===0,'return')
click('#attack')
await delay(1830)
return [document.body.className,get('#currentStep')?.innerText]
// NEXT
for(let i=0;i<18&&!get('.sheet h2');i++){await delay(780);unfreeze()}
unfreeze();await delay(250)
check(runNow().phase==='reward'&&runNow().result.damage===36&&get('.giftRow .card'),'first battle')
return [get('.sheet h2')?.innerText,runNow()?.phase,runNow()?.result?.damage]
// NEXT
click('.giftRow .card')
await delay(1400);unfreeze();await delay(1200)
check(runNow().ch===1&&runNow().page===2&&runNow().bag.length===1,'advance')
return [runNow()?.ch,runNow()?.page,get('.pageTag')?.textContent]
// NEXT
check(!get('#market').hidden&&get('#hand .card'),'automatic shop')
get('#market').click()
await delay(536);unfreeze()
click('[data-do=archive]')
await delay(511);unfreeze()
check(get('.leafbook canvas')&&get('.leafbook').innerText.includes('36'),'archive')
return [get('.leafbook .relicCaption').innerText]
