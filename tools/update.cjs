// Build a signed stable catalogue. Publishing creates a data-only tree, separate from the source tree.
'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const crypto=require('node:crypto'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {parts,number,part,verify}=require('../src/update-channel')
const settings=require('../config/updates.json')
const {version}=require('../package.json')
const root=path.resolve(__dirname,'..'),output=path.join(root,'dist/update')
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
const env={...process.env,TZ:'UTC'}
for(const role of ['AUTHOR','COMMITTER']){
 env['GIT_'+role+'_NAME']='Once Upon a Sticker'
 env['GIT_'+role+'_EMAIL']='once-upon-a-sticker@users.noreply.github.com'
}
function run(program,args,input,cwd=root){
 return execFileSync(program,args,{cwd,input,encoding:'utf8',env,maxBuffer:80*1024*1024}).trim()
}
const git=(...args)=>run('git',args)
const tag='v'+version,branch='refs/heads/updates'
const catalog=path.join(output,'stable.json')
function signingKey(file){
 const name=fs.realpathSync(file)
 const relative=path.relative(root,name)
 if(!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))throw Error('Use a key outside the repository')
 const mode=fs.statSync(name)
 if(!mode.isFile()||process.platform!=='win32'&&mode.mode&0o077)throw Error('Use a private file readable only by the current user')
 const key=crypto.createPrivateKey(fs.readFileSync(name))
 if(crypto.createPublicKey(key).export({type:'spki',format:'der'}).toString('base64')!==settings.publicKey)
  throw Error('The signing key does not match the installed reader')
 return key
}
async function inspect(dir=output){
 const build=json(path.join(dir,'build.json'))
 const page=fs.readFileSync(path.join(dir,'../h5/index.html'))
 assert.equal(hash(page),build.html,'Run the game build again')
 assert.equal(build.version,version,'Version mismatch')
 assert.equal(build.repository,settings.repository)
 assert.equal(build.publicKey,settings.publicKey)
 const {html,...config}=build
 assert.ok(page.includes('id="sticker-config">'+JSON.stringify(config)+'</script>'),'Reader configuration mismatch')
 // Give Git the files directly. A synchronous pipe can stall on large JSON assets.
 const files={},paths=parts.map(name=>path.resolve(dir,'parts',name+'.json'))
 const ids=git('hash-object','--no-filters','--',...paths).split('\n')
 assert.equal(ids.length,parts.length)
 for(const [i,name] of parts.entries()){
  const content=fs.readFileSync(paths[i])
  await part(content,build.parts[name])
  const start=Buffer.from('id="part-'+name+'">')
  const offset=page.indexOf(start)
  assert.ok(offset>=0&&page.subarray(offset+start.length,offset+start.length+content.length).equals(content),
    'The download must match the installed game: '+name)
  files[name]={...build.parts[name],blob:ids[i]}
 }
 return {files,paths,runtime:build.runtime}
}
async function sign(notes,build){
 if(!notes||notes.length>240||/[\x00-\x1f<>]/.test(notes))throw Error('Supply a short, plain-text release note (1–240 characters)')
 const key=signingKey(process.env.STICKER_UPDATE_KEY||path.join(os.homedir(),'.local','share','once-upon-a-sticker','updates','release.pem'))
 const payload=Buffer.from(JSON.stringify({app:'once-upon-a-sticker',schema:1,channel:'stable',version,runtime:build.runtime,notes,files:build.files}))
 const signature=crypto.sign('sha256',payload,{key,dsaEncoding:'ieee-p1363'})
 const envelope={payload:payload.toString('base64'),signature:signature.toString('base64')}
 await verify(envelope,settings.publicKey)
 fs.writeFileSync(catalog,JSON.stringify(envelope)+'\n')
}
async function validate(build,encoded){
 const envelope=JSON.parse(encoded)
 assert.equal(encoded.toString(),JSON.stringify({payload:envelope.payload,signature:envelope.signature})+'\n','Unexpected envelope fields')
 const data=await verify(envelope,settings.publicKey)
 assert.equal(data.version,version)
 assert.equal(data.runtime,build.runtime)
 assert.deepEqual(data.files,build.files)
 return data
}
function makeCommit(build,encoded,parent,cwd=root){
 const object=content=>run('git',['hash-object','-w','--stdin'],content,cwd)
 const tree=rows=>run('git',['mktree'],rows.sort().join('\n')+'\n',cwd)
 const ids=run('git',['hash-object','-w','--no-filters','--',...build.paths],undefined,cwd).split('\n')
 const children=parts.map((name,i)=>{
  const id=ids[i]
  assert.equal(id,build.files[name].blob,'Changed part: '+name)
  return '100644 blob '+id+'\t'+name+'.json'
 })
 const top=tree(['040000 tree '+tree(children)+'\tparts','100644 blob '+object(encoded)+'\tstable.json'])
 return run('git',['commit-tree',top,...(parent?['-p',parent]:[]),'-m','Once Upon a Sticker '+tag+' · stable'],undefined,cwd)
}
async function publish(build,encoded){
 if(git('status','--porcelain'))throw Error('Commit the source before publishing')
 const api=route=>JSON.parse(run('gh',['api','repositories/'+settings.repository+route]))
 const repo=api('')
 assert.ok(!repo.private&&repo.name==='Once-Upon-a-Sticker'&&repo.id===settings.repository)
 for(const key of [['origin'],['--push','origin']]){
  const origin=git('remote','get-url',...key)
  assert.ok([repo.ssh_url,repo.clone_url,repo.html_url].includes(origin),'Wrong publication remote')
 }
 const head=git('rev-parse','HEAD')
 assert.equal(git('ls-remote','origin','refs/heads/main').split(/\s/)[0],head,'Push this source to main first')
 const previous=git('ls-remote','--heads','origin',branch).split(/\s/)[0]
 let old
 if(previous){
  git('fetch','--no-tags','origin',branch)
  old=await verify(JSON.parse(git('show',previous+':stable.json')),settings.publicKey)
  if(number(old.version)>=number(version))throw Error('A stable update must have a higher version')
 }
 if(!old||old.runtime!==build.runtime){
  const release=api('/releases/tags/'+tag)
  assert.ok(!release.draft&&!release.prerelease&&release.tag_name===tag,'Publish the full stable release first')
  const refs=git('ls-remote','origin','refs/tags/'+tag,'refs/tags/'+tag+'^{}').split('\n')
  assert.equal(refs.at(-1).split(/\s/)[0],head,'The release and source must match')
  for(const suffix of ['macOS-universal.zip','Windows-x64.zip','Android.apk','H5.zip','SHA256SUMS.txt']){
   const name=suffix==='SHA256SUMS.txt'?suffix:'Once-Upon-a-Sticker-'+version+'-'+suffix
   const file=release.assets.find(a=>a.name===name&&a.state==='uploaded')
   assert.ok(file&&file.digest==='sha256:'+hash(fs.readFileSync(path.join(root,'dist/release',name))),'Check the release download: '+name)
  }
 }
 const commit=makeCommit(build,encoded,previous)
 git('push','origin',commit+':'+branch)
 assert.equal(git('ls-remote','--heads','origin',branch).split(/\s/)[0],commit)
 console.log('Published stable update '+tag+' · '+commit.slice(0,12))
}
async function main(){
 const [cmd,...args]=process.argv.slice(2)
 if(!['sign','verify','publish'].includes(cmd))throw Error('Choose sign, verify or publish')
 if(cmd==='publish'){
  // Regenerate from the exact source commit. Reject edits made to ignored build output after signing.
  run('npm',['run','build'])
 }
 const build=await inspect()
 if(cmd==='sign')await sign(args.join(' ').trim(),build)
 const encoded=fs.readFileSync(catalog)
 const data=await validate(build,encoded)
 console.log('Verified '+tag+', '+parts.length+' parts · game code, rules and UI '+(data.files.book.bytes/1024).toFixed(1)+' KiB')
 if(cmd==='publish')await publish(build,encoded)
}
module.exports={inspect,validate,makeCommit,signingKey}
if(require.main===module)main().catch(e=>{console.error(e.message.slice(0,340));process.exitCode=1})
