// 画面の入口。契約は docs/CONTRACT.md。規則は core に任せ、ここは見せ方と入力だけを持つ。
import {h, cls, fill, icon, emblem} from './dom.js';
import {createShell} from './shell.js';
import {resolveKeys, hintLabel} from './input.js';
import {openAppraisal} from './appraisal.js';
import {showVerdict} from './verdict.js';
import {openPlanner} from './planner.js';
import {openNotebook, openMail} from './notebook.js';
import {openSettings, DEFAULTS} from './settings.js';
import {titleScreen} from './title.js';
import {openChapterCard} from './chapter.js';
import {openRequests, openProjects, openBorrow, openArchive, openExhibitPicker} from './boards.js';
import {openWorldBook} from './worldbook.js';
import {openGaze} from './gaze.js';
import {openSignpost} from './signpost.js';
import {openNews} from './news.js';
import {AREA_NAMES, ROOM, exhibitable, progressText, guideView, residentName} from './book.js';

const WEATHER = {clear: '晴れ', rain: '雨', snow: '雪'};
const NAME_TAG = {perne: 'green', sepio: 'wine', ryumi: 'lilac', mimosa: 'leaf', grano: 'stone', nocta: 'night', polka: 'wine', fuki: 'night', loupe: 'green', marino: 'night', coco: 'leaf', oribe: 'stone'};

export function createUI({root, data, getState = () => null, act, sfx = () => {}, getClock}) {
  let device = 'keys', keys = resolveKeys(), seen, immersive = false, drawnHud = '', hudState = null, toastTimer = 0, captionTimer = 0;
  const deviceSubs = new Set(), css = ['./ui.css', './book.css'].map(f => h('link', {rel: 'stylesheet', href: new URL(f, import.meta.url).href})); document.head.append(...css);
  const hudEl = h('div.hud'), promptEl = h('div.prompt', {hidden: true, role: 'status'}), toastEl = h('div.toast', {role: 'status', hidden: true}), captionEl = h('div.caption', {role: 'status', hidden: true}), layers = h('div.layers');
  const host = h('div.ui', {lang: 'ja'}, hudEl, promptEl, layers, captionEl, toastEl); host.dataset.input = 'keys'; root.append(host);
  // 書式が届くまでは見せない。届かない時も、遊べるように出す
  host.style.visibility = 'hidden'; const reveal = () => { host.style.visibility = ''; const l = shell.top(); if (l && !shell.active()) shell.focus(l.initial?.() ?? shell.focusables(l.el)[0]); }; Promise.all(css.map(c => new Promise(ok => { c.onload = c.onerror = ok; }))).then(reveal);

  const settings = () => { const s = getState()?.settings ?? {}; return {...DEFAULTS, ...s, volumes: {...DEFAULTS.volumes, ...s.volumes}}; };
  const motion = matchMedia('(prefers-reduced-motion: reduce)'), still = () => settings().reducedMotion || motion.matches;
  // 大きな画面やテレビでは、文字も画面に合わせて育てる
  let textScale = 1;
  function fitText() { const vs = Math.min(3, Math.max(1, Math.min(innerWidth / 1440, innerHeight / 810))); host.style.setProperty('--vs', vs.toFixed(3)); host.style.setProperty('--ts', (textScale * vs).toFixed(3)); }
  addEventListener('resize', fitText); fitText();
  function sync() {
    const raw = getState()?.settings; if (raw === seen) return; seen = raw; const s = settings();
    textScale = Math.min(1.5, Math.max(1, +s.textScale || 1)); fitText(); cls(host, 'still', still()); keys = resolveKeys(s.keys); if (s.captions === false) captionEl.hidden = true; refresh();
  }
  const onMotion = () => cls(host, 'still', still()); motion.addEventListener('change', onMotion); onMotion();
  // 押すものの案内。文字で見分けられる札にし、機器が変わればその場で書き替える
  const dress = el => { el.textContent = hintLabel(el.dataset.hint, device, keys); el.classList.toggle('aj-pad-key', device === 'pad'); return el; };
  const badge = action => dress(h('kbd.key', {'data-hint': action}));
  const guide = items => h('div.guide', {'aria-hidden': 'true'}, items.map(([a, l]) => h('span', {}, a.map(badge), h('span', {text: l}))));
  function refresh() { host.querySelectorAll('[data-hint]').forEach(dress); deviceSubs.forEach(f => f()); }
  const setInputDevice = d => { d = d === 'pad' ? 'pad' : 'keys'; if (d !== device) { device = d; host.dataset.device = d; refresh(); } };
  const shell = createShell({host: layers, flag: host, getKeys: () => keys, onDevice: setInputDevice, onChange: () => veil()});
  const beep = n => { try { sfx(n); } catch (e) { console.warn('効果音', e); } };

  function toast(text, item) { if (!text) return; toastEl.textContent = text; if (item) { const p = h('img', {src: `assets/items/${item}.png`, alt: ''}); p.onerror = () => p.remove(); toastEl.prepend(p); } toastEl.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600 + text.length * 70); }
  function caption(text) { clearTimeout(captionTimer); if (!text || settings().captions === false) { captionEl.hidden = true; return; } captionEl.textContent = `［${text}］`; captionEl.hidden = false; captionTimer = setTimeout(() => { captionEl.hidden = true; }, 3400 + text.length * 80); }
  function prompt(text) { sync(); promptEl.hidden = !text; if (text) fill(promptEl, badge('interact'), h('span', {text})); }
  function hud(next) {
    sync(); hudState = {...hudState, ...next}; const c = hudState.clock ?? getClock?.(), time = typeof c === 'string' ? c : c ? `${c.hour}:${String(c.minute).padStart(2, '0')}` : '', w = WEATHER[hudState.weather] ? hudState.weather : 'clear', goal = objective(), k = JSON.stringify([hudState.wallet, time, w, hudState.area, goal]);
    if (k === drawnHud) return; drawnHud = k;
    fill(hudEl, h('div.hud-place', {}, h('b', {text: AREA_NAMES[hudState.area] ?? hudState.area ?? ''}), h('span', {text: time}), icon(w), h('span', {text: WEATHER[w]})), goal && h('div.hud-goal', {}, h('i'), h('span', {text: goal[0]}), goal[1] && h('b', {text: goal[1]})), h('div.hud-purse', {}, icon('palette'), h('b', {text: money(hudState.wallet ?? 0)}), h('small', {text: 'P'})));
  }
  const story = () => { try { return guideView(getState(), data.story, data.storyView?.() ?? null); } catch (e) { console.warn('物語', e); return null; } };
  // いまの目的を一行だけ。物語のデータがない間は何も出さない
  function objective() { const v = story(); return v?.next && !v.finished ? [v.next.text, progressText(v.next)] : null; }
  const money = n => Number(n).toLocaleString('ja-JP');
  const veil = () => { const l = shell.isOpen(); cls(host, 'modal', l); cls(host, 'immersive', immersive); };
  const ctx = {shell, data, getState, act, sfx: beep, badge, guide, toast, money, settings, sync, still, story: () => story(), device: () => device, onDevice: f => (deviceSubs.add(f), () => deviceSubs.delete(f)), drafts: new Map()};
  const screen = fn => { sync(); const p = Promise.resolve(fn()); veil(); return p.finally(veil); };

  // 作る遊びの画面は別の担当が持つ。使う時に取り込み、まだ無い時は知らせて戻る
  let loading = 0;
  const make = name => (...args) => screen(async () => { let m; loading++; try { m = await import('./make/index.js'); } catch (e) { console.warn('制作の画面', e); } finally { loading--; } if (!m?.[name]) { toast('この道具は、いま準備中です'); return null; } return m[name](ctx, ...args); });

  const dialogue = o => talk(o).then(r => r.answer);
  // quit: 途中で「もどる」を押したら、その場で閉じて closed を返す（見終えた印を付けない場面で使う）
  function talk({speaker, name, lines = [], choices, quit = false} = {}) {
    return screen(() => new Promise(resolve => {
      const list = [lines].flat().filter(Boolean).map(String), text = h('p.say-text'), full = h('p.sr', {'aria-live': 'polite'}), more = h('span.say-next', {}, badge('interact'), icon('next')), opts = h('div.say-choices', {role: 'group', 'aria-label': '返事をえらぶ', hidden: true});
      let i = -1, timer = 0, typing = false, answer = null, ready = 0, left = false;
      const box = h('div.say', {onclick: e => { if (!e.target.closest('button')) next(); }}, opts, h('div.say-box' + (NAME_TAG[speaker] ? '.say-' + NAME_TAG[speaker] : ''), {tabindex: '0', 'aria-label': 'つぎへ'}, name && h('div.say-name', {}, emblem(speaker), h('span', {text: name})), text, full, more));
      const panel = box.lastChild;
      const finish = () => { clearTimeout(timer); typing = false; text.textContent = list[i] ?? ''; cls(box, 'typing', false); if (i >= list.length - 1 && choices?.length && opts.hidden) { opts.hidden = false; more.hidden = true; ready = performance.now() + 220; fill(opts, choices.map(c => h('button.btn', {onclick: () => { beep('ui.tap'); answer = c.id; l.close(); }}, h('span', {text: c.label})))); shell.focus(opts.firstChild); } };
      function next() {
        if (typing) return finish(); if (i >= list.length - 1) { if (!choices?.length) l.close(); return; }
        i++; const s = [...list[i]]; full.textContent = list[i]; text.textContent = ''; if (i) beep('ui.tap'); if (still()) return finish();
        typing = true; cls(box, 'typing', true); let n = 0; const tick = () => { text.textContent = s.slice(0, ++n).join(''); if (n >= s.length) return finish(); timer = setTimeout(tick, /[。、！？]/.test(s[n - 1]) ? 150 : 34); }; tick();
      }
      const l = shell.open(box, {label: name ? `${name}との会話` : '会話', initial: () => opts.hidden ? panel : opts.firstChild, onClose: () => { clearTimeout(timer); resolve({answer, closed: left}); },
        back: () => { if (quit) { left = true; l.close(); } else if (typing) finish(); else if (i < list.length - 1) next(); else l.close(); },
        onAction: (a, c) => { if (!opts.hidden) return (a === 'interact' && performance.now() < ready) || (a !== 'back' && a !== 'interact' && !['up', 'down', 'left', 'right'].includes(a)); if (a === 'interact' || a === 'compare') { if (!c.repeat) next(); return true; } return a !== 'back'; }});
      if (list.length) next(); else if (choices?.length) finish(); else l.close();
    }));
  }

  /** 物語の場面。えらんだ答えに返事をし、retry なら同じ問いへ戻る。もどるで抜けたら seen:false */
  async function openScene(step) {
    const scene = step?.scene ?? data.story?.chapters?.flatMap(c => c.steps).find(t => t.id === (step?.id ?? step))?.scene; if (!scene) return {seen: false};
    const say = (p, choices) => talk({speaker: p.speaker, name: p.speaker ? residentName(p.speaker, data) : null, lines: p.lines, choices, quit: true});
    let r = await say(scene, scene.choices); if (r.closed) return {seen: false};
    while (scene.choices?.length) {
      const c = scene.choices.find(c => c.id === r.answer); if (!c) return {seen: false};
      if (c.reply && (await say(c.reply)).closed) return {seen: false}; if (!c.retry) break;
      r = await say({speaker: scene.speaker, lines: scene.lines.slice(-1)}, scene.choices); if (r.closed) return {seen: false};
    }
    return {seen: true};
  }

  return {
    dialogue, openScene, hud, prompt, toast, caption, setInputDevice,
    openAppraisal: id => screen(() => openAppraisal(ctx, id)), showVerdict: id => screen(() => showVerdict(ctx, id)), openExhibitPlanner: (id, o) => screen(() => openPlanner(ctx, id, o)),
    openNotebook: tab => screen(() => openNotebook(ctx, tab)), openSettings: () => screen(() => openSettings(ctx)), openMail: id => screen(() => openMail(ctx, id)), titleScreen: o => screen(() => titleScreen(ctx, o)),
    openGaze: o => screen(() => openGaze(ctx, o)), openSignpost: s => screen(() => openSignpost(ctx, s)), openNews: v => { toastEl.hidden = true; return screen(() => openNews(ctx, v)); },
    openStudio: make('openPixelStudio'), openFishing: make('openFishing'), openWorkshop: make('openWorkshop'), openShop: make('openShop'), openDecor: make('openDecor'),
    openChapterCard: (chapter, phase, o) => screen(() => openChapterCard(ctx, chapter, phase, o)), openRequests: () => screen(() => openRequests(ctx)), openProjects: area => screen(() => openProjects(ctx, area)), openBorrow: o => screen(() => openBorrow(ctx, o)), openArchive: id => screen(() => openArchive(ctx, id)), openWorldBook: () => screen(() => openWorldBook(ctx)),
    openExhibitPicker: ({room = 'museum', max, min} = {}) => screen(() => openExhibitPicker(ctx, {room, min: min ?? ROOM[room]?.min ?? 1, max: Math.min(max ?? 99, ROOM[room]?.max ?? 1), list: () => exhibitable(getState(), room)})),
    isModal: () => shell.isOpen() || loading > 0, setImmersive(on) { immersive = !!on; veil(); },
    handleInput(action, event) { if (!shell.isOpen()) return false; setInputDevice(event ? 'keys' : 'pad'); return shell.handle(action, {repeat: !!event?.repeat, key: !!event}); },
    handleAxis(a, dt = 1 / 60) { if (!shell.isOpen() || !a) return; const v = {lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, ...a}; if (Object.values(v).some(n => Math.abs(n) > .15)) setInputDevice('pad'); shell.axis(v, dt); },
    dispose() { shell.dispose(); removeEventListener('resize', fitText); motion.removeEventListener('change', onMotion); clearTimeout(toastTimer); clearTimeout(captionTimer); host.remove(); css.forEach(c => c.remove()); },
  };
}
