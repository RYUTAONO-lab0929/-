// 物語・品物・会話の台帳の検査。core には頼らず、契約だけを見る。
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
const load = n => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url), 'utf8'));
const story = load('story'), items = load('items'), talk = load('talk');
const people = ['perne', 'sepio', 'ryumi', 'mimosa', 'grano', 'nocta'], first = people.slice(0, 3);
const COMES = {mimosa: 'mimosa', grano: 'grano', nocta: 'nocta', polka: 'market', fuki: 'bridge', loupe: 'archive', marino: 'ferry', coco: 'flowerfield', oribe: 'garden'}, everyone = [...first, ...Object.keys(COMES)];
const CH = 'move-in first-atelier old-museum market settlers lost-picture into-picture voyage landscape festival-prep festival'.split(' ');
const UNLOCK = 'flowerfield workshop museum archive market bridge mimosa grano nocta musichall portal ferry garden sculpture festival'.split(' ');
const PROJECT = 'museum market bridge musichall ferry garden sculpture'.split(' '), FIND = ['viewpoint', 'boat', 'foam', 'fuji', 'shell-cave'];
const SPOT = {outdoor: [...people, ...UNLOCK], gallery: ['galleryInside', 'ryumiView'], museum: ['entry'], abroad: ['entry'], painting: FIND};
const PLAIN = 'buy appraise appraise.right return donate sell.art exhibit.open exhibit.open:museum exhibit.close exhibit.works gather fish craft creation creation.gift gift talk shop.buy sell.item decor painting.enter painting.find travel borrow rehearsal festival mail.read request'.split(' ');
const steps = story.chapters.flatMap(c => c.steps), wares = story.shops.flatMap(s => s.wares), ids = l => l.map(x => x.id);
const itemIds = new Set(ids(items.items)), item = id => items.items.find(i => i.id === id), recipe = id => items.recipes.find(r => r.id === id), project = id => story.projects.find(p => p.id === id), ware = id => wares.find(w => w.id === id);
const REF = {visit: people, talk: people, gift: people, 'creation.gift': people, gather: [...itemIds], craft: ids(items.recipes), 'shop.buy': ids(wares), fund: PROJECT, 'painting.find': FIND, seen: ids(steps)};
const known = key => PLAIN.includes(key) || (([k, v]) => REF[k]?.includes(v))([key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)]);
const positive = n => Number.isSafeInteger(n) && n > 0;
const bag = o => { for (const [id, n] of Object.entries(o ?? {})) assert.ok(itemIds.has(id) && positive(n), `品物 ${id}:${n}`); };
const says = (o, who) => { assert.ok(o.speaker === null || people.includes(o.speaker), who); assert.ok(o.lines.length && o.lines.every(l => typeof l === 'string' && l), who); };
const uniq = (list, what) => assert.equal(new Set(list).size, list.length, `${what} の重複: ${list.filter((x, i) => list.indexOf(x) !== i)}`);
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(x => strings(x, out)); return out; };

test('章: 11章の順番と形、参照がすべて正しい', () => {
  assert.deepEqual(story.chapters.map(c => [c.n, c.id]), CH.map((id, i) => [i + 1, id]));
  uniq(ids(steps), 'step');
  for (const c of story.chapters) {
    assert.ok(c.title && c.steps.length >= 3 && c.steps.length <= 6, c.id); says(c.intro, c.id); says(c.outro, c.id);
    assert.ok(Object.keys(c.reward).every(k => ['wallet', 'items', 'tools', 'unlocks'].includes(k))); assert.ok(positive(c.reward.wallet)); bag(c.reward.items);
    for (const u of c.reward.unlocks ?? []) assert.ok(UNLOCK.includes(u) && !PROJECT.includes(u), u);
    for (const s of c.steps) {
      assert.ok(s.text && s.hint && s.text.length <= 24, `目的は一行で: ${s.text}`); assert.ok(s.need.length);
      for (const n of s.need) assert.ok(known(n.count) && positive(n.gte), `${s.id} ${n.count}`);
      assert.ok(s.spot === null || SPOT[s.spot.area]?.includes(s.spot.id), `${s.id} の場所`);
      assert.equal(!!s.scene, s.need.some(n => n.count === 'seen:' + s.id), `${s.id} の場面`);
      if (!s.scene) continue;
      says(s.scene, s.id); const ch = s.scene.choices; if (!ch) continue;
      uniq(ids(ch), s.id); assert.ok(ch.some(x => !x.retry), `${s.id} は必ず先へ進める`);
      for (const x of ch) { assert.ok(x.id && x.label && x.label.length <= 20, x.label); says(x.reply, s.id + x.id); }
    }
  }
  const all = [...story.chapters.flatMap(c => c.reward.unlocks ?? []), ...story.projects.map(p => p.unlock)];
  uniq(all, '解放'); assert.deepEqual(all.sort(), [...UNLOCK].sort());
});

test('謎の章は、まちがえても選びなおせて、正解は一つ', () => {
  const quiz = story.chapters[5].steps.filter(s => s.scene);
  assert.equal(quiz.length, 4);
  for (const s of quiz) assert.equal(s.scene.choices.filter(c => !c.retry).length, 1, s.id);
});

test('事業、店、依頼', () => {
  assert.deepEqual(ids(story.projects), PROJECT);
  for (const p of story.projects) { assert.ok(p.name && p.text && p.unlock === p.id && positive(p.cost) && story.chapters[p.chapter - 1].steps.some(s => s.need.some(n => n.count === 'fund:' + p.id)), p.id); bag(p.items); }
  uniq(ids(story.shops), '店'); uniq(ids(wares), '商品'); uniq(ids(story.requests), '依頼');
  for (const s of story.shops) assert.ok(s.name && people.includes(s.keeper) && s.wares.length);
  for (const w of wares) assert.ok(itemIds.has(w.itemId) && UNLOCK.includes(w.unlock) && w.price > item(w.itemId).sell, w.id);
  for (const r of story.requests) { assert.ok(everyone.includes(r.resident) && r.text && r.thanks && positive(r.reward.wallet), r.id); bag({[r.itemId]: r.n});
    assert.equal(r.unlock, COMES[r.resident]); assert.ok(r.reward.wallet > item(r.itemId).sell * r.n, `${r.id} は売るよりうれしい`); }
});

test('品物: 必須ID、形、だれも損も無限の得もしない制作', () => {
  const must = [...['sunflower', 'iris', 'poppy', 'cornflower', 'rose'].map(x => 'flower-' + x), ...['yellow', 'violet', 'red', 'blue', 'pink', 'indigo', 'green', 'white'].map(x => 'pigment-' + x),
    'shell-scallop', 'shell-whelk', 'stone-lapis', 'stone-marble', 'stone-ochre', 'fruit-orange', ...['bench', 'lamp', 'planter', 'flowerbed', 'arch', 'statue', 'easel', 'flag'].map(x => 'decor-' + x), 'gift-postcard', 'gift-frame', 'gift-tea'];
  for (const id of must) assert.ok(itemIds.has(id), id);
  uniq(ids(items.items), '品物'); uniq(items.items.map(i => i.name), '品名'); uniq(ids(items.recipes), '作り方');
  uniq(items.items.filter(i => i.kind === 'pigment').map(i => i.color), '顔料の色');
  for (const i of items.items) { assert.ok(['flower', 'pigment', 'shell', 'fish', 'stone', 'fruit', 'furniture', 'plant', 'gift', 'decor'].includes(i.kind) && i.name && i.text && /^#[0-9a-f]{6}$/.test(i.color) && positive(i.sell), i.id); assert.equal(i.kind === 'decor', !!(i.decor?.w && i.decor?.d), i.id); }
  assert.equal(items.items.filter(i => i.kind === 'fish').length, 8); assert.deepEqual(items.fish.map(f => f.itemId).sort(), ids(items.items.filter(i => i.kind === 'fish')).sort());
  for (const f of items.fish) { assert.ok(f.weight > 0); if (f.hours) assert.equal(f.hours.length, 2); for (const m of f.months ?? []) assert.ok(m >= 1 && m <= 12); }
  assert.ok(items.fish.some(f => !f.hours && !f.months), 'いつでも釣れる魚がいる');
  const price = id => Math.min(...wares.filter(w => w.itemId === id).map(w => w.price), Infinity);
  const cost = Object.fromEntries([...itemIds].map(id => [id, price(id)])), sum = r => Object.entries(r.needs).reduce((t, [id, n]) => t + cost[id] * n, 0);
  for (let k = 0; k < 4; k++) for (const r of items.recipes) cost[r.out] = Math.min(cost[r.out], sum(r) / r.n);
  for (const r of items.recipes) { bag(r.needs); assert.ok(itemIds.has(r.out) && positive(r.n) && !r.tool, r.id); assert.ok(sum(r) >= item(r.out).sell * r.n, `${r.id} を買って作って売るだけで増える`); }
});

test('すべての品物が手に入る', () => {
  // 島で拾える既定の種類、釣り、店、制作だけから広げる
  const have = new Set(['flower-sunflower', 'flower-iris', 'flower-poppy', 'flower-cornflower', 'flower-rose', 'shell-scallop', 'shell-whelk', 'stone-lapis', 'stone-marble', 'stone-ochre', 'fruit-orange', ...items.fish.map(f => f.itemId), ...wares.map(w => w.itemId)]);
  for (let k = 0; k < 5; k++) for (const r of items.recipes) if (Object.keys(r.needs).every(id => have.has(id))) have.add(r.out);
  assert.deepEqual([...itemIds].filter(id => !have.has(id)), []);
});

test('会話: 十二人の形と条件', () => {
  assert.deepEqual(Object.keys(talk.residents).sort(), [...everyone].sort());
  const fits = (w, clock, n) => !w || (!w.weather || w.weather === clock.weather) && (!w.hours || clock.hour >= w.hours[0] && clock.hour < w.hours[1]) && (!w.chapter || n >= w.chapter[0] && n <= w.chapter[1]) && !w.unlock && !w.months;
  for (const [id, r] of Object.entries(talk.residents)) {
    assert.ok(r.name && r.role && r.catchphrase && r.meet.length && r.daily.length >= 12 && r.festival.length, id);
    for (const d of r.daily) { assert.ok(d.lines.length); const w = d.when ?? {};
      assert.ok(Object.keys(w).every(k => ['weather', 'hours', 'chapter', 'unlock', 'months'].includes(k)));
      if (w.weather) assert.ok(['clear', 'rain', 'snow'].includes(w.weather)); if (w.unlock) assert.ok(UNLOCK.includes(w.unlock));
      if (w.hours) assert.ok(w.hours[0] >= 0 && w.hours[0] < w.hours[1] && w.hours[1] <= 24); if (w.chapter) assert.ok(w.chapter[0] >= 1 && w.chapter[0] <= w.chapter[1] && w.chapter[1] <= 11); }
    for (const weather of ['clear', 'rain', 'snow']) for (let hour = 0; hour < 24; hour++) for (let n = 1; n <= 11; n++) assert.ok(r.daily.filter(d => fits(d.when, {weather, hour}, n)).length >= 5, `${id} が黙る時間`);
    assert.ok(r.gift.likes.length && r.gift.likes.every(x => itemIds.has(x)) && r.gift.like.length && r.gift.ok.length && r.art.default.length >= 3); for (const l of Object.values(r.art.byHue)) assert.ok(l.length);
    // 花畑（ココ）は一章、資料庫（ルーペ）は三章で開くので、あとから来る住民は知っている
    // まだ来ていない住民の話を、条件なしの台詞でしない
    if (first.includes(id) || everyone.indexOf(id) > 5) for (const d of r.daily) for (const p of everyone.slice(3).filter(p => p !== id && !(p === 'coco' || p === 'loupe' && id !== 'coco') || first.includes(id))) if (d.lines.join('').includes(talk.residents[p].name)) assert.equal(d.when?.unlock, COMES[p], `${id}: ${d.lines[0]}`);
    // 天気と時刻に触れる台詞は、条件つきだけ
    for (const d of r.daily) if (/^(雨の日は|雪の日は|おはよう|今日のしずく)/.test(d.lines[0])) assert.ok(d.when, d.lines[0]);
    const own = strings([r.meet, r.daily, r.gift.like, r.gift.ok, r.art, r.festival]); assert.ok(own.filter(l => l.includes(r.catchphrase)).length <= own.length * .2, `${id} の口癖が多い`);
  }
  assert.ok(talk.abroad.name && talk.abroad.daily.length);
  uniq(Object.values(talk.residents).flatMap(r => r.daily.map(d => d.lines[0])), '台詞');
});

test('文: 60字未満、絵文字なし', () => {
  for (const s of strings([story, items, talk])) { assert.ok([...s].length < 60, s); assert.ok(!/\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F/u.test(s), s); }
});

// 倹約して遊ぶ人: 寄り道の収入（売却・依頼・発見の報酬・自作の絵）はなし。花畑で三つ拾うだけで、足りない材料は店の値段で買う。
test('倹約した通しプレイで、一度も足りなくならず最後まで着く', () => {
  const s = {wallet: 1500, items: {}, unlocks: new Set(), counts: {}, works: 0, loans: 0, day: new Set(), lowest: 1500};
  const bump = (k, n = 1) => { s.counts[k] = (s.counts[k] ?? 0) + n; }, open = u => !u || s.unlocks.has(u);
  const pay = (n, why) => { s.wallet -= n; assert.ok(s.wallet >= 0, `${why} で ${-s.wallet} P 足りない`); s.lowest = Math.min(s.lowest, s.wallet); };
  const give = r => { s.wallet += r.wallet ?? 0; for (const [id, n] of Object.entries(r.items ?? {})) s.items[id] = (s.items[id] ?? 0) + n; for (const u of r.unlocks ?? []) s.unlocks.add(u); };
  const purchase = (id, why) => { const w = wares.filter(w => w.itemId === id && open(w.unlock)).sort((a, b) => a.price - b.price)[0]; assert.ok(w, `${why}: ${id} がまだ買えない`); pay(w.price, why); give({items: {[id]: 1}}); bump('shop.buy'); bump('shop.buy:' + w.id); };
  const use = (needs, why) => { for (const [id, n] of Object.entries(needs)) { while ((s.items[id] ?? 0) < n) purchase(id, why); s.items[id] -= n; } };
  const craft = id => { assert.ok(open('workshop')); const r = recipe(id); use(r.needs, id); give({items: {[r.out]: r.n}}); bump('craft'); bump('craft:' + id); };
  const met = p => assert.ok(first.includes(p) || open(p), p);
  const work = {
    buy() { pay(500, '作品'); s.works++; bump('buy'); }, appraise() { assert.ok(s.counts.buy > (s.counts.appraise ?? 0)); bump('appraise'); },
    'exhibit.open'() { assert.ok(s.works); bump('exhibit.open'); }, 'exhibit.open:museum'() { assert.ok(open('museum') && s.works + s.loans >= 2); bump('exhibit.open'); bump('exhibit.open:museum'); },
    gather() { assert.ok(open('flowerfield')); give({items: {'flower-sunflower': 1}}); bump('gather'); },
    craft() { craft('make-yellow'); }, creation() { assert.ok(open('workshop') && items.items.some(i => i.kind === 'pigment' && s.items[i.id]), '顔料がない'); bump('creation'); },
    'creation.gift'() { assert.ok(s.counts.creation > (s.counts['creation.gift'] ?? 0)); bump('creation.gift'); bump('gift'); },
    gift() { const id = Object.keys(s.items).find(i => i.startsWith('gift-') && s.items[i]); assert.ok(id); s.items[id]--; bump('gift'); },
    decor() { const id = Object.keys(s.items).find(i => i.startsWith('decor-') && s.items[i]); assert.ok(id, '置く飾りがない'); s.items[id]--; bump('decor'); },
    'painting.enter'() { assert.ok(open('portal')); bump('painting.enter'); }, 'painting.find'() { const f = FIND.find(f => !s.counts['painting.find:' + f]); assert.ok(f); bump('painting.find'); bump('painting.find:' + f); },
    travel() { assert.ok(open('ferry')); bump('travel'); }, borrow() { assert.ok(s.counts.travel && s.loans < 2); s.loans++; bump('borrow'); },
    rehearsal() { assert.ok(open('musichall')); bump('rehearsal'); }, festival() { assert.ok(open('festival') && s.counts.rehearsal && s.counts['exhibit.open:museum']); for (const p of people) assert.ok(s.counts['talk:' + p], `${p} に会っていない`); bump('festival'); },
  };
  for (const c of story.chapters) {
    for (const step of c.steps) for (const {count, gte} of step.need) {
      if (count === 'exhibit.works') { while (s.works + s.loans < gte && s.loans < 2) work.borrow(); while (s.works + s.loans < gte) { work.buy(); work.appraise(); } work['exhibit.open:museum'](); s.counts[count] = gte; continue; }
      for (let i = 0; (s.counts[count] ?? 0) < gte; i++) {
        assert.ok(i < 20, count); const [k, v] = count.split(':');
        if (k === 'fund') { const p = project(v); assert.ok(p.chapter <= c.n); use(p.items, p.name); pay(p.cost, p.name); s.unlocks.add(p.unlock); bump(count); }
        else if (k === 'craft' && v) craft(v); else if (k === 'shop.buy' && v) { assert.ok(open(ware(v).unlock)); purchase(ware(v).itemId, v); }
        else if (k === 'painting.find' && v) { bump(k); bump(count); } else if (k === 'talk') { met(v); bump(count); }
        else if (k === 'seen' || k === 'visit') bump(count); else { assert.ok(work[count], `遊び方の決まっていない条件 ${count}`); work[count](); }
      }
    }
    give(c.reward);
  }
  assert.ok(s.wallet >= 5000); assert.ok(s.lowest >= 100, `いちばん少ないとき ${s.lowest} P`);
  if (process.env.STORY_LOG) console.log({最後: s.wallet, 最少: s.lowest});
});
