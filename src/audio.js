// 只播放从录音文件解码的采样。素材来源和离线剪辑点见 credits 目录。
class FolioAudio{
 constructor(){
  this.sounds={};this.loading={};this.sfx=true;this.bgm=true;this.book=-1;this.inBattle=false
  this.level=1;this.fxLevel=1;this.serial={};this.index={};this.melody=null;this.active=new Set()
 }
 unlock(){
  if(this.ctx){
   if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
   return
  }
  const Context=window.AudioContext||window.webkitAudioContext
  if(!Context)return
  const a=this.ctx=new Context({latencyHint:'interactive'})
  this.fx=a.createGain();this.fx.connect(a.destination)
  this.music=a.createGain();this.music.connect(a.destination)
  this.fx.gain.value=this.effectsLevel();this.music.gain.value=this.volume()
  a.resume().catch(()=>{})
  for(const k of Object.keys(SFX))if(!k.startsWith('music-'))this.decode(k)
  // The press on a cover selects its own score before this deferred request.
  this.startTimer=setTimeout(()=>this.score(),170)
 }
 decode(key){
  if(!SFX[key]||!this.ctx)return Promise.resolve(null)
  if(!this.loading[key]){
   const raw=atob(SFX[key].split(',')[1])
   const data=new Uint8Array(raw.length)
   for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i)
   this.loading[key]=this.ctx.decodeAudioData(data.buffer).then(buffer=>{
    this.sounds[key]=buffer;return buffer
   }).catch(e=>{console.warn('录音未能解码',key,e);return null})
  }
  return this.loading[key]
 }
 // The four pieces were matched to about -21 LUFS before playback.
 volume(){return this.bgm?[.058,.111,.19][this.level]*(this.inBattle?.56:1):0}
 effectsLevel(){return this.sfx?[.5,.83,1][this.fxLevel]:0}
 prefs(opts){
  this.sfx=opts.sfx;this.bgm=opts.music
  this.level=[0,1,2].includes(opts.volume)?opts.volume:1
  this.fxLevel=[0,1,2].includes(opts.fxLevel)?opts.fxLevel:1
  if(!this.ctx)return
  // Silent effect buses may be suspended between samples. Start the next sticker at the selected level.
  const t=this.ctx.currentTime,g=this.fx.gain,next=this.effectsLevel(),value=g.value
  g.cancelScheduledValues(0)
  if(this.active.size){
   g.setValueAtTime(value,t);g.linearRampToValueAtTime(next,t+.009)
  }else g.value=next
  this.music.gain.setTargetAtTime(this.volume(),t,.075)
  if(this.bgm)this.score()
 }
 mode(book=-1,battle=false){
  this.book=book;this.inBattle=battle
  if(!this.ctx)return
  clearTimeout(this.startTimer)
  this.music.gain.setTargetAtTime(this.volume(),this.ctx.currentTime,.25)
  this.score()
 }
 async score(){
  if(!this.ctx||!this.bgm)return
  const name='music-'+['Recollection','Dark_Moon','Minamo','Memories6'][this.book+1]
  this.request=name
  if(this.melody?.name===name)return
  const buffer=await this.decode(name)
  if(!buffer||name!==this.request||this.melody?.name===name||!this.bgm)return
  const a=this.ctx,t=a.currentTime,src=a.createBufferSource(),g=a.createGain()
  if(this.melody){
   const last=this.melody
   const gain=last.g.gain.value
   last.g.gain.cancelScheduledValues(t)
   last.g.gain.setValueAtTime(gain,t)
   last.g.gain.linearRampToValueAtTime(0,t+.73)
   last.src.stop(t+.76)
  }
  src.buffer=buffer;src.loop=true
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+1.2)
  src.connect(g).connect(this.music);src.start()
  src.onended=()=>{
   src.disconnect();g.disconnect()
   // Retain only the current score after a crossfade. Other loops stay as compressed recordings.
   if(this.melody?.name!==name&&this.request!==name){
    delete this.sounds[name];delete this.loading[name]
   }
  }
  this.melody={name,src,g}
 }
 take(key,n=3){
  const i=this.index[key]||0
  this.index[key]=(i+1)%n
  return key+i
 }
 sample(name,volume=1,pan=0,delay=0,group=''){
  const a=this.ctx
  if(!a||!this.sfx||!SFX[name])return
  const t=a.currentTime,serial=this.serial[group]
  const start=buffer=>{
   if(!buffer||!this.sfx||a.currentTime>t+(group==='lift'||group==='contact'?.07:group==='step'?.125:.5))return
   if(group&&this.serial[group]!==serial)return
   const from=Math.max(a.currentTime,t+delay)
   const src=a.createBufferSource(),g=a.createGain()
   src.buffer=buffer;src.connect(g);g.gain.value=volume
   let stereo
   if(pan&&a.createStereoPanner){stereo=a.createStereoPanner();stereo.pan.value=Math.max(-1,Math.min(1,pan));g.connect(stereo).connect(this.fx)}
   else g.connect(this.fx)
   const clip={src,g,group}
   this.active.add(clip)
   src.onended=()=>{this.active.delete(clip);src.disconnect();g.disconnect();stereo?.disconnect()}
   src.start(from)
  }
  if(this.sounds[name])start(this.sounds[name])
  else this.decode(name).then(start)
 }
// 只在跳过和取消时立刻停声。正常连击允许前一张的尾音落下。
 release(clip,t,seconds){
  clip.g.gain.setTargetAtTime(0,t,seconds/4)
  clip.src.stop(t+seconds)
  clip.group=''
 }
 stop(group){
  if(!this.ctx)return
  this.serial[group]=(this.serial[group]||0)+1
  const t=this.ctx.currentTime
  const time=group==='lift'||group==='contact'?.022:group==='step'?.095:.045
  for(const clip of this.active)if(clip.group===group)this.release(clip,t,time)
 }
 turnCards(delay,count){
  this.stop('cards')
  if(!this.sfx||!this.ctx||!count)return
  // 一排连续翻出的纸牌分成左、中、右三叠。每段是实录中的一次理牌。
  const groups=Math.ceil(count/2)
  for(let i=0;i<groups;i++){
   const pan=groups===1?0:(2*i/(groups-1)-1)*.28
   this.sample('deal'+i%3,i===1?.26:.32,pan,(delay+85+i*63)/1000,'cards')
  }
 }
 voice(kind,card){
  const id=card?.id
  if(kind==='hit'){
   if(['bird','birdfire','crane','heron'].includes(id))return 'bird'
   if(id==='bai'||id==='qing'||card?.type===1)return 'spirit'
   if(['deer','ox','kuafu'].includes(id))return 'ink'
   return 'hero'
  }
  if(kind==='bonus'||kind==='add'){
   if(card?.type===8)return 'strings'
   if(card?.type===7||card?.type===10)return 'blossom'
   return kind==='bonus'?'leaf':'bird'
  }
  return {flame:'flame',bolt:'thunder',blast:'kiln',mult:'accord',off:'edge'}[kind]||'leaf'
 }
 play(event,i=0,kind='',pan=0,card=null){
  if(!this.sfx||!this.ctx)return
  switch(event){
   case 'peel':
    this.stop('lift');this.stop('contact');this.stop('store');this.stop('cards')
    this.sample(this.take('lift'),.67,0,0,'lift');break
   case 'place':
    this.stop('lift');this.stop('contact')
    this.sample(this.take('press'),.66,0,0,'contact');break
   case 'hand':
    this.stop('store');this.stop('lift');this.stop('contact');this.stop('cards')
    this.sample(this.take('hand',2),.60,0,0,'contact');break
   case 'open':this.sample('open',.85,0,.392);break
   case 'page':this.sample(this.take('fold'),.79,i*.12,.016);break
   case 'deal':this.stop('store');this.sample('store',.69,0,0,'store');break
   case 'roll':this.stop('store');this.sample('fold2',.51,0,0,'store');break
   case 'draw':this.stop('store');this.stop('contact');this.stop('lift');this.sample('draw',.46,0,0,'contact');break
   case 'coin':this.stop('lift');this.stop('contact');this.sample('cash',.56,0,.006,'contact');break
   case 'buy':this.sample('change',.22,0,.195,'contact');break
   case 'tap':this.stop('tap');this.sample('edge',.42,0,0,'tap');break
   case 'no':this.stop('lift');this.sample('draw',.34);break
   case 'start':this.stop('cards');this.stop('result');this.sample('attack',.7,0,0,'step');break
   case 'step':{
    const voice=this.voice(kind,card)
    const level={leaf:.39,blossom:.44,strings:.46,ink:.51,hero:.55,spirit:.53,bird:.45,
      flame:.59,thunder:.60,kiln:.59,accord:.57,edge:.22}[voice]
    const live=[...this.active].filter(c=>c.group==='step')
    const t=this.ctx.currentTime
    // 连点和加速时只收去最老的声部，同一时刻最多保留三张贴纸。
    for(const c of live.slice(0,-2))this.release(c,t,.083)
    const gain=live.length>=2?.73:live.length?.9:1
    this.sample(voice,level*gain,pan*.51,0,'step')
    break
   }
   case 'rush':this.sample('rectifier',.50,0,0,'step');break
   case 'impact':this.sample('sword',.65,0,0,'step');break
   case 'win':case 'loss':this.stop('step');this.stop('result')
    this.sample(event==='win'?'win':'lose',event==='win'?.46:.49,0,0,'result');break
  }
 }
}
