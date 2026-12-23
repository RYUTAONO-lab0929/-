import assert from 'node:assert/strict'
import { readFileSync, readdirSync, openSync, writeFileSync, closeSync } from 'node:fs'
import { join } from 'node:path'
import * as core from '../../../AtelierIsland/src/core/index.js'
import * as lines from '../../../AtelierIsland/src/core/lines.js'
import { runStory, data } from '../../../AtelierIsland/tests/app/storyrun.mjs'
import { data as legacy } from '../../../AtelierIsland/tests/core/fixtures.mjs'
import { data as island, at, picture, people } from '../../../AtelierIsland/tests/core/island-fixture.mjs'

const root = new URL('../../../AtelierIsland/', import.meta.url)
const read = path => JSON.parse(readFileSync(new URL(path,root),'utf8'))
if (!process.argv[2]) throw Error('Pass a fresh temporary directory')
const fd = openSync(join(process.argv[2],'trace.jsonl'),'wx')
let bytes=0
function record(row) {
  const text=JSON.stringify(row)+'\n'
  bytes+=Buffer.byteLength(text)
  if (bytes>95_000_000) throw Error('trace size limit')
  writeFileSync(fd,text)
}
const codes=new Set(), counts={}
const fixture=structuredClone(island)
fixture.story.shops[0].wares.push({id:'supply',price:1000,itemId:'lamp'})
let label
function begin(name,seed,clock,data) {
  label=name
  counts[name]=0
  const state=core.createGame({seed,clock,data})
  record({kind:'start',name,seed,clock,data,state,likes:people.map(id=>core.giftLikes(data,id))})
  return state
}
let tick=0
const told=new Set()
function dispatch(s,action,ctx,expect) {
  const result=core.dispatch(s,action,ctx)
  const {state,events,error,ok}=result, {clock,data}=ctx
  if (error) codes.add(error.code)
  if (expect) {
    const actual={...events.find(e=>e.type==='appraised'),ok,error:error?.code,wallet:state.wallet,mailCount:state.mail.length}
    for (const k of Object.keys(expect)) assert.deepEqual(actual[k],expect[k],label+' '+k)
  }
  counts[label]++
  const views={
    story:core.storyView(state,data),shops:(data.story?.shops??[]).map(sh=>core.shopView(state,data,sh.id)),
    offers:core.publicOffers(state,data),hints:state.offers.map(o=>core.hintsFor(state,data,o.id)),
    visits:core.visitsDue(state,clock,data),visit:core.visitDue(state,clock,data),fame:data.tastes?core.reputation(state,data):null,
    fond:data.tastes?state.exhibitions.filter(e=>e.state==='open').map(e=>Object.keys(data.tastes.residents).map(id=>core.fondness(state,e,data,id))):[],
    known:core.knownWorks(state,data),valid:core.validateSave(state)
  }
  // 放送: 時刻、天気、前に聞いた日をいろいろに変えて、同じ話になるか
  const probe={hour:tick*7%24,news:[null,clock.dayKey,'2026-12-20',new Date(Date.parse(clock.dayKey)-864e5).toISOString().slice(0,10)][tick%4],skies:[0,1,2,3].map(i=>['clear','rain','snow'][(tick>>i)%3])}
  tick++
  if(data.news&&data.tastes) {
    const at={...clock,hour:probe.hour},heard=probe.news?{...state,settings:{...state.settings,news:probe.news}}:state
    views.news={due:core.newsDue(heard,at),view:core.newsView(heard,data,at,probe.skies),hour:core.newsHour(heard,data,at),heard:core.newsHeard(at)}
    for(const r of views.news.view.rows) { assert.ok(r.head&&r.text&&!/[{}]|undefined|NaN/.test(r.text),r.text); told.add(r.id) }
  } else views.news=null
  record({kind:'step',probe,action,clock,result,views,expect,serialized:views.valid?core.serialize(state):null})
  return result
}

// 偽物を信じて買う、見立てを当てる、日がたつ、の三つで、信用となかよし度と来館の計算が合うか
{
  const day=n=>core.makeClock(Date.UTC(2026,11,1+n,3),'Asia/Tokyo'); let s=begin('fooled',11,day(0),data),n=0,tx=0,fell=0,rose=0
  const go=(type,f={})=>{const r=dispatch(s,{type,txId:'f'+ ++tx,...f},{clock:day(n),data}); if(r.ok) s=r.state; return r}
  go('talk',{resident:'perne'}); go('talk',{resident:'mimosa'})
  for (let ship=0;ship<14;ship++) {
    for (const o of s.offers.filter(o=>o.status==='forSale').slice(0,3)) {
      go('guess.record',{offerId:o.id,verdict:ship%5===4?core.dent(s,data)?data.variants.find(v=>v.id===s.instances.find(i=>i.id===o.instanceId).variantId).truth:'altered':'original',points:[],reason:''}); go('offer.buy',{offerId:o.id})
      const before=core.dent(s,data); go('appraise',{instanceId:o.instanceId}); if(core.dent(s,data)>before) fell++; if(core.dent(s,data)<before) rose++
      if (s.appraisals[o.instanceId]?.truth==='altered') go('instance.return',{instanceId:o.instanceId}); else if (s.residents.ryumi.firstVisitDone) go('instance.sell',{instanceId:o.instanceId}); else if (!s.exhibitions.length) { go('exhibit.create',{instanceId:o.instanceId}); go('exhibit.preview',{id:'e1'}); go('exhibit.open',{id:'e1'}) }
    }
    for (const v of core.visitsDue(s,day(n),data)) go('visit.complete',v)
    n+=ship%3?1:4; go('tick'); go('shipment.next')
  }
  assert.ok(fell>=3&&rose>=1,`信用が動いていない ${fell} ${rose}`)
}

// Re-bind only the dependencies of the exported driver, keeping its loops and failed attempts intact.
const driver=Function('core','data','"use strict"; return ('+runStory.toString()+')')({
  ...core,createGame:({seed,clock,data})=>begin('story-'+seed,seed,clock,data),dispatch
},data)
for (const seed of [3,4,77]) {
  const result=driver({seed})
  assert.equal(result.state.story.finished,true)
  assert.deepEqual(result,runStory({seed}))
  // 物語のあと24日。壁・光・曲・入館料を変えながら、来た住民みんなの感想と評判を突き合わせる
  let g=result.state, day=0, n=0
  const T=data.tastes, came=new Set(), pick=(o,i)=>Object.keys(o)[i%Object.keys(o).length]
  const from=g.clock.lastEpochMs, act=(type,fields)=>{
    const clock=core.makeClock(from+day*86400000,'Asia/Tokyo'), r=dispatch(g,{type,txId:'after'+ ++n,...fields},{clock,data})
    assert.ok(r.ok,type+' '+r.error?.code); g=r.state
  }
  for (const id of Object.values(core.arrivals)) assert.ok(g.unlocks.includes(id),id)
  for (day=1;day<=24;day++) {
    if (day%4===1) {
      for (const e of g.exhibitions.filter(e=>e.state==='open')) act('exhibit.close',{id:e.id})
      const free=g.instances.filter(i=>i.owner==='player'&&i.location==='bag'&&g.appraisals[i.id])
      const works=free.filter((i,k)=>free.findIndex(x=>x.artId===i.artId)===k).slice(0,2), k=day>>2
      assert.ok(works.length); act('exhibit.create',works.length>1?{room:'museum',instanceIds:works.map(i=>i.id)}:{instanceId:works[0].id})
      const {id}=g.exhibitions.at(-1)
      act('exhibit.update',{id,patch:{wallColor:pick(T.walls,k),floor:pick(T.floors,k),music:pick(T.songs,k),fee:[0,50,100,200,300,0][k],light:{intensity:[.5,1,1.5][k%3],temperature:[3000,4000,6000][k%3]}}})
      act('exhibit.preview',{id}); act('exhibit.open',{id})
    }
    for (let due;(due=core.visitsDue(g,core.makeClock(from+day*86400000,'Asia/Tokyo'),data)).length;) { came.add(due[0].resident); act('visit.complete',due[0]) }
  }
  console.log('その後の来訪', seed, came.size+'人', JSON.stringify(core.reputation(g,data)))
}

let old
for (const file of readdirSync(new URL('tests/contracts/',root)).filter(f=>f.endsWith('.json')).sort()) {
  const spec=read('tests/contracts/'+file)
  let clock=spec.clock, s=begin(file,spec.seed,clock,legacy)
  for (const step of spec.steps) {
    clock=step.clock??clock
    s=dispatch(s,step.action,{clock,data:legacy},step.expect).state
  }
  if (file==='visit.json') old=structuredClone(s)
}
old.schemaVersion=1
for (const k of 'shipment items tools gathered creations story projects decor painting requests'.split(' ')) delete old[k]
old.residents={ryumi:{firstVisitDone:true}}
delete old.exhibitions[0].room
old.mail[0].read=true
record({kind:'migration',old,expected:core.parseSave(JSON.stringify(old))})

let s, serial=0, clock=at()
function start(name,seed=0) { s=begin(name,seed,clock,fixture) }
function go(type,fields={},code) {
  const r=dispatch(s,{type,txId:'x'+ ++serial,...fields},{clock,data:fixture})
  assert.equal(r.error?.code,code,type+' '+JSON.stringify(r.error))
  s=r.state
}
function buy(o) {
  go('guess.record',{offerId:o.id,verdict:'original'})
  go('offer.buy',{offerId:o.id})
}
const i={instanceId:'i1'},e={id:'e1'},v={exhibitionId:'e1',resident:'ryumi'}
start('errors')
go('unknown',{},'UNKNOWN_ACTION')
go('offer.buy',{txId:null},'INVALID_TX')
go('offer.buy',{offerId:'o9'},'NOT_FOUND')
go('offer.buy',{offerId:'o1'},'NO_GUESS')
go('player.move',{},'INVALID')
go('appraise',i,'NOT_OWNED')
go('exhibit.create',i,'UNAVAILABLE')
go('exhibit.close',e,'NOT_OPEN')
go('shipment.next',{},'STILL_FOR_SALE')
go('festival.open',{},'NOT_UNLOCKED')
go('craft',{recipeId:'mix'},'NO_ITEMS')
go('gather',{spotId:'night'},'WRONG_TIME')
go('decor.place',{kind:'lamp',x:4,z:5},'BLOCKED')
go('furniture.place',{kind:'table',x:5,z:4,w:10,d:1},'BLOCKED_EXIT')
go('furniture.place',{kind:'chair',x:2,z:3,w:1,d:1,rot:1.25})
go('furniture.remove',{id:'f1'})
go('hint.reveal',{offerId:'o1'})
buy(s.offers[0])
go('hint.reveal',{offerId:'o1'},'SOLD')
go('instance.sell',i,'NOT_AUTHENTIC')
go('appraise',i)
go('appraise',i,'APPRAISED')
go('instance.return',i,'NOT_RETURNABLE')
go('shop.buy',{wareId:'supply'})
go('shop.buy',{wareId:'supply'},'NO_FUNDS')
go('instance.donate',i,'LAST_PIECE')
go('exhibit.create',i)
go('exhibit.update',{...e,patch:{title:'試作',light:{angle:45},fee:50}})
go('exhibit.preview',e)
go('instance.sell',i,'IN_USE')
go('exhibit.back',e)
go('exhibit.preview',e)
go('exhibit.open',e)
go('visit.complete',{...v,resident:'mimosa'},'NOT_DUE')
go('visit.complete',v)
go('visit.complete',v,'VISITED')
go('exhibit.close',e)
go('exhibit.create',i)
go('exhibit.discard',{id:'e2'})
go('instance.donate',i)
go('decor.place',{kind:'lamp',x:10,z:10})
go('decor.remove',{id:'d1'})
go('tick')
go('gather',{spotId:'field'})
go('gather',{spotId:'field'},'GATHERED')
go('request.done',{id:s.requests[0].id})
go('request.done',{id:s.requests[0].id},'DONE')
go('gather',{spotId:'garden'})
go('resident.gift',{resident:'ryumi',itemId:'flower'})
go('resident.gift',{resident:'ryumi',itemId:'flower'},'GIFTED')
go('creation.save',picture)
go('creation.sell',{id:'c1'})
go('creation.save',picture)
go('creation.sell',{id:'c2'},'SOLD_TODAY')
go('creation.sell',{id:'c1'},'NOT_OWNED')
go('fish.land',{hit:true,spotId:'sea'})
go('item.sell',{itemId:'fish',n:1})
go('settings.set',{patch:{keys:{a:'b'},volumes:[1,0.00001]},txId:'__proto__'})
go('player.move',{area:'gallery',x:1,z:0,heading:0,txId:undefined})
clock=at(1)
go('tick')
go('mail.read',{id:'ryumi-postcard'})
clock=at()
go('tick')
start('shipments',-4294967297)
for (let j=0;j<2;j++) {
  if (j) {
    // One drawing plus five fish covers the second shipment.
    go('creation.save',picture)
    go('creation.sell',{id:'c1'})
    for (let n=0;n<5;n++) { go('fish.land',{hit:true,spotId:'sea'}); go('item.sell',{itemId:'fish',n:1}) }
  }
  for (const o of s.offers.slice(0,3)) buy(o)
  go('shipment.next')
}
go('shipment.next',{},'COME_TOMORROW')
start('return')
buy(s.offers[2])
go('appraise',{instanceId:'i3'})
go('exhibit.create',{instanceId:'i3'})
go('exhibit.update',{id:'e1',patch:{labels:['真作 おためし']}})
clock=at(3)
go('shipment.next')
go('instance.return',{instanceId:'i3'})
buy(s.offers[0])
for (const o of s.offers.slice(1,3)) buy(o)
for (const o of s.offers.slice(0,3)) go('appraise',{instanceId:o.instanceId})
go('instance.sell',{instanceId:s.instances.find(i=>s.appraisals[i.id]?.truth==='original').id})

const valid=core.createGame({seed:0,clock,data:legacy})
for (const mutate of [
  s=>s.wallet=-1,s=>s.offers[0].price=499,s=>s.residents.ryumi.firstVisitDone=true,s=>s.story.counts.borrow=1,
  s=>s.instances[1].variantId='missing',s=>s.clock.lastDayKey='2026-02-29',s=>s.tools=['a','a'],
  s=>s.settings=[],s=>s.story.seen.bad=clock.dayKey,s=>s.transactions.test={},s=>s.items.x=0
]) {
  const state=structuredClone(valid)
  mutate(state)
  record({kind:'validate',state,valid:core.validateSave(state),known:core.knownWorks(state,legacy),data:legacy})
}

const slots=new Map()
let fail=false
const storage={getItem:k=>slots.get(k)??null,setItem(k,v){if(!fail)slots.set(k,v)},removeItem:k=>slots.delete(k)}
const stores=[core.createSaveStore(storage),core.createSaveStore(storage)]
const updated={...valid,wallet:2000}
function store(index,op,arg) {
  if (op==='break') slots.set('atelier.save','{')
  else if (op==='fault') fail=arg
  const result=op==='break'||op==='fault'?null:stores[index][op](arg)
  if (result?.error) codes.add(result.error.code)
  record({kind:'store',index,op,arg,result,slots:Object.fromEntries(slots)})
}
store(0,'load')
store(0,'save',valid)
store(1,'load')
store(0,'save',updated)
store(0,'save',updated)
store(1,'save',valid)
store(0,'peekBackup')
store(0,'break')
store(0,'load')
store(0,'save',valid)
store(0,'restoreBackup')
store(0,'fault',true)
store(0,'save',updated)
store(0,'fault',false)
store(0,'startOver','1')
store(0,'break')
store(0,'startOver','2')
store(0,'save',{...valid,wallet:-1})

const index=read('data/lines/index.json')
for (const resident of people) {
  for (const topic of [undefined,'day','art','gift','festival','missing']) {
    const artId=data.artworks[0].id
    const query={resident,topic,artId,seed:'夜\u{1f30a}A',context:{month:12,hour:23,unlocks:['museum'],artId,chapter:7,friendship:4,weather:'clear',area:'outdoor'}}
    const paths=lines.shardPaths(index,query),shards=paths.map(read).reverse()
    const recent=[],picks=[]
    for(let seed=0;seed<5;seed++) {
      const q={...query,recent:[...recent],seed:seed||query.seed}
      const line=lines.pickLine(shards,q)
      picks.push({q,line})
      if (line) recent.push(line.id)
    }
    record({kind:'lines',index,query,paths,shards,picks})
  }
}
const shards=[{resident:'r',topic:'day',strings:['a','b'],whens:[{season:['夏'],hours:[22,4],notUnlocks:['a']},{}],
  entries:[['r.d.a-b.c',1,[0],0],['r.d.a-d.e',1,[1],1]]}]
const q={resident:'r',seed:77,context:{month:12,hemisphere:'south',hour:1,unlocks:[]},recent:['r.d.a-d.e','r.d.a-b.c']}
record({kind:'lines',index:{shards:[]},query:q,paths:[],shards,picks:[{q,line:lines.pickLine(shards,q)}]})
for (const zone of ['UTC','Asia/Tokyo','America/New_York','Europe/Paris','Asia/Kathmandu'])
  for (const ms of [-1,0,Date.UTC(2026,2,8,6,59),Date.UTC(2026,2,8,7),Date.UTC(2026,10,1,6)])
    record({kind:'clock',zone,clock:core.makeClock(ms,zone)})
assert.throws(()=>core.makeClock(0.5,'UTC'),/INVALID_CLOCK/)
record({kind:'invalidClock',epochMs:0.5,zone:'UTC',code:'INVALID_CLOCK'})
codes.add('INVALID_CLOCK')
const numbers=[-0,1.0,0.125,0.000001,1e-7,1e20,1e21,1.2345678901234567,Number.MIN_VALUE,Number.MAX_VALUE]
const strings=['\u0000','\n\r\t\b\f','\ud800','\udfff','\u{1f30a}','\\','"']
const json={numbers,strings,nested:[true,false,null,{},[]]}
record({kind:'json',json,text:JSON.stringify(json)})
for (const name of ['index','story','economy','gallery','residents','shipment','save']) {
  const src=readFileSync(new URL('src/core/'+name+'.js',root),'utf8')
  for (const [,code] of src.matchAll(/'([A-Z_]+)'/g))
    assert(codes.has(code),'missing error '+code)
}
assert.deepEqual(Object.keys(data.news.heads).filter(k=>!told.has(k)),[],'一度も話していない知らせ')
record({kind:'end',steps:Object.values(counts).reduce((a,b)=>a+b,0),codes:[...codes].sort()})
closeSync(fd)
console.log({counts,bytes,codes:[...codes].sort()})
