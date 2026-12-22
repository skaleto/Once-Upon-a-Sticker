// The offline HTML and the update channel share exactly the same bytes per part.
const crypto=require('node:crypto'),assert=require('node:assert/strict')
const {parts,number}=require('../src/update-channel')
const {version}=require('../package.json'),config=require('../config/updates.json')
number(version)
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
process.chdir(path.join(root,'src'))
const read=file=>fs.readFileSync(file,'utf8')
const uri=(mime,file)=>'data:'+mime+';base64,'+fs.readFileSync(file).toString('base64')
function folder(dir,ext,mime){
 const files=fs.readdirSync(dir).filter(f=>f.endsWith('.'+ext)).sort()
 return Object.fromEntries(files.map(f=>[f.slice(0,-1-ext.length),uri(mime,dir+'/'+f)]))
}
const art=folder('art','webp','image/webp')
art.guide=uri('image/webp','print/guide.webp')
Object.assign(art,folder('fittings','webp','image/webp'))
const printed=folder('print','webp','image/webp')
for(const c of require('../src/tales.js').list){
 const id='sticker-'+c.id
 if(!printed[id])throw Error('Missing print '+id)
 art[c.art]=printed[id]
 if(c.art.startsWith('a')){
   if(!printed['painted-'+c.id])throw Error('Missing alternate print '+c.id)
   art['painted-'+c.art]=printed['painted-'+c.id]
 }
}
for(let k=0;k<6;k++){
 if(!printed['page'+k])throw Error('Missing spread '+k)
 art['page'+k]=printed['page'+k]
}
const sounds=folder('sound','wav','audio/wav')
for(const [k,src] of Object.entries(folder('music','mp3','audio/mpeg')))sounds['music-'+k]=src
const fonts=folder('fonts','woff2','font/woff2')
const songs=read('credits/录音与配乐.txt')
const lic=fs.readdirSync('credits').filter(s=>s.endsWith('txt')&&s!=='录音与配乐.txt').sort().map(s=>read('credits/'+s)).join('\n')
const style=['style','tones','bindery','gilded','album','counter','volumes','updates'].map(s=>read(s+'.css')).join('\n')
for(const [,name] of style.matchAll(/src: ?font\(([\w-]+)\)/g))assert.ok(fonts[name],'Missing font '+name)
let program=''
for(const name of ['tales','rules','audio','effects','atelier','game']){
 const js=read(name+'.js').replace(/\/\* include:([\w-]+) \*\//g,(_,file)=>read(file+'.js'))
 new Function(js)
 program+=';\n'+js+'\n'
}
const [head,main]=read('index.html').split('<body>')
const markup=main.split('<script>/*GAME_CODE*/')[0].trim()
assert.ok(markup.includes('id="stage"')&&!markup.includes('<script'))
const payload=Object.fromEntries(parts.map(k=>[k,{}]))
payload.book={markup,program,style,songs,lic}
payload.fonts=fonts
// Stable buckets keep a new picture from changing the other seven sets.
const bucket=(id,n)=>crypto.createHash('sha256').update(id).digest()[0]%n
for(const [key,uri] of Object.entries(art))payload['art'+bucket(key,8)][key]=uri
const tracks=Object.keys(sounds).filter(k=>k.startsWith('music-'))
assert.equal(tracks.length,4,'Give each track its own update part')
for(const [key,uri] of Object.entries(sounds))payload[key.startsWith('music-')?'music'+tracks.indexOf(key):'sounds'][key]=uri
const writeJSON=v=>JSON.stringify(v).replace(/</g,'\\u003c')
const catalogue={},tags=[]
fs.mkdirSync('../dist/update/parts',{recursive:true})
for(const key of parts){
 const json=writeJSON(payload[key]),bytes=Buffer.byteLength(json)
 assert.ok(bytes<=12*1024*1024,'Oversized bucket '+key)
 catalogue[key]={bytes,sha256:hash(json)}
 fs.writeFileSync('../dist/update/parts/'+key+'.json',json)
 tags.push('<script type="application/json" id="part-'+key+'">'+json+'</script>')
}
const icon='<link rel="icon" href="'+uri('image/png','../dist/icons/browser.png')+'">'
const api='https://api.github.com/repositories/'+config.repository+'/'
const policy="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src data: blob:; connect-src blob: data: https://raw.githubusercontent.com "+api
const header=head.replace('<style>/*GAME_STYLE*/</style>','<meta http-equiv="Content-Security-Policy" content="'+policy+'">\n'+icon+'\n<style id="book-style">body{margin:0;background:#afc2cd;color:#23364a;font:18px system-ui;text-align:center}#opening{margin-top:30vh}</style>')
const shell=read('update-channel.js')+'\n'+read('update-reader.js')
new Function(shell)
// A native change or a different trust anchor requires a fresh installer.
const platforms=['macos/main.swift','macos/Info.plist','windows/main.cjs','android/AndroidManifest.xml','android/src/StickerActivity.java']
const native=platforms.map(k=>read('../platforms/'+k)
 .replace(/(CFBundle(?:ShortVersionString|Version)<\/key><string>)[\d.]+/g,'$1')
 .replace(/android:version(Code|Name)="[\d.]+"/g,''))
const electron=read('../platforms/windows/build.cjs').match(/const runtime='([^']+)'/)[1]
const runtime=hash(JSON.stringify([header,shell,config,parts,native,electron]))
const info={...config,runtime,version,parts:catalogue}
const result=header+'<body>\n<div id="opening">正在打开画册…</div>\n'+tags.join('\n')+
 '\n<script type="application/json" id="sticker-config">'+writeJSON(info)+'</script>\n<script>'+shell.replace(/<\/script/gi,'<\\/script')+'</script>\n</body></html>\n'
fs.mkdirSync('../dist/h5',{recursive:true})
fs.writeFileSync('../dist/h5/index.html',result)
fs.writeFileSync('../dist/update/build.json',JSON.stringify({...info,html:hash(result)},null,2)+'\n')
console.log('dist/h5/index.html   '+(Buffer.byteLength(result)/1048576).toFixed(2)+' MiB  | '+Object.keys(art).length+' art files | '+Object.keys(sounds).length+' audio files')
