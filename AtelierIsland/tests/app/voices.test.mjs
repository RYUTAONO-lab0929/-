import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import * as core from '../../src/core/index.js';
const j = n => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url)));
const data = {artworks: j('artworks').artworks, variants: j('variants').variants, voices: j('voices')};
test('実データで全作品・全改変版が購入から翌日の絵葉書まで通り、専用の台詞が出る', () => {
  const seen = new Set();
  for (let seed = 0; seed < 200 && seen.size < data.variants.length; seed++) for (let n = 0; n < 3; n++) {
    let clock = core.makeClock(Date.UTC(2026, 11, 22, 3), 'Asia/Tokyo'), s = core.createGame({seed, clock, data});
    const go = a => { const r = core.dispatch(s, a, {clock, data}); assert.ok(r.ok, `${a.type} ${r.error?.code}`); s = r.state; };
    const o = s.offers[n], id = o.instanceId, v = s.instances.find(i => i.id === id).variantId; if (seen.has(v)) continue; seen.add(v);
    go({type: 'guess.record', offerId: o.id, verdict: 'original', points: [], reason: ''}); go({type: 'offer.buy', offerId: o.id, txId: 't'}); go({type: 'appraise', instanceId: id});
    go({type: 'exhibit.create', instanceId: id}); go({type: 'exhibit.preview', id: 'e1'}); go({type: 'exhibit.open', id: 'e1'}); go({type: 'visit.complete', exhibitionId: 'e1', resident: 'ryumi'});
    assert.equal(s.exhibitions[0].visits[0].comment, data.voices.ryumi[o.artId].comment); go({type: 'tick'}); assert.equal(s.mail.length, 0);
    clock = core.makeClock(Date.UTC(2026, 11, 23, 3), 'Asia/Tokyo'); go({type: 'tick'}); go({type: 'tick'}); assert.equal(s.mail.length, 1); assert.equal(s.mail[0].text, data.voices.ryumi[o.artId].postcard);
  }
  assert.equal(seen.size, data.variants.length);
});
