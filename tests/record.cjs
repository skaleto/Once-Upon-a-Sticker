const {chromium}=require('playwright')
const path=require('node:path'),fs=require('node:fs')
// Local QA only. The recorder observes the game's own audio busses and the pixels of the offline version.
const base=path.resolve(__dirname,'..'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const url=pathToFileURL(base+'/dist/h5/index.html').href
const folder=process.env.TESTDIR
if(!folder)throw Error('Set TESTDIR to a scratch folder.')
const MIN=Number(process.env.MINSIZE||1600)
const w=MIN,h=Math.round(MIN*9/16)
const errors=[]
let browser,p,cdp,ctx,shot,wait,act,move,click,put,state,mouse,capturing=null
function initRecorder(){
 window.tracks=[];window.events=[]
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(when,...rest){
  const t=this.context.currentTime
  if(this.buffer)events.push({ms:Date.now()+1000*Math.max((when||0)-t,0),dur:this.buffer.duration})
  if(when===undefined)return start.call(this)
  return start.call(this,when,...rest)
 }
 const connect=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(other,...params){
  if(other===this.context.destination){
    if(!window.audioTap){
      window.audioTap=this.context.createMediaStreamDestination()
      tracks.push(window.audioTap.stream)
      if(window.wantAudio)window.makeRecording()
    }
    connect.call(this,window.audioTap)
    window.capturedBuses=(window.capturedBuses||0)+1
  }
  return connect.call(this,other,...params)
 }
 window.makeRecording=()=>{
  window.wantAudio=true
  if(!tracks.length)return
  window.audioBuf=[]
  window.recording=new MediaRecorder(tracks[0],{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:168000})
  recording.ondataavailable=e=>window.audioBuf.push(e.data)
  recording.start();window.recordTime=Date.now()
 }
 window.takeAudio=async()=>{
  window.wantAudio=false
  return new Promise(resolve=>{
   recording.onstop=()=>{
    const blob=new Blob(audioBuf,{type:'audio/webm'})
    const reader=new FileReader()
    reader.onloadend=()=>resolve({start:recordTime,data:reader.result.split(',')[1]})
    reader.readAsDataURL(blob)
   }
   recording.stop()
  })
 }
}
async function begin(){
 browser=await chromium.launch({headless:true,args:[...(process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]),
'--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']})
 p=await browser.newPage({viewport:{width:w,height:h}})
 mouse=p.mouse
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>errors.push(e.stack?.slice(0,260)))
 await p.addInitScript(initRecorder)
 await p.goto(url)
 await p.waitForSelector('#loader[hidden]',{state:'attached'})
 wait=ms=>p.waitForTimeout(ms)
 await wait(675)
 const addCursor=()=>{
  let s=document.createElement('style')
  s.textContent='#demoCursor{position:fixed;left:0;top:0;width:24px;height:32px;user-select:none;pointer-events:none;filter:drop-shadow(0 2px 3px #37435763);z-index:1000;will-change:transform} #demoCursor.down{scale:.85;transform-origin:top left} #demoCursor.off{opacity:0}'
  document.head.appendChild(s)
  const el=document.createElement('div');el.id='demoCursor';el.className='off'
  el.innerHTML='<svg viewBox="0 0 27 34" width="24" height="32" stroke-linecap="round" stroke-linejoin="round"><path d="M2 2l2 25 6-6 5 11 5-3-5-10 9-1z" stroke="#32415a" stroke-width="1.9" fill="#fffbf1" /><path d="M4.6 7 7 21 10 17 18 16z" fill="#acbbca"/></svg>'
  document.body.appendChild(el)
  // Screen capture on macOS sometimes holds an old damage rectangle for
  // 250 ms on a transition. Refresh the two opposite corner pixels in the
  // recorder only, to keep the full viewport in the video stream.
  const corners=document.createElement('i')
  corners.style.cssText='position:fixed;pointer-events:none;inset:0 auto auto 0;z-index:1111;width:1px;height:1px;opacity:.001'
  document.body.appendChild(corners)
  let n=0
  const refresh=()=>{
   const color=(++n%2)?'#252c3d':'#262d3e'
   corners.style.background=color
   corners.style.boxShadow=(innerWidth-1)+'px '+(innerHeight-1)+'px 0 0 '+color
   requestAnimationFrame(refresh)
  }
  refresh()
  document.addEventListener('pointermove',e=>{el.classList.remove('off');el.style.left=e.clientX-1+'px';el.style.top=e.clientY-1+'px'},{capture:true})
  document.addEventListener('pointerdown',e=>el.classList.add('down'),{capture:true})
  document.addEventListener('pointerup',()=>el.classList.remove('down'),{capture:true})
 }
 await p.evaluate(addCursor)
 await p.addInitScript("document.addEventListener('DOMContentLoaded',"+addCursor.toString()+")")
 cdp=await p.context().newCDPSession(p)
 cdp.on('Page.screencastFrame',ev=>{
   cdp.send('Page.screencastFrameAck',{sessionId:ev.sessionId}).catch(()=>{})
   if(!capturing)return
   const dir=capturing.folder
   const f='f'+String(capturing.times.length).padStart(5,'0')+'.jpg'
   const ms=Math.round(ev.metadata.timestamp*1000)
   capturing.times.push({ms,f})
   fs.writeFileSync(dir+'/'+f,Buffer.from(ev.data,'base64'))
 })
 const el=s=>p.locator(s).first()
 state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('shiyi.album.1:save')))
 shot=async n=>p.screenshot({path:folder+'/cap-'+n+'.png'})
 let last=[1207,130]
 const xy=v=>[v[0]*w/1600,v[1]*h/900]
 move=async (to,len=560,arc=12,rot=0)=>{
  let x,y
  if(typeof to==='string'){const bb=await el(to).boundingBox();if(!bb)throw Error(to);x=(bb.x+bb.width/2)*1600/w;y=(bb.y+bb.height/2)*900/h}
  else [x,y]=to
  const ts=Date.now()
  let done=false,turned=false
  do{
    const m=Math.min(1,(Date.now()-ts)/Math.max(1,len)),k=.5-Math.cos(m*Math.PI)*.5
    done=m>=1
    const a=last[0]+k*(x-last[0])+Math.sin(k*Math.PI)*arc,b=last[1]+k*(y-last[1])-Math.sin(k*Math.PI)*arc*.55
    await mouse.move(...xy([a,b]))
    if(rot&&k>.48&&!turned){turned=true;await mouse.wheel(0,rot)}
  }while(!done)
  last=[x,y]
 }
 click=async (sel,len=450,extra=125)=>{
   await move(sel,len,18);await wait(extra);await mouse.down();await wait(94);await mouse.up()
 }
 act=(a,ms=430,pause=140)=>click('[data-do="'+a+'"]',ms,pause)
 put=async (selector,where,rot=0)=>{
  await move(selector,400,21);await wait(334)
  await mouse.down();await wait(120)
  await move(where,764,-44,rot)
  await wait(188);await mouse.up();await wait(484)
 }
}
async function record(name,alreadyPlaying=false){
 const dir=folder+'/'+name;fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(dir+'/cues.tsv','')
 // Unlock on the empty cloth before the take, so background music and
 // shaders have finished loading before timing the first action.
 if(!alreadyPlaying)await mouse.click(1207*w/1600,130*h/900)
 await wait(1340)
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:94,maxWidth:w,maxHeight:h,everyNthFrame:1})
 await wait(1140)
 capturing={folder:dir,times:[]}
 await p.evaluate(()=>window.makeRecording())
}
async function finish(){
 await cdp.send('Page.stopScreencast')
 const seg=capturing;capturing=null
 const audio=await p.evaluate(()=>window.takeAudio())
 fs.writeFileSync(seg.folder+'/sound.webm',Buffer.from(audio.data,'base64'))
 const {folder:dir,times}=seg
 const len=times.at(-1).ms-times[0].ms
 const list=times.map((a,i)=>"file '"+a.f+"'\noption framerate 60\nduration "+Math.max(.001,((times[i+1]?.ms||a.ms+50)-a.ms)/1000)).join('\n')
 const buses=await p.evaluate(()=>window.capturedBuses)
 assert.equal(buses,2)
 const events=await p.evaluate(()=>window.events)
 const meta={buses,events,frames:times,num:times.length,duration:len/1000,audioOffset:(audio.start-times[0].ms)/1000,fps:+(times.length/(len/1000)).toFixed(2)}
 fs.writeFileSync(dir+'/frames.txt',list+'\n')
 fs.writeFileSync(dir+'/meta.json',JSON.stringify(meta))
 console.log('Capture',dir,meta.fps+' fps',meta.duration+' s',meta.buses+' busses')
}
async function demo(){
 const checkpoint=async(name)=>{
  const v=await state(),n=capturing.times.at(-1)?.f,dir=capturing.folder
  const now=Date.now(),ts=now-capturing.times[0].ms
  console.log(name,n,ts+'ms',v?.phase,v?.gold,v?.board.length,v?.bag.length)
  fs.appendFileSync(dir+'/cues.tsv',name+'\t'+n+'\t'+ts+'\n')
 }
 const open=()=>p.waitForFunction(()=>!document.querySelector('#market').hidden)
 const ready=()=>p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
 const has=s=>p.locator(s).first().isVisible()
 const slot=k=>'#shop-stock>*:nth-child('+k+')'
 await record(process.env.TAKE||'living')
 await wait(655);await act('book:0',564,233)
 await ready();await move([595,648],449);await wait(720)
 await checkpoint('ready')
 await act('shop',515);await open();await wait(998)
 await checkpoint('shop')
 await click(slot(2),475,463)
 await wait(1230)
 await checkpoint('detail')
 await act('buyhand',471,222);await wait(528)
 await put(slot(1),[679,808])
 await open();await wait(285)
 await put(slot(4),[925,817])
 await open();await wait(300)
 await checkpoint('purchased')
 assert.equal((await state()).bag.length,3)
 await click([1141,698],290,125);await wait(514)
 assert.equal(await has('#market'),false)
 await checkpoint('fan')
 await put([652,806],[799,293],-49)
 await checkpoint('kiln')
 assert.equal((await state()).board.at(-1).id,'kiln')
 await put([739,825],[483,483],63)
 assert.equal((await state()).board.at(-1).id,'monkey')
 await move([896,609],227);await wait(205)
 await put([817,816],[132,806])
 assert.equal((await state()).gold,1)
 await checkpoint('sold')
 await act('undo',527,184);await wait(525)
 await put([814,818],[642,430],53)
 await checkpoint('placed')
 assert.equal((await state()).board.at(-1).id,'crane')
 await move('.curl-go',528,23);await wait(283)
 await mouse.down();await move([658,468],1045,-16)
 await wait(251);await checkpoint('turn');await mouse.up();await ready()
 await wait(478);await act('prev',463,215);await ready()
 await move([1132,654],509);await wait(362)
 await checkpoint('table')
 await click('#stickers [data-piece="1"]',447,194);await wait(837)
 await checkpoint('inspect')
 await click([1324,683],371,124);await wait(205)
 await act('fight',326,177)
 await move([1254,735],326)
 await p.waitForSelector('.outcome',{timeout:23000})
 const result=await state()
 assert.equal(result.result.damage,62);assert.equal(result.phase,'reward')
 await wait(814)
 await checkpoint('reward')
 await click('.giftRow .card',570,550)
 await open();await wait(1256);await checkpoint('returned')
 await click([1065,698],453,168);await wait(506)
 await act('archive',396,211);await wait(901)
 await checkpoint('past')
 await move([1367,783],429)
 await wait(1460);await finish()
 assert.deepEqual(errors,[])
}
async function reread(){
 // The three pages come from actual battles in a new game, played before
 // recording starts. Never write a snapshot into the player's storage.
 const ready=()=>p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
 const quick=async key=>p.locator('[data-do="'+key+'"]').first().click()
 const buy=async(i,where,rot)=>{
  await quick('shop');await wait(575)
  await put('#shop-stock>*:nth-child('+i+')',where,rot)
 }
 const fight=async next=>{
  await quick('fight');await quick('skip')
  await p.waitForSelector('.outcome')
  await quick(next);await ready()
  await wait(668);await quick('shop');await wait(272)
 }
 await quick('book:0');await ready()
 await buy(2,[776,277],-65)
 await buy(1,[461,496],55)
 await buy(4,[625,452],40)
 await fight('pass')
 await put('#stickers [data-piece="1"]',[486,311],72)
 await put('#stickers [data-piece="2"]',[1000,501],-72)
 await fight('recover')
 await quick('prev');await ready()
 await put('#stickers [data-piece="1"]',[801,502],-102)
 await put('#stickers [data-piece="2"]',[844,257],44)
 await fight('pass')
 const before=await state()
 assert.equal(before.leaves.length,3)
 assert.deepEqual(before.leaves.map(l=>l.score),[62,54,54])
 await move([1207,130],645)
 await record(process.env.TAKE||'living')
 await wait(450)
 await act('archive',450,191);await wait(966)
 const caption=()=>p.locator('.leafbook .relicCaption').innerText()
 const turn=async(dir,x,y,release,bookmark)=>{
  const which=dir===1?'curl-go':'curl-back'
  await move('.leafbook .'+which,550);await wait(236)
  await mouse.down()
  await move([x,y],release?1104:635,-15)
  await wait(release?324:164)
  if(bookmark){
   const file=capturing.times.at(-1).f,ms=Date.now()-capturing.times[0].ms
   fs.appendFileSync(capturing.folder+'/cues.tsv',bookmark+'\t'+file+'\t'+ms+'\n')
  }
  await mouse.up();await ready();await wait(464)
 }
 const last=await caption()
 await turn(-1,415,564,false)
 assert.equal(await caption(),last)
 await turn(-1,873,478,true,'back')
 assert.notEqual(await caption(),last)
 await turn(-1,729,485,true,'first')
 assert.match(await caption(),/62 伤害/)
 const rect=await p.locator('.leafbook .archivePaper').boundingBox()
 const hero=before.leaves[0].board.find(x=>x.id==='sun')
 await click([(rect.x+rect.width*hero.x)*1600/w,(rect.y+rect.height*hero.y)*900/h],505,294)
 await wait(1035)
 assert.match(await p.locator('.cardinfo').innerText(),/悟空/)
 fs.appendFileSync(capturing.folder+'/cues.tsv','oldcard\t'+capturing.times.at(-1).f+'\t'+(Date.now()-capturing.times[0].ms)+'\n')
 await act('close',485);await wait(605)
 await turn(1,745,468,true,'forward')
 await act('leafnext',475,299);await ready()
 assert.equal(await caption(),last)
 await move([1359,787],494);await wait(988);await finish()
 assert.deepEqual(before,await state())
 assert.deepEqual(errors,[])
 console.log('Verified archived battles',before.leaves.map(l=>l.score),'with no writes')
}
async function unfold(){
 const idle=()=>p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
 const mark=async name=>{
  const dir=capturing.folder,frame=capturing.times.at(-1)
  const elapsed=frame.ms-capturing.times[0].ms
  console.log(name,frame.f,elapsed+'ms')
  fs.appendFileSync(dir+'/cues.tsv',name+'\t'+frame.f+'\t'+elapsed+'\n')
 }
 const card=id=>'#shop-stock [data-card="'+id+'"]'
 await act('book:0');await idle()
 // Start at the player's actual first shop. No preselected cards or modified seed.
 await act('shop',485);await wait(672);await move([1207,130],380)
 await record(process.env.TAKE||'unfold',true)
 await wait(479)
 const shop=(await state()).shop
 const scene=shop.find(el=>el.id==='orchard'),monkey=shop.find(el=>el.id==='monkey')
 await click(card(scene.uid),544,283)
 await wait(1113);await mark('orchard')
 await act('carry',486,205)
 await move([696,390],641,32)
 await wait(260)
 await move([351,341],667,9)
 await wait(410);await mark('under')
 await click([351,341],65,62);await wait(726)
 assert.equal((await state()).board.at(-1).id,'orchard')
 await act('shop',551,106);await wait(476)
 await click(card(monkey.uid),494,216)
 await wait(600)
 await act('buyhand',396,188);await wait(604)
 assert.equal((await state()).bag[0].id,'monkey')
 await click([1087,696],400,163);await wait(210)
 await move([818,817],407);await wait(513)
 await mark('raised')
 await mouse.down();await wait(83);await move([512,499],745,-22,41)
 await wait(269);await mouse.up();await wait(428)
 assert.equal((await state()).board.at(-1).id,'monkey')
 await move([512,360],390);await wait(207)
 await mouse.down();await move([748,362],638,-11)
 await p.keyboard.press('+');await wait(101);await p.keyboard.press('+');await wait(160)
 await move([866,362],411,8,-22);await wait(253);await mouse.up()
 await move([1165,606],541)
 await wait(466);await mark('across')
 const altered=(await state()).board.find(a=>a.id==='orchard')
 assert.ok(altered.s>1.15&&altered.x>.5&&altered.r>0,JSON.stringify(altered))
 await move('.curl-go',318);await wait(180)
 await mouse.down();await move([773,499],861,-12)
 await wait(243);await mark('curve')
 await move([972,561],402)
 await mouse.up();await idle();await wait(239)
 if((await state()).page!==0){await act('prev');await idle()}
 await act('fight',489,172);await move([1232,730],384)
 await p.waitForSelector('.scene-surface',{timeout:5500});await wait(112);await mark('respond')
 await p.waitForSelector('.outcome',{timeout:17600})
 assert.equal((await state()).result.damage,48)
 await wait(1118);await finish();assert.deepEqual(errors,[])
}
async function stall(){
 const slot=k=>'#shop-stock>*:nth-child('+k+')'
 const inspect=async (index,cls,label)=>{
   await move(slot(index)+' .'+cls,498,12)
   await wait(1040)
   assert.match(await p.locator('#inspect').innerText(),label)
 }
 await act('book:0',408,147)
 await p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
 await move([381,683],297)
 await record(process.env.TAKE||'stall',true)
 await wait(425);await act('shop',406,101);await wait(1115)
 await move([147,576],355)
 await move([337,576],699,0);await wait(229)
 await inspect(1,'card-limit',/同名/)
 await inspect(3,'family',/场景/)
 await inspect(4,'cost',/不占容量/)
 await put(slot(2),[737,320],43)
 assert.equal((await state()).board.at(-1).id,'kiln')
 await put([737,320],[854,445],-48)
 await act('shop',467,114);await wait(1072)
 await act('roll',781,131);await wait(1304)
 await move([1030,286],455);await wait(519)
 await click([1114,697],368,159);await wait(1100)
 assert.equal(await p.locator('#market').isVisible(),false)
 assert.equal((await state()).gold,4)
 await finish();assert.deepEqual(errors,[])
}
async function economy(){
 const slot=n=>'#shop-stock>*:nth-child('+n+')'
 const ready=()=>p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
 const shop=async()=>{await act('shop',425,98);await wait(1040)}
 const mark=k=>{
  const v=capturing.times.at(-1)
  fs.appendFileSync(capturing.folder+'/cues.tsv',k+'\t'+v.f+'\t'+(v.ms-capturing.times[0].ms)+'\n')
 }
 await record(process.env.TAKE||'folds')
 await wait(680);await act('book:0',653);await ready();await wait(660)
 await move('#stickers [data-piece="1"]',375);await mouse.down()
 await move([152,802],812,-15);await wait(726);mark('sell')
 await mouse.up();await wait(645);assert.equal((await state()).gold,10)
 await act('undo',534);await wait(431)
 await shop();await put(slot(3),[624,467])
 await shop();await put(slot(1),[633,388],63)
 await shop();await click(slot(5));await wait(769);mark('pocket')
 await act('reserve');await wait(924);await move([1271,701],356);await wait(290)
 await click([1146,724],247);await wait(380);await act('fight',411);await move([1281,735],383)
 await p.waitForSelector('.outcome',{timeout:40000})
 await wait(1341);mark('chapter');assert.equal((await state()).result.damage,48)
 await act('pass',411);await ready();await wait(1252);mark('kept')
 const r=await state();assert.ok(r.reserved===r.shop[4].uid);await act('roll',591);await wait(1147)
 assert.equal((await state()).gold,r.gold);assert.equal((await state()).reserved,r.reserved)
 await put(slot(5),[886,536],-27);assert.equal((await state()).gold,r.gold-5)
 await wait(420);await act('archive',561);await move([1273,782],342);await wait(1500);mark('leaf')
 await finish();assert.deepEqual(errors,[])
}

async function rainbow(){
 // Continue from the real first victory of seed 700. All purchases, poses, pages
 // and battle steps below come from mouse input in the published offline game.
 const save=require('./rainbow-start.cjs')()
 await p.evaluate(r=>localStorage.setItem('shiyi.album.1:save',JSON.stringify(r)),save)
 await p.reload()
 await p.waitForSelector('#loader[hidden]',{state:'attached'})
 const ready=()=>p.waitForFunction(()=>!document.querySelector('#stage').classList.contains('locked'))
 const value=async n=>assert.equal(await p.locator('#forecast').innerText(),String(n))
 const mark=k=>{
  const v=capturing.times.at(-1)
  fs.appendFileSync(capturing.folder+'/cues.tsv',k+'\t'+v.f+'\t'+(v.ms-capturing.times[0].ms)+'\n')
 }
 const market=async on=>{
  if((await p.locator('[data-do=shop]').getAttribute('aria-expanded')==='true')!==on){
   if(on)await act('shop',502,115)
   else await click([1157,712],358,90)
   await wait(on?1107:420)
  }
  assert.equal(await p.locator('#market').isVisible(),on)
 }
 await wait(786);await act('continue',376);await ready();await wait(980)
 await market(false);await move([1014,689],231)
 await record(process.env.TAKE||'rainbow',true)
 await wait(510);await act('paper',597);await wait(443)
 await act('paper:0',432);await ready();await wait(625);await value(62);mark('autumn')
 await market(true)
 await put('#shop-stock [data-card="13"]',[801,809]);mark('hand')
 assert.ok((await state()).bag[0].id==='bolt')
 assert.equal((await state()).gold,5);await value(62)
 await market(false);await wait(364)
 await put([815,802],[826,247],38);await value(94);mark('bolt')
 await move([1239,741],472);await wait(672)
 await market(true)
 await move('#shop-stock [data-card="15"]',475,20);await wait(535)
 await mouse.down();await wait(118);await move([632,371],903,53)
 await wait(495);await value(155);mark('trial')
 assert.equal((await state()).gold,5)
 await mouse.up();await wait(642);await value(155);mark('rainbow')
 assert.equal((await state()).gold,0)
 await act('fight',623,299);await move([1291,836],435)
 for(const [who,cue] of [['悟空','hero'],['火符','fire'],['雷符','thunder'],['炼丹炉','kiln'],['彩虹','light']]){
  await p.waitForFunction(n=>document.querySelector('#currentStep strong')?.textContent===n,who,{timeout:14500})
  await wait(209);mark(cue)
 }
 await p.waitForSelector('.outcome',{timeout:16000})
 await wait(1520);mark('win');assert.equal((await state()).result.damage,155)
 await act('recap',662);await move([1311,712],484)
 await wait(1531);mark('recap')
 const seen=await p.locator('.mathbody').evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.lastElementChild.innerText.includes('+61'))
 assert.ok(seen,'The closing sticker must be visible in the report')
 await wait(970);await finish();assert.deepEqual(errors,[])
}

async function main(){
 await begin()
 try{await (process.env.RAINBOW==='1'?rainbow():process.env.ECONOMY==='1'?economy():process.env.STALL==='1'?stall():process.env.LANDSCAPE==='1'?unfold():process.env.HISTORY==='1'?reread():demo())}catch(e){await shot('failed');throw e}
 finally{await browser.close()}
}
main().catch(e=>{console.error(String(e.stack||e).slice(0,710));process.exitCode=1})
