// A hidden WKWebView can report a decoded asset before it is actually composited.
// Examine the first shop snapshot for BOTH the warm cut edge and the landscape above it.
const path=require('node:path'),assert=require('node:assert/strict'),sharp=require('sharp')
async function test(){
 const input=path.join(process.env.TESTDIR,'wk-2.png')
 const buf=await sharp(input).resize(1600,900).removeAlpha().raw().toBuffer()
 const names=['小猴','炼丹炉','花果山','纸鹤','小戏台','花鼓']
 const empty=[],unpainted=[]
 for(const [i,name] of names.entries()){
  const left=140+i*222
  let ink=0
  for(let y=277;y<435;y++)for(let x=left+38;x<left+193;x++){
   const n=(y*1600+x)*3
   if(buf[n]>223&&buf[n+1]>211&&buf[n+2]>182&&Math.abs(buf[n]-buf[n+1])<35)ink++
  }
  if(ink<1550)empty.push(name)
  const sample=[]
  // Free from name, price, shoulder of the die cut and the silk stroke at the bottom.
  for(let y=249;y<267;y++)for(let x=left+47;x<left+139;x++){
   const n=(y*1600+x)*3
   sample.push(.25*buf[n]+.60*buf[n+1]+.15*buf[n+2])
  }
  const mean=sample.reduce((a,v)=>a+v,0)/sample.length
  const deviation=Math.sqrt(sample.reduce((a,v)=>a+(v-mean)**2,0)/sample.length)
  console.log(name,'cut',ink,'sky',mean.toFixed(1),'variation',deviation.toFixed(1))
  if(deviation<7)unpainted.push(name)
 }
 assert.deepEqual(empty,[],'Missing cutouts in first shop frame')
 assert.deepEqual(unpainted,[],'Missing scenery in first shop frame')
 console.log('PASS six die cuts and six painted backgrounds in the first macOS shop frame')
}
test().catch(e=>{console.error(e.stack.slice(0,470));process.exitCode=1})
