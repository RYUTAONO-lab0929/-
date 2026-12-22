// 書き出しと確かめに使う、開発専用の小さなサーバー。元のソースは変えず、配る時だけ「中の部品を見せる一行」を足す。
import http from 'node:http'; import path from 'node:path'; import {readFile} from 'node:fs/promises'; import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const GAME = path.resolve(here, '../../../AtelierIsland'), UNITY = path.resolve(here, '../..'), OUT = path.join(UNITY, 'Assets/StreamingAssets/world');
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp'};
// [ファイル, 元の文字, 差し替え]。元の文字がちょうど一つでなければ止める（元が変わったら気づけるように）
const PATCH = [
  ['src/world/districts/index.js', 'm.userData.show=on=>{', 'm.userData.parts=parts; m.userData.show=on=>{'],
  ['src/world/foliage.js', 'return {group, update, setUnlocks', 'group.userData.fields=fields; return {group, update, setUnlocks'],
  ['src/world/districts/paving.js', 'return {group, set(on)', 'group.userData.blobs=blobs; group.userData.ids=BLOBS.map(b=>b[0]); return {group, set(on)'],
  ['src/world/districts/gather.js', 'return {group, refresh,', 'group.userData.geos=geos; return {group, refresh,'],
  ['src/world/districts/life.js', 'export function createLife', 'export {AREAS as LIFE_AREAS};\nexport function createLife'],
  ['src/world/sky.js', 'export function createSky', 'export {K as SKY_KEYS};\nexport function createSky'],
  ['src/world/rooms/layout.js', 'const ss=t=>', 'export {KEYS as ROOM_KEYS};\nconst ss=t=>'],
  ['src/world/painting/plan.js', 'export const PIER =', 'export {LAND};\nexport const PIER ='],
  ['src/world/painting/index.js', 'marks[id]={blank,', "blank.name='blank:'+id; seal.name='seal:'+id; ring.name='ring:'+id; marks[id]={blank,"],
  ['src/world/interior.js', 'const hook=hookK.build(mats);', "const hook=hookK.build(mats); hook.name='hook';"],
  ['src/world/index.js', 'sync(); showArea(); world.setTime({hour:8,minute:0}); return world;', 'world.__x={lamps,town,plants,sky,mats,fadeMats,boat,harbour,water,ground,room,rooms,env,envRT,T,hTex,trees,sun,hemi,points,fog,out,on}; sync(); showArea(); world.setTime({hour:8,minute:0}); return world;'],
];
export function serve() {
  const files = new Map(), hits = new Set();
  const server = http.createServer(async (q, r) => {
    try {
      const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      if (q.method === 'POST') { const b = []; for await (const c of q) b.push(c); files.set(u.slice(1), Buffer.concat(b)); r.writeHead(200).end('ok'); return; }
      const [base, rel] = u.startsWith('/__tool/') ? [here, u.slice(8)] : u.startsWith('/__unity/') ? [UNITY, u.slice(9)] : [GAME, u.slice(1)];
      const f = path.resolve(base, rel); if (!f.startsWith(base + path.sep)) { r.writeHead(403).end(); return; }
      let b = await readFile(f);
      if (base === GAME) for (const [file, a, c] of PATCH) if (file === rel) { const s = b.toString(); if (s.split(a).length !== 2) throw new Error(`差し込み先が見つからない: ${file}: ${a}`); hits.add(file + a); b = Buffer.from(s.replace(a, () => c)); }
      r.writeHead(200, {'content-type': types[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store'}); r.end(b);
    } catch (e) { if (e.code !== 'ENOENT') console.error(String(e.message)); r.writeHead(404).end('not found'); }
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({port: server.address().port, files, hits, patches: PATCH.length, close: () => server.close()})));
}
export async function chrome(width = 1440, height = 810) {
  const {pathToFileURL} = await import('node:url'), {chromium} = await import(pathToFileURL(process.env.ATELIER_PW).href);
  const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']});
  const page = await (await browser.newContext({viewport: {width, height}})).newPage(), errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600)); }); page.on('pageerror', e => errors.push('pageerror ' + e.message));
  return {browser, page, errors};
}
