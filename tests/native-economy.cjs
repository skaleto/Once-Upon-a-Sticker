// 在临时 WKWebView 里确认留货的扣钱时机、下一回首次换货和手牌交易。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const home=path.resolve(process.env.TESTDIR),reader=path.join(home,'Folio-Test.app/Contents/MacOS/Folio')
const dir=path.join(home,'native-economy')
fs.mkdirSync(dir,{recursive:true})
const steps=fs.readFileSync(path.join(__dirname,'wk-case.js'),'utf8').split('// NEXT')
const pin=`
click('[data-do="shop"]')
await delay(1050);unfreeze();await delay(160)
window.keep=runNow().shop[4].uid
click('#shop-stock .card[data-card="'+keep+'"]')
await delay(420);unfreeze()
check(get('.cardinfo h2')?.innerText==='小戏台','stage')
click('[data-do="reserve"]')
await delay(560);unfreeze()
check(runNow().reserved===keep&&runNow().gold===5,'pin for free')
check(get('.shop-hint').innerText.includes('小戏台'),'pin hint')
get('#market').click()
await delay(510);unfreeze()
click('#attack')
await delay(1560)
return 'kept first card'
`
const advance=`
click('[data-do="pass"]')
await delay(1560);unfreeze();await delay(1300);unfreeze()
check(!get('#market').hidden&&runNow().ch===1&&runNow().gold===14,'earn 5 and take 4')
check(runNow().reserved===keep&&runNow().shop[4].uid===keep,'same item, same slot')
check(get('[data-do="roll"]').innerText.includes('免费'),'free turn')
return get('.shop-hint').innerText
`
const buy=`
click('[data-do="roll"]')
await delay(950);unfreeze();await delay(150)
check(runNow().gold===14&&runNow().shop[4].uid===keep,'first roll 0')
check(get('[data-do="roll"]').innerText.includes('2'),'next roll 2')
click('#shop-stock .card[data-card="'+keep+'"]')
await delay(420);unfreeze()
check(get('[data-do="reserve"]').getAttribute('aria-pressed')==='true','retained on details')
click('[data-do="buyhand"]')
await delay(800);unfreeze()
check(!runNow().reserved&&runNow().gold===9&&runNow().bag[0]?.uid===keep,'only charge 5 on purchase')
check(runNow().leaves.length===1&&runNow().leaves[0].score===36,'keep previous result')
return 'PASS native reserve'
`
const battle=steps.find(s=>s.includes('first battle'))
assert.ok(battle)
fs.writeFileSync(path.join(dir,'wk-case.js'),[...steps.slice(0,6),pin,battle,advance,buy].join('// NEXT'))
const log=execFileSync(reader,[dir],{encoding:'utf8',timeout:74000})
fs.writeFileSync(path.join(dir,'steps.txt'),log)
assert.ok(log.includes('PASS native reserve'))
console.log('PASS WKWebView 留货不扣钱，过关保留原货位，免费换货，买入手牌付 5 钱，回看仍为 36 伤害')
