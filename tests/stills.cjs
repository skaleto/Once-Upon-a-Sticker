// Keep the unedited frame at each gameplay bookmark from a completed take.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const folder=path.resolve(process.env.TESTDIR,process.env.TAKE||'living')
const out=path.resolve(__dirname,'../dist/stills')
const meta=JSON.parse(fs.readFileSync(path.join(folder,'meta.json'),'utf8'))
const cues=Object.fromEntries(fs.readFileSync(path.join(folder,'cues.tsv'),'utf8').trim().split('\n').map(line=>{
  const [name,file,time]=line.split('\t')
  return [name,{file,time:+time}]
}))
const at=ms=>meta.frames.find(f=>f.ms-meta.frames[0].ms>=ms).f
for(const [name,source] of cues.orchard?[
 ['37-手牌抬起',cues.raised.file],
 ['38-跨页花果山',cues.across.file],
 ['39-大景卷起',cues.curve.file],
 ['40-场景生效',cues.respond.file]
]:cues.first?[
 ['16-回看战斗',cues.first.file],
 ['17-旧页读卡',cues.oldcard?.file||at(cues.first.time+3175)]
]:[
 ['01-书架',at(500)],
 ['02-贴纸商店',cues.shop.file],
 ['03-炼丹炉卡面',cues.detail.file],
 ['04-扇形手牌',cues.fan.file],
 ['05-拿起与旋转',at(cues.kiln.time-750)],
 ['06-拖动书角',cues.turn.file],
 ['07-连锁点燃',at(cues.reward.time-3095)],
 ['08-总伤害',at(cues.reward.time-2340)],
 ['09-战后选贴',cues.reward.file],
 ['10-回到商店',cues.returned.file],
 ['11-回看',cues.past.file]
]){
 assert.match(source,/^f[0-9]+\.jpg$/)
 fs.copyFileSync(path.join(folder,source),path.join(out,name+'.jpg'))
 console.log(name,source)
}
