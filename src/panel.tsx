import {atom,read,set,update,plugin,Stack,Row,Heading,Text,Badge,Button,IconButton,Card,Input,Select,Checkbox,Switch,type PanelContext} from 'orca'
import type {Server,Sample,Chip} from './protocol'
import {select} from './inventory'

const fleet=atom<Server[]>([]), data=atom<Record<string,Sample>>({})
const model=atom(''),group=atom(''),query=atom(''),draft=atom(''),message=atom('')
const picked=atom<string[]>([]),open=atom(''),edit=atom(false),auto=atom(false),busy=atom(false)
const pending=atom<string[]>([])
let closed=false
function visible(){return select(read(fleet),read(model),read(group),read(query))}
function fail(e:unknown){set(message,String(e))}
async function reload(){
  try{set(fleet,await plugin.request('inventory'));set(message,'')}catch(e){fail(e)}
}
async function save(){
  try{
    set(fleet,await plugin.request('regroup',{names:read(picked),group:read(draft)}))
    set(group,'');set(picked,[]);set(edit,false);set(message,'');set(draft,'')
  }catch(e){fail(e)}
}
async function refresh(list:Server[]){
  if(read(busy)||!list.length)return
  set(open,'');set(busy,true)
  const queue=list.map(s=>s.name)
  set(pending,[...queue])
  async function run(){
    while(queue.length&&!closed){
      const name=queue.shift()!
      let result:Sample
      try{result=await plugin.request('sample',{name},{timeoutMs:21000})}
      catch(e){result={chips:[],error:String(e),at:Date.now()}}
      if(closed)return
      update(data,d=>({...d,[name]:result}))
      update(pending,p=>p.filter(n=>n!==name))
    }
  }
  try{await Promise.all([run(),run(),run()])}finally{if(!closed)set(busy,false)}
}
export function setup(ctx:PanelContext){
  closed=false
  void reload()
  const timer=setInterval(()=>{
    if(read(ctx.visible)&&read(auto)&&!read(edit))void refresh(visible())
  },60000)
  return ()=>{closed=true;clearInterval(timer)}
}

function metrics(chips:Chip[]){
  const util=chips.map(c=>c.util).filter((x):x is number=>x!==null)
  const avg=util.length===chips.length?Math.round(util.reduce((a,b)=>a+b,0)/chips.length)+'%':'—'
  const sum=(k:'used'|'total')=>(chips.reduce((a,c)=>a+(c[k]||0),0)/1024).toFixed(1)
  const mem=chips.every(c=>c.total!==null)?sum('used')+' / '+sum('total')+' GiB':'—'
  return '利用率 '+avg+'   ·   HBM '+mem
}
function card(s:Server){
  const name=s.name,r=read(data)[name],chips=r?.chips||[]
  const active=chips.filter(c=>c.processes>0||Number(c.util)>0).length
  const bad=chips.some(c=>c.health!=='OK')
  const waiting=read(pending).includes(name)
  const unknown=chips.some(c=>c.util===null)
  const status=waiting?'查询中':!r?'未查询':r.error?'失败':bad?'健康告警':unknown?'采样不全':active+' / '+chips.length+' 活跃'
  const expanded=read(open)===name
  return <Card>
    <Stack gap="xs">
      <Row justify="between" gap="xs">
        <Text weight="semibold" size="sm">{name}</Text>
        <IconButton icon="refresh" label={'仅刷新此台 · '+name} variant="outline" size="sm" disabled={read(busy)} onPress={()=>refresh([s])}/>
      </Row>
      <Text muted size="xs">{s.group+' / '+s.model+(r?'  ·  '+new Date(r.at).toLocaleTimeString():'')}</Text>
      <Row justify="between" gap="xs" wrap>
        <Badge tone={waiting||!r?'neutral':r.error||bad?'danger':unknown?'warning':active?'accent':'success'}>{status}</Badge>
        {r&&!waiting?<Button size="sm" variant="ghost" onPress={()=>set(open,expanded?'':name)}>{expanded?'收起':'详情'}</Button>:null}
      </Row>
      {!waiting&&chips.length>0?<Stack gap="xs">
        <Text size="xs">{metrics(chips).split('   ·   ')[0]+'  ·  '+chips.reduce((n,c)=>n+c.processes,0)+' 个进程'}</Text>
        <Text size="xs" muted>{metrics(chips).split('   ·   ')[1]}</Text>
      </Stack>:null}
      {expanded&&!waiting?<Stack gap="sm">
        {r?.error?<Text tone="warning">{r.error}</Text>:null}
        {chips.map(c=><Stack gap="xs">
          <Text size="sm" weight="medium">{'NPU '+c.id+'  '+c.health+' · '+c.processes+' 个进程'}</Text>
          <Text size="xs">{metrics([c])}</Text>
        </Stack>)}
      </Stack>:null}
    </Stack>
  </Card>
}
export default function Panel(){
  const list=visible(),all=read(fleet),chosen=read(picked)
  const groups=[...new Set(all.map(s=>s.group))]
  const samples=list.map(s=>read(data)[s.name]).filter(Boolean)
  const errors=samples.filter(s=>s.error).length
  const managing=read(edit)
  return <Stack gap="md">
    <Row justify="between">
      <Heading>Ascend</Heading>
      <Button size="sm" variant="outline" onPress={()=>{set(edit,!managing);set(picked,[])}}>{managing?'取消':'管理分组'}</Button>
    </Row>
    <Row gap="xs" wrap>
      {['','A3','A5'].map(m=><Button size="sm" variant={read(model)===m?'solid':'outline'} onPress={()=>set(model,m)}>{(m||'全部')+' '+all.filter(s=>!m||s.model===m).length}</Button>)}
    </Row>
    <Select label="服务器组" labelHidden value={'g'+read(group)} options={['',...groups].map(g=>({value:'g'+g,label:g||'全部分组'}))} onChange={v=>set(group,v.slice(1))}/>
    <Input label="搜索别名" labelHidden type="search" placeholder="搜索 SSH 别名" value={read(query)} onChange={v=>set(query,v)}/>
    {read(message)?<Text tone="warning">{read(message)}</Text>:null}
    {managing?<Stack gap="sm">
      <Input label="目标组名 · 留空恢复默认组" maxLength={32} value={read(draft)} onChange={v=>set(draft,v)}/>
      <Row wrap>
        <Button variant="outline" onPress={()=>set(picked,list.map(s=>s.name))}>全选当前</Button>
        <Button disabled={!chosen.length} onPress={save}>{'保存分组 ('+chosen.length+')'}</Button>
      </Row>
      {list.map(s=><Checkbox label={s.name} description={s.group} checked={chosen.includes(s.name)} onChange={v=>update(picked,p=>v?[...p,s.name]:p.filter(n=>n!==s.name))}/>)}
    </Stack>:<Stack gap="sm">
      <Row justify="between" wrap>
        <Button icon="refresh" disabled={!list.length||read(busy)} onPress={()=>refresh(list)}>{read(busy)?'剩余 '+read(pending).length:'查询 '+list.length+' 台'}</Button>
        <Switch label="每 60 秒" checked={read(auto)} onChange={v=>{set(auto,v);if(v)void refresh(list)}}/>
      </Row>
      <Text muted size="xs">{'最近采样   '+(samples.length-errors)+' 成功   /   '+errors+' 失败   /   '+(list.length-samples.length)+' 未查'}</Text>
      <Text muted size="xs">活跃指利用率非零或检测到进程。</Text>
      {list.map(card)}
    </Stack>}
    {!list.length?<Text muted>{all.length?'没有匹配的服务器':'未发现 A3 / A5 SSH 别名'}</Text>:null}
    <Button variant="ghost" onPress={()=>{set(group,'');set(picked,[]);void reload()}}>重读 SSH 配置</Button>
  </Stack>
}
