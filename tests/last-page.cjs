// Exercise the last fight and its post-fight print with a saved 0.3 run.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {open}=require('./play.cjs'),path=require('node:path')
const r=require('./final-round.json')
async function check(){
 const b=await chromium.launch({headless:true,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
 try{
  const g=await open(b,1600,900)
  const {p,act,unlock,wait,ready,state,field}=g
  const gallery=process.argv.includes('--stills')
  const jpg=async name=>{
   if(gallery)await p.screenshot({type:'jpeg',quality:96,path:path.join(__dirname,'../dist/stills/'+name+'.jpg')})
  }
  // The longest enemy name and five-digit health must fit on one line.
  for(const hard of [true,false]){
   const data={...r,hard,hp:require('../src/rules').maxhp({...r,hard})}
   await p.evaluate(save=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(save)),data)
   await p.reload();await ready()
   await act('continue');await unlock();await wait(400)
   const layout=await field('.enemyline header').evaluate(el=>{
    const [title,health]=[...el.children].map(n=>n.getBoundingClientRect())
    return {height:el.offsetHeight,gap:health.left-title.right,overflow:el.scrollWidth-el.clientWidth}
   })
   assert.ok(layout.height<59 && layout.gap>=10 && layout.overflow<2,JSON.stringify(layout))
   assert.equal(await field('#hp').innerText(),hard?'11,800':'4,800')
   if(hard)await jpg('12-挑战终战')
  }
  assert.equal(await field('#damage').count(),0)
  assert.equal(await field('#forecast').innerText(),'7,639')
  assert.equal(await p.locator('#stickers .piece').count(),11)
  await p.mouse.move(1341,716);await wait(185)
  await jpg('12-西游终战')
  await act('fight')
  await p.mouse.move(41,769)
  if(gallery){
   await field('.final-hit').waitFor({state:'attached',timeout:35000})
   await wait(315);await jpg('13-终战结算')
  }else await act('skip')
  await field('.outcome').waitFor({timeout:15000});await wait(650)
  await jpg('14-通关')
  const end=await state()
  assert.equal(end.phase,'victory');assert.equal(end.result.damage,7639)
  assert.equal(end.leaves.length,1)
  assert.deepEqual(end.leaves[0].board,r.board)
  await act('endhome');await wait(720);await act('collection');await wait(458)
  await act('view:0');await wait(425)
  await jpg('15-终战留影')
  assert.deepEqual(g.errors,[])
  console.log('PASS saved chapter 6, 11 prints, forecast and final damage both 7,639 and complete archived spread')
 }finally{await b.close()}
}
check().catch(e=>{console.error(e.stack.slice(0,610));process.exitCode=1})
