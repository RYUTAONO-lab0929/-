import test from 'node:test'; import assert from 'node:assert/strict';
import {ACTIONS, DEFAULT_KEYS, resolveKeys, actionFor, rebind, keyLabel, pickNext, hintLabel, keysToSave} from '../../src/ui/input.js';
const ev = (code, o = {}) => ({code, key: '', ...o});

test('設計書どおりの初期キー', () => {
  const k = resolveKeys(undefined); assert.deepEqual(k, DEFAULT_KEYS);
  for (const [c, a] of [['KeyW', 'up'], ['ArrowLeft', 'left'], ['KeyE', 'interact'], ['Escape', 'back'], ['Tab', 'notebook'], ['Space', 'compare'], ['Enter', 'interact']])
    assert.equal(actionFor(ev(c), k), a);
  assert.equal(actionFor(ev('KeyJ'), k), null);
});
test('ブラウザの操作と文字の変換中は奪わない', () => {
  const k = resolveKeys();
  for (const m of ['metaKey', 'ctrlKey', 'altKey', 'isComposing']) assert.equal(actionFor(ev('KeyW', {[m]: true}), k), null);
});
test('日本語配列の + でも近づける', () => assert.equal(actionFor(ev('Semicolon', {key: '+'}), resolveKeys()), 'zoomIn'));
test('重なったキーは入れ替わり、操作を失わない', () => {
  const r = rebind(resolveKeys(), 'interact', 'KeyW');
  assert.ok(r.ok); assert.equal(r.swapped, 'up'); assert.equal(r.keys.up, 'KeyE');
  assert.equal(new Set(Object.values(r.keys)).size, ACTIONS.length);
});
test('予備のキーと特殊キーは割り当てられない', () => {
  for (const c of ['ArrowUp', 'Enter', 'Escape', 'MetaLeft', 'F5', '']) assert.equal(rebind(resolveKeys(), 'compare', c).ok, false);
});
test('Esc はいつでも、もどる', () => {
  assert.equal(rebind(resolveKeys(), 'back', 'KeyJ').ok, false);
  assert.equal(actionFor(ev('Escape'), resolveKeys({back: 'KeyJ', up: 'Escape'})), 'back');
});
test('保存値がこわれていても操作できる', () => {
  for (const s of [null, {up: 3}, {up: 'KeyE', interact: 'KeyE'}, {back: 'MetaLeft'}, {up: ['KeyI', 'x']}]) {
    const k = resolveKeys(s); for (const a of ACTIONS) assert.ok(k[a] === null || typeof k[a] === 'string');
  }
  assert.equal(resolveKeys({up: ['KeyI']}).up, 'KeyI');
  const k = resolveKeys({up: 'KeyE'}); assert.equal(k.interact, null); assert.equal(actionFor(ev('Enter'), k), 'interact');
});
test('キーの表示名', () => { assert.equal(keyLabel('KeyE'), 'E'); assert.equal(keyLabel('Space'), 'スペース'); assert.equal(keyLabel(null), 'なし'); assert.equal(keyLabel('Digit3'), '3'); });
test('方向キーでとなりへ移る', () => {
  const r = (x, y, w = 80, h = 40) => ({x, y, w, h}); const from = r(100, 100);
  const c = [r(200, 100), r(100, 160), r(0, 100), r(100, 40), r(400, 160)];
  assert.equal(pickNext(from, c, 'right'), 0); assert.equal(pickNext(from, c, 'down'), 1); assert.equal(pickNext(from, c, 'left'), 2); assert.equal(pickNext(from, c, 'up'), 3);
  assert.equal(pickNext(from, [], 'up'), -1); assert.equal(pickNext(r(0, 0), [r(0, 0)], 'left'), -1);
});
test('案内はキーとXboxの文字で切り替わる', () => {
  const k = rebind(resolveKeys(), 'interact', 'KeyF').keys;
  assert.equal(hintLabel('interact', 'keys', k), 'F'); assert.equal(hintLabel('interact', 'pad', k), 'A');
  assert.deepEqual(['back', 'compare', 'notebook', 'tabPrev', 'tabNext', 'zoomOut', 'zoomIn'].map(a => hintLabel(a, 'pad', k)), ['B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT']);
});
test('保存した割り当ては往復しても変わらず、矢印も残る', () => {
  const k = rebind(resolveKeys(), 'up', 'KeyI').keys, saved = JSON.parse(JSON.stringify(keysToSave(k)));
  assert.deepEqual(saved.up, ['KeyI', 'ArrowUp']); assert.deepEqual(resolveKeys(saved), k);
});
