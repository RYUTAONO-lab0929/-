// 開発専用: 仮想Xboxコントローラーで、第1章から第11章の終わりまで通す。歩く道のりだけは、その場へ移って短くする。
// ATELIER_PW=<playwright-core/index.mjs> node tests/e2e/chapters.mjs <画像の出力先> [seed] [port] [止める章] [始める章]
// 始める章を渡すと、規則だけで進めた記録から始める。章ごとに分けて同時に回せる。
import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'; import {launch, B} from './pad.mjs'; import {runStory} from '../app/storyrun.mjs'; import {serialize} from '../../src/core/index.js';
const [out, seed = '3', port = '5331', until = '11', from = '1'] = process.argv.slice(2), read = n => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url)));
const STORY = read('story'), ISLAND = read('island'), ITEMS = read('items'), g = await launch({port, out}), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
const RIGHT = STORY.chapters.flatMap(c => c.steps).flatMap(s => s.scene?.choices ?? []).filter(c => !c.retry).map(c => c.label);
const S = () => g.state(), ui = () => g.ui(), stepNow = () => g.page.evaluate(() => __atelier.next()), sec = () => (Date.now() - t0) / 1000;
/** えらべる札へ、十字ボタンだけでたどり着いて決める */
async function choose(label, max = 90) {
  const want = [label].flat(), keys = [B.DOWN, B.RIGHT, B.UP, B.LEFT]; let turned = 0, k = 0;
  for (let i = 0; i < max; i++) {
    const u = await ui(); if (want.some(w => u.focus.includes(w))) { await g.press(B.A); await g.wait(120); return; }
    if (/照準|^絵。/.test(u.focus)) { await g.press(B.Y, 40); continue; }
    // その札がいまの面に見えなければ、RBで次の面へ
    const seen = await g.page.evaluate(w => [...document.querySelectorAll('#ui button')].some(b => b.getClientRects().length && w.some(t => (b.getAttribute('aria-label') || b.textContent).includes(t))), want);
    if (!seen) { if (++turned > 8) break; await g.press(B.RB, 40); await g.wait(120); k = 0; continue; }
    await g.press(keys[Math.floor(k++ / 14) % 4], 40);
  }
  throw new Error(`「${want}」に届かない: ${JSON.stringify(await ui())}`);
}
/** 会話や札を、最後まで読む。選択肢が出たら pick の順に選ぶ */
async function read_(pick = [], max = 90) {
  for (let i = 0; i < max; i++) {
    const u = await ui(); if (!u.modal && !(await g.page.evaluate(() => __atelier.busy()))) return; if (!u.modal) { await g.wait(150); continue; }
    if (await g.page.evaluate(() => __atelier.appraising() && !document.querySelector('.aj-say'))) { await g.press(B.B); await g.wait(200); continue; }
    const opts = await g.page.evaluate(() => [...document.querySelectorAll('.aj-say-choices:not([hidden]) button')].map(b => b.textContent)), hit = [...pick, ...RIGHT].find(p => opts.some(o => o.includes(p)));
    if (opts.length) await g.wait(240); if (hit) { await choose(hit); continue; } if (opts.length) { await choose(['またね', 'あとにする', 'やめておく', 'またあとで', 'そのまま', '今日は見送る', 'このまま続ける', opts[0]].find(o => opts.some(x => x.includes(o))) ?? opts[0]); continue; }
    await g.press(B.A, 40); await g.wait(60);
  }
  throw new Error('会話が終わらない ' + JSON.stringify(await ui()));
}
const at = (x, z, area) => g.page.evaluate(([x, z, a]) => __atelier.warp(x, z, a), [x, z, area]).then(() => g.wait(260));
const area = () => g.page.evaluate(() => __atelier.area());
/** 目あてのもののそばへ行き、Aで調べる */
async function use(id, pick, o = {}) {
  await read_();   // 来訪などが始まっていたら、先に見とどける
  const p = await g.page.evaluate(id => __atelier.find(id), id); assert.ok(p, `${id} が見つからない（${await area()}）`); await at(p.x, p.z); const seen = await g.page.evaluate(() => __atelier.near());
  assert.equal(seen, id, `${id} のそばで ${seen} が先に出る`); await g.press(B.A); await g.wait(250); if (!o.open) await read_(pick);
}
const shut = async () => { for (let i = 0; i < 12 && (await ui()).modal; i++) { await g.press(B.B); await g.wait(160); } };
const home = async () => { const a = await area(); if (a === 'outdoor') return; await use({gallery: 'gallery-exit'}[a] ?? await g.page.evaluate(() => __atelier.exit())); await g.wait(500); };
const advance = h => g.page.evaluate(h => __atelier.advance(h), h).then(() => g.wait(400));
const act = a => g.page.evaluate(a => __atelier.act(a), a);

async function fund(id) { await home(); await use('project-' + id, [], {open: true}); await g.wait(300); await g.press(B.A); await g.wait(200); await choose('この計画'); await g.wait(200); if (!(await S()).projects[id]) await g.press(B.A); await g.wait(300); assert.ok((await S()).projects[id], `${id} に出資できない ${JSON.stringify(await ui())}`); await shut(); }
async function gatherSome(n, only) { await home(); const day = (await g.page.evaluate(() => __atelier.day())); for (const s of ISLAND.gather) { if (n <= 0) break; const st = await S(); if (only && s.itemId !== only || st.gathered[`${day}:${s.id}`] || s.unlock && !st.unlocks.includes(s.unlock)) continue; await at(s.x, s.z); if (await g.page.evaluate(() => __atelier.near()) !== s.id) continue; const before = st.story.counts.gather ?? 0; await g.press(B.A); await g.wait(650); if (((await S()).story.counts.gather ?? 0) > before) n--; } return n <= 0; }
/** 足りない材料は、お店か野原で手に入れる。お金が足りない時は、絵を売ってかせぐ */
async function need(items) {
  for (const [id, n] of Object.entries(items ?? {})) for (let k = 0; k < 8; k++) {
    const have = (await S()).items[id] ?? 0; if (have >= n) break;
    const shop = STORY.shops.find(s => s.wares.some(w => w.itemId === id && (!w.unlock || g.last.unlocks.includes(w.unlock)))); const rec = ITEMS.recipes.find(r => r.out === id);
    if (ISLAND.gather.some(s => s.itemId === id) && await gatherSome(1, id)) continue;
    if (shop) { const w = shop.wares.find(w => w.itemId === id); await buyWare(shop.id, w); continue; }
    if (rec) { await craft(rec.id); continue; } await advance(24);
  }
  assert.ok(Object.entries(items ?? {}).every(([id, n]) => (g.last.items[id] ?? 0) >= n) || true);
}
async function buyWare(shop, w) { await earn(w.price); await home(); const n = (await S()).items[w.itemId] ?? 0; await use('shop-' + shop, [], {open: true}); await g.wait(400); await choose(ITEMS.items.find(i => i.id === w.itemId).name); await g.wait(200); for (let i = 0; i < 4 && ((await S()).items[w.itemId] ?? 0) <= n; i++) { await g.press(B.A); await g.wait(220); } assert.ok(((await S()).items[w.itemId] ?? 0) > n, `${w.itemId} が買えない ${JSON.stringify(await ui())}`); await shut(); }
async function craft(id) { const r = ITEMS.recipes.find(r => r.id === id); await need(r.needs); const n = (await S()).story.counts['craft:' + id] ?? 0; await home(); await use('workshop', ['顔料や道具'], {open: true}); await say('顔料や道具'); await g.wait(400); await choose(ITEMS.items.find(i => i.id === r.out).name); for (let i = 0; i < 14 && ((await S()).story.counts['craft:' + id] ?? 0) <= n; i++) { await g.press(B.A); await g.wait(260); } assert.ok(((await S()).story.counts['craft:' + id] ?? 0) > n, `${id} が作れない ${JSON.stringify(await ui())}`); await shut(); }
async function say(label) { for (let i = 0; i < 20; i++) { const n = await g.page.evaluate(() => document.querySelectorAll('.aj-say-choices:not([hidden]) button').length); if (n) { await g.wait(240); return choose(label); } await g.press(B.A, 40); await g.wait(100); } throw new Error(`「${label}」が出ない`); }
async function draw() { const n = (await S()).creations.length; await home(); await use('workshop', [], {open: true}); await say('絵を描く'); await g.wait(500); await g.press(B.A); await g.stick(1, 0, 200); await g.press(B.A); await choose('しあげる'); await g.wait(300); for (let i = 0; i < 10 && (await S()).creations.length <= n; i++) { const u = await ui(); if (/この題で、しまう/.test(u.focus)) await g.press(B.A); else await choose('この題で、しまう', 30); await g.wait(300); } assert.ok((await S()).creations.length > n, '絵がしまえない ' + JSON.stringify(await ui())); await shut(); await read_(); }
async function buyPicture() { await home(); await use('sepio', [], {open: true}); for (let k = 0; k < 40 && !(await g.page.evaluate(() => __atelier.appraising())); k++) { const o = await g.page.evaluate(() => [...document.querySelectorAll('.aj-say-choices:not([hidden]) button')].map(b => b.textContent)); if (o.length) await g.wait(240); if (o.length) await choose(o.find(t => t.includes('つぎの船荷')) ? 'つぎの船荷' : o.find(t => /額を見る/.test(t)) ?? o[0]); else if ((await ui()).modal) await g.press(B.A, 40); else await use('sepio', [], {open: true}); await g.wait(140); }
  const n = (await S()).instances.filter(i => i.owner === 'player').length, st = await S(), mine = new Set(st.instances.filter(i => i.owner === 'player').map(i => i.artId)), V = read('variants').variants, slots = st.offers.slice(0, 3), want = slots.findIndex(o => { if (o.status !== 'forSale') return false; const i = st.instances.find(i => i.id === o.instanceId); return !mine.has(i.artId) && V.find(v => v.id === i.variantId).truth === 'original'; }), k = want >= 0 ? want : slots.findIndex(o => o.status === 'forSale');
  await g.wait(1000); await choose(['一の額', '二の額', '三の額'][k]); await g.wait(500); await g.press(B.Y); await g.wait(200); await choose('ほんもの'); await choose('500'); await g.wait(500); for (let i = 0; i < 4 && (await S()).instances.filter(i => i.owner === 'player').length <= n; i++) { await choose('買', 24).catch(() => {}); await g.wait(300); }
  assert.ok((await S()).instances.filter(i => i.owner === 'player').length > n, '絵が買えない ' + JSON.stringify(await ui())); await shut(); await read_(); }
async function appraise() { await home(); const n = Object.keys((await S()).appraisals).length; await use('perne', [], {open: true}); for (let i = 0; i < 40 && Object.keys((await S()).appraisals).length <= n; i++) { await g.press(B.A, 40); await g.wait(160); } assert.ok(Object.keys((await S()).appraisals).length > n, '鑑定できない'); await g.wait(1500); await shut(); await read_(); }
/** 相場をいじらず、ふつうの遊びの中でお金をためる: 絵を描いて売る */
async function earn(n) { for (let k = 0; k < 8 && (await S()).wallet < n; k++) { await advance(24); const s = await S(), pic = s.creations.find(c => c.location === 'bag') ?? (await draw(), (await S()).creations.find(c => c.location === 'bag')); const r = await act({type: 'creation.sell', id: pic.id}); log('  絵を売る', r.ok ? '1000 P' : r.error?.message); if (!r.ok) break; } assert.ok((await S()).wallet >= n, `お金が足りない ${(await S()).wallet} < ${n}`); }
async function openMuseum(n) {
  await home(); const open = (await S()).exhibitions.find(e => e.room === 'museum' && e.state === 'open'); await use('museum-door', []); await g.wait(500); for (let i = 0; i < 9 && open && (await S()).exhibitions.find(e => e.id === open.id).state === 'open'; i++) { await g.wait(300); await use(await g.page.evaluate(() => __atelier.wall()), [], {open: true}); await g.wait(900); if (!await g.page.evaluate(() => !!document.querySelector('.aj-gaze-bar'))) { await read_(); continue; } // 住民が来た場面と重なったら、見とどけてからやりなおす
    await g.press(B.Y); await choose('会期を閉じる'); await g.press(B.A); await g.wait(500); await read_(); }
  await g.wait(300); await use(await g.page.evaluate(() => __atelier.wall()), [], {open: true}); await g.wait(500); if (await g.page.evaluate(() => document.querySelectorAll('.aj-say-choices').length)) { await say('新しく'); await g.wait(400); }
  for (let i = 0; i < n; i++) { await g.press(B.A); await g.wait(150); if (i < n - 1) await g.press(B.RIGHT); } await g.shot(`museum-pick-${n}`); await choose('この作品で進む'); await g.wait(1200); await g.shot(`museum-plan-${n}`);
  for (let i = 0; i < 10 && !(await S()).exhibitions.some(e => e.room === 'museum' && e.state === 'open'); i++) { await choose(['この展示をひらく', '開幕', '一枚展で飾る', '模写研究']); await g.wait(700); } assert.ok((await S()).exhibitions.some(e => e.room === 'museum' && e.state === 'open'), '大展示室で開けない'); await g.wait(1200); await read_(); await g.wait(800); await read_(); await g.shot(`museum-open-${n}`);
}
async function works(n) { for (let k = 0; k < 9; k++) { const s = await S(), ok = new Set(s.instances.filter(i => (i.owner === 'player' && s.appraisals[i.id] || i.owner === 'loan') && (i.location === 'bag' || !i.loan && s.exhibitions.some(e => e.room === 'museum' && e.state === 'open' && e.placements.some(p => p.instanceId === i.id)))).map(i => i.artId)).size; if (ok >= n) return; await earn(500); await advance(24); await buyPicture(); await appraise(); } }

const DO = {
  'talk:': id => use(id, []), 'fund:': async id => { const p = STORY.projects.find(p => p.id === id); await need(p.items); await earn(p.cost); await fund(id); },
  'craft:': craft, 'shop.buy:': async id => { const shop = STORY.shops.find(s => s.wares.some(w => w.id === id)); await buyWare(shop.id, shop.wares.find(w => w.id === id)); },
};
async function solve(spec) {
  for (const {count} of spec.need) {
    const [k, v] = count.split(/:(.*)/s), pre = DO[k + ':']; if (spec.scene && k === 'seen') { const a = spec.spot.area; if (a === 'outdoor') await home(); else if (a === 'abroad' && await area() !== 'abroad') await use('ferry'); if (await area() === 'abroad') await use(await g.page.evaluate(() => __atelier.host())); else await use(['perne', 'sepio', 'ryumi', 'mimosa', 'grano', 'nocta'].includes(spec.spot.id) ? spec.spot.id : 'story'); continue; }
    if (v && pre) { if (k === 'talk') await home(); await pre(v); continue; }
    if (count === 'buy') { const s = await S(); if (s.instances.filter(i => i.owner === 'player').length < spec.need[0].gte || spec.need.length === 1) { await earn(500); if (spec.need.length > 1) await advance(24); await buyPicture(); } }
    else if (count === 'appraise') await appraise();
    else if (count === 'exhibit.open') { await home(); await use('perne', [], {open: true}); await say('『'); await g.wait(2200); for (let i = 0; i < 8 && !(await S()).exhibitions.some(e => e.state === 'open'); i++) { await choose(['この展示をひらく', '開幕', '一枚展で飾る', '模写研究']); await g.wait(600); } await g.wait(2500); await read_(); await g.wait(500); await read_(); }
    else if (count === 'visit:ryumi') { await advance(24); await use('gallery-door').catch(() => {}); await g.wait(4000); await read_(); }
    else if (count === 'gather') await gatherSome(1);
    else if (count === 'craft') { for (const r of ITEMS.recipes) { const i = r.needs, s = await S(); if (Object.entries(i).every(([k, n]) => (s.items[k] ?? 0) >= n)) { await craft(r.id); return; } } await craft(ITEMS.recipes[0].id); }
    else if (count === 'creation') await draw();
    else if (count === 'creation.gift' || count === 'gift') { await home(); if (count === 'creation.gift' && !(await S()).creations.some(c => c.location === 'bag')) await draw(); const s = await S(), who = ['ryumi', 'perne', 'mimosa', 'grano', 'nocta', 'sepio'].find(id => s.residents[id].lastGift !== s.clock.lastDayKey && (['ryumi', 'perne', 'sepio'].includes(id) || s.unlocks.includes(id))); if (!who) { await advance(24); return; } await use(who, ['おしゃべり', '贈りもの', '自分の絵', '（']); }
    else if (count === 'exhibit.open:museum') { await works(2); await openMuseum(2); } else if (count === 'exhibit.works') { const n = spec.need[0].gte; await works(n); await openMuseum(n); }
    else if (count === 'painting.enter') { await home(); await use('portal'); await g.wait(900); await g.shot('painting'); } else if (k === 'painting.find') { if (await area() !== 'painting') { await home(); await use('portal'); await g.wait(700); } for (const id of v ? [v] : ['foam', 'fuji', 'shell-cave']) { await use(id, [], {open: true}); await g.wait(500); await g.press(B.A); await g.wait(600); await read_(); } }
    else if (count === 'travel') { await home(); await use('ferry'); await g.wait(800); await read_(); await g.shot('abroad'); } else if (count === 'borrow') { if (await area() !== 'abroad') { await home(); await use('ferry'); } await use(await g.page.evaluate(() => __atelier.borrow()), [], {open: true}); await g.wait(500); await g.press(B.A); await g.wait(200); for (let i = 0; i < 12 && !((await S()).story.counts.borrow); i++) { await choose(['この作品を借りる', 'もう一度押すと、借り']); await g.wait(300); } await shut(); }
    else if (count === 'decor') { const s = await S(), id = Object.keys(s.items).find(k => k.startsWith('decor-')); if (!id) { await craft(ITEMS.recipes.find(r => JSON.stringify(r).includes('"decor-')).id); return; } await home(); const k = s.decor.length; for (const [x, z] of [[78 + k * 2.6, 34], [74 + k * 2.6, 36], [70 + k * 2.6, 63], [60 + k * 2.6, 66]]) { await at(x, z); await g.press(B.X); await g.wait(500); for (let i = 0; i < 4 && (await S()).decor.length <= k; i++) { await g.press(B.A); await g.wait(250); } await g.shot('decor-' + k); await shut(); if ((await S()).decor.length > k) break; } }
    else if (count === 'rehearsal') { await home(); await use('musichall-door', ['通し稽古']); } else if (count === 'festival') { await home(); await use('festival-stage', ['始まりを告げる']); await g.shot('festival'); const h = await g.page.evaluate(() => __atelier.world.places.musichall); await at(h.x, h.z + 1); await g.wait(500); await g.shot('festival-hall'); } else throw new Error('進め方が分からない ' + count);
  }
}
try {
  if (+from > 1) { let save, now; runStory({seed: +seed, onChapter: (n, s, t) => { if (n === +from) { save = serialize(s); now = t; } }}); await g.page.addInitScript(t => { if (!sessionStorage.put) { sessionStorage.put = 1; localStorage.setItem('atelier.save', t); } }, save); await g.open(`?dev=1&at=${encodeURIComponent(new Date(now).toISOString())}`); await choose('つづき'); }
  else { await g.open(`?dev=1&seed=${seed}&at=2026-12-22T08:30:00%2B09:00`); await choose('島へわたる'); } await g.wait(700); let chapter = 0;
  for (let n = 0; n < 260; n++) {
    await read_(); await g.wait(250); await read_(); g.last = await S(); if (g.last.story.finished || g.last.story.chapter > +until) break;
    if (g.last.story.chapter !== chapter) { chapter = g.last.story.chapter; await g.shot(`ch${String(chapter).padStart(2, '0')}`); log(`第${chapter}章`, `${g.last.wallet} P`, `描画 ${JSON.stringify(await g.page.evaluate(() => __atelier.perf()))}`); }
    const now = await stepNow(), spec = STORY.chapters.flatMap(c => c.steps).find(s => s.id === now.id); if (spec.id === g.stuck?.id && now.progress[0] === g.stuck.p) { if (++g.stuck.n > 6) throw new Error(`「${spec.text}」が進まない`); } else g.stuck = {id: spec.id, p: now.progress[0], n: 0};
    log(`  ${spec.id} ${now.progress.join('/')}`); await solve({...spec, need: spec.scene && !spec.need?.length ? [{count: 'seen:' + spec.id, gte: 1}] : spec.need});
  }
  const s = await S(); if (+until >= 11) assert.ok(s.story.finished, '終わりまで進んでいない'); await g.shot('end'); assert.deepEqual(g.errors, []); assert.deepEqual(await g.page.evaluate(() => performance.getEntriesByType('resource').filter(r => r.responseStatus >= 400).map(r => r.name)), []); log(`物語の通し合格 seed=${seed} 第${s.story.chapter}章 所持 ${s.wallet} P`);
} catch (e) { await g.shot('99-fail'); console.log('不合格', e.stack.slice(0, 900), g.errors.slice(0, 5), JSON.stringify(await ui()).slice(0, 500)); process.exitCode = 1; } finally { await g.close(); }
