import test from 'node:test'; import assert from 'node:assert/strict';
import {deadzone, repeater, readPad} from '../../src/input.js';
const pad = (b = {}, axes = [0, 0, 0, 0]) => ({axes, buttons: Array.from({length: 17}, (_, i) => ({pressed: !!b[i], value: b[i] ?? 0}))});
test('遊びの中は動かず、倒し切ると1になる', () => { assert.deepEqual(deadzone(.1, .1), {x: 0, y: 0}); assert.ok(Math.abs(deadzone(1, 0).x - 1) < 1e-9); const d = deadzone(.71, .71); assert.ok(Math.hypot(d.x, d.y) <= 1.000001); });
test('Xbox標準配置のボタンが操作名になる', () => { const n = {0: 'interact', 1: 'back', 2: 'compare', 3: 'notebook', 4: 'tabPrev', 5: 'tabNext', 9: 'menu', 12: 'up'}; for (const [i, k] of Object.entries(n)) { const r = readPad(pad({[i]: 1})); assert.equal(r.down[k], true); assert.equal(Object.values(r.down).filter(Boolean).length, 1); } });
test('トリガーは無段階', () => assert.equal(readPad(pad({7: .4})).axes.rt, .4));
test('方向は押した瞬間と、間を置いた反復だけ', () => { const r = repeater(.4, .1); let n = 0; for (let i = 0; i < 60; i++) n += r('up', true, 1 / 60); assert.ok(n >= 6 && n <= 8, String(n)); assert.equal(r('up', false, .1), false); assert.equal(r('up', true, .01), true); });
