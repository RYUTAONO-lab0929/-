import {test} from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'
import {signView} from '../../src/core/index.js'
const j=n=>JSON.parse(readFileSync(new URL('../../data/'+n+'.json',import.meta.url))),signs=j('signs'),island=j('island')
test('調べられる道しるべには、行き先・中身・向き・時間が全部ある',()=>{
  for(const it of island.interactables.filter(i=>i.id.startsWith('sign-'))) { const v=signView(signs,it.id); assert.ok(v,it.id); assert.ok(v.rows.length>=3); assert.ok(Math.hypot(signs.posts[it.id].x-it.x,signs.posts[it.id].z-it.z)<1,it.id)
    for(const r of v.rows) assert.ok(r.name&&r.text.length>4&&r.way&&r.seconds>=5&&!r.closed,it.id+r.id) }
  for(const id of Object.keys(signs.posts)) assert.ok(island.interactables.some(i=>i.id===id),id)
})
test('矢印は本当の方角を向く。まだの場所は、そう書く',()=>{
  const v=signView(signs,'sign-plaza',()=>false),at=id=>v.rows.find(r=>r.id===id)
  assert.equal(at('museum').way,'おく'); assert.match(at('work').way,/^右/); assert.match(at('bridge').way,/^左/); assert.match(at('harbour').way,/手前|てまえ/); assert.ok(at('museum').closed&&!at('harbour').closed)
})
