const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {open}=require('./play.cjs'),R=require('../src/rules'),edl=require('../src/credits/录音剪辑表.json')
const starting=require('./rainbow-start.cjs')
const out=process.argv.includes('--stills')?path.resolve(__dirname,'../dist/stills'):process.env.TESTDIR
async function run(){
 const b=await chromium.launch({args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
 try{
  const g=await open(b,1600,900),{p,field,act,ready,wait,store,state,unlock}=g
  const shot=async name=>{
   if(out)await p.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:95})
  }
  const frame=async sel=>{
   const info=await field(sel).evaluate(el=>{
    const r=el.getBoundingClientRect()
    return [r.top,r.left,r.right,r.bottom,el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]
   })
   assert.ok(info[0]>=0&&info[1]>=0&&info[2]<=1601&&info[3]<=901&&info[4]<=1&&info[5]<=1,sel+' '+info)
  }
  await p.evaluate(r=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(r)),starting())
  await p.addInitScript(()=>{
   window.moments=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(when,...args){
    if(this.buffer&&!this.loop)moments.push({seconds:this.buffer.duration,when,now:this.context.currentTime})
    return start.apply(this,[when,...args])
   }
  })
  await p.reload();await ready()
  await act('prefs');await act('audioCredit');await wait(402);await frame('.audioSheet');await shot('31-录音与配乐')
  await act('soundList');await wait(360);await frame('.thankSounds')
  const notes=await field('.source-notes').innerText()
  assert.match(notes,/Guqin-4/);assert.match(notes,/Ignitor/);assert.match(notes,/creativecommons.org/)
  await act('audioCredit');await act('close');await act('close')
  await act('continue');await unlock();await wait(300)
  await act('help');await wait(345);await frame('.help')
  assert.doesNotMatch(await field('.help').innerText(),/倍率/);await act('close')
  await store();await wait(110)
  const rainbow=field('#shop-stock [data-card="15"] .summary')
  assert.match(await rainbow.textContent(),/这一战既生火又落雷，整页多打 65% 伤害/)
  assert.doesNotMatch(await field('#shop-stock').textContent(),/倍率|乘以|×1\./)
  const mark=()=>p.evaluate(()=>moments.length)
  const heard=async(k,from)=>assert.ok(await p.evaluate(([dur,from])=>moments.slice(from).some(m=>Math.abs(dur-m.seconds)<0.00005),[edl[k].duration,from]),'缺少 '+k)
  let begin=await mark()
  await g.drop('#shop-stock [data-card="13"]',801,809)
  await wait(436);await heard('hand0',begin);assert.equal((await state()).gold,5)
  assert.equal(await p.evaluate(([a,k])=>moments.slice(a).filter(m=>Math.abs(m.seconds-k)<.00005).length,[begin,edl.cash.duration]),0)
  await store(false);await g.buy('bag',13,826,247);await wait(274)
  await g.buy('shop',15,632,371);await wait(332)
  await g.flip(0);await wait(388)
  const current=await state(),s=R.score(current)
  assert.deepEqual([current.gold,s.hits,s.fire,s.bolts,s.base,s.damage],[0,8,8,2,94,155])
  assert.equal(await p.locator('#damage,#bolts,#mult').count(),0)
  assert.equal(await field('#forecast').innerText(),'155')
  assert.equal(await field('#forecastTitle').innerText(),'预计伤害')
  await p.mouse.move(1260,847);await shot('25-纸上七张')
  begin=await mark()
  await act('fight');await p.mouse.move(1253,856)
  for(const [target,name] of [['火符','26-火符'],['雷符','27-落雷'],['彩虹','28-火和雷触发彩虹']]){
   await p.waitForFunction(title=>document.querySelector('#currentStep strong')?.textContent===title,target,{timeout:17000})
   await wait(target==='彩虹'?235:157)
   if(target==='彩虹'){
    assert.equal(await p.locator('#forecast').count(),0)
    assert.equal(await field('#compare').innerText(),'94 → 155')
    assert.ok((await field('#echoes').innerText()).includes('+61'))
    assert.equal(await field('#bolts').innerText(),'2')
    assert.equal(await field('#fire').innerText(),'8')
    assert.ok((await field('#battleText').innerText()).includes('火和雷触发彩虹'))
    assert.doesNotMatch(await field('#battleText').innerText(),/彩虹 · 火和雷触发彩虹/)
   }
   await shot(name)
  }
  await field('.outcome').waitFor({timeout:18000});await wait(1120);await frame('.outcome');await shot('29-彩虹题记')
  const res=await state();assert.equal(res.result.damage,155)
  assert.match(await field('.outcome .imprint').innerText(),/8 团火和 2 道雷触发了彩虹/)
  for(const k of ['hero','spirit','bird','flame','thunder','kiln','accord','win'])await heard(k,begin)
  await act('recap');await wait(391)
  assert.doesNotMatch(await field('.math').innerText(),/倍率/)
  assert.match(await field('.mathrow.mult').innerText(),/火和雷触发彩虹.*\+65%/s)
  assert.match(await field('.mathrow.mult').innerText(),/\+61/)
  await frame('.math');await frame('.mathbody');await shot('30-伤害明细')
  await act('close');await act('pass');await unlock();await store(false);await act('archive')
  await wait(451)
  assert.match(await field('.leafbook .imprint').innerText(),/触发了彩虹/)
  assert.deepEqual(g.errors,[])
  console.log('PASS 真购雷符和彩虹、收牌、七张贴纸各自发声、正文与实战题记、8 击 8 火 2 雷、94 + 61 = 155、战报、归档和署名')
 }finally{await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,985));process.exitCode=1})
