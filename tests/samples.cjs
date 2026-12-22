// Run the real mixer through a browser. Every audible source must come from a decoded audio file.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
 const browser=await chromium.launch()
 try{
  const p=await browser.newPage({viewport:{width:1600,height:900}})
  await p.addInitScript(()=>{
    const a=AudioContext.prototype,b=AudioBufferSourceNode.prototype,decoded=new WeakSet(),d=a.decodeAudioData,play=b.start,osc=a.createOscillator
    window.calls={played:[],synth:0}
    a.decodeAudioData=function(...args){const r=d.apply(this,args);r.then(v=>decoded.add(v));return r}
    b.start=function(...args){if(!decoded.has(this.buffer))window.calls.synth++
      else window.calls.played.push([this.buffer.duration,this.loop]);return play.apply(this,args)}
    a.createOscillator=function(...args){window.calls.synth++;return osc.apply(this,args)}
  })
  await p.goto(pathToFileURL(path.resolve(__dirname,'../dist/h5/index.html')).href)
  await p.waitForSelector('#loader[hidden]',{state:'attached'})
  await p.locator('[data-do="book:0"]').click()
  await p.waitForTimeout(2130)
  const counter=()=>p.evaluate(()=>window.calls)
  const init=await counter()
  assert.equal(init.synth,0,'Open must only play existing recordings')
  assert.ok(init.played.some(([dur,loop])=>dur>18&&loop),'A recorded music loop plays')
  const mark=init.played.length
  const m=p.mouse
  await m.move(372,405);await m.down();await m.move(479,353,{steps:5});await p.waitForTimeout(150);await m.up();await p.waitForTimeout(405)
  const sounds=(await counter()).played.slice(mark).filter(([,loop])=>!loop)
  assert.ok(sounds.length>=2&&new Set(sounds.map(a=>a[0])).size>=2,'Lift and contact are different recordings')
  await p.locator('[data-do=next]').click()
  await p.waitForTimeout(1320)
  await p.locator('#attack').click()
  await p.waitForSelector('.outcome',{timeout:14000})
  const finish=await counter()
  assert.equal(finish.synth,0,'No oscillators or self-generated buffers')
  assert.ok(finish.played.length>=8)
  console.log('PASS recording-only interaction, music, page turn and combat',finish.played.length,'sample starts')
 }finally{await browser.close()}
})().catch(e=>{console.log(e.stack.slice(0,416));process.exitCode=1})
