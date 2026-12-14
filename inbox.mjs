import {readFileSync} from 'node:fs'
import {direct,secret} from './policy.mjs'
import {createServer} from 'node:http'
import {timingSafeEqual,createHash} from 'node:crypto'
const hash=x=>createHash('sha256').update(x).digest()
export function inbox(){
 const items=new Map()
 function list(now=Date.now()){
  for(const [k,v] of items) if(now-v.time>=86400000)items.delete(k)
  return [...items.values()].sort((a,b)=>b.priority-a.priority||b.time-a.time)
 }
 function accept({type,messages},now=Date.now()){
  if(type!=='notify')return
  list(now)
  for(const {key,message,pushName,messageTimestamp} of messages){
   const id=key?.remoteJid
   if(!key?.id||key.fromMe!==false||!direct(id)||!message)continue
   const time=Number(messageTimestamp)*1000
   if(!Number.isFinite(time)||now-time>=86400000||time>now+300000)continue
   const k=id+':'+key.id
   if(items.has(k))continue
   const body=message.conversation||message.extendedTextMessage?.text||message.imageMessage?.caption||message.videoMessage?.caption
   if(!body&&!['audioMessage','videoMessage','imageMessage','documentMessage'].some(t=>message[t]))continue
   const text=String(body||'[মিডিয়া]').slice(0,600)
   if(secret(body||''))continue
   const priority=/জরুর[িী]|urgent|enroll.*(না|নি|ni|not)|no reply|payment failed|পেমেন্ট.*সমস্যা/i.test(text)?2:/help|সাহায্য|ভর্তি|routine|pdf|access|রুটিন|প্রশ্ন/i.test(text)?1:0
   items.set(k,{action:"নিজে দেখুন",time,priority,from:String(pushName||'অজানা').slice(0,70),chat:id,text})
   if(items.size>300)items.delete(items.keys().next().value)
  }
 }
 return {accept,list,update(key,action){
  const row=items.get(key.remoteJid+':'+key.id)
  if(row)row.action=action
 }}
}
const page=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const cspHash=hash(page.split('<script>')[1].split('</script>')[0]).toString('base64')
export function server(secret,report){
 if(!/^[a-f0-9]{64}$/.test(secret||''))throw Error('Expected a random 32-byte hex key')
 const expected=hash('Bearer '+secret)
 return createServer((req,res)=>{
  res.setHeader('X-Dot','1')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'sha256-"+cspHash+"'; img-src data:; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'none'")
  res.setHeader('X-Content-Type-Options','nosniff')
  function send(code,type,data){res.writeHead(code,{'Content-Type':type+'; charset=utf-8'});res.end(data)}
  if(req.method!=='GET')return send(405,'text/plain','GET only')
  if(req.url==='/')return send(200,'text/html',page)

  if(req.url!=='/report')return send(404,'text/plain','Missing')
  if(!timingSafeEqual(expected,hash(req.headers.authorization||'')))return send(401,'text/plain','Unauthorized')
  send(200,'application/json',JSON.stringify(report()))
 })
}
