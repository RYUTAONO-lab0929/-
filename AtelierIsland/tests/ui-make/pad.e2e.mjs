// コントローラーだけで、作る画面を最初から最後まで通す。手元用で、check.mjs からは呼ばれない。
// ATELIER_PW=<playwright-core/index.mjs> node tests/ui-make/pad.e2e.mjs [画像を置く場所]
import assert from 'node:assert/strict'; import {tmpdir} from 'node:os'; import path from 'node:path';
import {launch, B} from '../e2e/pad.mjs';
const out = process.argv[2] ?? path.join(tmpdir(), 'atelier-make'), shots = !!process.argv[2], t0 = Date.now(), t = await launch({port: 5391, out}), {page, press, stick, wait} = t;
const D = fn => page.evaluate(fn), log = type => page.evaluate(k => demo.log.filter(a => a.type === k), type), shot = n => shots ? t.shot(n) : null, done = () => page.waitForFunction(() => demo.done, null, {timeout: 4000});
const step = async (n, fn) => { await fn(); console.log(`ok ${n} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); };
const go = s => t.open(`src/ui/make/demo.html?s=${s}`), hold = (b, on) => page.evaluate(([i, v]) => { __pad.buttons[i].pressed = v; __pad.buttons[i].value = +v; }, [b, on]);
const see = text => page.waitForFunction(s => document.querySelector('.aj-layers').innerText.includes(s), text, {timeout: 4000}), art = () => D(() => { const c = document.querySelector('.aj-mk-wall canvas'), g = c.getContext('2d'); return Array.from({length: 256}, (_, i) => [...g.getImageData(i % 16 * 12 + 6, (i / 16 | 0) * 12 + 6, 1, 1).data].slice(0, 3).join()); }), inked = async () => { const a = await art(); return a.filter(x => x !== '251,246,234').length; };
let failed = null;
try {
  await go('studio');
  await step('画室: 点、押したままの線、もどす、やりなおす', async () => {
    await press(B.A); await wait(250); assert.equal(await inked(), 1);
    await press(B.RIGHT); await hold(B.A, true); await wait(60); for (let i = 0; i < 3; i++) await press(B.RIGHT); await stick(0, 1, 330); await hold(B.A, false); await wait(300); const n = await inked(); assert.ok(n >= 6, `線 ${n}`);
    await press(B.LEFT); await wait(200); assert.equal(await inked(), n, '離したあとは描かない');
    await press(B.LT); await wait(300); assert.equal(await inked(), 1, '一筆で一回もどる'); await press(B.RT); await wait(300); assert.equal(await inked(), n); await shot('studio-stroke');
  });
  await step('画室: 色、道具、ぬりつぶし、直線', async () => {
    await press(B.RB); await press(B.X); await press(B.X); assert.equal(await D(() => document.querySelector('.aj-mk-tool[aria-pressed=true]').innerText.trim()), 'ぬりつぶし');
    await stick(-1, -1, 1100); await press(B.A); await wait(700); assert.ok(await inked() > 200); await press(B.LT); await wait(400);
    await press(B.X); await press(B.A); await stick(1, 0, 700); await press(B.A); await wait(500); assert.ok(await inked() > 9);
  });
  await step('画室: 下がきへ替え、出ようとしても消えない', async () => {
    await press(B.Y); for (let i = 0; i < 5 && !(await t.ui().then(u => u.focus.includes('下がき'))); i++) await press(B.DOWN);
    assert.match((await t.ui()).focus, /下がき/); await press(B.A); await wait(250); await shot('studio-stencil'); await press(B.RIGHT); await press(B.A); await wait(700); assert.ok(await inked() > 80); await shot('studio-boat');
    await press(B.B); await see('描きかけの絵があります'); await shot('studio-leave'); await wait(200); await press(B.B); assert.equal(await D(() => demo.done), false); assert.match((await t.ui()).focus, /^絵。/);
  });
  await step('画室: 保存の失敗を見せ、もう一度で保存。二重に送らない', async () => {
    await press(B.B); await wait(250); await press(B.DOWN); await press(B.A); await see('題をつける'); await wait(200); await press(B.X); await press(B.RIGHT); await press(B.A); await shot('studio-title');
    await D(() => { demo.fake.fail.add('creation.save'); }); for (let i = 0; i < 7 && !(await t.ui().then(u => u.focus.includes('この題で'))); i++) await press(B.DOWN);
    await press(B.A); await see('ここに残っています'); await shot('studio-error'); await wait(250); await press(B.A, 40); await press(B.A, 40); await see('絵ができました'); await shot('studio-done'); await wait(250); await press(B.A); await done();
    const [c, r, k] = await D(() => [demo.state.creations, demo.result, Object.keys(localStorage).filter(k => k.startsWith('atelier.draft'))]); assert.equal(c.length, 1); assert.equal(r.saved, c[0].id); assert.match(c[0].cells, /^[0-9a-f]{256}$/); assert.ok(c[0].title); assert.deepEqual(k, []);
  });
  await step('画室: 控えを残して出て、続きから', async () => {
    await D(() => demo.open('studio')); await wait(300); await press(B.A); await press(B.B); await wait(250); await press(B.DOWN); await press(B.DOWN); await press(B.A); await done(); assert.equal(await D(() => demo.result.saved), null);
    await D(() => demo.open('studio')); await see('途中の絵が残っています'); await wait(250); await press(B.A); await wait(300); assert.equal(await inked(), 1); await press(B.B); await wait(250); for (let i = 0; i < 3; i++) await press(B.DOWN); await press(B.A); await done(); assert.equal(await D(() => Object.keys(localStorage).filter(k => k.startsWith('atelier.draft')).length), 0);
  });
  await go('fishing');
  await step('釣り: 早引きの空振り、合図で釣れる、記録の失敗', async () => {
    await shot('fish-ready'); await press(B.A); await page.waitForFunction(() => demo.cues.includes('nibble'), null, {timeout: 8000}); await shot('fish-nibble'); await press(B.A); await see('早かった'); await wait(300); await shot('fish-miss');
    await D(() => { demo.cues.length = 0; demo.fake.fail.add('fish.land'); }); await press(B.A); await page.waitForFunction(() => demo.cues.includes('bite'), null, {timeout: 12000}); await shot('fish-bite'); await press(B.A); await see('まだ手の中'); await wait(300); await press(B.A); await see('釣れた'); await wait(300); await shot('fish-hit');
    assert.deepEqual((await log('fish.land')).map(a => a.hit), [false, true, true]); assert.equal(await D(() => demo.state.items['fish-aji']), 1); await press(B.X); assert.equal(await D(() => demo.state.settings.fishingAssist), true); await press(B.B); await done(); assert.deepEqual(await D(() => demo.result), {hit: true});
  });
  await go('workshop');
  await step('工房: 数を変えて作る。足りない時は理由が出る', async () => {
    await press(B.RIGHT); await press(B.RIGHT); await shot('workshop'); await press(B.A); await see('6つ、できました'); assert.equal(await D(() => demo.state.items['pigment-yellow']), 7); await wait(200); await press(B.A); assert.equal((await log('craft')).length, 1); await shot('workshop-lack');
    await press(B.RB); await press(B.A); await see('木のベンチが1つ'); await press(B.B); await done();
  });
  await go('shop');
  await step('お店: 買う、買えない理由、売る', async () => {
    await press(B.A, 40); await press(B.A, 40); await see('買いました'); assert.equal((await log('shop.buy')).length, 1); await shot('shop-buy'); for (let i = 0; i < 3; i++) await press(B.DOWN); await press(B.A); await see('お金が足りません'); assert.equal((await log('shop.buy')).length, 1); await shot('shop-off');
    await press(B.RB); await press(B.DOWN); await press(B.DOWN); await press(B.RIGHT); const w = await D(() => demo.state.wallet); await shot('shop-sell'); await press(B.A); await see('2つ売りました'); assert.ok(await D(() => demo.state.wallet) > w); const [a] = await log('item.sell'); assert.ok(a.txId && a.n === 2); await press(B.B); await done();
  });
  await go('decor');
  await step('飾り: ふさぐ場所は断られ、動かして置き、回し、しまえる', async () => {
    await shot('decor-list'); await press(B.A); await wait(100); await press(B.A); await see('通り道'); await shot('decor-blocked'); await stick(1, 0, 900); await press(B.RB); const p = await D(() => demo.ghost); assert.ok(p.x > 58 && p.rot > 1); await wait(250); await press(B.A); await see('置きました'); await shot('decor-put'); await press(B.B); await press(B.RB); await wait(100); assert.ok(await D(() => demo.ghost?.removing)); await press(B.A); await see('しまいました'); assert.equal(await D(() => demo.state.decor.length), 0); await press(B.B); await done(); assert.equal(await D(() => demo.ghost), null);
  });
  assert.deepEqual(t.errors, []);
} catch (e) { failed = e; console.error(e); await t.shot('failed'); console.error(await t.ui().catch(() => null), t.errors); } finally { await t.close(); }
console.log(`${failed ? 'NG' : 'OK'} ${((Date.now() - t0) / 1000).toFixed(1)}s`); process.exit(failed ? 1 : 0);
