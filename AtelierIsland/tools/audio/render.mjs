// 開発専用: 足音を、ファイルに書き出す（Unity版に使う）。ATELIER_PW が必要。
import {pathToFileURL, fileURLToPath} from 'node:url'; import {spawn} from 'node:child_process'; import {writeFileSync, mkdirSync} from 'node:fs'; import path from 'node:path';
const root = fileURLToPath(new URL('../../', import.meta.url)), {chromium} = await import(pathToFileURL(process.env.ATELIER_PW).href), port = 5391, server = spawn(process.execPath, ['tools/play.mjs', '--port', String(port), '--no-open'], {cwd: root, stdio: 'ignore'}); await new Promise(r => setTimeout(r, 600));
const browser = await chromium.launch({channel: 'chrome', headless: true}), page = await browser.newPage();
try {
  await page.goto(`http://127.0.0.1:${port}/tools/audio/render.html`); await page.waitForFunction(() => document.title === 'ready');
  mkdirSync(path.join(root, 'assets/sfx'), {recursive: true});
  for (const s of ['wood', 'stone', 'marble', 'grass', 'sand']) (await page.evaluate(s => step(s), s)).forEach((b, i) => writeFileSync(path.join(root, `assets/sfx/step-${s}-${i}.wav`), Buffer.from(b, 'base64')));
} finally { await browser.close(); server.kill(); }
