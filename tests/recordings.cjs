// All delivered sounds must have a source reference, an edit decision list and credit.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const assert=require('node:assert/strict'),crypto=require('node:crypto')
process.chdir(path.resolve(__dirname,'../src'))
const read=f=>fs.readFileSync(f)
const manifest=f=>JSON.parse(read('credits/'+f+'.json'))
const hashes=new Map()
function check(filename,expected){
 if(!hashes.has(filename))hashes.set(filename,crypto.createHash('sha256').update(read(filename)).digest('hex'))
 assert.equal(hashes.get(filename),expected,filename)
}
const input=new Set(),sourceHashes=new Map(),registered=(local,sha)=>{
 assert.match(sha,/^[a-f0-9]{64}$/);input.add(local.slice(3));sourceHashes.set(local.slice(3),sha)
}
const pages=manifest('market-sources'),freesound=manifest('freesound'),instruments=manifest('battle-sources')
for(const [name,item] of Object.entries(pages.source_recordings)){
 registered('录音/'+(item.collection==='coin'?'实录/':'书页/')+name,item.sha256)
 assert.ok(pages.collections[item.collection].url.startsWith('https://'))
}
for(const sample of freesound.files){
 assert.ok(sample.url.endsWith('/sounds/'+sample.id+'/'))
 const credit={182575:'CC BY 3.0',161905:'CC BY 4.0'}
 assert.equal(sample.license,credit[sample.id]||'CC0 1.0')
 const text=read('credits/录音与配乐.txt').toString()
 assert.ok(text.includes(sample.author)&&text.includes(sample.url)&&text.includes(sample.license_url))
 registered(sample.file,sample.sha256)
}
for(const [name,issue] of Object.entries(instruments.sources)){
 assert.equal(issue.license,'CC0 1.0')
 assert.equal(issue.file,'录音/演奏/'+name)
 assert.ok(issue.page.startsWith('https://')&&issue.author)
 assert.ok(!/bell|chime|gong|musicbox|metal/i.test(issue.title),issue.title)
 registered(issue.file,issue.sha256)
}
const outputs=manifest('录音剪辑表'),edits=new Set()
assert.deepEqual(Object.keys(outputs).sort(),fs.readdirSync('sound').filter(f=>f.endsWith('.wav')).map(f=>f.slice(0,-4)).sort())
for(const [key,o] of Object.entries(outputs)){
 check('sound/'+key+'.wav',o.sha256)
 assert.ok(o.edits.length&&o.duration>0)
 for(const e of o.edits){
  assert.ok(input.has(e.source),e.source)
  edits.add(e.source)
  assert.equal(sourceHashes.get(e.source),e.sha256,e.source)
  assert.ok(e.start>=0&&e.end>e.start&&e.offset>=0)
  if(/^(lift|press)/.test(key))assert.match(e.source,/^实录\/\d+\.(mp3|wav)$/)
 }
}
assert.deepEqual(edits,input)
for(const name of ['lift','press','fold'])assert.equal(new Set([0,1,2].map(i=>outputs[name+i].sha256)).size,3)
const mus=manifest('music-sources'),txt=read('credits/录音与配乐.txt').toString()
assert.equal(mus.tracks.length,4)
for(const item of mus.tracks){
 check(item.local_file,item.local_sha256);assert.ok(txt.includes(item.page))
}
const js=read('audio.js').toString()
assert.doesNotMatch(js,/\.createOscillator\(|\.createBuffer\(|\.createPeriodicWave\(|Math\.random|\.getChannelData\(/)
const Mixer=vm.runInNewContext(js+';FolioAudio'),test=new Mixer()
test.ctx={currentTime:0}
const played=new Set()
test.sample=k=>{assert.ok(outputs[k],'Missing recording '+k);played.add(k)}
for(let n=0;n<3;n++){
 test.turnCards(216,6)
 for(const ev of ['peel','place','hand','open','page','deal','roll','draw','coin','buy','tap','no','start','rush','impact','win','loss'])test.play(ev,n)
 for(const kind of ['bonus','hit','flame','bolt','blast','mult','off','add'])
  for(const card of [null,{id:'sun',type:0},{id:'fox',type:1},{id:'crane',type:1},{id:'pipa',type:8},{id:'deer',type:0},{id:'palace',type:10}])test.play('step',n,kind,0,card)
}
assert.deepEqual([...played].sort(),Object.keys(outputs).sort())
console.log('PASS',input.size,'source references,',played.size,'sound cues,',mus.tracks.length,'music tracks, checksums and mixer coverage')
