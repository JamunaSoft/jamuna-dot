import test from 'node:test'
import assert from 'node:assert/strict'
import {server} from './inbox.mjs'
import {createHash} from 'node:crypto'
import QRCode from 'qrcode'
test('private QR and locked home, CSP matches dashboard',async t=>{
 const qr=await QRCode.toDataURL('synthetic only')
 const s=server('b'.repeat(64),()=>({qr,items:[]}))
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve))
 t.after(()=>s.close())
 const url='http://127.0.0.1:'+s.address().port
 const response=await fetch(url)
 const html=await response.text()
 assert(!html.includes(qr))
 const js=html.split('<script>')[1].split('</script>')[0]
 assert(response.headers.get('content-security-policy').includes(createHash('sha256').update(js).digest('base64')))
 assert.equal((await fetch(url+'/report')).status,401)
 assert.equal((await (await fetch(url+'/report',{headers:{authorization:'Bearer '+'b'.repeat(64)}})).json()).qr,qr)
})
