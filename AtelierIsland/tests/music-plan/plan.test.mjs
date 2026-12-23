import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {sync,summarize,run} from '../../tools/music/plan500.mjs'

const root=new URL('../../',import.meta.url)
const json=name=>JSON.parse(readFileSync(new URL('data/'+name,root),'utf8'))
const plan=json('music-plan.json'),cues=json('cues.json').cues.filter(c=>c.id!=='opening'),{orders}=json('music-orders.json')
// opening は title と同じ録音を使うので、計画表の枠には数えない
const {slots}=plan
const count=(list,key)=>list.reduce((o,x)=>(o[x[key]]=(o[x[key]]??0)+1,o),{})
const unique=(list,what)=>assert.equal(new Set(list).size,list.length,what+' が重複')

test('SPEC 07 の内訳どおり、ちょうど500枠',()=>{
  const want={clear:24,rain:24,snow:24,season:24,gallery:40,painting:30,shop:25,event:36,resident:20,story:25,title:8,travel:20,exhibition:30,record:150,special:20}
  assert.equal(slots.length,500)
  assert.deepEqual(count(slots,'category'),want)
  assert.deepEqual(Object.fromEntries(plan.categories.map(c=>[c.id,c.target])),want)
})
test('音盤のジャンル。SPECの内訳は152なので2曲は予備',()=>{
  const spec={classical:15,jazz:12,rock:10,pop:10,bossa:8,funk:8,rnb:8,soul:6,hiphop:8,house:8,techno:6,trance:5,ambient:8,reggae:5,latin:8,chanson:5,japanese:6,world:8,experimental:8}
  const records=slots.filter(s=>s.category==='record')
  assert.deepEqual(count([...records,...plan.reserve],'genre'),spec)
  assert.deepEqual(count(records,'genre'),{...spec,classical:14,jazz:11})
  for(const r of records) for(const k of ['artist','album','jacket','source','likedBy']) assert.ok(r[k],r.slotId+' '+k)
  unique(records.map(r=>r.jacket),'ジャケット')
})
test('必要な項目があり、ID・題名・指示・順位は重複しない',()=>{
  const all=[...slots,...plan.reserve]
  for(const k of ['slotId','title','prompt']) unique(all.map(s=>s[k]),k)
  unique(slots.filter(s=>s.cueId).map(s=>s.cueId),'cueId')
  assert.deepEqual(slots.map(s=>s.priorityRank).sort((a,b)=>a-b),Array.from({length:500},(_,i)=>i+1))
  for(const s of all){
    assert.match(s.title,/[ぁ-んァ-ヶ一-龠]/,s.slotId)
    assert.ok(s.where&&s.layer,s.slotId)
    assert.ok(s.durationSec>=60&&s.durationSec<=240,s.slotId)
    assert.ok(s.prompt.includes(s.bpm+' BPM'),s.slotId+' BPM')
    assert.ok(s.prompt.length<=1000,s.slotId+' 長さ')
    assert.match(s.prompt,/^Original (instrumental, no vocals|piece, wordless voices only, no lyrics),/)
    assert.ok(s.prompt.includes(plan.motif)&&!/[^\x20-\x7eé]/.test(s.prompt),s.slotId+' 動機か文字')
  }
  for(const c of cues) assert.ok(slots.some(s=>s.cueId===c.id),c.id+' の枠がない')
})
test('決まり文句を除いた指示文どうしが似すぎていない',()=>{
  // 全曲に共通する書き出し・動機・余白・終わり方は除き、作曲の中身だけを比べる。
  const stop=new Set('a an and the of in on at to with by for from as into over under its it one two then'.split(' '))
  const words=s=>{
    const core=s.prompt.replace(/^.*?BPM[.,]/,'').split(plan.motif)
    const text=s.orderId?core[0]:core[0]+core[1].split('. ')[0]
    return new Set(text.toLowerCase().replace(/the island motif|island motif/g,'').match(/[a-zé]+/g).filter(w=>!stop.has(w)))
  }
  const sets=[...slots,...plan.reserve].map(s=>[s.slotId,words(s)])
  // 送信済みの初期の指示は短く、同じ言い回しが多い。変えられないので、それを含む組だけ上限をゆるめる。
  const sent=new Set(slots.filter(s=>s.orderId).map(s=>s.slotId))
  let worst=[0]
  for(let i=0;i<sets.length;i++) for(let j=0;j<i;j++){
    const [a,x]=sets[i],[b,y]=sets[j]
    let same=0
    for(const w of x) if(y.has(w)) same++
    const score=same/(x.size+y.size-same)/(sent.has(a)||sent.has(b)?.4:.25)
    if(score>worst[0]) worst=[score,a,b]
  }
  assert.ok(worst[0]<=1,'似すぎ: '+worst.join(' '))
})
test('指示文に実在の作家・曲・作品シリーズの名前を入れない',()=>{
  const names=/\b(gogh|monet|hokusai|hiroshige|vermeer|leonardo|vinci|klimt|munch|picasso|rembrandt|bach|mozart|beethoven|chopin|debussy|satie|ravel|jobim|gilberto|ellington|coltrane|miles davis|piazzolla|piaf|marley|beatles|kraftwerk|nintendo|zelda|mario|pokemon|animal crossing|ghibli|disney)\b/i
  for(const s of [...slots,...plan.reserve]) assert.doesNotMatch(s.prompt,names,s.slotId)
})
test('done は実在する録音だけ。逆に録音があれば done と数える',()=>{
  const live=sync(plan,cues,orders)
  for(const s of slots.filter(s=>s.status==='done')){
    const cue=cues.find(c=>c.id===s.cueId)
    assert.equal(s.recording,cue?.path,s.slotId)
    assert.equal(createHash('sha256').update(readFileSync(new URL(s.recording,root))).digest('hex'),cue.sha256)
    assert.ok(orders.some(o=>o.cueId===s.cueId&&o.status==='imported'),s.slotId)
  }
  assert.deepEqual(live.slots.filter(s=>s.status==='done').map(s=>s.cueId??s.slotId).sort(),cues.filter(c=>c.path).map(c=>c.id).sort())
})
test('次の28曲は、今の範囲の上位28枠',()=>{
  assert.equal(plan.next28.length,28)
  plan.next28.forEach((x,i)=>{
    const s=slots.find(s=>s.slotId===x.slotId)
    assert.ok(s&&s.title===x.title&&s.priorityRank===i+1&&s.scope==='now'&&x.reason,x.slotId)
  })
})
test('見積もり。不明は不明のまま、誤った値は断る',()=>{
  const base={...plan,slots:slots.map((s,i)=>({...s,status:i<28?'done':'planned',orderStatus:i===28?'submitted':undefined})),next28:[]}
  const r=summarize(base,{'credits-per-request':'10','downloads-left':'100'})
  assert.deepEqual([r.done,r.remaining,r.waiting,r.all.requests,r.all.credits],[28,472,1,471,4710])
  assert.deepEqual(r.downloads,{left:100,slotsIfOneTake:100,slotsIfAllTakes:50,shortageIfOneTake:372})
  assert.equal(summarize(base).all.credits,'不明')
  for(const bad of ['-1','x','']) assert.throws(()=>summarize(base,{'downloads-left':bad}))
  assert.match(run(['--next']),/次の28曲/)
})
