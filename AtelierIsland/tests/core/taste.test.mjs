import {test} from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'
import {createGame,parseSave,reputation,fondness,serialize,visitsDue,dispatch} from '../../src/core/index.js'
import {people,arrivals,founders} from '../../src/core/rules.js'; import {chance,reaction,themed} from '../../src/core/taste.js'
const j=n=>JSON.parse(readFileSync(new URL('../../data/'+n+'.json',import.meta.url)))
const data={artworks:j('artworks').artworks,variants:j('variants').variants,tastes:j('tastes'),reactions:j('reactions'),story:j('story'),items:j('items'),talk:j('talk'),voices:j('voices'),island:j('island')}
const T=data.tastes, clock=(d=1)=>({epochMs:Date.UTC(2026,11,d,3),dayKey:`2026-12-${String(d).padStart(2,'0')}`,hour:12,minute:0,month:12})
const show=(ids,over={})=>{
  const s=createGame({seed:3,clock:clock(),data}); s.unlocks=[...new Set(Object.values(arrivals)),'museum']
  s.instances=ids.map((artId,i)=>({id:'i'+(i+1),variantId:'v',artId,owner:'player',location:'wall',loan:null,transactionId:null}))
  const ex={id:'e1',room:ids.length>1?'museum':'gallery',kind:'authentic',theme:'',title:'展',period:1,placements:ids.map((_,i)=>({instanceId:'i'+(i+1),wall:'north',x:i+1,y:1.6,frame:'gold'})),
    labels:ids.map(()=>'真作'),wallColor:'#eee6d6',floor:'wood',light:{angle:30,temperature:4000,intensity:1},music:null,fee:0,state:'open',settled:false,visits:[],earnings:0,...over}
  s.exhibitions=[ex]; return {s,ex}
}
test('好みの台帳は、住民・作品・色・壁・曲・言葉がすべてそろう',()=>{
  assert.deepEqual(Object.keys(T.residents).sort(),[...people].sort()); assert.deepEqual(Object.keys(T.works).sort(),data.artworks.map(a=>a.id).sort())
  const hues=new Set(data.artworks.map(a=>a.hue)), cues=new Set(j('cues').cues.filter(c=>!/^(hour\.|title$|opening$)/.test(c.id)).slice(0,6).map(c=>c.id))
  for(const m of Object.values(T.works).flat()) assert.ok(T.motifs[m],m)
  for(const [id,t] of Object.entries(T.residents)) {
    assert.ok(t.hues.every(h=>hues.has(h))&&t.motifs.every(m=>T.motifs[m])&&t.walls.every(w=>T.walls[w])&&T.lights[t.light]&&T.floors[t.floor]&&T.songs[t.music]&&cues.has(t.music),id)
    const w=data.reactions[id]; for(const k of ['love','like','calm','theme','study']) assert.ok(w[k].length>=2,id+k)
    for(const k of ['hue','motif','wall','light','floor','music']) assert.ok(w.hints[k].every(x=>x.split('{'+k+'}').length===2),id+k)
    assert.ok(w.hints.theme.length&&w.hints.fee.length&&data.talk.residents[id].daily.length>=15,id)
  }
})
test('好みに合わせて飾るほど、お気に入り度も来る確率も上がる',()=>{
  for(const id of people) {
    const t=T.residents[id],[w]=t.walls,L=T.lights[t.light],light={angle:30,temperature:L.temperature?.[0]??4000,intensity:L.intensity?.[0]??1}
    const art=data.artworks.find(a=>t.hues.includes(a.hue)&&T.works[a.id].some(m=>t.motifs.includes(m))).id
    const other=data.artworks.find(a=>!t.hues.includes(a.hue)&&!T.works[a.id].some(m=>t.motifs.includes(m))).id
    const best=show([art],{wallColor:w,light,floor:t.floor,music:t.music,kind:t.kind??'authentic'}),odd=Object.keys(T.walls).find(c=>!t.walls.includes(c)),plain=show([other],{wallColor:odd,kind:t.kind==='authentic'?'study':'authentic'})
    const a=fondness(best.s,best.ex,data,id),b=fondness(plain.s,plain.ex,data,id)
    assert.equal(a.band,'love',id); assert.equal(b.band,'calm',id); assert.ok(b.score>=50&&chance(best.s,best.ex,data,id)>chance(plain.s,plain.ex,data,id))
    assert.equal(reaction(best.s,best.ex,data,id,'2026-12-01').hint,null); const say=reaction(plain.s,plain.ex,data,id,'2026-12-01'); assert.ok(say.hint&&!/[{}]|undefined/.test(say.hint),say.hint)
  }
})
test('入館料が気軽な額をこえると来にくくなり、上げるほど得にはならない',()=>{
  const take=fee=>people.reduce((n,id)=>{const {s,ex}=show(['gogh-straw-hat'],{fee});return n+fee*chance(s,ex,data,id)},0)
  for(const id of people) { const odds=[0,50,100,200,300].map(fee=>{const {s,ex}=show(['gogh-straw-hat'],{fee});return chance(s,ex,data,id)}); assert.deepEqual(odds,[...odds].sort((a,b)=>b-a)); assert.ok(odds.at(-1)>=T.visits.least) }
  assert.ok(take(300)<take(200)); assert.ok(take(100)>take(50))
  const {s,ex}=show(['gogh-straw-hat'],{fee:300}); assert.ok(data.reactions.coco.hints.fee.includes(reaction(s,ex,data,'coco','2026-12-01').hint))
})
test('色か作者か物がそろうと、そろいの展示になる',()=>{
  const arts=(...ids)=>ids.map(id=>data.artworks.find(a=>a.id===id))
  assert.ok(themed(arts('hokusai-great-wave','homer-breezing-up'),T)); assert.ok(themed(arts('gogh-straw-hat','gogh-farmhouse-provence'),T))
  assert.ok(!themed(arts('gogh-straw-hat','hokusai-great-wave'),T)); assert.ok(!themed(arts('gogh-straw-hat'),T))
})
test('一日に3人まで。リュミの最初の来訪が先。12人とも、いつかは来る',()=>{
  const {s}=show(['hokusai-great-wave','homer-breezing-up']),seen=new Set(); let g=s; s.residents.ryumi.firstVisitDone=false
  for(let d=1;d<=31;d++) {
    let n=0; for(let due=visitsDue(g,clock(d),data);due.length;due=visitsDue(g,clock(d),data)) {
      if(d===1&&!n) assert.equal(due[0].resident,'ryumi'); const r=dispatch(g,{type:'visit.complete',...due[0]},{clock:clock(d),data}); assert.ok(r.ok,JSON.stringify(r.error)); g=r.state; seen.add(due[0].resident); assert.ok(++n<=3)
    }
  }
  assert.equal(seen.size,12); const v=g.exhibitions[0].visits; assert.ok(v.every(x=>Number.isInteger(x.liking)&&x.reaction&&!/[{}]/.test(x.reaction+(x.hint??''))))
  const rep=reputation(g,data); assert.equal(rep.visits,20); assert.ok(rep.score>=0&&rep.score<=100); assert.equal(reputation(show(['gogh-straw-hat']).s,data),null)
})
test('住民が6人だった記録も、そのまま続けられる',()=>{
  const s=createGame({seed:3,clock:clock(),data}),old=structuredClone(s); for(const id of people.slice(6)) delete old.residents[id]
  assert.deepEqual(parseSave(JSON.stringify(old)),s); assert.equal(founders.length,6); assert.deepEqual(JSON.parse(serialize(s)),s)
  delete old.residents.nocta; assert.throws(()=>parseSave(JSON.stringify(old)))
})
test('偽物を本物と信じて買うと、評判・なかよし度・来る確率が下がる。当てるか、日がたつと戻る',async()=>{
  const {dent}=await import('../../src/core/index.js'),{judge}=await import('../../src/core/taste.js'),{s,ex}=show(['gogh-straw-hat']),day=s.clock.lastDayKey,t=T.trust
  s.residents.perne.met=true; s.residents.perne.friendship=5; s.residents.coco.met=true; s.residents.coco.friendship=1
  const before=chance(s,ex,data,'perne'); judge(s,data,{truth:'altered',correct:true},day); assert.equal(dent(s,data),0); judge(s,data,{truth:'original',correct:false},day); assert.equal(dent(s,data),0)
  judge(s,data,{truth:'altered',correct:false},day); assert.equal(dent(s,data),t.hit); assert.equal(s.residents.perne.friendship,5-t.friend); assert.equal(s.residents.coco.friendship,0)
  assert.ok(chance(s,ex,data,'perne')<before); assert.equal(reputation(s,data).down,t.hit); const g=createGame({seed:3,clock:clock(),data}); g.trust={dent:12,day:g.clock.lastDayKey}; assert.doesNotThrow(()=>parseSave(serialize(g))); g.trust.dent=-1; assert.throws(()=>parseSave(serialize(g)))
  for(let i=0;i<9;i++) judge(s,data,{truth:'altered',correct:false},day); assert.equal(dent(s,data),t.max); assert.ok(chance(s,ex,data,'perne')>=T.visits.least)
  judge(s,data,{truth:'original',correct:true},day); assert.equal(dent(s,data),t.max-t.right)
  s.clock.lastDayKey=new Date(Date.parse(day)+3*864e5).toISOString().slice(0,10); assert.equal(dent(s,data),t.max-t.right-3*t.perDay)
  s.clock.lastDayKey=new Date(Date.parse(day)+60*864e5).toISOString().slice(0,10); assert.equal(dent(s,data),0)
})
test('船荷は進むほどむずかしく、本物の割合は変わらない',async()=>{
  const {cargo}=await import('../../src/core/shipment.js'),level=[]
  for(const n of [1,4,8,12]) { let real=0,all=0,hard=0,copies=0
    for(let seed=0;seed<400;seed++) for(const i of cargo(data,[0,1,2].map(k=>data.artworks[(seed*7+k)%data.artworks.length]),seed*7919+n,n).instances) { const v=data.variants.find(v=>v.id===i.variantId); all++; if(v.truth==='original') real++; else { copies++; hard+=v.difficulty } }
    assert.ok(real/all>.38&&real/all<.52,`${n}便 ${real/all}`); level.push(hard/copies) }
  assert.deepEqual(level,[...level].sort((a,b)=>a-b)); assert.ok(level.at(-1)>=3)
})
