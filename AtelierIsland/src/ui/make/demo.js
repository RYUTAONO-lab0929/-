// 開発用の確認台。?s=studio|fishing|workshop|shop|decor  ts=1.5 still=1 poor=1（顔料なし） assist=1
// ui/index.js を待たずに単独で動くよう、ctx を最小限で組む。入力は本物の src/input.js を使う。
import {h, cls} from '../dom.js';
import {createShell} from '../shell.js';
import {resolveKeys, hintLabel} from '../input.js';
import {createInput} from '../../input.js';
import * as make from './index.js';
import {items, story, createState, createFake} from './fixture.js';
const q = new URLSearchParams(location.search), root = document.getElementById('ui'), keys = resolveKeys(); let device = 'keys';
const fake = createFake(createState({...(q.get('poor') && {items: {}}), settings: {textScale: +(q.get('ts') ?? 1), reducedMotion: !!q.get('still'), fishingAssist: !!q.get('assist')}}));
const layers = h('div.layers'), toastEl = h('div.toast', {role: 'status', hidden: true}), host = h('div.ui', {lang: 'ja'}, layers, toastEl); host.dataset.input = 'keys'; root.append(host);
const fit = () => { const vs = Math.min(3, Math.max(1, Math.min(innerWidth / 1440, innerHeight / 810))); host.style.setProperty('--vs', vs); host.style.setProperty('--ts', vs * (fake.state.settings.textScale ?? 1)); }; addEventListener('resize', fit); fit(); cls(host, 'still', !!q.get('still'));
const dress = el => { el.textContent = hintLabel(el.dataset.hint, device, keys); el.classList.toggle('aj-pad-key', device === 'pad'); return el; }, badge = a => dress(h('kbd.key', {'data-hint': a}));
const setDevice = d => { if (d !== device) { device = d; host.querySelectorAll('[data-hint]').forEach(dress); } }, shell = createShell({host: layers, flag: host, getKeys: () => keys, onDevice: setDevice}), sounds = [], cues = [];
let timer = 0; const toast = t => { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(timer); timer = setTimeout(() => { toastEl.hidden = true; }, 3000); };
const ctx = {shell, data: {items, story}, getState: () => fake.state, act: fake.act, sfx: n => sounds.push(n), badge, toast, money: n => Number(n).toLocaleString('ja-JP'), settings: () => fake.state.settings, still: () => !!fake.state.settings.reducedMotion, device: () => device, onDevice: () => () => {}, sync() {}, drafts: new Map(),
  guide: list => h('div.guide', {'aria-hidden': 'true'}, list.map(([a, l]) => h('span', {}, a.map(badge), h('span', {text: l}))))};
const cv = document.getElementById('ground'), g = cv.getContext('2d'); let ghost = null;
function ground() { cv.width = innerWidth; cv.height = innerHeight; const k = 40, X = x => innerWidth / 2 + (x - 56) * k, Z = z => innerHeight / 2 + (z - 78) * k; g.fillStyle = '#b9d3a4'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#e4d3ae'; g.fillRect(X(54.7), 0, 2.6 * k, cv.height); const box = (d, c, line) => { g.save(); g.translate(X(d.x), Z(d.z)); g.rotate(-(d.rot ?? 0)); const s = items.items.find(i => i.id === d.kind).decor, w = s.w * k, e = s.d * k; g.fillStyle = c; g.fillRect(-w / 2, -e / 2, w, e); if (line) { g.setLineDash([8, 6]); g.lineWidth = 4; g.strokeStyle = '#12496f'; g.strokeRect(-w / 2, -e / 2, w, e); } g.restore(); }; fake.state.decor.forEach(d => box(d, '#b98250')); if (ghost) box(ghost, ghost.removing ? 'rgba(200,80,60,.6)' : 'rgba(255,255,255,.7)', true); }
ground();
const open = {studio: id => make.openPixelStudio(ctx, id), fishing: () => make.openFishing(ctx, {spotId: 'pier', onCue: c => cues.push(c.type)}), workshop: () => make.openWorkshop(ctx), shop: () => make.openShop(ctx, 'mimosa'), decor: () => make.openDecor(ctx, {position: {x: 56, z: 78, heading: 0}, onPreview: p => { ghost = p; ground(); }})};
window.demo = {fake, sounds, cues, shell, ctx, make, get ghost() { return ghost; }, get state() { return fake.state; }, get log() { return fake.log; }, result: undefined, done: true, open(n, ...a) { demo.done = false; open[n](...a).then(r => { demo.result = r ?? null; demo.done = true; ground(); }); }};
const names = {studio: '画室', fishing: '釣り', workshop: '工房', shop: '店', decor: '飾り'}; for (const n in names) document.getElementById('menu').append(h('button', {text: names[n], onclick: () => demo.open(n)}));
const input = createInput({onAction: (a, ev) => { if (shell.isOpen()) { setDevice(ev ? 'keys' : 'pad'); shell.handle(a, {repeat: !!ev?.repeat, key: !!ev}); } }, passKeys: () => shell.isOpen(), onDevice: setDevice}); let last = performance.now();
(function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; input.poll(now); const a = input.axes(); if (a && shell.isOpen()) shell.axis(a, dt); })(last);
if (q.get('s')) demo.open(q.get('s'));
window.ready = true;
