import {randomBytes} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
process.umask(0o077)
const dir=join(homedir(),'.jamuna-dot')
mkdirSync(dir,{mode:0o700,recursive:true})
try{writeFileSync(join(dir,'report.key'),randomBytes(32).toString('hex'),{mode:0o600,flag:'wx'})}
catch(err){if(err.code!=='EEXIST')throw err}
process.env.BRIDGE_DATA=dir
await import('./main.mjs')
