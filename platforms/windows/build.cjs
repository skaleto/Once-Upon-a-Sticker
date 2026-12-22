'use strict'
// Run on macOS or Linux. Build a portable app from an official Electron archive.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const {NtExecutable,NtExecutableResource,Resource,Data}=require('resedit')
const meta=require('../../package.json')
const runtime='45.8.2'
const archive='electron-v'+runtime+'-win32-x64.zip'
const checksum='995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
const root=path.resolve(__dirname,'../..')
const dist=path.join(root,'dist'),cache=path.join(dist,'cache')
const dir=path.join(dist,'windows','Once Upon a Sticker')
const source=process.env.ELECTRON_WINDOWS_ZIP||path.join(cache,archive)
const game=path.join(dir,'resources','app')
const appName='Once Upon a Sticker',binary=appName+'.exe'
fs.mkdirSync(cache,{recursive:true})
if(!fs.existsSync(source)){
 if(process.env.ELECTRON_WINDOWS_ZIP)throw Error('ELECTRON_WINDOWS_ZIP does not exist')
 execFileSync('curl',['-fLSs','--retry','3','-o',source+'.part','https://github.com/electron/electron/releases/download/v'+runtime+'/'+archive],{stdio:'inherit'})
 fs.renameSync(source+'.part',source)
}
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),checksum,'Unexpected runtime archive')
fs.rmSync(dir,{force:true,recursive:true})
fs.mkdirSync(dir,{recursive:true})
execFileSync('unzip',['-q',source,'-d',dir,'-x','resources/default_app.asar'])
// Only the shell uses these locale packs. All text in the game is Chinese.
const localeDir=path.join(dir,'locales')
for(const file of fs.readdirSync(localeDir)){
 if(file.endsWith('.pak')&&!['en-US.pak','zh-CN.pak','zh-TW.pak'].includes(file))fs.unlinkSync(path.join(localeDir,file))
}
fs.mkdirSync(game,{recursive:true})
const icon=fs.readFileSync(path.join(dist,'icons/sticker.ico'))
const original=path.join(dir,'electron.exe')
const exe=NtExecutable.from(fs.readFileSync(original),{ignoreCert:true})
const resources=NtExecutableResource.from(exe)
const groups=Resource.IconGroupEntry.fromEntries(resources.entries)
assert.ok(groups.length)
for(const group of groups){
 Resource.IconGroupEntry.replaceIconsForResource(resources.entries,group.id,group.lang,
  Data.IconFile.from(icon).icons.map(item=>item.data))
}
const version=meta.version.split('.').map(Number)
for(const info of Resource.VersionInfo.fromEntries(resources.entries)){
 for(const loc of info.getAvailableLanguages()){
  info.setFileVersion(...version,0,loc.lang)
  info.setProductVersion(...version,0,loc.lang)
  info.setStringValues(loc,{
   CompanyName:appName,FileDescription:'从前有张贴纸 · '+appName,
   InternalName:appName,OriginalFilename:binary,ProductName:appName,
   LegalCopyright:'© 2026 Once Upon a Sticker. Electron and Chromium licenses included.'
  })
 }
 info.outputToResourceEntries(resources.entries)
}
resources.outputResource(exe)
fs.writeFileSync(path.join(dir,binary),Buffer.from(exe.generate()))
fs.unlinkSync(original)
fs.writeFileSync(path.join(game,'package.json'),JSON.stringify({
 name:meta.name,version:meta.version,productName:appName,main:'main.cjs'
},null,2)+'\n')
fs.copyFileSync(path.join(__dirname,'main.cjs'),path.join(game,'main.cjs'))
fs.copyFileSync(path.join(dist,'h5','index.html'),path.join(game,'index.html'))
fs.writeFileSync(path.join(game,'sticker.ico'),icon)
console.log('Built Windows x64 portable app with Electron '+runtime)
