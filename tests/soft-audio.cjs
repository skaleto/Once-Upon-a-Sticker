// Guard the recorded transients as well as their actual playback levels.
// This analysis reads signed PCM from disk. It never generates game sound.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../src'),edl=require('../src/credits/录音剪辑表.json')
const db=amp=>20*Math.log10(Math.max(amp,1e-9))
function measure(file){
 const wave=fs.readFileSync(file),start=wave.indexOf('data')+8
 assert.equal(wave.readUInt32LE(24),44100)
 assert.equal(wave.readUInt16LE(22),1)
 const pcm=new Int16Array(wave.buffer,wave.byteOffset+start,(wave.length-start)/2)
 // Normalised change between adjacent samples is particularly sensitive
 // to a high, narrow rasp. This is a regression check, not a listening score.
 let peak=0,peak15=0,previous=0,rms=0,slope=0,rolling=0
 const window=662
 for(let i=0;i<pcm.length;i++){
  const x=pcm[i]/32768
  peak=Math.max(peak,Math.abs(x))
  rolling+=x*x
  if(i>=window)rolling-=(pcm[i-window]/32768)**2
  peak15=Math.max(peak15,rolling)
  rms+=x*x;slope+=(x-previous)**2;previous=x
 }
 return {peak:db(peak),short:db(Math.sqrt(peak15/window)),change:Math.sqrt(slope/rms)}
}
let n=0
const mix=vm.runInNewContext(fs.readFileSync(path.join(dir,'audio.js'),'utf8')+';new FolioAudio()')
const events=[]
mix.ctx={currentTime:0}
mix.sample=(key,volume,pan,delay,group)=>events.push({key,volume,delay,group})
for(let i=0;i<3;i++)for(const k of ['peel','place','buy'])mix.play(k)
mix.turnCards(216,6)
for(const [key,cue] of Object.entries(edl)){
 const m=measure(path.join(dir,'sound',key+'.wav'))
 assert.ok(m.peak<=cue.ceiling+.02&&m.short<=cue.rms15_limit+.05,key+' transient limit')
 const sticker=/^(lift|press)/.test(key)
 assert.ok(m.change<(sticker?.31:/^(cash|change|draw|edge)$/.test(key)?.32:.47),key+' excessive treble')
 if(sticker){
  n++
  const event=events.find(a=>a.key===key)
  const heard=m.short+db(event.volume*mix.effectsLevel())
  assert.ok(heard<=-27&&heard>=-33,key+' out of balance with the music')
  assert.equal(cue.edits.length,1,key+' should retain its own adhesive take')
  assert.match(cue.edits[0].source,key.startsWith('press')?/^实录\/249578\.mp3$/:/^实录\/(182575|137246)\.mp3$/)
 }
 if(process.argv[2]){
  const prev=measure(path.resolve(process.argv[2],key+'.wav'))
  console.log(key,'peak',prev.peak.toFixed(1),'->',m.peak.toFixed(1),'rms15',prev.short.toFixed(1),'->',m.short.toFixed(1),'slope',prev.change.toFixed(2),'->',m.change.toFixed(2))
 }
}
assert.equal(n,6)
assert.ok(events.find(v=>v.key==='change').delay>=Math.max(...[0,1,2].map(i=>edl['press'+i].duration)))
assert.deepEqual(events.filter(v=>v.group==='cards').map(v=>v.key),['deal0','deal1','deal2'])
for(const k of ['hero','spirit','bird','ink','strings','leaf','blossom','flame','thunder','accord','kiln']){
 assert.ok(edl[k].duration>.44&&edl[k].duration<1.1&&edl[k].edits.length===1,k)
}
assert.equal(edl.win.edits[0].source,'演奏/zitherup.wav')
assert.equal(edl.lose.edits[0].source,'演奏/darkpluck.wav')
assert.equal(edl.flame.edits[0].source,'实录/244926.mp3')
assert.equal(edl.thunder.edits[0].source,'实录/505113.mp3')
assert.equal(edl.accord.edits[0].source,'实录/161905.mp3')
console.log('PASS 36 recorded cues, peak and transient limits, six quiet sticker takes, separated contact and payment')
