// 只从已发布的规则取种子。战利品、价格、容量、贴纸牌面和敌人血量均不改动。
const R=require('../src/rules'),assert=require('node:assert/strict')
function opening(){
 const r=R.start(0,700)
 for(const [j,x,y,rot] of [[1,.752,.698,-6],[3,.354,.238,10],[0,.424,.670,-8]]){
  assert.ok(R.transfer(r,'shop',r.shop[j].uid,'board',{x,y,r:rot,s:1}))
 }
 assert.equal(r.gold,0)
 assert.ok(R.settle(r));assert.equal(r.result.damage,62)
 assert.ok(R.advance(r,-1))
 assert.ok(r.shop[1].id==='bolt'&&r.shop[1].ed==='thin'&&r.shop[3].id==='rainbow')
 assert.equal(r.gold,9)
 return r
}
module.exports=opening
