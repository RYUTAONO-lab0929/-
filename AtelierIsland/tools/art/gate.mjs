// 出荷ゲート。出典なし、利用条件が不明、ハッシュ不一致、欠けた画像を通さない。通信なし。
// 使い方: node tools/art/gate.mjs   （問題があれば終了値1）
import {createHash} from 'node:crypto'; import {readFileSync} from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';

export const SHIPPABLE = ['CC0', 'PD'];
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '');
const isUrl = s => /^https:\/\/\S+$/.test(s ?? '');
const filled = s => typeof s === 'string' && s.trim() !== '';

/** JPEGの寸法、埋め込み情報、量子化表(圧縮設定)を読む。 */
export function inspectJpeg(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('JPEGではない');
  const out = {width: 0, height: 0, metadata: [], sampling: '', progressive: false, tables: createHash('sha256')};
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) throw new Error('JPEGの区切りが壊れている');
    const m = buf[i + 1], len = buf.readUInt16BE(i + 2), body = buf.subarray(i + 4, i + 2 + len);
    if (m === 0xda) break;
    if ((m >= 0xe1 && m <= 0xef) || m === 0xfe) out.metadata.push(m.toString(16));
    if (m === 0xdb) out.tables.update(body);
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
      out.progressive = m === 0xc2; out.height = body.readUInt16BE(1); out.width = body.readUInt16BE(3); out.sampling = body.subarray(5).toString('hex');
    }
    i += 2 + len;
  }
  if (!out.width) throw new Error('JPEGの寸法が読めない');
  // 画像の終わりより後ろに余分なデータがないこと
  if (buf[buf.length - 2] !== 0xff || buf[buf.length - 1] !== 0xd9) out.metadata.push('trailer');
  out.tables = out.tables.digest('hex');
  return out;
}

/** readAsset(path) は Buffer か null を返す。戻り値 {ok, errors}。 */
export function checkShipment({artworks, variants}, readAsset) {
  const errors = [], bad = (id, code, detail = '') => errors.push({id, code, detail});
  const file = (id, p, sha, w, h) => {
    if (!/^assets\/art\/[0-9a-f]{12}\.jpg$/.test(p ?? '')) return bad(id, 'BAD_ASSET_NAME', p);
    const buf = readAsset(p);
    if (!buf) return bad(id, 'MISSING_FILE', p);
    const real = createHash('sha256').update(buf).digest('hex');
    if (real !== sha || !p.includes(real.slice(0, 12))) return bad(id, 'HASH_MISMATCH', p);
    try {
      const j = inspectJpeg(buf);
      if (j.width !== w || j.height !== h) bad(id, 'SIZE_MISMATCH', p);
      if (j.metadata.length) bad(id, 'HAS_METADATA', j.metadata.join());
    } catch (e) { bad(id, 'BAD_IMAGE', e.message); }
  };
  const ids = new Set();
  for (const a of artworks?.artworks ?? []) {
    if (!filled(a.id) || ids.has(a.id)) bad(a.id, 'BAD_ID'); ids.add(a.id);
    if (!a.sources?.length || !a.sources.every(s => filled(s.label) && isUrl(s.url) && isDate(s.checkedOn))) bad(a.id, 'MISSING_SOURCE');
    const r = a.rights ?? {};
    if (!SHIPPABLE.includes(r.status) || r.shippable !== true || r.modifiable !== true || !isUrl(r.url) || !filled(r.credit) || !isDate(r.checkedOn)) bad(a.id, 'RIGHTS_NOT_SHIPPABLE', r.status);
    if (!isUrl(a.image?.sourceUrl)) bad(a.id, 'MISSING_SOURCE', 'image.sourceUrl');
    file(a.id, a.image?.path, a.image?.sha256, a.image?.width, a.image?.height);
    const mine = (variants?.variants ?? []).filter(v => v.artId === a.id);
    if (mine.filter(v => v.truth === 'original').length !== 1) bad(a.id, 'ORIGINAL_COUNT');
    if (!mine.some(v => v.truth === 'altered')) bad(a.id, 'NO_ALTERED');
    if (mine.some(v => v.width !== a.image?.width || v.height !== a.image?.height)) bad(a.id, 'SIZE_DIFFERS_IN_WORK');
  }
  if (!ids.size) bad('artworks', 'EMPTY');
  const seen = new Set();
  for (const v of variants?.variants ?? []) {
    if (!filled(v.id) || seen.has(v.id)) bad(v.id, 'BAD_ID'); seen.add(v.id);
    if (!ids.has(v.artId)) bad(v.id, 'UNKNOWN_ARTWORK', v.artId);
    if (!['original', 'altered'].includes(v.truth)) bad(v.id, 'BAD_TRUTH');
    if (!isUrl(v.evidence?.sourceUrl) || !filled(v.evidence?.source)) bad(v.id, 'MISSING_SOURCE');
    const inside = r => [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1.0001 && r.y + r.h <= 1.0001;
    if (!Array.isArray(v.regions) || !v.regions.every(inside) || (v.truth === 'altered') !== v.regions.length > 0) bad(v.id, 'BAD_REGIONS');
    file(v.id, v.asset, v.sha256, v.width, v.height);
  }
  return {ok: errors.length === 0, errors};
}

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const loadData = () => Object.fromEntries(['artworks', 'variants'].map(n => [n, JSON.parse(readFileSync(path.join(ROOT, 'data', `${n}.json`), 'utf8'))]));
export const readFromDisk = p => { try { return readFileSync(path.join(ROOT, p)); } catch { return null; } };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = checkShipment(loadData(), readFromDisk);
  for (const e of r.errors) console.error(e.code, e.id, e.detail);
  console.log(r.ok ? '出荷できる' : `出荷できない: ${r.errors.length}件`);
  process.exit(r.ok ? 0 : 1);
}
