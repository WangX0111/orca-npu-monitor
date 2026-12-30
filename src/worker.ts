import type { OrcaWorkerApi } from 'orca/worker'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { discover } from './inventory.ts'
import { parse } from './parse.ts'
import type { Sample } from './protocol'

export function probe(name:string):Promise<Sample>{
  const ssh=process.platform==='win32'?join(process.env.SystemRoot||'C:\\Windows','System32','OpenSSH','ssh.exe'):'ssh'
  const args=['-nT','-oBatchMode=yes','-oStrictHostKeyChecking=yes','-oClearAllForwardings=yes',
    '-oForwardAgent=no','-oConnectTimeout=10','-oRemoteCommand=none',name,'npu-smi info']
  return new Promise(resolve=>{
    execFile(ssh,args,{timeout:16000,windowsHide:true,maxBuffer:524288},(err,out,stderr)=>{
      const at=Date.now()
      try{
        if(err) throw Error(/proxy.*timeout/i.test(stderr)?'代理超时':
          /permission denied/i.test(stderr)?'SSH 认证失败':
          /host key/i.test(stderr)?'需核验 SSH 主机密钥':
          /not found.*npu-smi|npu-smi.*not found/i.test(stderr)?'未找到 npu-smi':
          err.killed||/timed? ?out/i.test(stderr)?'连接或查询超时':'SSH / npu-smi 失败 ('+err.code+')')
        resolve({chips:parse(out),at})
      }catch(e){resolve({chips:[],at,error:String((e as Error).message)})}
    })
  })
}

export default function activate(orca:OrcaWorkerApi){
  const groups=async()=> (await orca.storage.get('groups')||{}) as Record<string,string>
  async function inventory(){
    async function optional(file:string, fallback:string){
      try{return await readFile(join(homedir(),file),'utf8')}
      catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return fallback;throw e}
    }
    const config=JSON.parse(await optional('.orca/npu-monitor.json','{}'))
    const excluded=new Set<string>(config.excluded||[])
    const assignments={...config.groups,...await groups()}
    return discover(await optional('.ssh/config',''),assignments)
      .filter(s=>!excluded.has(s.name))

  }
  orca.panels.handle('inventory',inventory)
  orca.panels.handle('regroup',async({names,group})=>{
    const list=await inventory()
    if(typeof group!=='string'||group.length>32||!Array.isArray(names)||!names.length||
      !names.every(n=>list.some(s=>s.name===n))) throw Error('请检查别名和组名')
    const next=await groups()
    for(const n of names){
      if(group.trim()) next[n]=group.trim()
      else next[n]=''
    }
    await orca.storage.set('groups',next)
    return inventory()
  })
  orca.panels.handle('sample',async({name})=>{
    if(!(await inventory()).some(s=>s.name===name)) throw Error('未配置的 SSH 别名')
    return probe(name)
  })
}
