// Reconstruct the screen at its real timestamps. Static sections reuse the last
// complete captured frame. The only audio track is the two recorded game busses.
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
const {execFileSync:call}=require('node:child_process')
const dir=path.resolve(process.env.TESTDIR,process.env.TAKE||'living')
const meta=JSON.parse(fs.readFileSync(path.join(dir,'meta.json'),'utf8'))
const sound=path.join(dir,'sound.webm'),out=process.env.FILM||path.resolve(__dirname,'../dist/stills/sticker-game.mp4')
const pts=call('ffprobe',['-v','error','-select_streams','a:0','-show_entries','packet=pts_time,duration_time','-of','csv=p=0',sound],{encoding:'utf8'}).trim().split('\n').pop().split(',').map(Number)
const offset=meta.audioOffset
const audioEnd=pts[0]+pts[1]+offset
const duration=Math.round(Math.max(meta.duration,audioEnd)*60)/60
if(!Number.isFinite(duration)||Math.abs(meta.duration-audioEnd)>4||meta.buses!==2)throw Error('Check audio and video clocks')
const frames=fs.mkdtempSync(path.join(dir,'timeline.'))
const raster=meta.frames,start=raster[0].ms,round=n=>Math.round(n*1000)/1000
let i=0
try{
 for(let k=0;k<Math.round(duration*60);k++){
  while(i+1<raster.length&&raster[i+1].ms-start<=(k+.5)*1000/60)i++
  fs.linkSync(path.join(dir,raster[i].f),path.join(frames,String(k).padStart(5,'0')+'.jpg'))
 }
 const sync=offset>=0?'adelay='+Math.round(offset*1000)+':all=1':'atrim=start='+(-offset)+',asetpts=PTS-STARTPTS'
 const video='[0:v]scale=iw:ih:flags=lanczos:out_color_matrix=bt709,format=yuv420p,fade=t=in:d=0.22,fade=t=out:st='+round(duration-.38)+':d=0.38[v]'
 const audio='[1:a]'+sync+',aresample=48000,apad=whole_dur='+duration+',atrim=duration='+duration+',volume=8.4dB,alimiter=limit=0.827:level=false:latency=true,afade=t=in:d=0.32,afade=t=out:st='+round(duration-.72)+':d=0.71[a]'
 console.log('Input',meta.num,'frames, audio starts',offset,'s. Duration',duration)
 call('ffmpeg',['-hide_banner','-v','error','-y','-framerate','60','-start_number','0','-i',path.join(frames,'%05d.jpg'),'-i',sound,'-filter_complex',video+';'+audio,
  '-map','[v]','-map','[a]','-c:v','libx264','-preset','fast','-crf','17','-threads','6','-r','60','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
  '-c:a','aac','-b:a','192k','-t',String(duration),'-movflags','+faststart',out],{stdio:'inherit'})
 call('ffmpeg',['-v','error','-xerror','-i',out,'-f','null','-'],{stdio:'inherit'})
 call('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,r_frame_rate,channels,duration:format=duration,size','-of','compact',out],{stdio:'inherit'})
}finally{fs.rmSync(frames,{recursive:true,force:true})}
