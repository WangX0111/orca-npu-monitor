import type { Chip } from './protocol'

// Both compact (two rows per chip) and wide npu-smi tables.
export function parse(raw:string):Chip[] {
  let device='', health='', processTable=false
  const chips=new Map<string,Chip>()
  function add(id:string, state:string, metrics:string) {
    const m=/^(\d+(?:\.\d+)?)%?(?:\s|$)/.exec(metrics)
    const mem=/(\d+)\s*\/\s*(\d+)\s*$/.exec(metrics)
    const valid=mem && +mem[2]>0 && +mem[1]<=+mem[2]
    chips.set(id,{id,health:state,util:m&&+m[1]<=100?+m[1]:null,
      used:valid?+mem[1]:null,total:valid?+mem[2]:null,processes:0})
  }
  for(const line of raw.split(/\r?\n/)) {
    if(!line.trim().startsWith('|')) continue
    const c=line.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim())
    if(/Process\s+id/i.test(line)){processTable=true;continue}
    if(processTable){
      const ids=c[0].split(/\s+/)
      if(chips.has(c[0]) && /^\d+$/.test(c[1])){chips.get(c[0])!.processes++;continue}
      const key=ids.length===2?ids.join('.'):c[0]+'.'+c[1]
      const chip=chips.get(key)
      if(chip && /^\d+$/.test(c[ids.length===2?1:2])) chip.processes++
      continue
    }
    if(c.length===4 && /^\d+$/.test(c[0]) && c[1] && !c[1].includes(':')){
      device=c[0];health=c[2];continue
    }
    if(device && c.length===4 && !c[0] && !c[1]){
      add(device,health,c[3]);continue
    }
    if(c.length>=10 && /^\d+$/.test(c[0]) && /^\d+$/.test(c[1])){
      add(c[0]+'.'+c[1],c[3],c[6]+' '+c[c.length-1]);continue
    }
    const head=/^(\d+)\s+\S+/.exec(c[0])
    if(head){device=head[1];health=c[1];continue}
    if(device && /^\d+$/.test(c[0]) && c.length>=3) add(device+'.'+c[0],health,c.slice(2).join(' '))
  }
  if(!chips.size) throw Error('未识别 npu-smi 表格')
  return [...chips.values()]
}
