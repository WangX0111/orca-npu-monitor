import {assert,mockHost,mount,test} from 'orca/testing'
import * as panel from './panel'
test('filters and queries only matching aliases',async()=>{
 const calls:string[]=[]
 const host=mockHost({requests:{
 inventory:()=>[{name:'demo-a3-1',model:'A3',group:'demo'},{name:'demo-a5-2',model:'A5',group:'demo'}],
 sample:({name})=>{calls.push(name);return {at:123,chips:[{id:'0.0',health:'OK',util:32,used:1024,total:65536,processes:1}]}}
 }})
 const v=await mount(panel,{host})
 await v.press({text:'A5 1'})
 await v.press({text:'查询 1 台'})
 assert.deepEqual(calls,['demo-a5-2'])
 assert.equal(!!v.find({text:/NPU 0.0/}),false)
 await v.press({text:'详情'})
 assert.equal(!!v.find({text:/NPU 0.0/}),true)
 await v.press({label:'仅刷新此台 · demo-a5-2'})
 assert.equal(!!v.find({text:/NPU 0.0/}),false)
 assert.deepEqual(calls,['demo-a5-2','demo-a5-2'])
 assert.deepEqual(v.errors,[])
 await v.unmount()
})
