// オフライン検査。tests/**/*.test.mjs を全部走らせ、失敗を終了値に反映する。
import {readdirSync} from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const files=readdirSync(path.join(root,'tests'),{recursive:true}).filter(f=>f.endsWith('.test.mjs')).map(f=>path.join('tests',f)).sort();
if(!files.length){console.error('テストが一つもない');process.exit(1);}
const r=spawnSync(process.execPath,['--test',...files],{cwd:root,stdio:'inherit'}); process.exit(r.status??1);
