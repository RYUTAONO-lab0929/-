import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync, existsSync} from 'node:fs';
import * as B from '../../src/ui/book.js'; import {ownership, errorText} from '../../src/ui/rules.js'; import {SCENE_IDS} from '../../src/ui/scenes.js'; import {middle, island2, viewOf} from '../../src/ui/fixture.js';
const json = n => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url))), has = n => existsSync(new URL(`../../data/${n}.json`, import.meta.url));
const D = island2({artworks: json('artworks').artworks, variants: json('variants').variants}), S = middle({instances: [], offers: D.artworks.slice(0, 3).map((a, i) => ({id: 'o' + i, artId: a.id, status: 'forSale'})), appraisals: {}, exhibitions: [], player: {area: 'outdoor', x: 56, z: 88}}, D);
const work = (w = 60, h = 45) => ({dimensions: {w, h}});

test('物語: 先の章の題名と手順は言わない', () => {
  const p = B.storyPages(S, D.story, viewOf(S, D.story)); assert.equal(p.length, 11); assert.deepEqual(p.map(x => x.phase).slice(0, 4), ['done', 'done', 'now', 'later']);
  for (const x of p.slice(3)) { assert.equal(x.title, 'これからのお話'); assert.equal(x.steps.length, 0); } assert.equal(B.chapterNo(11), '第十一章');
  assert.equal(B.progressText({done: false, progress: [2, 3]}), '2/3'); assert.equal(B.progressText({done: false, progress: [0, 1]}), ''); assert.equal(B.storyPages(S, null, null).length, 0);
  assert.ok(B.storyPages(S, D.story, {finished: true, chapter: null, steps: []}).every(x => x.phase === 'done'));
});
test('章の扉絵は11章ぶんある', () => assert.deepEqual(SCENE_IDS, D.story.chapters.map(c => c.id)));
test('芸術祭の前に、ひらいた大展示室・稽古・六人が足りなければそう言う', () => {
  const story = {chapters: [{steps: [{id: 'go', need: [{count: 'festival', gte: 1}]}, {id: 'x', need: [{count: 'buy', gte: 1}]}]}]}, v = {chapter: {n: 11}, finished: false, steps: [{id: 'go', text: '始める', hint: '広場で'}], next: {id: 'go', text: '始める'}}, met = Object.fromEntries(B.RESIDENTS.map(i => [i, {met: true}]));
  const s = {exhibitions: [{room: 'gallery', state: 'open'}], residents: met, story: {counts: {rehearsal: 1}}}; let g = B.guideView(s, story, v);
  assert.match(g.next.text, /大展示室/); assert.match(g.next.hint, /ひらいている展示がありません/); assert.deepEqual(g.next.spot, {area: 'museum', id: 'entry'}); assert.ok(g.steps[0].blocked); assert.equal(v.next.text, '始める');
  s.exhibitions.push({room: 'museum', state: 'open'}); assert.equal(B.guideView(s, story, v), v); assert.match(B.guideView({...s, story: {counts: {}}}, story, v).next.text, /稽古/); assert.match(B.guideView({...s, residents: {...met, nocta: {met: false}}}, story, v).next.text, /ノクタ/);
  assert.equal(B.guideView(s, story, {...v, next: {id: 'x'}}).next.id, 'x'); assert.equal(B.guideView(s, story, null), null);
});
test('地図: 目的は入口へ直し、解放した場所だけ出す', () => {
  const I = {spots: {galleryDoor: {x: 60, z: 76}, sepio: {area: 'outdoor', x: 58, z: 84}, home: {x: 45, z: 76}}, places: {museum: {x: 50, z: 40}, garden: {x: 70, z: 40}, portal: {x: 20, z: 20}, ferry: {x: 50, z: 90}}, interactables: [{id: 'ferry1', kind: 'ferry', area: 'outdoor', x: 51, z: 91}], gather: [{id: 'flower-1', x: 70, z: 20}]};
  assert.deepEqual(B.spotOnMap(I, {area: 'gallery', id: 'galleryInside'}), {x: 60, z: 76}); assert.deepEqual(B.spotOnMap(I, {area: 'museum', id: 'entry'}), {x: 50, z: 40}); assert.deepEqual(B.spotOnMap(I, {area: 'abroad', id: 'entry'}), {x: 51, z: 91}); assert.deepEqual(B.spotOnMap(I, {area: 'painting', id: 'boat'}), {x: 20, z: 20}); assert.deepEqual(B.spotOnMap(I, {area: 'outdoor', id: 'flower-1'}), {x: 70, z: 20}); assert.equal(B.spotOnMap(I, {area: 'outdoor', id: 'なし'}), null);
  const pins = B.mapPins({unlocks: ['museum'], player: {area: 'museum', x: 3, z: 3}}, {island: I}, {next: {spot: {area: 'outdoor', id: 'sepio'}}}).map(p => p.id); assert.ok(pins.includes('museum') && pins.includes('goal') && pins.includes('me')); assert.ok(!pins.includes('garden'));
});
test('地図の札は重ならず、枠から出ない', () => {
  const pins = Array.from({length: 20}, (_, i) => ({id: 'p' + i, x: 20 + (i * 37) % 80, z: 20 + (i * 23) % 70, label: '大展示室の前', kind: i ? 'spot' : 'me'})), o = {width: 700, height: 600, sx: 6.25, sy: 6.25, font: 14}, side = B.placeLabels(pins, o), w = 6 * 14 + 26, h = 14 * 1.6 + 6;
  assert.ok(side.p0); const box = pins.filter(p => side[p.id]).map(p => { const x = p.x * o.sx, y = p.z * o.sy; return {r: [x + 14, y - h / 2], l: [x - 14 - w, y - h / 2], t: [x - w / 2, y - 14 - h], b: [x - w / 2, y + 14]}[side[p.id]]; });
  box.forEach(([x, y], i) => { assert.ok(x >= 0 && y >= 0 && x + w <= 700 && y + h <= 600); box.slice(i + 1).forEach(([a, b]) => assert.ok(a >= x + w || a + w <= x || b >= y + h || b + h <= y)); });
});
test('図録: 30点を、出会い・手もと・寄贈・借用で分ける', () => {
  const {list, counts, total} = B.catalogueList(S, D.artworks); assert.equal(total, 30); assert.equal(list.length, 30); assert.deepEqual(counts, {all: 30, seen: 9, owned: 5, donated: 1, unseen: 21});
  const s = {offers: [], appraisals: {a: {truth: 'altered'}, b: {truth: 'original'}}, instances: [{id: 'a', artId: 'x', owner: 'player', location: 'bag'}, {id: 'b', artId: 'x', owner: 'player', location: 'bag'}]}; assert.equal(ownership(s, 'x'), '真作');
  assert.equal(B.workStatus({offers: [], appraisals: {}, instances: [{id: 'l', artId: 'x', owner: 'loan', location: 'bag'}]}, 'x').label, '借用中'); assert.equal(B.workStatus({offers: [], appraisals: {}, instances: [{id: 'l', artId: 'x', owner: 'loan', location: 'returned'}]}, 'x').id, 'seen');
  assert.equal(B.workStatus({offers: [], appraisals: {}, instances: [{id: 'q', artId: 'x', owner: 'player', location: 'bag'}]}, 'x').label, '判定はこれから');
});
test('住民: 好物は、贈って喜ばれたものだけ分かる', () => {
  const r = B.residentRows(S, D), by = id => r.find(x => x.id === id); assert.equal(r.length, 12); assert.deepEqual(by('mimosa').likes, ['ひまわり']); assert.deepEqual(by('perne').likes, []); assert.equal(by('nocta').name, '？？？'); assert.equal(by('ryumi').label, '大のなかよし'); assert.equal(B.friendship(0).level, 1); assert.equal(B.friendship(99).next, 0);
});
test('持ちものは種類ごと。知らない品も消えない', () => { const g = B.itemGroups({items: {'flower-iris': 2, 'nazo': 1, 'gift-tea': 0}}, D); assert.deepEqual(g.map(x => x.label), ['花', 'そのほか']); });
test('依頼と計画は、足りないものを言う', () => {
  const [a, b] = B.requestCards(S, D); assert.equal(a.can, true); assert.equal(b.can, false); assert.equal(b.have, 3); assert.equal(B.requestCards({...S, clock: {lastDayKey: '2026-12-23'}}, D).length, 0);
  const p = Object.fromEntries(B.projectCards(S, D).map(x => [x.id, x])); assert.equal(p.museum.state, 'ready'); assert.equal(p.bridge.state, 'locked'); const q = Object.fromEntries(B.projectCards({...S, story: {chapter: 9}, projects: {museum: {day: 'd'}}}, D).map(x => [x.id, x])); assert.equal(q.museum.state, 'done'); assert.equal(q.bridge.state, 'short'); assert.match(q.bridge.missing.join(), /白い石 あと 6/); assert.match(q.market.missing.join(), /P/);
  assert.deepEqual(B.rewardLines({wallet: 1000, items: {'gift-tea': 1}, unlocks: ['garden']}, D), ['1,000 P', '紅茶の缶 × 1', '庭園がひらく']); assert.deepEqual(B.rewardLines(500, D), ['500 P']); assert.match(errorText({code: 'NO_ITEMS'}), /足り/);
});
test('借用は二点まで。手もとの作品は出さない', () => { const v = B.borrowView(S, D); assert.equal(v.left, 2); assert.equal(v.works.length, 25); const w = B.borrowView({...S, instances: [...S.instances, {id: 'l1', artId: D.artworks[20].id, owner: 'loan', location: 'bag', loan: {}}]}, D); assert.equal(w.left, 1); assert.equal(w.loans.length, 1); assert.ok(!w.works.some(a => a.id === D.artworks[20].id)); });
test('資料庫は、不明を不明のまま出す', () => { const f = B.archiveFacts({detail: {provenance: '不明'}, museum: '館'}); assert.equal(f.rows.length, f.total); assert.equal(f.rows[0].text, '不明'); assert.equal(f.rows[0].known, false); assert.equal(f.known, 1); assert.equal(B.archiveWorks(S, D.artworks).length, 6); });
test('お金の記録は、入場料も数える', () => { const m = B.moneyRecord({...S, exhibitions: [{title: '展', settled: true, earnings: 300, visits: [{day: '2026-12-22'}]}]}); assert.equal(m.income, 1300); assert.equal(m.spent, 500); assert.equal(m.lines.at(-1).amount, -500); });
test('会期は大展示室でも閉じられ、最初の来訪前だけ待つ', () => { const s = {residents: {ryumi: {firstVisitDone: false}}}; assert.equal(B.closable(s, {state: 'open', visits: []}), 'wait'); assert.equal(B.closable(s, {state: 'open', room: 'museum', visits: []}), 'ok'); assert.equal(B.closable(s, {state: 'settled', visits: []}), null); });
test('企画展: 並びは役になり、どの間隔でも重ならない', () => {
  assert.deepEqual([0, 1, 2, 3].map(i => B.roleOf(i, 4)), ['導入', '対比', '対比', '余韻']); assert.equal(B.roleOf(1, 2), '余韻');
  for (const n of [2, 3, 4, 5]) for (const [gap] of B.SPACING) for (const d of [work(), work(300, 200), work(30, 90), work(25, 37)]) { const W = Array(n).fill(d), xs = B.arrange(W, gap), w = B.museumWarnings({title: '展', placements: xs.map(x => ({x, y: 1.6}))}, W); assert.deepEqual(w.filter(x => /重な|端|かく/.test(x.text)), [], `${n}点 ${gap} ${xs}`); assert.ok(xs.every((x, i) => !i || x > xs[i - 1])); }
});
test('企画展の気づき: 重なり、隠れる札、点数、長い札', () => {
  const W = [work(), work()], at = (a, b, o = {}) => B.museumWarnings({title: '展', placements: [{x: a, y: 1.6, ...o}, {x: b, y: 1.6}]}, W); assert.equal(at(5, 5.5)[0].level, 'block'); assert.match(at(5, 5.5)[0].text, /1点目と2点目が重な/); assert.match(at(5, 7.1).map(w => w.text).join(), /札が、となり/); assert.match(at(12, 5).map(w => w.text).join(), /順とちがい/); assert.match(at(4, 12, {note: 'あ'.repeat(61)})[0].text, /60字/); assert.match(at(.5, 12)[0].text, /端/);
  assert.equal(B.museumWarnings({title: '', placements: []}, []).filter(w => w.level === 'block').length, 2); assert.match(B.museumWarnings({title: '展', placements: [{x: 4, y: 1.6}, {x: 12, y: 1.6}], light: {angle: 30, intensity: .3}}, W)[0].text, /札が読みにくそう/);
});
test('えらべるのは、判定ずみの手もとの作品と借用だけ。同じ作品は一度', () => {
  const s = {appraisals: {a: {}, b: {}, d: {}}, instances: [{id: 'a', artId: 'x', owner: 'player', location: 'bag'}, {id: 'b', artId: 'x', owner: 'player', location: 'bag'}, {id: 'c', artId: 'y', owner: 'player', location: 'bag'}, {id: 'd', artId: 'z', owner: 'player', location: 'wall'}, {id: 'l', artId: 'w', owner: 'loan', location: 'bag', loan: {}}]};
  assert.deepEqual(B.exhibitable(s).map(i => i.id), ['a', 'l']); assert.deepEqual(B.exhibitable(s, 'gallery').map(i => i.id), ['a']);
});
test('札は種別と一文に分かれ、並べかえても付いていく', () => { assert.equal(B.labelWith(true, 'くらべて'), '模写研究　くらべて'); assert.equal(B.labelNote('模写研究　くらべて'), 'くらべて'); assert.equal(B.labelNote('真作'), ''); const e = {placements: [{instanceId: 'a', note: 'い', frame: 'white', y: 1.7}, {instanceId: 'b', note: 'ろ'}]}, p = B.seatWorks(e, ['b', 'a'], () => work()); assert.deepEqual(p.map(x => [x.instanceId, x.note]), [['b', 'ろ'], ['a', 'い']]); assert.equal(p[1].frame, 'white'); assert.ok(p[0].x < p[1].x); });
test('本物の物語と品物でも、すべて名前で出せる', {skip: !has('story') || !has('items')}, () => {
  const data = {story: json('story'), items: json('items'), talk: has('talk') ? json('talk') : null}, known = new Set(data.items.items.map(i => i.id)); assert.deepEqual(data.story.chapters.map(c => c.id), SCENE_IDS);
  for (const c of data.story.chapters) { for (const line of B.rewardLines(c.reward, data)) assert.doesNotMatch(line, /[a-z]+-[a-z]+/, line); for (const s of c.steps) assert.ok(s.text && s.hint, s.id); }
  for (const p of data.story.projects) { assert.ok(B.PLACE_NAMES[p.unlock], p.unlock); for (const i of Object.keys(p.items)) assert.ok(known.has(i), i); } for (const q of data.story.requests) assert.ok(known.has(q.itemId), q.itemId);
});
