// 開発用の確認台。?s=title|new|dialogue|choice|hud|trunk|appraisal|verdict|planner|notebook|settings|mail
// ほか: pad=1（コントローラー表示） ts=1.5（文字倍率） still=1 tab=… offer=0..2 pick=original|altered real=0（仮の規則で動かす）
// M2: story card(n=1..11, phase=outro) catalogue residents items requests projects borrow archive picker museum records scene。仮の島（fixture.js）で動く。live=1 で本物の物語と品物
// 部屋の絵は、展示室のかわりの仮の図。
import {createUI} from './index.js';
import {assetUrl} from './dom.js';
import * as fixture from './fixture.js';
const q = new URLSearchParams(location.search), $ = k => q.get(k), json = n => fetch(`../../data/${n}.json`).then(r => r.ok ? r.json() : Promise.reject(new Error(n)));
let data, core;
try { if ($('real') === '0') throw 0; const [a, v] = await Promise.all([json('artworks'), json('variants')]); data = {artworks: a.artworks, variants: v.variants}; core = await import('../core/index.js'); }
catch { data = fixture.data(); core = fixture.core; }
const M2 = ['story', 'card', 'catalogue', 'residents', 'items', 'requests', 'projects', 'borrow', 'archive', 'picker', 'museum', 'records', 'map2', 'hud2', 'book', 'scene', 'studio', 'fishing', 'workshop', 'shop', 'decor'].includes($('s'));
if (M2) { data = {...data, ...fixture.island2(data)}; core = $('core') === 'real' ? await import('../core/index.js') : fixture.core; if ($('live') === '1') { const [story, items, talk] = await Promise.all(['story', 'items', 'talk'].map(json)); data = {...data, story, items, talk, giftLikes: id => talk.residents[id]?.gift?.likes ?? []}; } }
const extra = await Promise.all([json('cues').then(c => ({cues: c.cues}), () => ({})), json('island').then(island => ({island}), () => ({}))]);
let now = Date.UTC(2026, 11, 22, 0, 40), n = 0; const clock = () => core.makeClock(now, 'Asia/Tokyo');
let state = core.createGame({seed: +($('seed') ?? 3), clock: clock(), data}); if (M2) { state = fixture.middle(state, data); if ($('core') === 'real') state = {...state, unlocks: [...state.unlocks, 'museum']}; } if ($('chapter')) state = {...state, story: {...state.story, chapter: +$('chapter')}}; const log = [];
const act = a => { const r = core.dispatch(state, /buy|return|sell|donate|done|fund|borrow/.test(a.type) ? {txId: 'demo' + ++n, ...a} : a, {clock: clock(), data}); log.push([a.type, r.ok, r.error?.code]); if (r.ok) state = r.state; return {ok: r.ok, events: r.events ?? [], error: r.error}; };
const settings = {}; if ($('ts')) settings.textScale = +$('ts'); if ($('still')) settings.reducedMotion = true; if (Object.keys(settings).length) act({type: 'settings.set', patch: settings}); act({type: 'profile.set', name: 'ソラ', islandName: 'いろは島'});
if ($('wallet')) state = {...state, wallet: +$('wallet')};
const cv = document.getElementById('room'), g = cv.getContext('2d');
function room(ex) { // 仮の展示室
  cv.width = innerWidth; cv.height = innerHeight; const w = cv.width, h = cv.height; g.fillStyle = ex?.wallColor ?? '#cfe0d4'; g.fillRect(0, 0, w, h * .76); g.fillStyle = ex?.floor === 'marble' ? '#ddd8cf' : '#a87b50'; g.fillRect(0, h * .76, w, h);
  if (!ex) return; ex.placements.forEach((p, k, all) => { const y = h * .76 - p.y * h * .2, a = data.artworks.find(x => x.id === state.instances.find(i => i.id === p.instanceId).artId), ph = h * (all.length > 1 ? .16 : .3), pw = ph * a.dimensions.w / a.dimensions.h, x = all.length > 1 ? w * .55 * p.x / 20 : w * .34;
  if (!k) { const l = g.createRadialGradient(x + ex.light.angle * 3, 0, 10, x, y, h * .7); l.addColorStop(0, `rgba(255,${200 + (ex.light.temperature - 2700) / 80},${140 + (ex.light.temperature - 2700) / 35},${ex.light.intensity * .5})`); l.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = l; g.fillRect(0, 0, w, h * .76); }
  g.fillStyle = {gold: '#c79a3f', white: '#f5f2ea'}[p.frame] ?? '#6b4327'; g.fillRect(x - pw / 2 - 14, y - ph / 2 - 14, pw + 28, ph + 28); const im = new Image(); im.onload = () => g.drawImage(im, x - pw / 2, y - ph / 2, pw, ph); im.src = assetUrl(a.image.path); });
}
room(); const seen = [];
const ui = createUI({root: document.getElementById('ui'), getState: () => state, act, sfx: s => seen.push(s), getClock: clock, data: {...data, ...extra[0], ...extra[1], publicOffers: () => core.publicOffers(state, data), hints: id => core.hintsFor(state, data, id), ...(M2 ? {storyView: () => fixture.viewOf(state, data.story)} : {})}});
if ($('pad')) ui.setInputDevice('pad');
const offer = i => state.offers[i], truthOf = o => data.variants.find(v => v.id === state.instances.find(i => i.id === o.instanceId).variantId);
function bought({truth = $('truth') ?? 'altered', guess = $('guess') ?? truth, hit = $('hit') !== '0'} = {}) {
  const o = state.offers.find(o => truthOf(o).truth === truth) ?? offer(0), r = truthOf(o).regions[0];
  act({type: 'guess.record', offerId: o.id, verdict: guess, points: guess === 'altered' ? [r && hit ? {x: r.x + r.w / 2, y: r.y + r.h / 2} : {x: .2, y: .7}, {x: .72, y: .82}] : [], reason: guess === 'altered' ? '形や姿がちがう' : '構図と余白が合う'}); act({type: 'offer.buy', offerId: o.id}); return o.instanceId;
}
function shown() { const id = bought(); act({type: 'appraise', instanceId: id}); act({type: 'exhibit.create', instanceId: id}); return state.exhibitions.at(-1).id; }
function opened() { const id = shown(); act({type: 'exhibit.update', id, patch: {theme: '光のうつろい', wallColor: '#b9cfdc'}}); act({type: 'exhibit.preview', id}); act({type: 'exhibit.open', id}); act({type: 'visit.complete', exhibitionId: id, resident: 'ryumi'}); now += 864e5; act({type: 'tick'}); return id; }
const track = p => { window.demo.done = false; Promise.resolve(p).then(r => { window.demo.result = r ?? null; window.demo.done = true; }); };
window.demo = {ui, act, log, seen, get state() { return state; }, truthOf, offer, done: null, result: undefined, track};
const S = {
  title: () => ui.titleScreen({hasSave: true}), new: () => ui.titleScreen({hasSave: false}),
  dialogue: () => ui.dialogue({speaker: 'perne', name: 'ペルネ', lines: ['やあ、よく来たねぇ。わたしは館長のペルネ。港でセピオが額をひらいているよ。', '気になる一枚を、じっと見ておいで。']}),
  choice: () => ui.dialogue({speaker: 'sepio', name: 'セピオ', lines: ['おや、お目が高い。船旅の額が三つ、いま開いたところです。'], choices: [{id: 'look', label: '額を見る'}, {id: 'later', label: '今日は見送る'}]}),
  hud: () => { ui.hud({wallet: state.wallet, clock: clock(), weather: $('weather') ?? 'clear', area: 'outdoor'}); ui.prompt('セピオと話す'); ui.toast('郵便受けに、絵葉書が届いています'); ui.caption('波の音。だれかが額をひらいています'); },
  trunk: () => ui.openAppraisal(), appraisal: () => ui.openAppraisal(offer(+($('offer') ?? 0)).id), verdict: () => ui.showVerdict(bought()), planner: () => ui.openExhibitPlanner(shown(), {onPreview: room}),
  notebook: () => { if ($('full') !== '0') opened(); return ui.openNotebook($('tab') ?? 'map'); }, settings: () => ui.openSettings(), mail: () => { opened(); return ui.openMail(state.mail[0].id); },
  book: () => ui.openNotebook(), story: () => ui.openNotebook('story'), map2: () => ui.openNotebook('map'), catalogue: () => ui.openNotebook('図録'), residents: () => ui.openNotebook('residents'), items: () => ui.openNotebook('items'), records: () => { opened(); return ui.openNotebook('records'); },
  card: () => ui.openChapterCard(+($('n') ?? 1), $('phase') ?? 'intro'), requests: () => ui.openRequests(), projects: () => ui.openProjects($('area')), borrow: () => ui.openBorrow(), archive: () => ui.openArchive(), picker: () => ui.openExhibitPicker({room: 'museum'}),
  museum: async () => { const ids = await ui.openExhibitPicker({room: 'museum'}); if (!ids) return null; act({type: 'exhibit.create', instanceIds: ids, room: 'museum'}); return ui.openExhibitPlanner(state.exhibitions.at(-1).id, {onPreview: room}); },
  scene: () => ui.openScene($('step') ?? 'three-boards'), hud2: () => { ui.hud({wallet: state.wallet, clock: clock(), weather: 'clear', area: 'outdoor'}); ui.prompt('セピオと話す'); }, studio: () => ui.openStudio(), fishing: () => ui.openFishing({spotId: 'f1'}), workshop: () => ui.openWorkshop(), shop: () => ui.openShop('market'), decor: () => ui.openDecor({position: {x: 5, z: 5}}),
};
if (S[$('s')]) track(S[$('s')]()); else { const list = document.createElement('p'); list.style.cssText = 'position:fixed;padding:2em;font:16px sans-serif'; for (const k in S) { const a = document.createElement('a'); a.href = '?s=' + k; a.textContent = k; a.style.margin = '0 1em'; list.append(a); } document.body.append(list); }
