// One full-bleed drawing. Add the platform mask and export each native size.
const fs=require('node:fs'), path=require('node:path'), sharp=require('sharp')
const here=path.resolve(__dirname,'..')
const input=path.join(here,'assets/icon.png')
const out=path.join(here,'dist/icons')
const write=(name,data)=>fs.writeFileSync(path.join(out,name),data)
function mkdir(name){fs.mkdirSync(path.join(out,name),{recursive:true})}
const resize=(size,source=input)=>sharp(source).resize(size,size,{kernel:'lanczos3'}).png({compressionLevel:9}).toBuffer()
const squareN=(width,source=input)=>sharp(source).resize(width,width).ensureAlpha()
const transparent={r:0,g:0,b:0,alpha:0}
async function tile(size,corner){
 const mask=Buffer.from('<svg width="'+size+'" height="'+size+'" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="'+corner+'" fill="white"/></svg>')
 return squareN(size).composite([{input:mask,blend:'dest-in'}]).png().toBuffer()
}
async function desktopTile(){
 const tileSize=828
 const drawing=await tile(tileSize,185)
 const shade=await sharp({create:{width:1024,height:1024,channels:4,background:transparent}}).composite([{input:drawing,left:98,top:112}]).png().toBuffer()
 const shadow=await sharp(shade).blur(16).linear([0,0,0,0.31],[0,0,0,0]).png().toBuffer()
 return sharp(shadow).composite([{input:drawing,left:98,top:98}]).png().toBuffer()
}
async function ico(images){
 const header=Buffer.alloc(6+16*images.length)
 header.writeUInt16LE(1,2)
 header.writeUInt16LE(images.length,4)
 let ptr=header.length
 const items=[header]
 for(const [k,n] of images.entries()){
  const image=await resize(n,await tile(512,106)),j=6+16*k
  header[j]=header[j+1]=n%256
  header.writeUInt16LE(1,j+4);header.writeUInt16LE(32,j+6)
  header.writeUInt32LE(image.length,j+8);header.writeUInt32LE(ptr,j+12)
  ptr+=image.length;items.push(image)
 }
 write('sticker.ico',Buffer.concat(items))
}
async function main(){
 mkdir('Sticker.iconset')
 write('browser.png',await resize(96,await tile(512,105)))
 await ico([16,20,24,32,40,48,64,96,128,256])
 const desktop=await desktopTile()
 for(const n of [16,32,128,256,512])for(const scale of [1,2]){
  write('Sticker.iconset/icon_'+n+'x'+n+(scale===2?'@2x':'')+'.png',await resize(n*scale,desktop))
 }
 // Android's launcher applies its own mask. Keep the full fox and book inside it.
 for(const [bucket,scale] of Object.entries({mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4})){
  const dir='android/mipmap-'+bucket
  mkdir(dir)
  const n=Math.round(108*scale),padding=Math.round(22*scale),size=n-2*padding
  const safe=await squareN(size).extend({top:padding,bottom:padding,right:padding,left:padding,background:'#414d96'}).png().toBuffer()
  write(dir+'/sticker_layer.png',safe)
  write(dir+'/sticker.png',await resize(Math.round(48*scale),await tile(384,81)))
 }
 console.log('Exported macOS, Windows, Android and browser icons.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
