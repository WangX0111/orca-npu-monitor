import {assert,test} from 'orca/testing'
import {parse} from './parse'
import {discover,select} from './inventory'

test('explicit SSH aliases, de-duplication and combined filters',()=>{
  const list=discover('Host demo-a3-1 demo-a5-2\nHost demo-a3-* example.invalid\nHost demo-a3-1\nHost red-a5-3',{'demo-a5-2':'night'})
  assert.equal(list.length,3)
  assert.deepEqual(select(list,'A5','night','DEMO'),[{name:'demo-a5-2',model:'A5',group:'night'}])
  assert.equal(select(list,'A3','night','').length,0)
})
test('compact: chip metrics, HBM, process count',()=>{
 const raw='| 0  DemoChip | OK | 89 39 0 / 0 |\n| 0 | 0000:01:00.0 | 42 0 / 0 512 / 65536 |\n| NPU Chip | Process id | Process name |\n| 0 0 | 123 | python |'
 assert.deepEqual(parse(raw),[{id:'0.0',health:'OK',util:42,used:512,total:65536,processes:1}])
})
test('wide and unavailable readings',()=>{
 const chip=parse('| 5 | 1 | 910 | OK | bus | 93 | N/A | 44 | 0 / 0 | 0 / 0 | 2048 / 65536 |')[0]
 assert.equal(chip.util,null)
 assert.equal(chip.used,2048)
 let failed=false
 try{parse('error')}catch{failed=true}
 assert.equal(failed,true)
})


test('Ascend950DT split rows and device process table',()=>{
 const raw='| 0 | Ascend950DT | OK | 300.0 45 0 / 0 |\n| | | NA | 0 0 / 0 4096 / 98304 |\n| NPU ID | Process id | Process name |\n| 0 | 123 | python |'
 assert.deepEqual(parse(raw),[{id:'0',health:'OK',util:0,used:4096,total:98304,processes:1}])
})
