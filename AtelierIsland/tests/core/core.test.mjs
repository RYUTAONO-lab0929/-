import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,dispatch,makeClock,publicOffers,hintsFor} from '../../src/core/index.js'
import {data} from './fixtures.mjs'

const clock = makeClock(Date.UTC(2026,11,31,14,59),'Asia/Tokyo')
const start = (seed=0) => createGame({seed,clock,data})
function freeze(value) {
  if (value && typeof value==='object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}
function play(initial=start()) {
  let s=initial
  return {
    get state(){return s},
    act(type,fields={},error=null,now=clock) {
      const result=dispatch(freeze(s),freeze({type,...fields}),{clock:now,data:freeze(data)})
      assert.equal(result.ok,!error,type+' '+JSON.stringify(result.error))
      if(error) {
        assert.equal(result.error.code,error)
        assert.equal(result.state,s)
      }
      s=result.state
      return result.events
    }
  }
}
function sample(variant) {
  for(let seed=0;seed<500;seed++) {
    const s=start(seed)
    const item=s.instances.find(i=>i.variantId===variant.id)
    if(item) return {g:play(s),instanceId:item.id,offerId:s.offers.find(o=>o.instanceId===item.id).id}
  }
  assert.fail(variant.id)
}
function buy({g,offerId},verdict='original',points=[],txId='buy') {
  g.act('guess.record',{offerId,verdict,points,reason:'線の形'})
  g.act('offer.buy',{offerId,txId})
}
for(const v of data.variants) for(const verdict of ['original','altered']) {
  test(v.id+' '+v.truth+' / '+verdict,()=>{
    const p=sample(v)
    const r=v.regions[0]
    buy(p,verdict,r?[{x:r.x+.05,y:.4}]:[])
    const [event]=p.g.act('appraise',{instanceId:p.instanceId})
    assert.equal(event.type,'appraised')
    assert.equal(event.truth,v.truth)
    assert.equal(event.correct,v.truth===verdict)
    assert.equal(event.regionHit,!!r)
  })
}

import {serialize,parseSave,validateSave,createSaveStore} from '../../src/core/index.js'
test('500 seeds, stable public view and hints',()=>{
  for(let seed=0;seed<500;seed++) {
    const s=start(seed)
    assert.equal(s.offers.length,3)
    assert.ok(s.instances.some(i=>data.variants.some(v=>v.id===i.variantId&&v.truth==='original')))
    assert.deepEqual(start(seed).instances,s.instances)
    assert.deepEqual(parseSave(serialize(s)).instances,s.instances)
    assert.doesNotMatch(JSON.stringify(publicOffers(s,data)),/truth|altered|variantId|regions/)
  }
  const g=play(), offerId='o1'
  assert.deepEqual(hintsFor(g.state,data,offerId),[])
  for(let i=0;i<4;i++) g.act('hint.reveal',{offerId})
  assert.deepEqual(hintsFor(g.state,data,offerId),data.variants[0].hints)
  buy({g,offerId},'altered')
  assert.doesNotMatch(JSON.stringify(publicOffers(g.state,data)),/truth|altered|variantId|regions/)
})
for(const [x,hit] of [[.19,true],[.1,false]]) test('region margin '+x,()=>{
  const p=sample(data.variants[1])
  buy(p,'altered',[{x,y:.4}])
  assert.equal(p.g.act('appraise',{instanceId:p.instanceId})[0].regionHit,hit)
})
test('funds and replay',()=>{
  const offerId='o1', action={offerId,txId:'buy'}
  const g=play({...start(),wallet:499})
  g.act('offer.buy',action,'NO_GUESS')
  g.act('guess.record',{offerId,verdict:'original'})
  g.act('offer.buy',action,'NO_FUNDS')
  const h=play()
  buy({g:h,offerId})
  h.act('offer.buy',action)
  h.act('offer.buy',{offerId,txId:'other'},'SOLD')
  h.act('guess.record',{offerId,verdict:'altered'},'SOLD')
  assert.equal(h.state.wallet,1000)
})
function appraised(index=0) {
  const p=sample(data.variants[index])
  buy(p)
  p.g.act('appraise',{instanceId:p.instanceId})
  return p
}
test('return and retry',()=>{
  const p=appraised(1), {g,instanceId,offerId}=p
  const action={instanceId,txId:'refund'}
  g.act('instance.return',action)
  g.act('instance.return',action)
  g.act('instance.return',{instanceId,txId:'again'},'NOT_OWNED')
  assert.equal(g.state.wallet,1500)
  g.act('offer.buy',{offerId,txId:'new'},'NO_GUESS')
  buy(p,'altered',[],'new')
  g.act('instance.return',action)
  assert.equal(g.state.wallet,1000)
  assert.equal(g.act('appraise',{instanceId})[0].correct,true)
})
test('sell once, donation and loan',()=>{
  const {g,instanceId}=appraised()
  const loan=structuredClone(g.state)
  loan.instances.find(i=>i.id===instanceId).loan='museum'
  play(loan).act('instance.sell',{instanceId,txId:'x'},'IN_USE')
  const h=play(g.state)
  h.act('instance.donate',{instanceId,txId:'d'})
  h.act('instance.sell',{instanceId,txId:'s'},'NOT_OWNED')
  g.act('instance.sell',{instanceId,txId:'s'})
  g.act('instance.sell',{instanceId,txId:'s2'},'NOT_OWNED')
  assert.equal(g.state.wallet,1500)
})
test('exit, route and detour',()=>{
  const g=play(), bench={kind:'bench',x:5,z:4,w:2,d:1,rot:0}
  for(const patch of [{z:7},{w:10},{z:1.2}]) g.act('furniture.place',{...bench,...patch},'BLOCKED_EXIT')
  g.act('furniture.place',bench)
  g.act('furniture.remove',{id:g.state.furniture[0].id})
  assert.deepEqual(g.state.furniture,[])
})
function open(g,instanceId,first=true) {
  const [{id}]=g.act('exhibit.create',{instanceId})
  g.act('exhibit.update',{id,patch:{fee:100,light:{angle:40},labels:[]}})
  g.act('exhibit.preview',{id})
  g.act('exhibit.back',{id})
  g.act('exhibit.preview',{id})
  const events=g.act('exhibit.open',{id})
  assert.equal(events.filter(e=>e.type==='visit.scheduled'&&e.resident==='ryumi').length,first?1:0)
  return id
}
const visitor={resident:'ryumi',exhibitionId:'e1'}
test('settle once and schedule only first visit',()=>{
  const {g,instanceId}=appraised()
  const id=open(g,instanceId)
  g.act('instance.sell',{instanceId,txId:'s'},'IN_USE')
  g.act('visit.complete',visitor)
  g.act('visit.complete',visitor,'VISITED')
  g.act('exhibit.close',{id})
  g.act('exhibit.close',{id},'NOT_OPEN')
  assert.equal(g.state.wallet,1100)
  open(g,instanceId,false)
  assert.equal(g.state.memories.length,1)
})
test('study label survives edit',()=>{
  const {g,instanceId}=appraised(1)
  open(g,instanceId)
  const [ex]=g.state.exhibitions
  assert.equal(ex.kind,'study')
  assert.match(JSON.stringify(ex.labels),/模写研究/)
  g.act('instance.return',{instanceId,txId:'r'},'IN_USE')
})

const tokyo=delta=>makeClock(clock.epochMs+delta,'Asia/Tokyo')
function visited(index=0) {
  const {g,instanceId}=appraised(index)
  open(g,instanceId)
  g.act('visit.complete',visitor)
  return play(parseSave(serialize(g.state)))
}
for(const [i,art] of data.artworks.entries()) test('23:59, postcard and rollback '+art.id,()=>{
  const g=visited(i*2)
  g.act('tick')
  assert.equal(g.state.mail.length,0)
  const midnight=tokyo(60000)
  assert.equal(midnight.hour,0)
  assert.equal(midnight.dayKey,'2027-01-01')
  g.act('tick',{},null,midnight)
  const [mail]=g.state.mail
  assert.equal(mail.hue,art.hue)
  assert.equal(mail.artId,art.id)
  for(const str of [mail.text,g.state.exhibitions[0].visits[0].comment]) {
    for(const word of ['きらりん',art.tags[0],art.hue,art.highlights[0].title]) assert.ok(str.includes(word))
  }
  g.act('mail.read',{id:mail.id})
  const saved=parseSave(serialize(g.state))
  assert.deepEqual(saved,g.state)
  const h=play(saved)
  for(const now of [tokyo(-86400000),midnight,tokyo(86400001)]) h.act('tick',{},null,now)
  assert.deepEqual(h.state.mail,saved.mail)
  assert.equal(h.state.mail[0].read,true)
  assert.equal(h.state.wallet,saved.wallet)
  assert.deepEqual(h.state.instances,saved.instances)
})
test('long absence',()=>{
  const g=visited()
  g.act('tick',{},null,tokyo(3650*86400000))
  assert.equal(g.state.mail[0].day,'2027-01-01')
  assert.equal(Object.keys(g.state.processedDays).length,1)
  assert.equal(g.state.wallet,1000)
})
for(const [day,hour,after] of [['2026-03-08',7,3],['2026-11-01',6,1]]) test('New York '+day,()=>{
  const at=Date.parse(day+'T00:00Z')+hour*3600000
  const ny=ms=>makeClock(ms,'America/New_York')
  const before=ny(at-60000), next=ny(at)
  assert.deepEqual([before.hour,before.minute,next.hour,next.minute],[1,59,after,0])
  assert.equal(before.dayKey,next.dayKey)
  const s=structuredClone(visited().state)
  s.clock={lastEpochMs:at-86400000,lastDayKey:ny(at-86400000).dayKey}
  s.memories[0].day=s.clock.lastDayKey
  const g=play(s)
  g.act('tick',{},null,before)
  g.act('tick',{},null,next)
  assert.equal(g.state.mail.length,1)
  assert.equal(g.state.mail[0].day,day)
})
function storage() {
  const m=new Map()
  return {
    getItem:k=>m.get(k)??null,
    setItem(k,v){m.set(k,this.cut===k?v.slice(0,20):v)},
    removeItem:k=>m.delete(k)
  }
}
test('staging and backup recovery',()=>{
  const disk=storage(), store=createSaveStore(disk)
  assert.equal(store.load().error.code,'EMPTY')
  const old=start(), newer=visited().state
  store.save(old)
  disk.cut='atelier.save.tmp'
  assert.equal(store.save(newer).error.code,'WRITE_FAILED')
  assert.deepEqual(store.load().state,old)
  disk.cut='atelier.save'
  assert.equal(store.save(newer).error.code,'WRITE_FAILED')
  assert.equal(store.load().error.code,'INVALID_SAVE')
  disk.cut=null
  assert.deepEqual(store.restoreBackup().state,old)
  store.save(newer)
  assert.deepEqual(store.load().state,newer)
  assert.deepEqual(store.restoreBackup().state,old)
  assert.deepEqual(store.load().state,old)
})
test('never overwrite damaged saves',()=>{
  const disk=storage(), store=createSaveStore(disk)
  store.save(start())
  store.save(visited().state)
  for(const bad of ['{','null','{}',JSON.stringify({...start(),wallet:-1})]) {
    disk.setItem('atelier.save',bad)
    assert.equal(store.load().error.code,'INVALID_SAVE')
    assert.equal(store.save(start()).error.code,'INVALID_SAVE')
    assert.equal(disk.getItem('atelier.save'),bad)
  }
  assert.equal(validateSave(null),false)
  assert.deepEqual(store.restoreBackup().state,start())
})
test('profile, settings, position and exhibit persist together',()=>{
  const g=visited()
  g.act('profile.set',{name:'あお',islandName:'なみ'})
  g.act('settings.set',{patch:{captions:true}})
  g.act('player.move',{area:'gallery',x:5,z:6,heading:1})
  const disk=storage()
  assert.equal(createSaveStore(disk).save(freeze(g.state)).ok,true)
  const loaded=createSaveStore(disk).load()
  assert.equal(loaded.ok,true)
  assert.deepEqual(loaded.state,g.state)
  assert.equal(loaded.state.exhibitions[0].light.angle,40)
  assert.equal(loaded.state.instances[0].location,'wall')
  const h=play(loaded.state)
  assert.equal(h.act('tick',{},null,tokyo(60000))[0].type,'mail.arrived')
})
