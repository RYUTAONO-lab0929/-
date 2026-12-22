import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,dispatch,parseSave,serialize,validateSave} from '../../src/core/index.js'
import {data} from '../core/fixtures.mjs'
import {at} from '../core/island-fixture.mjs'

test('v1 の実行履歴、開催中の絵、既読の手紙、日付、設定を移行して再開',()=>{
  const ctx={data,clock:at()}
  let s=createGame({...ctx,seed:0})
  for(const action of [
    {type:'guess.record',offerId:'o1',verdict:'original'},{type:'offer.buy',offerId:'o1',txId:'purchase'},
    {type:'appraise',instanceId:'i1'},{type:'exhibit.create',instanceId:'i1'},{type:'exhibit.preview',id:'e1'},
    {type:'exhibit.open',id:'e1'},{type:'visit.complete',resident:'ryumi',exhibitionId:'e1'},
    {type:'settings.set',patch:{captions:true}},{type:'tick'},{type:'mail.read',id:'ryumi-postcard'}
  ]) {
    if(action.type==='tick') ctx.clock=at(1)
    const r=dispatch(s,action,ctx)
    assert.ok(r.ok)
    s=r.state
  }
  const old=structuredClone(s)
  for(const k of ['shipment','items','tools','gathered','creations','story','projects','decor','painting','requests']) delete old[k]
  old.schemaVersion=1
  old.residents={ryumi:{firstVisitDone:true}}
  delete old.exhibitions[0].room
  const loaded=parseSave(JSON.stringify(old))
  assert.equal(loaded.schemaVersion,2)
  for(const k of Object.keys(old).filter(k=>!['schemaVersion','residents'].includes(k))) assert.deepEqual(loaded[k],s[k],k)
  assert.equal(loaded.story.counts['visit:ryumi'],1)
  assert.equal(loaded.residents.ryumi.firstVisitDone,true)
  assert.equal(dispatch(loaded,{type:'offer.buy',offerId:'o1',txId:'purchase'},ctx).state,loaded)
  const resumed=dispatch(loaded,{type:'tick'},ctx).state
  assert.equal(resumed.mail.length,1)
  assert.deepEqual(parseSave(serialize(resumed)),loaded)
  assert.ok(validateSave(resumed))
})
