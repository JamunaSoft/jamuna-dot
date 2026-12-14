import test from 'node:test'
import assert from 'node:assert/strict'
import {inbox,server} from './inbox.mjs'
import makeSocket,{useMultiFileAuthState} from 'baileys'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
const now=1800000000000
const msg=(text='urgent',id='1')=>({messageTimestamp:now/1000,key:{id,remoteJid:'1@lid',fromMe:false},message:{conversation:text}})
const batch=(...messages)=>({messages,type:'notify'})
test('new messages only',()=>{const f=inbox();f.accept({...batch(msg()),type:'append'},now);assert.equal(f.list(now).length,0)})
test('dedup, priority and expiry',()=>{const f=inbox();f.accept(batch(msg('hi','2'),msg(),msg()),now);assert.deepEqual(f.list(now).map(x=>x.priority),[2,0]);assert.equal(f.list(now+86400000).length,0)})
test('ignore self, status and OTP',()=>{const f=inbox(),a=msg(),b=msg();a.key.fromMe=true;b.key.remoteJid='status@broadcast';f.accept(batch(a,b,msg('OTP 987654')),now);assert.equal(f.list(now).length,0)})
test('bound memory',()=>{const f=inbox();f.accept(batch(...Array.from({length:350},(_,i)=>msg('hi',String(i)))),now);assert.equal(f.list(now).length,300)})
test('fail closed',()=>assert.throws(()=>server('')))
test('local report access',async t=>{
 const key='a'.repeat(64),s=server(key,()=>({items:['private']}))
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));t.after(()=>s.close())
 const url='http://127.0.0.1:'+s.address().port
 assert.equal((await fetch(url+'/report')).status,401)
 assert.equal((await fetch(url+'/report',{method:'POST'})).status,405)
 assert.equal((await fetch(url+'/send')).status,404)
 const r=await fetch(url+'/report',{headers:{authorization:'Bearer '+key}})
 assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),{items:['private']})
})
test('offline session persistence',async()=>{assert.equal(typeof makeSocket,'function');const dir=await mkdtemp(tmpdir()+'/wa-');try{const a=await useMultiFileAuthState(dir);await a.saveCreds();assert.deepEqual((await useMultiFileAuthState(dir)).state.creds.noiseKey,a.state.creds.noiseKey)}finally{await rm(dir,{recursive:true})}})
