// The edition uses short recordings with a fast transient, four new masters and actual artwork.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto')
process.chdir(path.join(__dirname,'../src'))
const manifest=k=>JSON.parse(fs.readFileSync('credits/'+k+'.json','utf8'))
const timings=manifest('录音剪辑表')
let stats=[]
for(const event of ['lift','press']){
 for(let i=0;i<3;i++){
  const key=event+i,{duration}=timings[key]
  assert.ok((event==='lift'?duration>=.21&&duration<=.26:duration>=.15&&duration<=.20),key+' length '+duration)
  const wave=fs.readFileSync('sound/'+key+'.wav'),start=wave.indexOf('data')+8
  const data=new Int16Array(wave.buffer,wave.byteOffset+start,(wave.length-start)/2)
  const onset=data.findIndex(x=>Math.abs(x)>1000)/44.1
  assert.ok(onset>=0&&onset<15,key+' late start '+onset)
  assert.ok(Math.abs(data[0])<12&&Math.abs(data.at(-1))<12,key+' hard cut')
  stats.push(key+' '+Math.round(duration*1000)+'ms')
 }
}
assert.ok(timings.change.duration<.16,'purchase chime should not linger')
const music=manifest('music-sources')
assert.equal(music.tracks.length,4)
for(const item of music.tracks){
 assert.ok(!['Shenxian','Taohua','Awayuki','Otogi4'].includes(item.title))
 assert.ok(item.output_lufs<=-19&&item.output_lufs>=-23&&item.output_peak<-3,item.title+' master level')
}
assert.deepEqual(music.tracks.map(f=>f.local_file).sort(),fs.readdirSync('music').filter(s=>s.endsWith('.mp3')).map(f=>'music/'+f).sort())
const catalog=manifest('绢面与画景')
for(const name of ['silk2','silk3','pin-sword','pin-deck','pin-gear','pin-coin','brocade','stock1','stock4','stock5',...Array.from({length:18},(_,i)=>'vista'+i)])
 assert.ok(catalog.art[name],name)
for(const [name,entry] of Object.entries(catalog.art)){
 const d=fs.readFileSync('fittings/'+name+'.webp')
 assert.equal(crypto.createHash('sha256').update(d).digest('hex'),entry.output,name)
}
console.log('PASS '+stats.join(', ')+', 4 music masters, '+Object.keys(catalog.art).length+' painted layers')
