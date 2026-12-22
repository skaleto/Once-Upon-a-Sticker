// Keep notices on the bookshelf. A game in progress must never be interrupted.
function showUpdates(){
 returnDialog=currentDialog==='prefs'?'prefs':''
 sheet('updates','游戏更新',
  '<div class="edition-line">'+img('pin-open-book')+'<div><small></small><h3 role="status"></h3></div></div>'+
  '<p class="edition-notes"></p><div class="edition-progress" hidden><progress max="100"></progress><span></span></div>'+
  '<div class="foot">'+plaque('checkUpdate','检查更新')+'</div>'+
  '<div class="edition-settings">'+action('toggleUpdates','<i></i><span>启动时检查更新</span>')+
  '<span>只检查版本，下载前会问你</span></div>')
 refreshUpdates()
}
function refreshUpdates(){
 const s=StickerUpdate.snapshot(),status=s.status
 const notices={available:'有新版本',downloading:'正在下载',verifying:'正在检查文件',ready:'更新已下载',rollback:'已恢复旧版',full:'有新安装包'}
 if(!library.hidden){
  const old=$('.updates-entry'),notice=notices[status]
  if(!notice)old?.remove()
  else if(!old)library.insertAdjacentHTML('beforeend',action('newEdition',ico('roll')+'<span>'+notice+'</span>','plaque pale updates-entry','aria-label="查看游戏更新"'))
  else if(old.lastElementChild.textContent!==notice)old.lastElementChild.textContent=notice
 }
 if(currentDialog!=='updates')return
 const pane=$('.sheet.updates'),btn=pane.querySelector('.foot button')
 const progress=pane.querySelector('.edition-progress'),auto=pane.querySelector('[data-do=toggleUpdates]')
 const size=s.bytes>1024*1024?(s.bytes/1048576).toFixed(1)+' MB':Math.ceil(s.bytes/1024)+' KB'
 const headline={
  idle:'检查是否有新版本',checking:'正在检查更新…',current:'已是最新版本',available:'发现新版本 '+s.next,
  downloading:'正在下载 '+s.next,verifying:'正在检查文件…',ready:s.next+' 已下载',applying:'正在重新打开游戏…',
  full:'请下载完整安装包 '+s.next,error:'更新未完成',rollback:'已恢复到可用版本'
 }[status]
 const hints={
  idle:'更新会保留这台设备上的进度和画册。',checking:'可以关掉这个窗口，继续玩游戏。',current:s.auto?'下次有更新时，会在首页提醒你。':'目前没有需要下载的内容。',
  available:s.notes,downloading:'可以关掉这个窗口，下载会继续。',verifying:'文件通过校验后才能使用。',
  ready:s.canApply?'更新会重新打开游戏，收藏和画册都会保留。':'打完这一局，回到首页就能更新。',
  applying:'进度和画册都保存在本机。',full:'请在 GitHub 的 Once-Upon-a-Sticker 发布页下载新版。现有版本可以继续玩。',
  error:s.message,rollback:'新版没能正常打开。你可以继续玩，等下一版再更新。'
 }
 const [act,label,disabled]=({
  checking:['cancelUpdate','取消检查'],downloading:['cancelUpdate','取消下载'],
  available:['downloadUpdate',s.bytes?'下载 · '+size:'准备更新'],verifying:['','正在检查',true],
  ready:['applyUpdate','重启并更新',!s.canApply],applying:['','更新中',true],
  error:['checkUpdate','重试'],current:['checkUpdate','再次检查']
 })[status]||['checkUpdate','检查更新']
 if(pane.dataset.status!==status||btn.disabled!==!!disabled||auto.getAttribute('aria-pressed')!==String(s.auto)){
  pane.dataset.status=status
  pane.querySelector('small').textContent='当前版本 '+s.version
  pane.querySelector('h3').textContent=headline
  pane.querySelector('.edition-notes').textContent=hints[status]
  btn.dataset.do=act;btn.textContent=label;btn.disabled=!!disabled
  btn.classList.toggle('pale',act==='cancelUpdate')
  auto.setAttribute('aria-pressed',String(s.auto))
  auto.querySelector('i').innerHTML=s.auto?ico('check'):''
  auto.nextElementSibling.textContent=s.auto?'只检查版本，下载前会问你':'仅在点「检查更新」时联网'
  progress.hidden=status!=='downloading'
 }
 if(!progress.hidden){
  const percent=Math.floor(100*s.received/Math.max(1,s.bytes))
  progress.firstElementChild.value=percent
  progress.lastElementChild.textContent=percent+'% · '+size
 }
}
