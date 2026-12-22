// Obtain page-turn snapshots at known physical pull distances via real pointer input.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {open}=require('./play.cjs'),R=require('../src/rules'),D=require('../src/tales')
const quiet=process.argv.includes('--brief')
async function main(){
 const b=await chromium.launch()
 try{
  for(const soft of [false,true]){
   const g=await open(b,1600,900),{act,field,wait,unlock,state,p,shot}=g
   if(soft){
    await p.addInitScript(()=>{
     const normal=HTMLCanvasElement.prototype.getContext
     HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind.startsWith('webgl'))return null;return normal.call(this,kind,...args)}
    })
    await p.reload();await g.ready()
   }
   const m=p.mouse
   const ready=async()=>{await unlock();await wait(220)}
   try{
    await act('book:0');await ready()
    const before=await state()
    const grab=async(dir)=>{
     const el=field(dir>0?'.curl-go':'.curl-back')
     const box=await el.boundingBox()
     await m.move(box.x+box.width/2,box.y+box.height/2)
     await m.down()
    }
    const point=async(f,dir=1)=>{
     await m.move(dir===1?1174-1108*f:76+1108*f,606-f*120,{steps:3})
     await wait(88)
    }
    await grab(1);await point(.16)
    assert.ok(await field('.moving-leaf').isVisible())
    await m.up();await ready()
    assert.deepEqual(await state(),before,'short drags must unwind')
    await grab(1);await point(.355)
    await p.keyboard.press('Escape');await m.up();await ready()
    assert.deepEqual(await state(),before)
    await grab(1)
    for(const percent of (quiet||soft?[43]:[7,19,29,38,44,50,57,69,82,95])){
     await point(percent/100)
     assert.equal(await field('#stickers').evaluate(el=>getComputedStyle(el).visibility),'hidden')
     assert.deepEqual(await state(),before)
     if(!quiet)await shot('curl-'+(soft?'software-':'')+percent)
    }
    const type=await field('.moving-leaf').evaluate(el=>el.getContext('2d')?'canvas':'webgl')
    if(soft)assert.equal(type,'canvas')
    await m.up();await ready()
    assert.equal((await state()).page,1)
    await grab(-1);await point(.4,-1)
    if(!quiet&&!soft)await shot('curl-back')
    await m.up();await ready()
    assert.deepEqual(await state(),before)
    await act('prefs');await act('toggle:reduce');await act('close')
    await act('next');await ready()
    assert.equal((await state()).page,1)
    assert.equal(await field('.moving-leaf').count(),0)
    assert.deepEqual(g.errors,[])
    console.log('PASS',type,'page corners, release, cancel, persistence and reduced motion')
   }finally{await g.ctx.close()}
  }
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,680));process.exitCode=1})
