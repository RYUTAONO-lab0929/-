import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {run} from '../../tools/music/orders.mjs'

function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'island-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  mkdirSync(join(root,'data'))
  for(const name of ['music-orders','cues']){
    const data=JSON.parse(readFileSync(new URL('../../data/'+name+'.json',import.meta.url)))
    for(const o of data.orders??[]) Object.assign(o,{status:'planned',providerJobId:null,model:null,candidates:[]})
    for(const c of data.cues??[]) c.path=null
    writeFileSync(join(root,'data',name+'.json'),JSON.stringify(data))
  }
  const read=name=>JSON.parse(readFileSync(join(root,'data',name+'.json')))
  return {root,read,call:(...args)=>run(args,root),ids:read('music-orders').orders.map(o=>o.orderId)}
}
test('dry plan, all candidates and no implicit price',t=>{
  const {call,ids}=fixture(t)
  assert.equal(new Set(ids).size,57)
  assert.equal(call('plan').total.credits,'不明')
  const p=call('plan','--credits-per-request','5','--songs-per-request','2','--downloads-per-month','10')
  assert.deepEqual(p.total,{orders:57,requests:57,credits:285,candidates:114,downloadMonths:12})
  assert.equal(p.pilot.orders,3)
  assert.equal(p.m1.orders,26)
  assert.equal(p.m2.orders,28)
  assert.equal(call('next'),null)
})
test('atomic approval, uncertain jobs and duplicate submissions',t=>{
  const {call,ids:[a,b]}=fixture(t)
  assert.throws(()=>call('approve',a,a))
  assert.equal(call('next'),null)
  assert.throws(()=>call('mark',a,'submitted'))
  call('approve',a,b)
  assert.equal(call('next').orderId,a)
  assert.throws(()=>call('mark',a,'generated'))
  call('mark',a,'submitted')
  assert.throws(()=>call('next'),/照会/)
  assert.throws(()=>call('mark',b,'submitted'),/照会/)
  assert.throws(()=>call('mark',a,'submitted'))
  call('mark',a,'submitted','--job','J1','--model','M')
  assert.throws(()=>call('mark',a,'submitted','--job','J1'))
  assert.throws(()=>call('mark',b,'submitted','--job','J1'))
  assert.equal(call('next').orderId,b)
  assert.throws(()=>call('mark',a,'downloaded'))
  call('mark',a,'rejected')
  assert.throws(()=>call('approve',a))
})
test('measure and import temporary audio only after download',t=>{
  const {root,read,call,ids:[id]}=fixture(t)
  const file=join(root,'tone.wav')
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=2',file])
  const args=['import',id,file,'--bpm','100','--key','A','--loop-start','0.2',
    '--rights-plan','test','--rights-url','https://example.invalid','--downloaded-on','2026-12-22','--loop-end']
  assert.throws(()=>call(...args,'1.8'))
  call('approve',id)
  call('mark',id,'submitted','--job','job1','--model','test')
  call('mark',id,'generated')
  call('mark',id,'downloaded')
  assert.throws(()=>call(...args,'3'),/loop/)
  call(...args,'1.8')
  const o=read('music-orders').orders[0]
  const cue=read('cues').cues.find(c=>c.id===o.cueId)
  const hash=createHash('sha256').update(readFileSync(file)).digest('hex')
  assert.equal(o.status,'imported')
  assert.equal(o.sha256,hash)
  assert.equal(cue.path,'assets/music/'+hash.slice(0,12)+'.wav')
  assert.deepEqual(readFileSync(join(root,cue.path)),readFileSync(file))
  assert.equal(cue.duration,2)
  assert.equal(cue.loopStartSample,8820)
  assert.ok(cue.loudnessLUFS<0 && cue.peakDbTP<0)
  assert.equal(cue.rights.plan,'test')
  assert.throws(()=>call(...args,'1.8'))
})
test('batch reserve keeps one stable key per order and never re-sends',t=>{
  const {call,ids:[a,b,c]}=fixture(t)
  assert.throws(()=>call('reserve',a,'--model','M'))
  call('approve',a,b,c)
  assert.throws(()=>call('reserve',a))
  call('reserve',a,b,'--model','M')
  assert.throws(()=>call('reserve',a,'--model','M'),/再送禁止/)
  assert.throws(()=>call('reserve',c,'--model','M'),/再送禁止/)
  call('mark',a,'submitted','--job','J1')
  assert.throws(()=>call('reserve',c,'--model','M'),/再送禁止/)
  call('mark',b,'submitted','--job','J2')
  assert.throws(()=>call('reserve',a,'--model','M'))
  call('reserve',c,'--model','M')
})
