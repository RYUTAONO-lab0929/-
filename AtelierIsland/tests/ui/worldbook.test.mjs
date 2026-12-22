import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
globalThis.document ??= {createElement: () => ({content: {}, style: {}, classList: {toggle() {}}, append() {}, setAttribute() {}, addEventListener() {}})};
const {pageOf, KINDS, PAGE} = await import('../../src/ui/worldbook.js'), j = p => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url))), idx = j('data/catalog/index.json'), read = async p => { const w = j(p); return w.works ?? w; };
test('世界の図録: 頁をめくると全点が一度ずつ出て、種類の合計も合う', async () => {
  const cache = new Map(), get = async p => cache.get(p) ?? cache.set(p, await read(p)).get(p); const count = async k => { const ids = []; for (let p = 0; ; p++) { const r = await pageOf(k, p, get, idx); assert.ok(r.works.length <= PAGE); ids.push(...r.works.map(w => w.id)); if (!r.more) break; } assert.equal(new Set(ids).size, ids.length, k); return ids.length; };
  assert.equal(await count('すべて'), idx.count); let sum = 0; for (const k of KINDS.slice(1)) { const n = await count(k); assert.ok(n > 0, k); sum += n; } assert.equal(sum, idx.count);
});
