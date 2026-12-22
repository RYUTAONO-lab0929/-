// 開発専用: ブラウザ版の島・部屋・人物を Assets/StreamingAssets/world へ書き出す。
// ATELIER_PW=<playwright-core の index.mjs> node export.mjs
import path from 'node:path'; import zlib from 'node:zlib'; import {mkdir, writeFile, rm} from 'node:fs/promises';
import {serve, chrome, OUT} from './server.mjs';
const crcT = Uint32Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
const crc = b => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
function png(w, h, d) { // 透ける絵を、色を変えずに PNG へ
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { const o = y * (w * 4 + 1); raw[o] = y ? 2 : 0; for (let i = 0; i < w * 4; i++) raw[o + 1 + i] = y ? d[y * w * 4 + i] - d[(y - 1) * w * 4 + i] & 255 : d[i]; }
  const chunk = (t, b) => { const q = Buffer.concat([Buffer.from(t), b]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(b.length); c.writeUInt32BE(crc(q)); return Buffer.concat([l, q, c]); }, H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', H), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
const s = await serve(), {browser, page, errors} = await chrome();
try {
  await page.goto(`http://127.0.0.1:${s.port}/__tool/page.html`); await page.waitForFunction(() => window.ready, null, {timeout: 60000});
  if (s.hits.size !== s.patches) throw new Error('差し込みが足りない');
  const r = await page.evaluate(() => window.exportAll());
  await rm(OUT, {recursive: true, force: true}); await mkdir(path.join(OUT, 'tex'), {recursive: true}); let total = 0;
  for (const [k, b] of s.files) { const m = /^rgba\/(\d+)\/(\d+)\/(.+)$/.exec(k), [f, d] = m ? ['tex/' + m[3], png(+m[1], +m[2], b)] : [k.replace(/^out\//, ''), b]; if (d.length > 90e6) throw new Error('大きすぎる: ' + f); await writeFile(path.join(OUT, f), d); total += d.length; }
  for (const x of r.report) console.log(x.name.padEnd(12), (x.bytes / 1e6).toFixed(2) + 'MB', `三角形${x.tris} 頂点${x.verts}`, x.nodes ? `部品${x.nodes} 複製${x.inst}` : `骨${x.bones} 動き${x.clips}`, x.warn.join(' / '));
  console.log(r.textures.join('\n')); console.log('環境', JSON.stringify(r.env)); console.log('合計', (total / 1e6).toFixed(1) + 'MB', s.files.size + '個');
} finally { if (errors.length) console.log('画面の声:\n' + [...new Set(errors)].slice(0, 12).join('\n')); await browser.close(); s.close(); }
