window.stroke=(sel,key,x,y)=>{
 const scale=innerWidth/1600
 const el=get(sel)
 const e=new PointerEvent('pointer'+key,{bubbles:true,cancelable:true,isPrimary:true,pointerId:8,clientX:x*scale,clientY:y*scale,button:0,pointerType:'mouse',buttons:key==='up'?0:1})
 el.dispatchEvent(e)
}
click('[data-do="shop"]')
await delay(924);unfreeze();await delay(60)
stroke('#shop-stock .card:nth-child(2)','down',418,280)
stroke('#stage','move',695,269)
await delay(261);unfreeze()
check(get('#drag .ghost')&&!get('#damage')&&get('#forecastTitle').textContent==='贴后伤害'&&get('#forecast').textContent==='36','native hold')
return [get('#drag').innerText]
// NEXT
stroke('#stage','up',695,269)
await delay(300);unfreeze()
check(runNow().board.length===3&&runNow().gold===5&&get('#forecastTitle').textContent==='预计伤害'&&get('#forecast').textContent==='36','native drop')
stroke('.curl-go','down',1168,657)
stroke('#stage','move',890,570)
stroke('#stage','move',667,488)
await delay(470)
check(get('.moving-leaf')&&runNow().page===0,'native half turn')
return [get('.moving-leaf').width,get('.moving-leaf').getContext('2d')?'canvas':'WebGL',get('#stage').className]
// NEXT
stroke('#stage','up',667,488)
await delay(1426);unfreeze()
check(runNow().page===1&&!get('.moving-leaf'),'native completed turn')
stroke('.curl-back','down',100,657)
stroke('#stage','move',580,511)
await delay(240)
check(get('.moving-leaf')&&runNow().page===1,'native reverse')
return [get('.moving-leaf').width,get('#stage').className]
// NEXT
stroke('#stage','up',580,511)
await delay(1433);unfreeze()
window.before=JSON.stringify(runNow())
stroke('[data-piece="4"]','down',695,269)
stroke('#stage','move',132,792)
await delay(100);unfreeze()
check(get('#drag .ghost')&&get('#drag').innerText.includes('出售'),'native sell offer')
const surface=getComputedStyle(get('.sell-target'))
check(surface.backgroundImage==='none'&&surface.backgroundColor==='rgba(0, 0, 0, 0)','sale area stays transparent')
check(get('#dock.catching')&&get('#drag .sale-tag')&&!get('#market.selling'),'single sell label')
return [get('#drag').innerText,runNow().gold]
// NEXT
stroke('#stage','up',132,792)
await delay(224);unfreeze()
check(runNow().board.length===2&&runNow().gold===6&&!get('.ask'),'sale without ask')
click('[data-do="undo"]')
await delay(324);unfreeze()
check(JSON.stringify(runNow())===before,'undo restores')
return ['PASS native hold, bend, reverse, sell, undo',get('#money').innerText]
// NEXT
click('[data-do="shop"]')
await delay(912);unfreeze();await delay(60)
check(get('#shop-stock [data-card="5"] .pname').innerText==='花果山','scenery in native rack')
stroke('#shop-stock [data-card="5"]','down',686,379)
stroke('#stage','move',350,348)
await delay(264);unfreeze()
const preview=get('.scene-surface')
check(preview&&!preview.hidden&&runNow().gold===5,'native scene trial')
check(preview.getContext('2d').getImageData(364,339,1,1).data[3]<30,'foreground stays clear')
return [preview.width,preview.height,get('.dragmsg').innerText]
// NEXT
stroke('#stage','up',350,348)
await delay(699);unfreeze()
const placed=runNow()
check(placed.board.at(-1).id==='orchard'&&placed.gold===1,'purchase of wide stamp')
check(!get('.scene-surface')&&!get('#damage'),'native clean drop')
check(get('#stickers').firstElementChild.dataset.type==='10','under existing prints')
check(get('[data-piece="5"]').offsetWidth>510,'native landscape width')
return [get('#inked').width,placed.board.length,placed.gold]
// NEXT
stroke('[data-piece="5"]','down',372,430)
stroke('#stage','up',372,430)
await delay(296);unfreeze()
check(get('.card-notes h2').innerText==='悟空','hero through scene target')
click('[data-do="close"]')
await delay(376);unfreeze()
stroke('[data-piece="5"]','down',509,368)
stroke('#stage','up',509,368)
await delay(405);unfreeze()
check(get('.card-notes h2').innerText==='花果山','exposed scene detail')
return ['PASS native scene',get('.card-notes h2').innerText]
