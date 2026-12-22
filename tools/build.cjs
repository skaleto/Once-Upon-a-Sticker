// Zero-dependency offline build. No external URLs or network requests are used by the game.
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
let style=['style','tones','bindery','gilded','album','counter','volumes'].filter(s=>fs.existsSync(s+'.css')).map(s=>read(s+'.css')).join('\n').replace(/src: ?font\(([\w-]+)\)/g,(_,name)=>'src:url("'+fonts[name]+'") format("woff2")')
let code='const ART='+JSON.stringify(art)+', SFX='+JSON.stringify(sounds)+';\n'
for(const name of ['tales','rules','audio','effects','atelier','game']){
 const js=read(name+'.js').replace(/\/\* include:([\w-]+) \*\//g,(_,file)=>read(file+'.js'))
 new Function(js)
 code+=';\n'+js+'\n'
}
code=code.replace(/<\/script/gi,'<\\/script')
const result=read('index.html').replace('</title>','</title>\n<link rel="icon" href="'+uri('image/png','../dist/icons/browser.png')+'">').replace('/*GAME_STYLE*/',()=>style).replace('/*GAME_CODE*/',()=>code).replace('</body>',()=>'<script type="text/plain" id="fontLicenses">'+lic+'</script>\n<script type="text/plain" id="soundSources">'+songs+'</script>\n</body>')
if(result.includes('undefined") format'))throw Error('Missing font')
fs.mkdirSync('../dist/h5',{recursive:true})
fs.writeFileSync('../dist/h5/index.html',result)
console.log('dist/h5/index.html   '+(Buffer.byteLength(result)/1048576).toFixed(2)+' MiB  | '+Object.keys(art).length+' art files | '+Object.keys(sounds).length+' audio files')
