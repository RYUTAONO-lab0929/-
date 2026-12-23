import {test} from 'node:test'; import assert from 'node:assert/strict'
import * as core from '../../src/core/index.js'
import {data,runStory} from '../app/storyrun.mjs'
const day=(n,h=9)=>core.makeClock(Date.UTC(2026,11,1+n,h-9),'Asia/Tokyo'),clear=['clear','clear','clear','clear']
const fresh=()=>{ let s=core.createGame({seed:3,clock:day(0),data}); return s }
const act=(s,a,c)=>{ const r=core.dispatch(s,a,{clock:c,data}); assert.ok(r.ok,r.error?.code); return r.state }
const text=(v,id)=>v.rows.find(r=>r.id===id)?.text
test('一日に一度、朝5時から。聞いたら、その日はもう流れない',()=>{
  let s=act(fresh(),{type:'settings.set',patch:core.newsHeard(day(0))},day(0)); assert.equal(core.newsDue(s,day(0,20)),false)
  s=act(s,{type:'tick'},day(1,3)); assert.equal(core.newsDue(s,day(1,3)),false); assert.equal(core.newsDue(s,day(1,5)),true)
  s=act(s,{type:'settings.set',patch:core.newsHeard(day(1,9))},day(1,9)); assert.equal(core.newsDue(s,day(1,9)),false)
  assert.ok(core.validateSave(s))
})
test('昼・夕方・夜のひとことは、一度ずつ。放送を聞いた時間帯では重ねない',()=>{
  let s=act(fresh(),{type:'settings.set',patch:core.newsHeard(day(0,9))},day(0,9)),said=0
  for(let h=9;h<24;h++) { const w=core.newsHour(s,data,day(0,h)); if(w) { said++; assert.ok([12,17,20].includes(h),String(h)); s=act(s,{type:'settings.set',patch:w.patch},day(0,h)) } }
  assert.equal(said,3); assert.equal(core.newsHour(s,data,day(1,13)),null)
})
test('天気の変わり目を、当たる言葉で知らせる',()=>{
  const v=(h,w)=>text(core.newsView(fresh(),data,day(0,h),w),'sky')
  assert.match(v(9,clear),/晴れ/); assert.match(v(9,['clear','clear','rain','rain']),/午後は、雨/); assert.match(v(9,['clear','snow','snow','clear']),/夜には、やみそう/); assert.match(v(21,['rain','rain','rain','clear']),/晴れ/)
  assert.match(v(9,['snow','rain','rain','rain']),/きょうは、雨/)
})
test('お客さまの数、うわさ、船荷は、島の記録と合う',()=>{
  const s=structuredClone(runStory({seed:3}).state),c=core.makeClock(s.clock.lastEpochMs+864e5,'Asia/Tokyo'); s.clock.lastDayKey=c.dayKey; s.mail.forEach(m=>{ m.read=true })
  const ex=s.exhibitions.at(-1),back=n=>new Date(Date.parse(c.dayKey)-n*864e5).toISOString().slice(0,10); s.exhibitions.forEach(e=>{ e.visits=[] }); ex.fee=50
  ex.visits=[{day:back(1),resident:'coco',liking:90},{day:back(1),resident:'fuki',liking:50},{day:back(5),resident:'perne',liking:99}]
  s.settings.news=back(1); let v=core.newsView(s,data,c,clear); assert.match(text(v,'visits'),/きのうは、2人.*ココ.*100 P/)
  s.settings.news=back(6); v=core.newsView(s,data,c,clear); assert.match(text(v,'visits'),/このあいだは、3人.*ペルネ.*150 P/)
  s.trust={dent:12,day:c.dayKey}; s.exhibitions.forEach(e=>{ e.visits=[] }); v=core.newsView(s,data,c,clear); assert.match(text(v,'trust'),/あと6日/)
  assert.ok(v.rows.length<=1+data.news.max); assert.deepEqual(v,core.newsView(s,data,c,clear))
})
test('初めからいる3人や、もう来た住民を「まだ会っていない」と言わない',()=>{
  const s=fresh(); assert.equal(text(core.newsView(s,data,day(0),clear),'new'),undefined)
  s.unlocks.push('mimosa'); assert.match(text(core.newsView(s,data,day(0),clear),'new'),/ミモザ/); s.residents.mimosa.firstVisitDone=true; assert.equal(text(core.newsView(s,data,day(0),clear),'new'),undefined)
})
test('台本: 名前の入る所がそろい、記念日は本当にある日',()=>{
  for(const k of Object.keys(data.news.days)) assert.ok(core.validDate?.('2028-'+k)??!Number.isNaN(Date.parse('2028-'+k)),k)
  const L=data.news.lines; for(const [k,w] of [['visits','{n}'],['liked','{name}'],['earned','{n}'],['guests','{names}'],['trust','{n}'],['new','{name}'],['ask','{n}'],['left','{n}']]) assert.ok(L[k].includes(w),k)
})
