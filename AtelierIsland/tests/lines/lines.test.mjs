import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {pickLine,shardPaths,decodeShard,matches,framesOf,seasonOf} from '../../src/core/lines.js'
import {build,pack} from '../../tools/lines/build.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url)), dir=join(root,'data/lines')
const json=p=>JSON.parse(readFileSync(p,'utf8'))
const index=json(join(dir,'index.json'))
const file=p=>json(join(root,p.startsWith('data/')?p:'data/lines/'+p))
const shards=index.shards.map(s=>file(s.path)), all=shards.flatMap(decodeShard)
const RES=['perne','sepio','ryumi','mimosa','grano','nocta'], text=e=>e.lines.join('')
const composed=all.filter(e=>e.kind==='composed'), written=all.filter(e=>e.kind==='written')
const count=xs=>xs.reduce((m,x)=>m.set(x,(m.get(x)??0)+1),new Map())
const FULL={weather:'clear',hour:14,month:6,season:'夏',friendship:40,chapter:3,unlocks:['mimosa','grano','nocta','musichall','museum','shops','bridge','garden','sculpture','archive','flowerfield','ferry','festival'],area:'outdoor'}

test('台詞は1〜3行、各60字以内で、絵文字や差し込み忘れが無い',()=>{
  for(const e of all) {
    assert.ok(RES.includes(e.resident)&&e.topic&&e.id.startsWith(e.resident+'.'),e.id)
    assert.ok(e.lines.length>=1&&e.lines.length<=3,e.id)
    for(const l of e.lines) {
      assert.ok(l&&[...l].length<=60&&l===l.trim(),e.id+l)
      assert.doesNotMatch(l,/\p{Extended_Pictographic}|[{}|\[\]]|undefined|null|、、|。。|、。/u,e.id)
    }
  }
})
test('id も本文も重ならない',()=>{
  assert.equal(new Set(all.map(e=>e.id)).size,all.length)
  assert.equal(new Set(all.map(e=>e.resident+text(e))).size,all.length)
})
test('目録の件数は実際の中身と一致し、全体は12MB以内',()=>{
  assert.deepEqual([index.counts.written,index.counts.composed],[written.length,composed.length])
  assert.ok(written.length>=3000)
  let bytes=0; for(const f of readdirSync(dir,{recursive:true})) {const s=statSync(join(dir,f)); if(s.isFile())bytes+=s.size}
  assert.ok(bytes<12*2**20)
})
test('似た文の上限：同じ枠の組は4件、同じ行は24件まで',()=>{
  const pair=count(composed.map(e=>e.id.replace(/\.\w+$/,''))), line=count(composed.flatMap(e=>e.lines.map(l=>e.resident+l)))
  assert.ok(Math.max(...pair.values())<=4); assert.ok(Math.max(...line.values())<=24)
})
test('名詞だけが違う文を、枠の記録に頼らず本文から数えても上限内',()=>{
  // 一行目の『題』と二行目を鍵にし、一行目の後ろ半分が同じものを数える
  const key=composed.map(e=>{const a=e.lines[0].replace(/『[^』]*』/g,'〇');return e.resident+a.slice(Math.floor(a.length/2))+e.lines.slice(1).join('')})
  const n=count(key); assert.ok([...n.values()].filter(x=>x>4).length<=n.size*.002,[...n].filter(x=>x[1]>4).slice(0,5).join())
})
test('手書きの文どうしは、文字の並びが似すぎない',()=>{
  const g=written.map(e=>{const t=text(e);return new Set(Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)))})
  for(let i=0;i<g.length;i++) for(let j=i+1;j<g.length;j++) {
    if(Math.min(g[i].size,g[j].size)<.6*Math.max(g[i].size,g[j].size)) continue
    let k=0; for(const x of g[i]) if(g[j].has(x)) k++
    assert.ok(k/(g[i].size+g[j].size-k)<.6,text(written[i])+' / '+text(written[j]))
  }
})
test('条件の形が正しく、作品も実在する',()=>{
  const works=new Set([...json(join(root,'data/artworks.json')).artworks??json(join(root,'data/artworks.json')).works??[]].map(w=>w.id))
  for(const f of readdirSync(join(root,'data/catalog')).filter(f=>f.startsWith('works-'))) for(const w of json(join(root,'data/catalog',f)).works) works.add(w.id)
  for(const f of readdirSync(join(root,'data/parts'))) try{const j=json(join(root,'data/parts',f,'artworks.json'));for(const w of Array.isArray(j)?j:j.artworks??j.works) works.add(w.id)}catch(e){if(e.code!=='ENOENT')throw e}
  const list=v=>Array.isArray(v)&&v.length>0, int=(v,a,b)=>v.every(n=>Number.isInteger(n)&&n>=a&&n<=b)
  const ok={weather:v=>list(v)&&v.every(x=>['clear','rain','snow'].includes(x)),hours:v=>v.length===2&&int(v,0,24),months:v=>list(v)&&int(v,1,12),season:v=>list(v)&&v.every(x=>'春夏秋冬'.includes(x)),
    friendship:v=>v.length===2&&v[0]<=v[1],chapter:v=>v.length===2&&v[0]<=v[1],unlocks:list,notUnlocks:list,item:list,artId:v=>list(v)&&v.every(x=>works.has(x)),area:list}
  for(const e of all) for(const [k,v] of Object.entries(e.when)) assert.ok(ok[k]?.(v),e.id+k+JSON.stringify(v))
})
test('まだ会っていない住民の名前は、解放の条件なしに出ない',()=>{
  for(const [name,u] of [['ミモザ','mimosa'],['グラノ','grano'],['ノクタ','nocta']]) for(const e of all)
    if(e.resident!==u&&text(e).includes(name)&&!(e.when.artId)) assert.ok(e.when.unlocks?.includes(u),e.id+text(e))
})
test('作り直しても同じものができる',()=>{
  const b=build(root), want=new Map(all.map(e=>[e.id,text(e)]))
  assert.equal(b.entries.length,all.length); for(const e of b.entries) assert.equal(e.lines.join(''),want.get(e.id))
})
test('選び方は決まっていて、読み込み順に左右されず、入力を書きかえない',()=>{
  const s=shards.filter(x=>x.resident==='perne'), q=Object.freeze({resident:'perne',topic:'day',context:Object.freeze({...FULL}),recent:Object.freeze([]),seed:'a'})
  assert.deepEqual(pickLine(s,q),pickLine([...s].reverse(),q)); assert.deepEqual(Object.keys(pickLine(s,q)),['id','lines'])
  assert.ok(new Set(Array.from({length:40},(_,i)=>pickLine(s,{...q,seed:i}).id)).size>25)
})
test('300回つづけて話しても同じ台詞を出さず、直近30件とは枠も重ならない',()=>{
  for(const r of ['sepio','grano']) {
    const s=shards.filter(x=>x.resident===r&&x.topic!=='gift'&&!index.shards[shards.indexOf(x)].bucket), recent=[]
    for(let i=0;i<300;i++) { const p=pickLine(s,{resident:r,context:FULL,recent,seed:i}), near=new Set(recent.slice(-30).flatMap(framesOf))
      assert.ok(!recent.includes(p.id)); assert.ok(!framesOf(p.id).some(f=>near.has(f))); recent.push(p.id) }
  }
})
test('条件と食い違う台詞は選ばない。わからない条件つきの台詞も選ばない',()=>{
  const by=new Map(all.map(e=>[e.id,e]))
  for(const c of [{},{weather:'rain',hour:23,month:1,friendship:0,unlocks:[]},FULL]) for(const r of RES) { const s=shards.filter(x=>x.resident===r)
    for(let i=0;i<8;i++) { const p=pickLine(s,{resident:r,context:c,seed:i}); assert.ok(p); assert.ok(matches(by.get(p.id).when,c)); assert.equal(by.get(p.id).resident,r) } }
  assert.ok(matches({hours:[22,3]},{hour:1})&&!matches({hours:[22,3]},{hour:3})&&!matches({weather:['rain']},{}))
  assert.equal(seasonOf(1),'冬'); assert.equal(seasonOf(1,'south'),'夏')
})
test('一部だけの読み込みでも動く。全部使ったら一番古いものへ戻る',()=>{
  assert.equal(pickLine([],{resident:'perne',seed:1}),null); assert.equal(pickLine([null,shards[0]],{resident:'nobody',seed:1}),null)
  const s={resident:'perne',topic:'day',strings:['あ','い'],whens:[{}],entries:[['perne.w.1',0,[0],0],['perne.w.2',0,[1],0]]}
  assert.equal(pickLine([undefined,s],{resident:'perne',recent:['perne.w.2','perne.w.1'],seed:1}).id,'perne.w.2')
})
test('作品の前では、その作品の台詞の置き場所がわかる',()=>{
  const e=composed.find(e=>e.when.artId), id=e.when.artId[0], paths=shardPaths(index,{resident:e.resident,topic:'art',artId:id})
  const loaded=paths.map(file); assert.ok(loaded.flatMap(decodeShard).some(x=>x.when.artId?.includes(id)))
  assert.ok(paths.length<shardPaths(index,{resident:e.resident}).length+3)
  assert.ok(pickLine(loaded,{resident:e.resident,topic:'art',context:{artId:id,area:'museum'},seed:3}))
})
