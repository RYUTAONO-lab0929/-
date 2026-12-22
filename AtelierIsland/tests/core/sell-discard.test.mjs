import test from 'node:test'; import assert from 'node:assert/strict'; import * as core from '../../src/core/index.js'; import {runStory, data} from '../app/storyrun.mjs';
let base, now; runStory({onChapter: (n, s, t) => { if (n === 4) { base = s; now = t; } }});
let tx = 0;
const go = (s, a, at = now) => core.dispatch(s, {txId: 'k' + ++tx, ...a}, {clock: core.makeClock(at, 'Asia/Tokyo'), data});
test('自分の絵が売れるのは、一日に一枚だけ。翌日はまた売れる', () => {
  let s = base; const later = now + 864e5; s = go(s, {type: 'tick'}, later).state; for (let i = 0; i < 2; i++) s = go(s, {type: 'creation.save', title: 'ためし', palette: ['#fbf6ea', '#2b2433'], cells: '01'.repeat(128)}, later).state;
  const [a, b] = s.creations.slice(-2).map(c => c.id), w = s.wallet, r = go(s, {type: 'creation.sell', id: a, txId: 'x1'}, later); assert.ok(r.ok); assert.equal(r.state.wallet, w + 1000);
  const no = go(r.state, {type: 'creation.sell', id: b, txId: 'x2'}, later); assert.equal(no.error.code, 'SOLD_TODAY'); const t = go(r.state, {type: 'tick'}, later + 864e5).state; assert.ok(go(t, {type: 'creation.sell', id: b, txId: 'x3'}, later + 864e5).ok);
});
test('下書きを捨てると、絵は手もとに残り、記録も正しい', () => {
  const i = base.instances.find(i => i.owner === 'player' && i.location === 'bag') ?? base.instances.find(i => i.owner === 'player'); let s = base; const open = s.exhibitions.find(e => e.state === 'open' && e.placements.some(p => p.instanceId === i.id)); if (open) s = go(s, {type: 'exhibit.close', id: open.id}).state;
  const n = s.exhibitions.length; s = go(s, {type: 'exhibit.create', instanceId: i.id}).state; const id = s.exhibitions.at(-1).id, r = go(s, {type: 'exhibit.discard', id}); assert.ok(r.ok, r.error?.code); assert.equal(r.state.exhibitions.length, n); assert.ok(core.validateSave(r.state));
  assert.equal(go(r.state, {type: 'exhibit.discard', id}).ok, false);
  const again = go(r.state, {type: 'exhibit.create', instanceId: i.id}); assert.ok(again.ok); assert.ok(core.validateSave(again.state));
});
