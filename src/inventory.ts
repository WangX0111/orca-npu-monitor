import type { Server } from './protocol'

export function discover(config:string, groups:Record<string,string>={}):Server[] {
  const out = new Map<string,Server>()
  for(const line of config.split(/\r?\n/)) {
    const host = /^\s*Host(?:\s+|\s*=\s*)([^#]+)/i.exec(line)
    if(!host) continue
    for(const name of host[1].trim().split(/\s+/)) {
      const match = /^([a-z0-9][a-z0-9._-]*?)[-_.](a[35])(?:[-_.][a-z0-9._-]+)?$/i.exec(name)
      if(match) out.set(name,{name,model:match[2].toUpperCase(),group:groups[name]||match[1]})
    }
  }
  return [...out.values()]
}
export function select(list:Server[],model:string,group:string,query:string) {
  return list.filter(s=>(!model||s.model===model)&&(!group||s.group===group)&&s.name.toLowerCase().includes(query.toLowerCase().trim()))
}
