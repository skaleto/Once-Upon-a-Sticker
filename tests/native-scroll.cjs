// Capture paused positions from the Mac app. Check the renderer at an open roll,
// a mid-flip and the first still frame, without editing game state or production code.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const host=path.resolve(process.env.TESTDIR),dir=path.join(host,'native-scroll')
fs.mkdirSync(dir,{recursive:true})
const home=fs.readFileSync(path.resolve(__dirname,'wk-case.js'),'utf8').split('// NEXT').slice(0,2)
fs.writeFileSync(path.join(dir,'wk-case.js'),home.concat(`
click('[data-do=shop]')
window.rolls=document.getAnimations().filter(a=>a.id.startsWith('stall-'))
check(rolls.filter(a=>a.id==='stall-front').length===6,'six flips')
window.poseAt=t=>{for(const a of rolls){a.pause();a.currentTime=t}}
poseAt(150)
await delay(55)
const gap=get('.roller.right').getBoundingClientRect().left-get('.roller.left').getBoundingClientRect().right
check(gap>210&&gap<760,'partially exposed scroll')
return [gap]
// NEXT
poseAt(489)
await delay(65)
const row=get('#shop-stock')
const v=[...row.querySelectorAll('.card-face')].map(c=>c.getBoundingClientRect().width)
check(v[0]>100&&v[2]<32&&v[5]>100,'flip width')
check(getComputedStyle(row.querySelector('.card-back')).opacity==='0','no mirror writing')
return v
// NEXT
for(const a of rolls){if(a.playState!=='idle'){a.play();a.finish()}}
await delay(165)
check(!get('.card-back')&&get('#shop-stock .card:enabled'),'ready after stagger')
const tip=get('#shop-stock .card .card-limit')
check(tip.textContent==='∞'&&get('#shop-stock .card .family').textContent==='','icons')
click('[data-do=roll]')
check(get('.card-back')&&!get('#market.in-motion'),'restock only flips cards')
await delay(815);unfreeze();await delay(127)
check(!get('.card-back')&&runNow().gold===7,'one paid reroll')
return ['PASS WK scroll and turn',runNow().gold]
`).join('// NEXT'))
try{
 const log=execFileSync(path.join(host,'Folio-Test.app/Contents/MacOS/Folio'),[dir],{encoding:'utf8',timeout:34000})
 fs.writeFileSync(path.join(dir,'steps.txt'),log)
 assert.ok(log.includes('PASS WK scroll and turn'))
 console.log('PASS native scroll clip, six flips, iconic card faces, paid reroll')
}catch(err){console.error((err.stdout||err.message).slice(-720));process.exitCode=1}
