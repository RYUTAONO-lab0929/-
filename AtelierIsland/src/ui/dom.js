// DOMを組み立てる小さな道具。外から来た文字は、必ず textContent か属性として入れる。
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.map(c => 'aj-' + c).join(' ');
  if (tag === 'button') el.type = 'button';
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'style') for (const [n, x] of Object.entries(v)) n.startsWith('--') ? el.style.setProperty(n, x) : el.style[n] = x;
    else if (k in el && !['list', 'form'].includes(k) && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(k => k != null && k !== false));
  return el;
}
export const cls = (el, name, on) => (el.classList.toggle('aj-' + name, !!on), el);
export const fill = (el, ...kids) => (el.replaceChildren(...kids.flat(3).filter(k => k != null && k !== false)), el);

// 固定の図形だけに使う。データを混ぜない。
export function art(markup, viewBox, name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false">${markup}</svg>`;
  const el = t.content.firstChild; if (name) el.setAttribute('class', 'aj-' + name); return el;
}
const I = {
  back: '<path d="M14 5l-7 7 7 7M7 12h12"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  compare: '<rect x="3" y="5" width="7.5" height="14" rx="1"/><rect x="13.5" y="5" width="7.5" height="14" rx="1"/>',
  loupe: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L21 21"/>',
  mark: '<circle cx="12" cy="12" r="7.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  light: '<path d="M8.5 16a6 6 0 1 1 7 0v2h-7zM9.5 21h5"/>', eye: '<path d="M2 12c4-7 16-7 20 0-4 7-16 7-20 0z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M4 13l5 5L20 6"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3"/>',
  warn: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>', next: '<path d="M5 8l7 8 7-8"/>',
  clear: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  rain: '<path d="M7 14a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10 2A3.5 3.5 0 0 1 17 14zM8 17l-1 4M13 17l-1 4M18 17l-1 4"/>',
  snow: '<path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>',
  palette: '<path d="M12 3c-5.5 0-9.5 3.6-9.5 8.4 0 5 4.2 9.1 9 9.1 1.700 0 2.200-1.200 1.500-2.500-.8-1.600.2-3 2-3h2.800c2.200 0 3.700-1.600 3.700-4C21.500 6.300 17.500 3 12 3z"/><circle cx="7.500" cy="11" r="1"/><circle cx="11" cy="7.300" r="1"/><circle cx="16" cy="8.500" r="1"/>',
};
export const icon = n => art(`<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[n]}</g>`, '0 0 24 24', 'icon');

// 金糸の刺繍に見立てた小枝。原画の上着と画集の文様を手がかりにした独自の図。
const leaf = (x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C5-7 15-8 22 0 15 8 5 7 0 0z"/><path d="M2 0h16" class="aj-vein"/></g>`;
export const sprig = name => art(`<path class="aj-stem" d="M6 114C16 70 44 34 112 8M22 74c-6-14-4-26 4-36M54 40c14 2 26 10 32 22"/>
  ${leaf(12, 92, -150, .8)}${leaf(17, 80, 5, .9)}${leaf(28, 60, -165, .7)}${leaf(26, 40, -80, .9)}${leaf(36, 50, 18, .8)}${leaf(56, 36, -105, .8)}${leaf(86, 62, 60, .9)}${leaf(74, 48, -10, .7)}${leaf(82, 21, -70, .7)}${leaf(92, 17, 40, .7)}
  <circle cx="113" cy="8" r="4"/><circle cx="104" cy="4" r="2.500"/><circle cx="22" cy="28" r="3"/>`, '0 0 122 122', 'sprig' + (name ? ' aj-' + name : ''));
export const corners = () => ['tl', 'tr', 'br', 'bl'].map(c => sprig('sprig-' + c));

// 話し手のしるし。貝の片眼鏡、巻尾、絵筆。
const EMBLEM = {
  perne: '<path d="M24 6C12 6 5 15 6 25l10 6h16l10-6C43 15 36 6 24 6z" fill="#f6ead4"/><path d="M24 7v14M15 9l5 13M33 9l-5 13M8 17l9 7M40 17l-9 7" stroke="#c9ad7c" stroke-width="1.500"/><circle cx="24" cy="30" r="10" fill="#dff0ee" stroke="#c4933a" stroke-width="3.500"/><path d="M34 33c6 2 5 8 2 11" stroke="#c4933a" stroke-width="2.500" stroke-dasharray="2 2.500" fill="none"/>',
  sepio: '<path d="M39 40C12 50 3 28 10 16 17 4 38 6 38 22c0 13-19 14-20 2-.5-7 9-8 10-1" fill="none" stroke="#7f8f3c" stroke-width="7" stroke-linecap="round"/><path d="M11 30l2 .5M12 14l2 2M24 8v2M36 15l-2 1M36 28l-2-1" stroke="#d9b45e" stroke-width="3" stroke-linecap="round"/>',
  ryumi: '<path d="M8 41L28 19" stroke="#7a4a2c" stroke-width="5" stroke-linecap="round"/><path d="M25 16l7 7" stroke="#d9b45e" stroke-width="6"/><path d="M27 14C28 6 36 4 43 5c0 7-3 15-10 16z" fill="#9a7bcf"/><path d="M41 27c3 4 4 6 2 8s-5 0-5-2 2-3 3-6z" fill="#9a7bcf"/>',
  mimosa: '<path d="M10 44C16 30 26 18 40 8" stroke="#4f8558" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M20 30c-7 1-11-2-14-6 6-2 11 0 14 6zM30 19c1 7 5 10 11 11 0-6-4-10-11-11z" fill="#6fa35f"/><g fill="#f2c230" stroke="#a9780f" stroke-width="1.200"><circle cx="38" cy="10" r="6"/><circle cx="26" cy="9" r="5.500"/><circle cx="34" cy="21" r="5.500"/><circle cx="17" cy="18" r="5"/><circle cx="27" cy="32" r="4.500"/></g>',
  grano: '<path d="M9 44h30l-3-9H12z" fill="#b9b3a6" stroke="#6f685c" stroke-width="2"/><path d="M14 34c-3-12 4-20 14-19 4-7 12-5 13 1l4 2-5 2c1 8-4 14-10 14z" fill="#f6f2ea" stroke="#6f685c" stroke-width="2"/><circle cx="35" cy="16" r="1.800" fill="#3a2820"/><path d="M19 26c4 4 9 4 13-1" stroke="#a49b8b" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M4 10l12 9" stroke="#8a5a3c" stroke-width="5" stroke-linecap="round"/>',
  nocta: '<circle cx="24" cy="24" r="20" fill="#262b57"/><path d="M29 8a15 15 0 1 0 9 24A14 14 0 0 1 29 8z" fill="#f3d27a"/><path d="M36 13l1.500 4 4 .3-3.200 2.500 1.200 4-3.500-2.300-3.500 2.300 1.200-4-3.200-2.500 4-.3z" fill="#fff3cf"/><path d="M8 41L38 34" stroke="#fdf3e4" stroke-width="2.500" stroke-linecap="round"/><circle cx="8" cy="41" r="2.800" fill="#e9806e"/>',
  polka: '<path d="M6 30c0-12 8-18 18-18s18 6 18 18c0 8-8 11-18 11S6 38 6 30z" fill="#d99a4e" stroke="#8a5524" stroke-width="2"/><path d="M15 19l4 9M24 16v10M33 19l-4 9" stroke="#8a5524" stroke-width="2.500" stroke-linecap="round"/><path d="M18 8c-2-2 2-3 0-6M29 8c-2-2 2-3 0-6" stroke="#d8593f" stroke-width="2" fill="none" stroke-linecap="round"/>',
  fuki: '<path d="M4 26C6 12 16 5 24 5s18 7 20 21c-4-3-7-3-10 0-3-3-7-3-10 0-3-3-7-3-10 0-3-3-6-3-10 0z" fill="#3f5f94" stroke="#27406b" stroke-width="2"/><path d="M24 5v21M24 5c-5 5-9 12-10 21M24 5c5 5 9 12 10 21" stroke="#dfe7ef" stroke-width="1.200" fill="none"/><path d="M24 26v13c0 6 8 6 8 0" stroke="#8a5a3c" stroke-width="3" fill="none" stroke-linecap="round"/>',
  loupe: '<circle cx="15" cy="22" r="10" fill="#f3b64a" stroke="#5f4a2c" stroke-width="3"/><circle cx="33" cy="22" r="10" fill="#f3b64a" stroke="#5f4a2c" stroke-width="3"/><circle cx="15" cy="22" r="4.500" fill="#2c221a"/><circle cx="33" cy="22" r="4.500" fill="#2c221a"/><path d="M21 33l3 7 3-7z" fill="#c98a35"/>',
  marino: '<path d="M5 13h38v25H5z" fill="#f7efdd" stroke="#2f4a78" stroke-width="2.500" stroke-linejoin="round"/><path d="M5 14l19 14 19-14" stroke="#2f4a78" stroke-width="2.500" fill="none"/><circle cx="24" cy="28" r="5.500" fill="#cf4a3a"/>',
  coco: '<circle cx="24" cy="25" r="17" fill="#fff4d9" stroke="#b0532c" stroke-width="4"/><path d="M31 14l-4 14-10 8 4-14z" fill="#f0b92e" stroke="#8a5a1c" stroke-width="1.500"/><circle cx="24" cy="25" r="2.200" fill="#8a3c1f"/><path d="M24 8V3" stroke="#b0532c" stroke-width="4" stroke-linecap="round"/>',
  oribe: '<path d="M8 20h32c0 14-6 21-16 21S8 34 8 20z" fill="#5d7a4a" stroke="#38492e" stroke-width="2"/><path d="M8 20h32l-3 7c-5 3-8-2-13 1-5 2-9 1-14-2z" fill="#c9b98c"/><path d="M18 14c-3-3 3-5 0-9M28 14c-3-3 3-5 0-9" stroke="#9aa58c" stroke-width="2.200" fill="none" stroke-linecap="round"/>',
};
export const emblem = id => EMBLEM[id] ? art(EMBLEM[id], '0 0 48 48', 'emblem') : null;

export const button = (label, onclick, {kind = '', ic, key, ...props} = {}) =>
  h('button.btn' + (kind ? '.' + kind : ''), {onclick, ...props}, ic && icon(ic), h('span', {text: label}), key);

const ROOT = new URL('../../', import.meta.url);
export const assetUrl = p => new URL(String(p).replace(/^\.?\//, ''), ROOT).href;

// 絵は必ず一枚ごとに別の一時URLで開く。出品と図録が同じファイルかどうかを、画面の構造から読み取れないようにする。
export function createImages() {
  const urls = new Set(); let closed = false;
  return {
    async load(path) {
      const r = await fetch(assetUrl(path)); if (!r.ok) throw new Error('画像を読めません');
      const url = URL.createObjectURL(await r.blob());
      if (closed) { URL.revokeObjectURL(url); throw new Error('閉じました'); }
      urls.add(url); const img = new Image(); img.src = url; await img.decode();
      return {url, w: img.naturalWidth, h: img.naturalHeight};
    },
    dispose() { closed = true; const old = [...urls]; urls.clear(); setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 2000); },
  };
}
