// 統合で見つけた2件の再発防止
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'; import * as core from '../../src/core/index.js';
const j = n => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url)));
const data = {artworks: j('artworks').artworks, variants: j('variants').variants, voices: j('voices'), story: j('story'), items: j('items'), talk: j('talk'), island: j('island')};
const at = d => core.makeClock(Date.parse(d + 'T03:00:00Z'), 'Asia/Tokyo');
test('まだ島にいない住民の依頼は出ない', () => {
  const locked = new Map(data.story.requests.map(r => [r.id, r.unlock])); assert.ok([...locked.values()].some(Boolean));
  for (let seed = 0; seed < 60; seed++) { const clock = at('2026-12-22'); let s = core.createGame({seed, clock, data}); s = core.dispatch(s, {type: 'tick'}, {clock, data}).state; assert.ok(s.requests.length); for (const r of s.requests) assert.equal(locked.get(r.id), undefined, r.id); }
});
test('その絵のために書いたリュミの感想を使う', () => {
  const clock = at('2026-12-22'); let s = core.createGame({seed: 3, clock, data}); const go = a => { const r = core.dispatch(s, a, {clock, data}); assert.ok(r.ok, a.type + r.error?.code); s = r.state; }, o = s.offers[0];
  go({type: 'guess.record', offerId: o.id, verdict: 'original', points: [], reason: ''}); go({type: 'offer.buy', offerId: o.id, txId: 't'}); go({type: 'appraise', instanceId: o.instanceId}); go({type: 'exhibit.create', instanceId: o.instanceId}); const id = s.exhibitions[0].id; go({type: 'exhibit.preview', id}); go({type: 'exhibit.open', id}); go({type: 'visit.complete', exhibitionId: id, resident: 'ryumi'});
  assert.equal(s.exhibitions[0].visits[0].comment, data.voices.ryumi[o.artId].comment);
});
