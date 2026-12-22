// Keep the game in a sandboxed renderer. The application has no remote pages or IPC bridge.
'use strict'
const {app, BrowserWindow, Menu, session, screen}=require('electron')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const file=path.join(__dirname,'index.html')
const entry=pathToFileURL(file).href
let main
app.enableSandbox()
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('disable-component-update')
app.commandLine.appendSwitch('disable-pinch')
function openGame(){
 const available=screen.getPrimaryDisplay().workAreaSize
 const width=Math.floor(Math.min(1600,available.width*.95,(available.height-58)*16/9))
 main=new BrowserWindow({
  title:'从前有张贴纸 · Once Upon a Sticker',icon:path.join(__dirname,'sticker.ico'),
  width,height:Math.floor(width*9/16),useContentSize:true,minWidth:740,minHeight:445,
  show:false,backgroundColor:'#40506c',autoHideMenuBar:true,
  webPreferences:{
   nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,
   webviewTag:false,devTools:false,spellcheck:false,allowRunningInsecureContent:false
  }
 })
 const page=main.webContents
 page.setWindowOpenHandler(()=>({action:'deny'}))
 page.on('will-navigate',(event,url)=>{if(url!==entry)event.preventDefault()})
 page.on('will-attach-webview',event=>event.preventDefault())
 page.on('before-input-event',(event,input)=>{
  if(input.type==='keyDown'&&input.key==='F11'&&!input.isAutoRepeat){
   event.preventDefault()
   main.setFullScreen(!main.isFullScreen())
  }
 })
 main.once('ready-to-show',()=>main.show())
 main.on('closed',()=>{main=null})
 main.loadFile(file)
}
if(!app.requestSingleInstanceLock()){
 app.quit()
}else{
 app.on('second-instance',()=>{
  if(!main)return
  if(main.isMinimized())main.restore()
  main.focus()
 })
 app.on('window-all-closed',()=>app.quit())
 app.whenReady().then(()=>{
  Menu.setApplicationMenu(null)
  const partition=session.defaultSession
  partition.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false))
  partition.setPermissionCheckHandler(()=>false)
  partition.on('will-download',event=>event.preventDefault())
  partition.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},
    (_details,callback)=>callback({cancel:true}))
  openGame()
 })
}
