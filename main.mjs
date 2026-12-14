import QRCode from 'qrcode'
import makeSocket,{DisconnectReason,useMultiFileAuthState} from 'baileys'
import pino from 'pino'
import qr from 'qrcode-terminal'
import {inbox,server} from './inbox.mjs'
import {engine} from './engine.mjs'
import {direct} from './policy.mjs'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
process.umask(0o077)
const dir=process.env.BRIDGE_DATA||'/var/lib/jamuna-wa'
const pair=process.argv.includes('--pair')
if(pair&&!process.stdout.isTTY)throw Error('Pair only in a private interactive terminal')
mkdirSync(dir,{recursive:true,mode:0o700})
const feed=inbox()
let status='Offline',retry=0
const live=process.env.DOT_MODE==='live'
const paused=()=>existsSync(dir+'/PAUSE')
const blocked=(process.env.DOT_PRIVATE||'').split(',').map(s=>s.trim()).filter(Boolean)
if(!blocked.every(direct))throw Error('Invalid private chat ID')
const webPair=!pair&&!live&&process.env.DOT_PAIR==='yes'
const hosted=process.env.DOT_ENHANCE==='yes'
let pairingImage,expires=0
let active
const bot=pair?null:engine({file:dir+'/dot.db',live,blocked,paused,update:feed.update,
 send:(id,data)=>active.sendMessage(id,data)})
if(!pair){
 const key=readFileSync(dir+'/report.key','utf8').trim()
 server(key,()=>({status:status+' • '+(paused()?'Paused':live?'Live':'Preview'),items:feed.list(),qr:expires>Date.now()?pairingImage:undefined})).listen(process.send && !live ? 0 : 38751,hosted?'0.0.0.0':'127.0.0.1',function(){process.send?.(this.address().port)})
 setInterval(()=>feed.list(),60000).unref()
}
async function connect(){
 const {state,saveCreds}=await useMultiFileAuthState(dir+'/auth-v2')
 if(!pair&&!webPair&&!state.creds.me){status='Pairing required';return}
 const sock=makeSocket({auth:state,logger:pino({level:'silent'}),syncFullHistory:false,shouldSyncHistoryMessage:()=>false,markOnlineOnConnect:false,emitOwnEvents:false})
 let saving=Promise.resolve(),closed=false,qrSerial=0
 sock.ev.on('creds.update',()=>{saving=saving.then(saveCreds)})
 if(!pair){
  sock.ev.on('messages.upsert',data=>{
   if(active!==sock)return
   feed.accept(data)
   bot.receive(data)
  })
  for(const event of ['messages.delete','messages.update']){
   sock.ev.on(event,data=>{
    if(active!==sock)return
    const keys=event==='messages.delete'?data.keys:data.filter(u=>u.update?.message!==undefined).map(u=>u.key)
    if(keys?.length)bot.cancel(keys)
    else if(event==='messages.delete')bot.cancel()
   })
  }
 }
 sock.ev.on('connection.update',async u=>{
  if(closed)return
  if(u.isNewLogin){++qrSerial;expires=0;pairingImage=undefined;status='Link accepted, connecting'}
  if(u.qr){
   if(pair)qr.generate(u.qr,{small:true})
   else if(webPair){
    status='Scan QR in Linked devices'
    const serial=++qrSerial
    const image=await QRCode.toDataURL(u.qr,{width:360,margin:4})
    if(closed||serial!==qrSerial)return
    pairingImage=image
    expires=Date.now()+(serial===1?57000:18000)
   }
   else {status='Pairing required';sock.end(undefined);return}
  }
  if(u.connection==='open'){
   ++qrSerial;status='Connected';retry=0;expires=0;pairingImage=undefined
   if(!pair){active=sock;bot.open()}
   if(pair){await saving;await saveCreds();console.log('Linked. Start the service.');setTimeout(()=>process.exit(0),2000)}
  }
  if(u.connection==='close'){
   closed=true
   expires=0;pairingImage=undefined
   if(active===sock){active=null;bot.offline()}
   await saving
   const code=u.lastDisconnect?.error?.output?.statusCode
   const reason=Number.isInteger(code)?String(code):'unknown'
   console.log('Dot connection closed',reason)
   if(status==='Pairing required'||[DisconnectReason.loggedOut,DisconnectReason.connectionReplaced,DisconnectReason.forbidden,DisconnectReason.badSession].includes(code)){
    status='Stopped ('+reason+') — check linked devices'
    if(pair)process.exit(1)
    return
   }
   status='Reconnecting ('+reason+')'
   setTimeout(connect,Math.min(60000,1500*2**Math.min(6,retry++)))
  }
 })
}
await connect()
