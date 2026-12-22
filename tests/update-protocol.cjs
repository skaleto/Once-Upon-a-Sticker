'use strict'
const assert=require('node:assert/strict'),crypto=require('node:crypto')
const {verify,part,parts,number,canSwitch}=require('../src/update-channel')
const generate=()=>crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'})
const keys=generate(),spki=keys.publicKey.export({type:'spki',format:'der'}).toString('base64')
const bytes=Buffer.from('{"name":"从前有张贴纸"}')
const digest=crypto.createHash('sha256').update(bytes).digest('hex')
const ref={sha256:digest,bytes:bytes.length,blob:'a'.repeat(40)}
const files=Object.fromEntries(parts.map(k=>[k,ref]))
const good={app:'once-upon-a-sticker',schema:1,channel:'stable',version:'0.9.3',runtime:'d'.repeat(64),notes:'测试版本',files}
function sign(data,key=keys.privateKey){
 const raw=Buffer.from(JSON.stringify(data))
 return {payload:raw.toString('base64'),signature:crypto.sign('sha256',raw,{key,dsaEncoding:'ieee-p1363'}).toString('base64')}
}
async function main(){
 assert.ok(number('0.10.0')>number('0.9.100'))
 for(const v of ['1.0','01.0.0','1.0.0-draft','1.0.1000','2.0.0\n'])assert.throws(()=>number(v))
 assert.ok(canSwitch(null))
 for(const phase of ['lost','victory'])assert.ok(canSwitch(JSON.stringify({phase})))
 for(const text of ['{}','null','{','{"phase":"reward"}','{"phase":"wound"}','{"phase":"shop"}'])assert.equal(canSwitch(text),false)
 const signed=sign(good)
 assert.deepEqual(await verify(signed,spki),good)
 await assert.rejects(verify({...signed,payload:sign({...good,version:'0.9.4'}).payload},spki))
 await assert.rejects(verify(sign(good,generate().privateKey),spki))
 for(const change of [{app:'other'},{schema:8},{version:'0.0.0-beta'},{channel:'beta'},{runtime:''},{files:{}},{notes:{}}]){
  await assert.rejects(verify(sign({...good,...change}),spki))
 }
 for(const change of [{bytes:0},{bytes:1.5},{bytes:80*1024*1024},{blob:'../../local'},{sha256:'none'}]){
  await assert.rejects(verify(sign({...good,files:{...files,book:{...ref,...change}}}),spki))
 }
 assert.equal(await part(bytes,ref),bytes.toString())
 await assert.rejects(part(Buffer.concat([bytes,Buffer.from(' ')]),ref))
 const bad=Buffer.from(bytes);bad[2]^=1
 await assert.rejects(part(bad,ref))
 console.log('PASS update identity, channel, signature, semantic order, size, digest and unfinished saves')
}
main().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1})
