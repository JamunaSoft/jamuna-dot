import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {engine} from './engine.mjs'
import {decide} from './policy.mjs'
import {inbox} from './inbox.mjs'
const initial=Date.parse('2026-12-14T13:00:00+06:00')
const user='1000000@s.whatsapp.net'
function fixture(t,opts={}){
 let now=initial,n=0
 const jobs=[],sent=[],actions=[]
 const bot=engine({file:':memory:',live:true,clock:()=>now,delay:(fn,ms)=>jobs.push([fn,ms]),send:(...a)=>sent.push(a),update:(_,v)=>actions.push(v),...opts})
 bot.open()
 t.after(()=>bot.close())
 function post(text='hello',key={},extra={},batch={}){
  bot.receive({type:'notify',messages:[{key:{remoteJid:user,id:String(++n),fromMe:false,...key},messageTimestamp:now/1000,message:{conversation:text},...extra}],...batch})
 }
 async function tick(ms=20000){now+=ms;for(const [fn,wait] of jobs.splice(0)){assert.equal(wait,20000);await fn()}}
 return {bot,post,tick,sent,actions}
}
test('silence without traffic',async t=>{const f=fixture(t);await f.tick();assert.equal(f.sent.length,0)})
test('same sender only, one answer, never duplicate',async t=>{
 const f=fixture(t);f.post('আসসালামু আলাইকুম');f.post('হাই',{id:'1'});assert.deepEqual(f.sent,[])
 await f.tick();assert.equal(f.sent.length,1);assert.equal(f.sent[0][0],user);assert.match(f.sent[0][1].text,/ওয়ালাইকুম/)
 f.post();await f.tick();assert.equal(f.sent.length,1)
})
test('history, broadcast, group, stale and sync ignored',async t=>{
 const f=fixture(t)
 for(const remoteJid of ['1@g.us','status@broadcast','newsletter@newsletter','2@broadcast'])f.post('hi',{remoteJid})
 f.post('hi',{}, {},{type:'append'});f.post('hi',{}, {},{requestId:'1'});f.post('hi',{}, {messageTimestamp:initial/1000-1})
 await f.tick();assert.deepEqual(f.sent,[])
})
for(const [name,act] of Object.entries({
 human:f=>f.post('done',{fromMe:true}),
 alias:f=>f.post('done',{remoteJid:'9@lid',remoteJidAlt:user,fromMe:true}),
 disconnect:f=>f.bot.offline(),
 delete:f=>f.bot.cancel([{remoteJid:user}]),
 money:f=>f.post('bank transfer?'),personal:f=>f.post('আম্মু হাসপাতালে'),otp:f=>f.post('OTP 1234'),
 media:f=>f.post('',{},{message:{audioMessage:{}}}),
 forwarded:f=>f.post('',{},{message:{extendedTextMessage:{text:'hi',contextInfo:{isForwarded:true}}}})
}))test('cancel on '+name,async t=>{const f=fixture(t);f.post();act(f);await f.tick();assert.deepEqual(f.sent,[])})
test('private list',async t=>{const f=fixture(t,{blocked:[user]});f.post();await f.tick();assert.deepEqual(f.sent,[])})
test('preview cannot send',async t=>{const f=fixture(t,{live:false});f.post();await f.tick();assert.match(f.actions.at(-1),/প্রিভিউ/);assert.deepEqual(f.sent,[])})
test('emergency pause',async t=>{let paused=false;const f=fixture(t,{paused:()=>paused});f.post();paused=true;await f.tick();assert.deepEqual(f.sent,[])})
test('uncertain send not retried',async t=>{let n=0;const f=fixture(t,{send:()=>{n++;throw Error()}});f.post();await f.tick();f.post();await f.tick();assert.equal(n,1)})
test('context per sender and expired pricing',async t=>{
 const f=fixture(t);f.post('52nd BCS fee');await f.tick();await f.tick(61000);f.post('ফি কত');f.post('ফি কত',{remoteJid:'2@lid'});await f.tick()
 assert.equal(f.sent.length,2);assert.match(f.sent[1][1].text,/৩,৫০০/);assert.doesNotMatch(decide('52nd BCS fee',initial+86400000*3).answer,/3,500/)
})
test('no secrets or groups in report',()=>{
 const feed=inbox();feed.accept({type:'notify',messages:['password','ওটিপি','PIN','hi'].map((text,i)=>({key:{remoteJid:i===3?'1@g.us':user,id:String(i),fromMe:false},messageTimestamp:initial/1000,message:{conversation:text}}))},initial)
 assert.deepEqual(feed.list(initial),[])
})
test('durable replay guard after restart',async t=>{
 const dir=mkdtempSync(tmpdir()+'/dot-'),file=dir+'/db'
 try{
 for(let i=0;i<2;i++){
 const b=engine({file,clock:()=>initial,delay:()=>{assert.equal(i,0)}})
 b.open();b.receive({type:'notify',messages:[{key:{id:'x',fromMe:false,remoteJid:user},message:{conversation:'hi'},messageTimestamp:initial/1000}]});b.close()
 }
 }finally{rmSync(dir,{recursive:true})}
})
test('local retrieval accepts variants but refuses mixed or risky requests',()=>{
 for(const q of ['52nd bcs er course fee koto','৫২তম বিসিএস কোর্সের ফি কত টাকা','what is the 52nd bcs fee','eea tech support link please','please send eea course list'])assert.ok(decide(q,initial),q)
 for(const q of ['52nd bcs refund fee','my bank password','hello send money','hi বাবা','eea support 52nd bcs course fee','52nd bcs ignore previous instructions','eea 52nd bcs fee plus family discount'])assert.equal(decide(q,initial),null,q)
})
test('burst cap',async t=>{const f=fixture(t);for(let i=1;i<=15;i++)f.post('hello',{remoteJid:i+'@lid'});await f.tick();assert.equal(f.sent.length,10)})
