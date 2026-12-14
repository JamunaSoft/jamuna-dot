import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {randomBytes} from 'node:crypto'

import {once} from 'node:events'
test('unpaired startup with empty private state and authenticated dashboard',async()=>{
 const dir=mkdtempSync(tmpdir()+'/dot-')
 const key=randomBytes(32).toString('hex')
 writeFileSync(dir+'/report.key',key)
 const p=spawn(process.execPath,['main.mjs'],{stdio:['ignore','ignore','pipe','ipc'],env:{...process.env,BRIDGE_DATA:dir,DOT_MODE:'preview',DOT_PRIVATE:''}})
 try{
  const [port]=await once(p,'message',{signal:AbortSignal.timeout(8000)})
  const res=await fetch('http://127.0.0.1:'+port+'/report',{headers:{authorization:'Bearer '+key}})
  assert.deepEqual(await res.json(),{status:'Pairing required • Preview',items:[]})
 }finally{
  if(p.exitCode===null){const done=once(p,'exit');p.kill();await done}
  rmSync(dir,{recursive:true})
 }
})
