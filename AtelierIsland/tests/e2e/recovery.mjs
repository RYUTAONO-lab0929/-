// 開発専用: 途中終了、保存失敗、別の窓、コントローラーの抜き差しを実画面で起こす。
import assert from 'node:assert/strict'; import {launch, B} from './pad.mjs';
const [out, port = '5323'] = process.argv.slice(2), g = await launch({port, out}), Q = '?dev=1&seed=3&at=2026-12-22T10:00:00%2B09:00';
const act = a => g.page.evaluate(a => __atelier.act(a), a), ok = async a => { const r = await act(a); assert.ok(r.ok, `${a.type} ${JSON.stringify(r.error)}`); return r; };
const start = async () => { await g.open(Q); await g.press(B.A); await g.page.waitForFunction(() => window.__atelier?.state, null, {timeout: 8000}); await g.wait(400); }, done = n => console.log('合格', n);
try {
  await start(); let s = await g.state(); const o = s.offers[0], id = o.instanceId; await ok({type: 'guess.record', offerId: o.id, verdict: 'original', points: [], reason: ''});
  await g.page.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  const r = await act({type: 'offer.buy', offerId: o.id}); assert.equal(r.error?.code, 'SAVE_FAILED'); assert.equal((await g.state()).wallet, 1500);
  await g.page.evaluate(() => { Storage.prototype.setItem = window.__set; }); await ok({type: 'offer.buy', offerId: o.id}); assert.equal((await g.state()).wallet, 1000); done('保存失敗なら買い物は決まらず、直れば買える');
  await ok({type: 'appraise', instanceId: id}); await ok({type: 'exhibit.create', instanceId: id});
  await g.page.evaluate(() => { __atelier.warp(5, 2.4, 'gallery'); }); await g.wait(400); await g.press(B.A); await g.wait(900); assert.ok((await g.ui()).modal, '企画画面が開かない');
  await g.press(B.RB); await g.press(B.RIGHT); await g.press(B.A); await g.wait(900); const color = (await g.state()).exhibitions[0].wallColor; assert.notEqual(color, '#eee6d6');
  await start(); assert.equal((await g.state()).exhibitions[0].wallColor, color); done('企画の途中で閉じても下書きが残る');
  await ok({type: 'exhibit.preview', id: 'e1'}); await start(); s = await g.state(); assert.equal(s.exhibitions[0].state, 'draft'); assert.equal(s.instances.find(i => i.id === id).location, 'bag'); done('内覧の途中で閉じても、下書きへ戻る');
  await ok({type: 'exhibit.preview', id: 'e1'}); await ok({type: 'exhibit.open', id: 'e1'}); await start(); for (let i = 0; i < 20 && (await g.state()).exhibitions[0].visits.length === 0; i++) await g.wait(500);
  assert.equal((await g.state()).exhibitions[0].visits.length, 1); await g.shot('resume-visit'); done('来訪前に閉じても、再開すぐにリュミが来る');
  for (let i = 0; i < 10 && (await g.ui()).modal; i++) { await g.press(B.A); await g.wait(350); }
  await g.page.evaluate(() => { __pad.connected = false; const e = new Event('gamepaddisconnected'); e.gamepad = {index: 0}; dispatchEvent(e); }); await g.wait(200); assert.equal(await g.page.evaluate(() => __atelier.input.device()), 'keys');
  await g.page.evaluate(() => { __pad.connected = true; const e = new Event('gamepadconnected'); e.gamepad = {index: 0}; dispatchEvent(e); }); await g.wait(200); await g.press(B.Y); await g.wait(500); assert.equal((await g.ui()).modal, true); await g.press(B.B); done('コントローラーを抜き差ししても、そのまま使える');
  const two = await g.page.context().newPage(); await two.goto(g.page.url()); await two.waitForFunction(() => !document.getElementById('boot'), null, {timeout: 20000}); await two.waitForTimeout(900); await two.keyboard.press('Enter'); await two.waitForFunction(() => window.__atelier?.state, null, {timeout: 8000}); await two.waitForTimeout(500);
  await two.evaluate(() => __atelier.act({type: 'settings.set', patch: {textScale: 1.2}})); await g.page.bringToFront(); let u; for (let i = 0; i < 16; i++) { await g.wait(500); u = await g.ui(); if (u.text.includes('別の窓')) break; } assert.ok(u.text.includes('別の窓'), u.text); assert.equal(await two.evaluate(() => JSON.parse(localStorage.getItem('atelier.save')).settings.textScale), 1.2); await two.bringToFront(); await two.waitForTimeout(1500); assert.ok((await two.evaluate(() => __atelier.act({type: 'settings.set', patch: {textScale: 1.3}}))).ok, '新しい窓が締め出された');
  await g.page.bringToFront(); for (let i = 0; i < 12 && !(await g.ui()).focus.includes('開きなおす'); i++) { await g.press(B.A); await g.wait(300); } await g.press(B.A); await g.page.waitForFunction(() => !window.__atelier?.state && !document.getElementById('boot'), null, {timeout: 20000}); await g.wait(900); await g.press(B.A); await g.page.waitForFunction(() => window.__atelier?.state, null, {timeout: 8000});
  await g.wait(1500); assert.equal((await g.state()).settings.textScale, 1.3); assert.ok((await act({type: 'settings.set', patch: {textScale: 1}})).ok); assert.ok((await two.evaluate(() => __atelier.act({type: 'settings.set', patch: {textScale: 1.5}}))).error); done('最後に始めた窓だけが続けられ、記録を上書きしない');
  assert.deepEqual(g.errors, []); console.log('復帰試験 全合格');
} catch (e) { await g.shot('fail'); console.log('不合格', e.message.slice(0, 600), JSON.stringify(await g.ui().catch(() => 0)).slice(0, 400), g.errors); process.exitCode = 1; } finally { await g.close(); }
