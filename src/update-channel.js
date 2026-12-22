// This protocol is compiled into the reader. Remote data cannot replace its trust key.
;(function(root){
'use strict'
const parts=['book','fonts','sounds','music0','music1','music2','music3',...Array.from({length:8},(_,i)=>'art'+i)]
const limit=12*1024*1024,cap=64*1024*1024
const fail=()=>{throw Error('invalid')}
const text=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes)
function number(s){
 if(typeof s!=='string'||!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){2}$/.test(s))fail()
 return s.split('.').reduce((v,b)=>v*1000+Number(b),0)
}
function canSwitch(save){
 if(save===null)return true
 try{return ['lost','victory'].includes(JSON.parse(save).phase)}catch{return false}
}
function decode(s){
 if(typeof s!=='string'||!s||s.length>49152)fail()
 const raw=atob(s)
 if(btoa(raw)!==s)fail()
 return Uint8Array.from(raw,c=>c.charCodeAt(0))
}
async function verify(envelope,publicKey){
 const bytes=decode(envelope.payload),signature=decode(envelope.signature)
 const key=await crypto.subtle.importKey('spki',decode(publicKey),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature,bytes))fail()
 const data=JSON.parse(text(bytes))
 if(data.app!=='once-upon-a-sticker'||data.schema!==1||data.channel!=='stable'||number(data.version)<1||
    typeof data.runtime!=='string'||!/^[a-f0-9]{64}$/.test(data.runtime)||typeof data.notes!=='string'||data.notes.length>240)fail()
 if(!data.files||Object.keys(data.files).length!==parts.length)fail()
 let total=0
 for(const k of parts){
  const f=data.files[k]
  if(!f||!Number.isSafeInteger(f.bytes)||f.bytes<1||f.bytes>limit||
     typeof f.sha256!=='string'||!/^[0-9a-f]{64}$/.test(f.sha256)||
     typeof f.blob!=='string'||!/^[0-9a-f]{40}$/.test(f.blob))fail()
  total+=f.bytes
 }
 if(total>cap)fail()
 return data
}
async function part(bytes,ref){
 if(bytes.byteLength!==ref.bytes)fail()
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
 if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==ref.sha256)fail()
 return text(bytes)
}
const api={verify,part,number,canSwitch,parts:Object.freeze(parts)}
if(typeof module!=='undefined'&&module.exports)module.exports=api
else root.StickerChannel=Object.freeze(api)
})(globalThis)
