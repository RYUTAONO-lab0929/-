// 作品の組（data/parts/*）を本体の台帳へ合わせる。何度回しても同じ結果になる。最初の三作品は、最初の船荷なので先頭に残す。
import {readFileSync, writeFileSync, readdirSync, existsSync} from 'node:fs';
const at = p => new URL('../../' + p, import.meta.url), read = p => JSON.parse(readFileSync(at(p), 'utf8'));
const save = (p, v) => writeFileSync(at(p), JSON.stringify(v, null, 1) + '\n');
const parts = readdirSync(at('data/parts')).filter(d => !d.startsWith('.')).sort();
// むずかしい模写（tools/art/hard）は、作品の組とは別の台帳で足す
const hard = readdirSync(at('data/hard')).filter(f => f.endsWith('.json')).sort().flatMap(f => read('data/hard/' + f).variants);
const works = read('data/artworks.json'), vars = read('data/variants.json'), base = works.artworks.slice(0, 3), ids = new Set(base.map(a => a.id));
works.artworks = [...base, ...parts.flatMap(p => read(`data/parts/${p}/artworks.json`).artworks)];
vars.variants = [...vars.variants.filter(v => ids.has(v.artId) && !hard.some(x => x.id === v.id)), ...parts.flatMap(p => read(`data/parts/${p}/variants.json`).variants), ...hard].sort((a, b) => a.artId + a.sha256 < b.artId + b.sha256 ? -1 : 1);
for (const [name, list] of [['作品', works.artworks.map(a => a.id)], ['所蔵番号', works.artworks.map(a => a.museum + '|' + a.accession)], ['問題', vars.variants.map(v => v.id)], ['画像', vars.variants.map(v => v.asset)]]) {
  const twice = list.filter((v, i) => list.indexOf(v) !== i); if (twice.length) throw new Error(`${name}が重なっている: ${twice}`);
}
// 住民の好みに使う「絵に見えるもの」。新しい組は motifs.json に持っている
const tastes = read('data/tastes.json'), seen = parts.filter(p => existsSync(at(`data/parts/${p}/motifs.json`))).map(p => read(`data/parts/${p}/motifs.json`));
const all = Object.assign({}, tastes.works, ...seen), rows = Object.entries(all).map(([id, m]) => `  ${JSON.stringify(id)}: ${JSON.stringify(m)}`).join(',\n');
writeFileSync(at('data/tastes.json'), readFileSync(at('data/tastes.json'), 'utf8').replace(/("works": \{\n)[\s\S]*?(\n \})/, (_, a, b) => a + rows + b));
save('data/artworks.json', works); save('data/variants.json', vars); console.log(`${works.artworks.length}作品、${vars.variants.length}問`);
