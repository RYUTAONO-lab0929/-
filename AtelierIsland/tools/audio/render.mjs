// 開発専用: 合成音の題名曲と足音を、ファイルに書き出す（Unity版と、録音の再生に使う）。ATELIER_PW と ffmpeg が必要。
import {pathToFileURL, fileURLToPath} from 'node:url'; import {spawn, execFileSync} from 'node:child_process'; import {readFileSync, writeFileSync, mkdirSync, rmSync, mkdtempSync} from 'node:fs'; import {tmpdir} from 'node:os'; import path from 'node:path'; import {createHash} from 'node:crypto';
const root = fileURLToPath(new URL('../../', import.meta.url)), {chromium} = await import(pathToFileURL(process.env.ATELIER_PW).href), port = 5391, server = spawn(process.execPath, ['tools/play.mjs', '--port', String(port), '--no-open'], {cwd: root, stdio: 'ignore'}); await new Promise(r => setTimeout(r, 600));
const browser = await chromium.launch({channel: 'chrome', headless: true}), page = await browser.newPage(), tmp = mkdtempSync(path.join(tmpdir(), 'atelier-render-'));
try {
  await page.goto(`http://127.0.0.1:${port}/tools/audio/render.html`); await page.waitForFunction(() => document.title === 'ready');
  mkdirSync(path.join(root, 'assets/sfx'), {recursive: true});
  for (const s of ['wood', 'stone', 'marble', 'grass', 'sand']) (await page.evaluate(s => step(s), s)).forEach((b, i) => writeFileSync(path.join(root, `assets/sfx/step-${s}-${i}.wav`), Buffer.from(b, 'base64')));
  const file = path.join(root, 'data/cues.json'), text = readFileSync(file, 'utf8'), cue = JSON.parse(text).cues.find(c => c.id === 'opening'), r = await page.evaluate(c => song(c), cue), w = path.join(tmp, 'a.wav'), m = path.join(tmp, 'a.mp3'); writeFileSync(w, Buffer.from(r.wav, 'base64'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-af', 'volume=12dB', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '160k', m]); const body = readFileSync(m), sha256 = createHash('sha256').update(body).digest('hex'); writeFileSync(path.join(root, `assets/music/${sha256.slice(0, 12)}.mp3`), body);
  console.log(JSON.stringify({sha256, period: r.period, duration: +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', m], {encoding: 'utf8'})}));
} finally { await browser.close(); server.kill(); rmSync(tmp, {recursive: true, force: true}); }
