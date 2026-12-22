// Rehearse a first push and a fast-forward in a throwaway Git repository. No token or private key.
'use strict'
const os=require('node:os'),fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict')
const {inspect,makeCommit,signingKey}=require('../tools/update.cjs')
const {parts}=require('../src/update-channel')
async function main(){
 const repo=fs.mkdtempSync(path.join(os.tmpdir(),'sticker-release-'))
 const copy=fs.mkdtempSync(path.join(os.tmpdir(),'sticker-output-'))
 try{
  const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim()
  git('init','--bare','--quiet','--object-format=sha1')
  assert.throws(()=>signingKey(path.resolve(__dirname,'../config/updates.json')),/outside/)
  const dist=path.resolve(__dirname,'../dist')
  for(const name of ['h5','update'])fs.cpSync(path.join(dist,name),path.join(copy,name),{recursive:true})
  const build=await inspect(path.join(copy,'update'))
  const initial=makeCommit(build,Buffer.from('{"test":1}\n'),null,repo)
  const next=makeCommit(build,Buffer.from('{"test":2}\n'),initial,repo)
  assert.equal(git('rev-parse',next+'^'),initial)
  assert.deepEqual(git('ls-tree','-r','--name-only',next).split('\n'),
   [...parts.map(k=>'parts/'+k+'.json'),'stable.json'].sort())
  for(const k of parts)assert.equal(git('rev-parse',next+':parts/'+k+'.json'),build.files[k].blob)
  assert.equal(git('diff','--name-only',initial,next),'stable.json')
  assert.equal(git('show',initial+':stable.json'),'{"test":1}')
  assert.equal(git('show',next+':stable.json'),'{"test":2}')
  fs.appendFileSync(path.join(copy,'update/parts/book.json'),' ')
  assert.throws(()=>makeCommit(build,Buffer.from('{}'),next,repo),/Changed part: book/)
  console.log('PASS isolated data-only update tree, original commit, exact object IDs and incremental publish')
 }finally{
  for(const dir of [repo,copy])fs.rmSync(dir,{recursive:true,force:true})
 }
}
main().catch(e=>{console.error(e.stack.slice(0,450));process.exitCode=1})
