// Record what reaches AudioContext.destination, in an isolated browser profile, without computer audio.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const music=require('../src/credits/music-sources.json').tracks
async function main(){
 const b=await chromium.launch()
 try{
  const p=await b.newPage({viewport:{width:1200,height:675}})
  p.setDefaultTimeout(7000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
   const orig=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
   window.buses=[];window.played=[]
   AudioNode.prototype.connect=function(other,...args){
    if(this.context.destination===other&&this instanceof GainNode)buses.push(this)
    return orig.call(this,other,...args)
   }
   AudioBufferSourceNode.prototype.start=function(...args){
    played.push({loop:this.loop,seconds:this.buffer.duration,delay:Math.max(0,(args[0]||0)-this.context.currentTime)})
    return start.apply(this,args)
   }
  })
  const url=pathToFileURL(path.join(__dirname,'../dist/h5/index.html')).href
  const ready=()=>p.waitForSelector('#loader[hidden]',{state:'attached'})
  await p.goto(url);await ready()
  const action=key=>p.locator('[data-do="'+key+'"]').first().click()
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('shiyi.album.1:options')))
  const mix=async(fx,score)=>{
    await p.waitForFunction(v=>buses.length===2&&buses.every((node,i)=>Math.abs(node.gain.value-v[i])<.002),[fx,score])
  }
  const track=async i=>p.waitForFunction(s=>played.some(p=>p.loop&&Math.abs(p.seconds-s)<.3),music[i].duration)
  await action('prefs');await track(0);await mix(.83,.111)
  await action('volume:0');await mix(.83,.058)
  await action('fxLevel:2');await mix(1,.058)
  await action('toggle:music');await mix(1,0)
  await action('volume:2');await mix(1,.19)
  await action('fxLevel:0');await mix(.5,.19)
  await action('close');await action('mute');await mix(0,0)
  await action('mute');await mix(.5,.19)
  await p.reload();await ready()
  const pref=await read()
  assert.ok(pref.music&&pref.sfx&&pref.volume===2&&pref.fxLevel===0)
  await action('prefs');await track(0);await mix(.5,.19)
  await action('fxLevel:1');await action('volume:1');await action('close')
  for(const i of [0,1,2]){
   await action('book:'+i);if(i)await action('confirm')
   await p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
   await track(i+1);await mix(.83,.111)
   if(i===0){
    const mark=await p.evaluate(()=>played.length)
    await p.mouse.move(285,300);await p.mouse.down();await p.mouse.move(375,230,{steps:4});await p.waitForTimeout(71);await p.mouse.up()
    const events=await p.evaluate(i=>played.slice(i),mark)
    assert.equal(events.length,2)
    assert.ok(events[0].seconds>.21&&events[0].seconds<.26&&events[1].seconds>.15&&events[1].seconds<.20&&events.every(v=>v.delay<.008))
   }
   if(i!==2)await action('home')
  }
  await action('fight');await mix(.83,.111*.56)
  assert.deepEqual(errors,[])
  console.log('PASS recorded loops for all 4 screens, separate gains, silence, reload, rapid drop and battle ducking')
 }finally{await b.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,560));process.exitCode=1})
