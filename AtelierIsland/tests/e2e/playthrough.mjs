// 開発専用: 仮想Xboxコントローラーだけで、購入から翌日の絵葉書、再開まで通す。
// ATELIER_PW=<playwright-core/index.mjs> node tests/e2e/playthrough.mjs <画像の出力先> [seed] [真作|模写] [port]
import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'; import {launch, B} from './pad.mjs';
const [out, seed = '3', want = '真作', port = '5321'] = process.argv.slice(2), V = JSON.parse(readFileSync(new URL('../../data/variants.json', import.meta.url))).variants;
const g = await launch({port, out}); const t0 = Date.now();
async function choose(label, keys = [B.DOWN, B.RIGHT, B.UP, B.LEFT], max = 40) {
  for (let i = 0; i < max; i++) { const u = await g.ui(); if (u.focus.includes(label)) { await g.press(B.A); return; } if (u.focus.includes('照準')) { await g.press(B.Y); continue; } await g.press(keys[Math.floor(i / 8) % keys.length], 60); }
  throw new Error(`「${label}」に届かない: ${JSON.stringify(await g.ui())}`);
}
async function talkUntil(label, max = 12) { for (let i = 0; i < max; i++) { const u = await g.ui(); if (label ? u.text.includes(label) && !u.focus.includes('つぎへ') : !u.modal) return; await g.press(B.A); await g.wait(350); } throw new Error(`会話が「${label}」まで進まない: ${JSON.stringify(await g.ui())}`); }
const warp = (spot, dz = 1.3) => g.page.evaluate(([s, dz]) => { const p = __atelier.spots[s]; __atelier.warp(p.x, p.z + dz, p.area); }, [spot, dz]).then(() => g.wait(350));
try {
  await g.open(`?dev=1&seed=${seed}&at=2026-12-22T08:30:00%2B09:00`); await g.shot('00-title'); await choose('島へわたる'); await g.page.waitForFunction(() => window.__atelier?.state); await g.wait(700); await g.shot('01-harbour');
  await warp('sepio', 1.4); await g.press(B.A); await talkUntil('額を見る'); await g.shot('02-sepio'); await choose('額を見る'); await g.wait(1300); await g.shot('03-offers');
  let s = await g.state(); const n = s.offers.findIndex(o => (V.find(v => v.id === s.instances.find(i => i.id === o.instanceId).variantId).truth === 'original') === (want === '真作')); assert.ok(n >= 0, 'このseedに該当の絵がない');
  await choose(['一の額', '二の額', '三の額'][n]); await g.wait(1300); await g.press(B.X); await g.press(B.RT, 500); await g.shot('04-compare');
  await g.press(B.RB); await g.press(B.RB); await g.press(B.Y); await g.wait(200); await choose(want === '真作' ? 'ほんもの' : '模写と'); await g.wait(200); await g.shot('05-guess');
  await choose('500'); await g.wait(900); await g.shot('06-bought'); s = await g.state();
  if (s.wallet !== 1000) { console.log('購入前の画面', JSON.stringify(await g.ui())); await choose('買'); await g.wait(800); s = await g.state(); }
  assert.equal(s.wallet, 1000); for (let i = 0; i < 10 && (await g.ui()).modal; i++) { await g.press(/旅|館長/.test((await g.ui()).text) && (await g.ui()).focus.includes('つぎへ') ? B.A : B.B); await g.wait(500); }
  await warp('perne'); await g.press(B.A); await g.wait(300); for (let i = 0; i < 8 && !Object.keys((await g.state()).appraisals).length; i++) { await g.press(B.A); await g.wait(350); }
  await g.wait(2200); await g.shot('07-verdict'); console.log('判定', JSON.stringify((await g.state()).appraisals), JSON.stringify(await g.ui()));
  await choose(want === '真作' ? '飾る' : '模写研究'); await g.wait(1900); await g.shot('08-planner'); console.log('計画', JSON.stringify(await g.ui()));
  await choose('ひらく'); await g.wait(500); if ((await g.state()).exhibitions[0].state !== 'open') { await g.shot('08b'); console.log('開幕前', JSON.stringify(await g.ui())); await choose('開幕'); }
  await g.wait(3000); await g.shot('09-visit'); await g.wait(4500); await g.shot('10-ryumi'); await talkUntil(null, 14); await g.wait(600);
  s = await g.state(); assert.equal(s.exhibitions[0].state, 'open'); assert.equal(s.exhibitions[0].visits.length, 1); assert.equal(s.mail.length, 0);
  await g.page.evaluate(() => __atelier.advance(24)); await g.wait(500); s = await g.state(); assert.equal(s.mail.length, 1);
  // 日が変わると、別の住民が見に来ることがある。見とどけてから外へ出る
  await g.wait(1700); for (let i = 0, calm = 0; i < 120 && calm < 8; i++) { const u = await g.ui(); if (u.modal) { calm = 0; if (u.text.includes('アトリエじま だより')) await g.shot('10b-news'); await g.press(B.A); } else calm = await g.page.evaluate(() => __atelier.busy()) ? 0 : calm + 1; await g.wait(250); }
  await g.page.evaluate(() => { const p = __atelier.spots.mailbox; __atelier.warp(p.x, p.z + .3, 'outdoor'); }); await g.wait(500); await g.press(B.A); await g.wait(1500); await g.shot('11-postcard'); assert.ok((await g.ui()).text.includes('しまう'), '絵葉書が開かない'); await g.press(B.B); await g.wait(500); assert.equal((await g.state()).mail[0].read, true);
  const before = await g.state(); await g.open(`?dev=1&at=2026-12-23T09:00:00%2B09:00`); await g.shot('12-continue'); await choose('つづき'); await g.wait(1200); const after = await g.state();
  for (const k of ['wallet', 'instances', 'exhibitions', 'mail', 'appraisals', 'transactions', 'memories']) assert.deepEqual(after[k], before[k], k); assert.equal(after.mail.filter(m => m.kind === 'postcard').length, 1);
  await g.shot('13-resumed'); assert.deepEqual(g.errors, []); console.log(`通しプレイ合格 seed=${seed} ${want} ${((Date.now() - t0) / 1000).toFixed(0)}秒`);
} catch (e) { await g.shot('99-fail'); console.log('不合格', e.message.slice(0, 700), g.errors); process.exitCode = 1; } finally { await g.close(); }
