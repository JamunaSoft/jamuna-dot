import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {direct,decide} from './policy.mjs'
const hash=s=>createHash('sha256').update(s).digest('hex')
const clean=s=>s?.replace(/:\d+@/,'@')
export function engine({file,send,live=false,blocked=[],clock=Date.now,delay=setTimeout,paused=()=>false,update=()=>{}}){
 const db=new DatabaseSync(file)
 db.exec('CREATE TABLE IF NOT EXISTS flags(k TEXT PRIMARY KEY,expires INTEGER NOT NULL)')
 const put=db.prepare('INSERT OR REPLACE INTO flags VALUES(?,?)')
 const get=db.prepare('SELECT expires FROM flags WHERE k=?')
 const prune=db.prepare('DELETE FROM flags WHERE expires<=?')
 const pending=new Map()
 let online=false,start=0
 function stop(job,reason){
  if(!job)return
  for(const id of job.ids)if(pending.get(id)===job)pending.delete(id)
  if(reason)update(job.key,reason)
 }
 function offline(){
  online=false
  for(const job of pending.values())stop(job,'সংযোগ বিচ্ছিন্ন')
 }
 function receive({type,messages,requestId}){
  if(!online)return
  const now=clock()
  prune.run(now)
  for(const m of messages){
   const k=m.key,id=k?.remoteJid
   if(!direct(id)||!k.id)continue
   const ids=[...new Set([id,clean(k.remoteJidAlt)].filter(direct))]
   const has=tag=>ids.some(i=>(get.get(hash(tag+i))?.expires||0)>clock())
   const mark=(tag,ms)=>ids.forEach(i=>put.run(hash(tag+i),clock()+ms))
   const time=Number(m.messageTimestamp)*1000
   const cancel=()=>ids.forEach(i=>stop(pending.get(i),'বাতিল'))
   if(k.fromMe===true&&time>=now-900000){
    cancel();mark('human',900000);mark('course',0);continue
   }
   if(type!=='notify'||requestId||k.fromMe!==false||!Number.isFinite(time)||time<start||time<now-60000||time>now+5000)continue
   const seen=hash('in:'+k.id)
   if(get.get(seen))continue
   put.run(seen,now+86400000)
   cancel()
   const ext=m.message?.extendedTextMessage
   const text=m.message?.conversation||ext?.text
   if(ids.some(i=>blocked.includes(i))||has('human')||has('review')||paused()||k.isViewOnce||m.broadcast||k.participant||ext?.contextInfo?.quotedMessage||ext?.contextInfo?.isForwarded||ext?.contextInfo?.forwardingScore||m.message?.protocolMessage||m.message?.viewOnceMessage||!decide(text,now,has('course'))){
    mark('review',900000);mark('course',0);continue
   }
   if(has('cool')){update(k,'বিরতি');continue}
   const job={ids,key:k}
   ids.forEach(i=>pending.set(i,job))
   update(k,'অপেক্ষায়')
   delay(async()=>{
    if(!online||pending.get(id)!==job)return
    stop(job)
    const reply=decide(text,clock(),has('course'))
    if(!reply||paused()||clock()-time>90000||has('cool')||has('human')||has('review'))return update(k,'বাতিল')
    mark('cool',60000)
    mark('course',reply.subject?600000:0)
    if(!live)return update(k,'প্রিভিউ • '+reply.answer)
    if(db.prepare("SELECT count(*) AS n FROM flags WHERE k LIKE 'out:%' AND expires>?").get(clock()).n>=10)return update(k,'সীমা পূর্ণ')
    put.run('out:'+seen,clock()+60000)
    try{
     await send(id,{text:reply.answer})
     update(k,'পাঠানোর অনুরোধ গৃহীত')
    }catch{update(k,'ফলাফল অনিশ্চিত • পুনরায় পাঠানো হয়নি');mark('review',900000)}
   },20000)
  }
 }
 return {receive,offline,cancel(keys){
  if(!keys)for(const job of pending.values())stop(job,'বাতিল')
  else for(const k of keys)if(k)stop(pending.get(k.remoteJid),'বাতিল')
 },open(){start=clock();online=true},close(){offline();db.close()}}
}
