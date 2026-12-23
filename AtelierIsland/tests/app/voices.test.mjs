import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import * as core from '../../src/core/index.js';
const j = n => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url)));
const data = {artworks: j('artworks').artworks, variants: j('variants').variants, voices: j('voices')};
test('実データの全作品・全改変版が、購入から翌日の絵葉書まで通る。台詞のある三作品は専用の台詞が出る', () => {
  for (const v of data.variants) {
    // 最初の船荷は先頭の三作品なので、確かめたい作品を先頭へ置く
    const mine = {...data, artworks: [...data.artworks].sort((a, b) => (b.id === v.artId) - (a.id === v.artId))}; let s, clock, o;
    for (let seed = 0; seed < 200 && !o; seed++) { clock = core.makeClock(Date.UTC(2026, 11, 22, 3), 'Asia/Tokyo'); s = core.createGame({seed, clock, data: mine}); o = s.offers.find(o => s.instances.find(i => i.id === o.instanceId).variantId === v.id); }
    if (!o) { assert.ok(v.difficulty > 2, v.id); o = s.offers.find(o => o.artId === v.artId); s.instances.find(i => i.id === o.instanceId).variantId = v.id; }
    const go = a => { const r = core.dispatch(s, a, {clock, data: mine}); assert.ok(r.ok, `${a.type} ${r.error?.code}`); s = r.state; }, id = o.instanceId, own = data.voices.ryumi[v.artId];
    go({type: 'guess.record', offerId: o.id, verdict: 'original', points: [], reason: ''}); go({type: 'offer.buy', offerId: o.id, txId: 't'}); go({type: 'appraise', instanceId: id});
    go({type: 'exhibit.create', instanceId: id}); go({type: 'exhibit.preview', id: 'e1'}); go({type: 'exhibit.open', id: 'e1'}); go({type: 'visit.complete', exhibitionId: 'e1', resident: 'ryumi'});
    const said = s.exhibitions[0].visits[0].comment; assert.ok(said.length > 10 && !said.includes('undefined'), said); if (own) assert.equal(said, own.comment); go({type: 'tick'}); assert.equal(s.mail.length, 0);
    clock = core.makeClock(Date.UTC(2026, 11, 23, 3), 'Asia/Tokyo'); go({type: 'tick'}); go({type: 'tick'}); assert.equal(s.mail.length, 1); if (own) assert.equal(s.mail[0].text, own.postcard); else assert.ok(s.mail[0].text.length > 10);
  }
});
