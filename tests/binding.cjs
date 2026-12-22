// A finished leaf may never share pointers with the editable collection.
// An old save without any past paper must gain a first snapshot at its next battle.
const assert=require("node:assert/strict"),Q=require('../src/rules.js')
for(const id of [0,1,2]){
 const r=Q.start(id,101+id)
 const hand=r.shop[1]
 assert.ok(Q.transfer(r,'shop',hand.uid,'bag'))
 assert.equal(Q.weight(r).used,Q.weight(Q.start(id,101+id)).used)
 delete r.leaves
 const kept=JSON.parse(JSON.stringify(r.board))
 const hp=r.hp
 assert.ok(Q.settle(r));assert.equal(r.leaves?.length,1,'Preserve the first physical page in an old game')
 const leaf=r.leaves[0]
 assert.deepEqual(leaf.board,kept);assert.equal(leaf.hp,hp);assert.equal(leaf.score,r.result.damage)
 assert.equal(leaf.page,r.page);assert.equal(leaf.ch,0)
 assert.ok(!Q.settle(r));assert.equal(r.leaves.length,1)
 assert.ok(Q.advance(r))
 assert.ok(Q.transfer(r,'board',r.board[0].uid,'board',{x:.121,y:.644,r:154}))
 assert.deepEqual(leaf.board,kept)
 assert.ok(Q.settle(r));assert.equal(r.leaves.length,2)
 assert.deepEqual(JSON.parse(JSON.stringify(r)).leaves[0].board,kept)
}
console.log('PASS one immutable saved leaf per attempt, including losses, old saves and subsequent edits')
