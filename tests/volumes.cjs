// 用隔离的浏览器数据验证真打的一战、旧存档结局、失败归档、跨局回看和无数据库回退。
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const {open}=require('./play.cjs'),R=require('../src/rules'),D=require('../src/tales')
const fixture=require('./final-round.json')
const key='shiyi.album.1:'
async function verify(){
 const b=await chromium.launch({headless:true})
 try{
  const g=await open(b,1600,900),{p,wait,act,field,state,ready,unlock,store,fight,buy}=g
  const snap=async name=>{
   await wait(395)
   if(process.argv.includes('--stills'))await p.screenshot({path:path.join(__dirname,'../dist/stills/'+name+'.jpg'),type:'jpeg',quality:96})
  }
  const room=async selector=>{
   const r=await field(selector).evaluate(e=>{
    const stage=document.querySelector('#stage').getBoundingClientRect(),box=e.getBoundingClientRect()
    const base=box.bottom
    const below=[...e.querySelectorAll('button:not(.round),.imprint,.foot')].filter(q=>q.getBoundingClientRect().bottom>base+2).map(q=>q.innerText)
    return {outside:box.top<stage.top||base>stage.bottom||box.left<stage.left||box.right>stage.right,below}
   })
   assert.deepEqual(r,{outside:false,below:[]},selector+' '+JSON.stringify(r))
  }
  await snap('05-书灵入卷')
  await act('book:0');await unlock();await wait(170);await snap('06-开篇寻归')
  await buy('shop',5,626,478);await buy('shop',3,692,437)
  const early=await fight();assert.equal(early.result.damage,48)
  await snap('07-花果山的拓印');await room('.outcome')
  assert.match(await field('.outcome .imprint').innerText(),/花果山上，悟空和小猴.*11 团火/)
  await act('pass');await unlock();await store(false);await act('archive')
  await snap('08-回看战斗');await room('.leafbook')
  assert.match(await field('.leafbook .imprint').innerText(),/花果山上，悟空和小猴.*11 团火/)
  await act('close')
  const seed=async data=>{
   await p.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key+'save',data])
   await p.reload();await ready();await act('continue');await unlock()
  }
  // 旧战斗快照在新版中可以和新生成的拓印连续翻动。
  const demo={...fixture,leaves:early.leaves}
  await seed(demo);const end=await fight();assert.equal(end.phase,'victory')
  await snap('09-归字归位');await room('.outcome')
  await act('boundNow');await wait(478)
  assert.match(await field('.imprint').innerText(),/花果山上/)
  await act('leafnext');await unlock();await wait(420)
  assert.match(await field('.imprint').innerText(),/炼丹炉/)
  await act('close');assert.ok(await field('.outcome').isVisible())
  // 走到失败也应归档。后两本强制触发不允许用 IndexedDB 的离线环境。
  for(let i=0;i<2;i++){
   if(i===1)await p.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}))
   const r=R.start(i+1,1006+i)
   r.life=1
   if(i===0){r.board.push({...R.nextCard(r,'bridge'),x:.52,y:.69})}
   await seed(r);const fail=await fight()
   assert.equal(fail.phase,'lost');await room('.outcome')
   if(i===0)await snap('10-灯尽留册')
  }
  await act('endhome');await wait(615);await act('collection');await act('volumes')
  await field('.bound-book').waitFor();assert.equal(await p.locator('.bound-book').count(),1)
  assert.match(await field('.bound-book').innerText(),/山海经/)
  // 在能读数据库的页面中，两个来源按通关时刻合并，不漏掉旧册。
  const next=await g.ctx.newPage();next.setDefaultTimeout(6700)
  next.on('pageerror',e=>g.errors.push(e.message))
  await next.goto(p.url());await next.waitForSelector('#loader[hidden]',{state:'attached'})
  const go=async n=>next.locator('[data-do="'+n+'"]').first().click()
  await go('collection');await go('volumes')
  await next.locator('.bound-book').first().waitFor();await wait(530)
  assert.equal(await next.locator('.bound-book canvas').count(),3)
  if(process.argv.includes('--stills'))await next.screenshot({path:path.join(__dirname,'../dist/stills/11-我的画册.jpg'),type:'jpeg',quality:96})
  const display=await next.locator('.bound-book').allTextContents()
  assert.match(display[0],/山海经/);assert.match(display[1],/白蛇传/);assert.match(display[2],/西游记.*通关/)
  await go('bound:2');assert.match(await next.locator('.imprint').innerText(),/花果山上/)
  await go('close');await go('bound:1');assert.match(await next.locator('.imprint').innerText(),/断桥边/)
  await go('close');await go('close');assert.ok(await next.locator('.sheet.record').isVisible())
  await next.reload();await next.waitForSelector('#loader[hidden]',{state:'attached'})
  await go('collection');await go('volumes');await next.locator('.bound-book').first().waitFor()
  assert.equal(await next.locator('.bound-book').count(),3,'归档不重复')
  assert.deepEqual(g.errors,[])
  console.log('PASS 真实花果山连击、按战斗题记、翻页、旧档、通关和灯尽分别留册、重开、无数据库回退及合并')
 }finally{await b.close()}
}
verify().catch(e=>{console.error(e.stack.slice(0,1080));process.exitCode=1})
