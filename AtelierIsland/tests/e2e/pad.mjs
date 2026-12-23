// 開発専用: 仮想のXboxコントローラーだけで実画面を操作する。ATELIER_PW に playwright-core の index.mjs を指定。
import {pathToFileURL} from 'node:url'; import {spawn} from 'node:child_process'; import {mkdirSync} from 'node:fs';
export const B = {A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, MENU: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15};
export async function launch({port, query = '', out}) {
  mkdirSync(out, {recursive: true});
  const {chromium} = await import(pathToFileURL(process.env.ATELIER_PW).href), root = new URL('../../', import.meta.url).pathname;
  const server = spawn(process.execPath, ['tools/play.mjs', '--port', String(port), '--no-open'], {cwd: decodeURIComponent(root), stdio: 'ignore'});
  await new Promise(r => setTimeout(r, 700));
  const browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']});
  const page = await (await browser.newContext({viewport: {width: 1440, height: 810}})).newPage(), errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push('pageerror ' + e.message));
  await page.addInitScript(() => { const g = {index: 0, id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, touched: false, value: 0}))}; window.__pad = g; navigator.getGamepads = () => [g, null, null, null]; });
  const wait = ms => page.waitForTimeout(ms), t = {page, errors, wait, async open(q = query) { await page.goto(`${process.env.ATELIER_URL ?? `http://127.0.0.1:${port}/`}${q}`); await page.waitForFunction(() => window.__pad && !document.getElementById('boot'), null, {timeout: 25000}); await wait(900); if (await page.evaluate(() => !!document.querySelector('.aj-title-gate'))) { await t.press(B.A); await wait(300); } },
    async press(b, ms = 70) { await page.evaluate(i => { __pad.buttons[i].pressed = true; __pad.buttons[i].value = 1; }, b); await wait(ms); await page.evaluate(i => { __pad.buttons[i].pressed = false; __pad.buttons[i].value = 0; }, b); await wait(110); },
    async stick(x, y, ms, right = false) { await page.evaluate(([x, y, k]) => { __pad.axes[k] = x; __pad.axes[k + 1] = y; }, [x, y, right ? 2 : 0]); await wait(ms); await page.evaluate(k => { __pad.axes[k] = 0; __pad.axes[k + 1] = 0; }, right ? 2 : 0); await wait(80); },
    shot: n => page.screenshot({path: `${out}/${n}.png`}), state: () => page.evaluate(() => JSON.parse(JSON.stringify(window.__atelier?.state ?? null))),
    ui: () => page.evaluate(() => { const a = document.activeElement; return {modal: window.__atelier?.ui.isModal(), focus: (a?.getAttribute?.('aria-label') || a?.textContent || a?.tagName || '').slice(0, 40), text: document.getElementById('ui').innerText.replace(/\s+/g, ' ').slice(0, 260)}; }),
    async close() { await browser.close(); server.kill(); }};
  return t;
}
