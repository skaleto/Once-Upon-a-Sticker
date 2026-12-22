// Exercise the artwork selector on a real board and through local storage. Both styles share one ruleset.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const {open}=require('./play.cjs'),D=require('../src/tales'),R=require('../src/rules')
const collect=process.argv.includes('--shots')
async function main(){
 const b=await chromium.launch({headless:true})
 try{
  const g=await open(b,1600,900),{p,act,wait,field,state,unlock}=g
  const shot=async(name)=>{
   if(!collect)return
   await p.mouse.move(434,85);await wait(526)
   await p.screenshot({type:'jpeg',quality:96,path:path.join(__dirname,'../dist/stills',name+'.jpg')})
  }
  const src=sel=>field(sel).getAttribute('src')
  const asset=(key,sel)=>p.evaluate(async o=>{
    const el=document.querySelector(o.sel)
    await el.decode()
    const png=await fetch(el.src).then(r=>r.blob())
    return await new Promise(resolve=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result===ART[o.key]);reader.readAsDataURL(png)
    })
  },{key,sel})
  const original=await p.evaluate(()=>localStorage.getItem('shiyi.album.1:save'))
  assert.equal(original,null)
  await act('prefs')
  await shot('16-画风选择')
  assert.equal(await field('[data-do="art:0"]').getAttribute('aria-pressed'),'true')
  await act('art:1');await wait(338);await act('close')
  await p.reload();await g.ready()
  assert.equal(await state(),null)
  await act('book:0');await unlock();await wait(493)
  const primary='#stickers .piece:first-child .print',second='#stickers .piece:last-child .print'
  const first=await state(),fire=await src(second)
  assert.ok(await asset('painted-a13',primary))
  assert.equal(R.score(first).damage,24)
  await shot('17-西游彩绘')
  const opening=await src(primary)
  await act('prefs');await wait(424);await act('art:0');await wait(399)
  await act('close');await wait(344)
  assert.notEqual(await src(primary),opening)
  assert.ok(await asset('a13',primary))
  assert.equal(await src(second),fire)
  assert.deepEqual(await state(),first)
  await g.buy('shop',first.shop[1].uid,488,466)
  const now=await state()
  await act('prefs');await wait(401);await act('art:1');await wait(416);await act('close')
  assert.deepEqual(await state(),now)
  assert.equal(await src(primary),opening)
  await act('home');await p.reload();await g.ready();await act('continue');await unlock()
  assert.equal(await field('#damage').count(),0)
  assert.equal(await field('#forecast').innerText(),'36')
  assert.equal(R.score(await state()).damage,36)
  assert.ok(await asset('painted-a13',primary))
  await act('help');await wait(403);await act('atlas');await wait(440)
  for(const group of [0,1,6]){
   await act('group:'+group)
   for(const c of D.list.filter(c=>c.type===group)){
    await act('look:'+c.id)
    const key=(c.art.startsWith('a')?'painted-':'')+c.art
    assert.ok(await asset(key,'#proof .print'),key)
   }
  }
  await act('close');await wait(380);await act('close')
  const finished=await g.fight()
  assert.equal(finished.result.damage,36)
  await shot('18-首战奖励')
  assert.deepEqual(g.errors,[])
  console.log('PASS artwork option persists, all 15 classic illustrations switch and other prints, layout, score and progress stay intact')
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,770));process.exitCode=1})
