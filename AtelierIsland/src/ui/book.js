// 手帳、掲示板、企画の判断のうち、DOMに触らないもの。規則そのものは core が決め、ここは見せ方に直すだけ。
import {ownership} from './rules.js';

const ARRIVALS = {mimosa: 'mimosa', grano: 'grano', nocta: 'nocta', polka: 'market', fuki: 'bridge', loupe: 'archive', marino: 'ferry', coco: 'flowerfield', oribe: 'garden'};
export const RESIDENTS = ['perne', 'sepio', 'ryumi', 'mimosa', 'grano', 'nocta', 'polka', 'fuki', 'loupe', 'marino', 'coco', 'oribe'];
const NAMES = {perne: 'ペルネ', sepio: 'セピオ', ryumi: 'リュミ', mimosa: 'ミモザ', grano: 'グラノ', nocta: 'ノクタ', polka: 'ポルカ', fuki: 'フキ', loupe: 'ルーペ', marino: 'マリノ', coco: 'ココ', oribe: 'オリベ'};
const ROLES = {perne: '美術館の館長', sepio: '旅の画商', ryumi: '風景の画家', mimosa: '花屋', grano: '彫刻家', nocta: '音楽堂の支配人', polka: '喫茶ひだまりのパン屋', fuki: '紙と傘の職人', loupe: '資料庫の調べもの係', marino: '船の郵便屋', coco: '見習いの探検家', oribe: '庭の茶人'};
export const residentName = (id, data) => data?.talk?.residents?.[id]?.name ?? NAMES[id] ?? id ?? '島のだれか';
export const roleName = (id, data) => data?.talk?.residents?.[id]?.role ?? ROLES[id] ?? '';
export const PLACE_NAMES = {flowerfield: '花畑', workshop: '工房', museum: '大展示室', archive: '資料庫', market: '商店街', bridge: '石橋', mimosa: 'ミモザの花屋', grano: 'グラノの仕事場', nocta: 'ノクタの家', musichall: '音楽堂', portal: '光る額', ferry: '連絡船の乗り場', garden: '庭園', sculpture: '彫刻の森', festival: '芸術祭の広場'};
const AREA_DOOR = {museum: 'museum', abroad: 'ferry', painting: 'portal'}, AREA_KIND = {gallery: 'door', museum: 'museum-door', abroad: 'ferry', painting: 'portal'};
export const AREA_NAMES = {outdoor: '港', gallery: '展示室', museum: '大展示室', painting: '絵の中の岸', abroad: '海外の工房'};
export const itemName = (id, data) => data?.items?.items?.find(i => i.id === id)?.name ?? id;
export const dayText = d => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(d ?? ''); return m ? `${+m[2]}月${+m[3]}日` : ''; };
const yen = n => Number(n).toLocaleString('ja-JP');

// 章 -------------------------------------------------------------------
const KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一'];
export const chapterNo = n => `第${KANJI[n - 1] ?? n}章`;
export function findChapter(story, ref) {
  if (ref && typeof ref === 'object') return story?.chapters?.find(c => c.id === ref.id || c.n === ref.n) ?? ref;
  return story?.chapters?.find(c => c.n === ref || c.id === ref) ?? null;
}
/** 手帳の「物語」。先の章は題名も言わない */
export function storyPages(state, story, view) {
  const now = view?.finished ? Infinity : view?.chapter?.n ?? state?.story?.chapter ?? 1;
  return (story?.chapters ?? []).map(c => {
    const done = state?.story?.done?.[c.id] ?? null, phase = done || c.n < now ? 'done' : c.n === now ? 'now' : 'later';
    const steps = phase === 'later' ? [] : phase === 'now' ? view?.steps ?? [] : c.steps.map(s => ({id: s.id, text: s.text, done: true}));
    return {n: c.n, id: c.id, no: chapterNo(c.n), title: phase === 'later' ? 'これからのお話' : c.title, phase, day: done, steps};
  });
}
/** 進みかた。1回で済むものは数を出さない */
export const progressText = step => { const [now, need] = step?.progress ?? []; return need > 1 && !step.done ? `${Math.min(now, need)}/${need}` : ''; };
export function rewardLines(reward, data) {
  if (!reward) return []; if (typeof reward === 'number') return [`${yen(reward)} P`];
  return [reward.wallet && `${yen(reward.wallet)} P`, ...Object.entries(reward.items ?? {}).map(([id, n]) => `${itemName(id, data)} × ${n}`),
    ...(reward.tools ?? []).map(id => itemName(id, data)), ...(reward.unlocks ?? []).map(id => `${PLACE_NAMES[id] ?? id}がひらく`)].filter(Boolean);
}

/**
 * 今の目的。芸術祭は大展示室の展示がひらいていないと始められないので、その時は先にすることを言う。
 * 規則は core のまま。ここは案内だけを言いかえる
 */
export function guideView(state, story, view) {
  if (!view?.next || view.finished) return view ?? null;
  const spec = story?.chapters?.flatMap(c => c.steps).find(t => t.id === view.next.id), needs = (spec?.need ?? []).map(n => n.count); if (!needs.includes('festival')) return view;
  const open = state?.exhibitions?.some(e => e.room === 'museum' && e.state === 'open'), away = RESIDENTS.filter(id => !state?.residents?.[id]?.met), counts = state?.story?.counts ?? {};
  const say = !open ? {text: '先に、大展示室で展示をひらく', hint: 'いま、大展示室でひらいている展示がありません。芸術祭は、展示がひらいている間に始められます。', spot: {area: 'museum', id: 'entry'}}
    : !counts.rehearsal ? {text: '先に、音楽堂で通し稽古をする', hint: '音楽堂へ行くと、ノクタと稽古ができます。', spot: {area: 'outdoor', id: 'musichall'}}
      : away.length ? {text: `先に、${residentName(away[0])}にあいさつする`, hint: '芸術祭には、六人みんなに声をかけておきましょう。', spot: {area: 'outdoor', id: away[0]}} : null;
  if (!say) return view; const next = {...view.next, ...say, waiting: view.next.text};
  return {chapter: view.chapter, finished: view.finished, steps: view.steps.map(t => t.id === next.id ? {...t, hint: `${say.text}。${say.hint}`, blocked: true} : t), next};
}
/** 会期を閉じられるか。はじめてのお客さまが来るまでは待つ */
export const closable = (state, ex) => ex.state !== 'open' ? null : (ex.room ?? 'gallery') === 'gallery' && !ex.visits.length && state.residents?.ryumi && !state.residents.ryumi.firstVisitDone ? 'wait' : 'ok';

// 地図 -----------------------------------------------------------------
/** 目的の場所を、屋外の地図の座標へ直す。室内なら、その入口 */
export function spotOnMap(island, spot) {
  if (!island || !spot) return null; const {area = 'outdoor', id} = spot, xz = p => p && Number.isFinite(p.x) && Number.isFinite(p.z) ? {x: p.x, z: p.z} : null;
  const by = (list, f) => xz((list ?? []).find(f)), outside = p => p && (p.area ?? 'outdoor') === 'outdoor' ? xz(p) : null;
  if (area === 'outdoor') return by(island.interactables, i => i.id === id && (i.area ?? 'outdoor') === 'outdoor') ?? outside(island.spots?.[id]) ?? outside(island.places?.[id]) ?? by(island.gather, g => g.id === id) ?? by(island.fishing, g => g.id === id) ?? by(island.interactables, i => i.kind === id && (i.area ?? 'outdoor') === 'outdoor');
  return (area === 'gallery' ? xz(island.spots?.galleryDoor) : null) ?? by(island.interactables, i => i.kind === AREA_KIND[area] && (i.area ?? 'outdoor') === 'outdoor') ?? outside(island.places?.[AREA_DOOR[area]]);
}
export function mapPins(state, data, view) {
  const island = data?.island, spots = island?.spots ?? {}, pins = [], add = (id, p, label, kind) => { if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) pins.push({id, x: p.x, z: p.z, label, kind}); };
  add('gallery', spots.galleryDoor, '展示室', 'spot'); add('sepio', spots.sepio, 'セピオの額', 'spot'); add('home', spots.home, 'アトリエ', 'spot');
  for (const id of state?.unlocks ?? []) { const p = island?.places?.[id]; if (p && (p.area ?? 'outdoor') === 'outdoor') add(id, p, PLACE_NAMES[id] ?? id, 'spot'); }
  const next = view?.next, goal = spotOnMap(island, next?.spot); if (goal) add('goal', goal, 'いまの目的', 'goal');
  const p = state?.player, me = !p ? null : !p.area || p.area === 'outdoor' ? p : spotOnMap(island, {area: p.area}); add('me', me, 'あなた', 'me');
  return pins;
}
/** 札が重ならない側を選ぶ。どこも空かない札は隠し、点だけ残す（名前は横の一覧で読める） */
export function placeLabels(pins, {width, height, sx = 1, sy = 1, font = 14}) {
  const taken = pins.map(p => ({x0: p.x * sx - 9, x1: p.x * sx + 9, y0: p.z * sy - 9, y1: p.z * sy + 9, own: p.id})), out = {};
  const rank = {me: 0, goal: 1}, order = [...pins].sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2));
  for (const p of order) {
    const x = p.x * sx, y = p.z * sy, w = [...p.label].length * font + 26, h = font * 1.6 + 6;
    const box = {r: [x + 14, y - h / 2], l: [x - 14 - w, y - h / 2], t: [x - w / 2, y - 14 - h], b: [x - w / 2, y + 14]};
    const free = ['r', 'l', 't', 'b'].find(s => { const [a, b] = box[s]; return a >= 0 && b >= 0 && a + w <= width && b + h <= height && !taken.some(t => t.own !== p.id && a < t.x1 && a + w > t.x0 && b < t.y1 && b + h > t.y0); });
    out[p.id] = free ?? null; if (free) { const [a, b] = box[free]; taken.push({x0: a, x1: a + w, y0: b, y1: b + h, own: p.id + '-label'}); }
  }
  return out;
}

// 図録 -----------------------------------------------------------------
export function workStatus(state, artId) {
  const own = ownership(state, artId), list = (state?.instances ?? []).filter(i => i.artId === artId);
  const met = list.length > 0 || (state?.offers ?? []).some(o => o.artId === artId);
  if (!own) return {id: met ? 'seen' : 'unseen', label: met ? '見たことがある' : 'まだ出会っていません'};
  return {id: own === '館に寄贈' ? 'donated' : /^借/.test(own) ? 'loan' : 'owned', label: own};
}
export const FILTERS = [['all', 'すべて'], ['seen', '見た'], ['owned', '手もと'], ['donated', '寄贈'], ['unseen', 'これから']];
export function catalogueList(state, artworks, filter = 'all') {
  const all = artworks.map((work, i) => ({work, no: i + 1, status: workStatus(state, work.id)})), hit = (s, f) => f === 'all' || (f === 'seen' ? s !== 'unseen' : f === 'owned' ? s === 'owned' || s === 'loan' : s === f);
  return {list: all.filter(w => hit(w.status.id, filter)), counts: Object.fromEntries(FILTERS.map(([f]) => [f, all.filter(w => hit(w.status.id, f)).length])), total: all.length};
}

// 住民 -----------------------------------------------------------------
const LEVELS = [[0, 'はじめまして'], [3, '顔なじみ'], [8, 'なかよし'], [16, '大のなかよし'], [30, '島の家族']];
export function friendship(n = 0) { const i = LEVELS.findLastIndex(([v]) => n >= v); return {level: i + 1, label: LEVELS[Math.max(0, i)][1], next: LEVELS[i + 1] ? LEVELS[i + 1][0] - n : 0}; }
/** 贈って喜ばれたものだけ。答えの一覧 likes は、贈った記録と重なる分しか使わない */
export function learntLikes(state, id, likes = []) {
  const given = (state?.memories ?? []).filter(m => m.resident === id && /gift/.test(m.event ?? '')).map(m => m.target);
  const last = state?.residents?.[id]?.lastGift; if (last && typeof last === 'object') given.push(last.itemId);
  return [...new Set(given)].filter(g => likes.includes(g));
}
export function residentRows(state, data) {
  return RESIDENTS.map(id => {
    const r = state?.residents?.[id] ?? {}, here = !ARRIVALS[id] || (state?.unlocks ?? []).includes(ARRIVALS[id]), met = !!r.met || !!r.firstVisitDone;
    const visits = (state?.exhibitions ?? []).flatMap(e => (e.visits ?? []).filter(v => v.resident === id).map(v => ({...v, title: e.title})));
    return {id, met, here, name: met || here ? residentName(id, data) : '？？？', role: met || here ? roleName(id, data) : '', friendship: r.friendship ?? 0, ...friendship(r.friendship ?? 0),
      likes: met ? learntLikes(state, id, data?.giftLikes?.(id) ?? []).map(i => itemName(i, data)) : [], visits, last: visits.at(-1) ?? null,
      note: met ? '' : here ? 'まだ話していません。声をかけてみましょう。' : 'まだ島に来ていません。物語が進むと、会えます。'};
  });
}

// 評判 -----------------------------------------------------------------
export const FEEL = {love: 'だいすき', like: 'すき', calm: 'おだやか'};
export const feeling = n => Number.isInteger(n) ? FEEL[n >= 80 ? 'love' : n >= 62 ? 'like' : 'calm'] : '';
const FAME = {love: ['島じゅうの話題です', '「また行こうね」という声が、あちこちから聞こえます。'], like: ['うれしい評判です', '来た人の足どりが、帰り道もはずんでいます。'], calm: ['おだやかな評判です', '来た人のことばに、つぎの展示のヒントがあります。']};
export function fame(rep) { return rep?.down ? {title: '偽物のうわさが、立っています', text: `信用が ${rep.down} 下がっています。お客さまも、少し来にくいようです。つぎの鑑定で見立てを当てるか、日がたつと、もどっていきます。`, petals: Math.max(1, Math.min(5, Math.ceil((rep.score - 40) / 11))), visits: rep.visits, down: rep.down} : rep ? {title: FAME[rep.band][0], text: FAME[rep.band][1], petals: Math.max(1, Math.min(5, Math.ceil((rep.score - 40) / 11))), visits: rep.visits} : null; }

// 持ちもの -------------------------------------------------------------
const KINDS = [['flower', '花'], ['pigment', '顔料'], ['shell', '貝がら'], ['stone', '石'], ['fruit', '果物'], ['fish', '魚'], ['plant', '植物'], ['furniture', '家具'], ['decor', '島の飾り'], ['gift', '贈りもの']];
export function itemGroups(state, data) {
  const mine = Object.entries(state?.items ?? {}).filter(([, n]) => n > 0).map(([id, n]) => ({id, n, ...(data?.items?.items?.find(i => i.id === id) ?? {name: id, kind: 'other'})}));
  return [...KINDS, ['other', 'そのほか']].map(([k, label]) => ({kind: k, label, items: mine.filter(i => (KINDS.some(x => x[0] === i.kind) ? i.kind : 'other') === k)})).filter(g => g.items.length);
}

// 依頼、復旧、借用 ------------------------------------------------------
export function requestCards(state, data) {
  const day = state?.clock?.lastDayKey;
  return (state?.requests ?? []).filter(r => !day || !r.day || r.day === day).map(r => { const spec = data?.story?.requests?.find(x => x.id === r.id); if (!spec) return null; const have = state.items?.[spec.itemId] ?? 0;
    return {id: r.id, done: r.state === 'done', resident: spec.resident, text: spec.text, thanks: spec.thanks, item: itemName(spec.itemId, data), have, need: spec.n, can: r.state !== 'done' && have >= spec.n, reward: rewardLines(spec.reward, data)}; }).filter(Boolean);
}
export function projectCards(state, data) {
  const now = state?.story?.chapter ?? 1, wallet = state?.wallet ?? 0;
  return (data?.story?.projects ?? []).map(p => {
    const needs = Object.entries(p.items ?? {}).map(([id, need]) => ({id, name: itemName(id, data), need, have: state?.items?.[id] ?? 0})).map(n => ({...n, ok: n.have >= n.need}));
    const done = !!state?.projects?.[p.id], locked = !done && p.chapter > now && !state?.story?.finished, money = wallet >= p.cost;
    const missing = [!money && `あと ${yen(p.cost - wallet)} P`, ...needs.filter(n => !n.ok).map(n => `${n.name} あと ${n.need - n.have}`)].filter(Boolean);
    return {id: p.id, name: p.name, text: p.text, cost: p.cost, wallet, money, needs, unlock: PLACE_NAMES[p.unlock ?? p.id] ?? p.unlock, chapter: p.chapter, day: state?.projects?.[p.id]?.day ?? null,
      state: done ? 'done' : locked ? 'locked' : missing.length ? 'short' : 'ready', label: done ? 'できあがり' : locked ? 'これから' : missing.length ? '準備中' : 'はじめられます', missing};
  });
}
export const LOAN_MAX = 2;
export function borrowView(state, data) {
  const inst = state?.instances ?? [], loans = inst.filter(i => i.owner === 'loan' && i.location !== 'returned'), held = new Set(inst.filter(i => i.owner === 'player' || loans.includes(i)).map(i => i.artId));
  return {loans: loans.map(i => data.artworks.find(a => a.id === i.artId)).filter(Boolean), left: Math.max(0, LOAN_MAX - loans.length), works: data.artworks.filter(a => !held.has(a.id))};
}

// 資料庫 ---------------------------------------------------------------
const known = v => v != null && v !== '' && v !== '不明' && !(Array.isArray(v) && !v.some(known));
const say = v => !known(v) ? '不明' : Array.isArray(v) ? v.filter(known).join('、') : String(v);
/** 来歴の読みもの。分からないことは、消さずに「不明」と出す */
export function archiveFacts(a) {
  const d = a?.detail ?? {}, rows = [['来歴', d.provenance], ['展覧会歴', d.exhibitions], ['修復と保存', d.conservation], ['署名', a?.signature], ['制作地', a?.place], ['制作年', a?.date?.text], ['年代の確かさ', a?.date?.certainty], ['見くらべたい作品', d.comparisons], ['文献', d.bibliography], ['いまの所蔵館', a?.museum], ['館番号', a?.accession]].map(([label, v]) => ({label, text: say(v), known: known(v)}));
  return {rows, known: rows.filter(r => r.known).length, total: rows.length};
}
export function archiveWorks(state, artworks) { return artworks.map(work => ({work, status: workStatus(state, work.id)})).filter(w => ['owned', 'donated', 'loan'].includes(w.status.id)); }

// 記録 -----------------------------------------------------------------
const TX = {'offer.buy': '額を買った', 'instance.return': '模写を返した', 'instance.sell': '作品を売った', 'instance.donate': '館に寄贈した', 'shop.buy': '店で買った', 'item.sell': 'ものを売った', 'creation.sell': '自作の絵を売った', 'project.fund': '島の復旧', 'request.done': '依頼のお礼'};
export function moneyRecord(state) {
  const tx = Object.values(state?.transactions ?? {}).filter(t => t.type !== 'exhibit.close').map(t => ({label: TX[t.type] ?? '取引', amount: t.amount ?? 0, day: t.day})), fee = (state?.exhibitions ?? []).filter(e => e.settled && e.earnings).map(e => ({label: `『${e.title}』の入場料`, amount: e.earnings, day: e.settledDay ?? e.visits?.at(-1)?.day ?? null}));
  const all = [...tx, ...fee].filter(t => t.amount).sort((a, b) => String(b.day ?? '').localeCompare(String(a.day ?? '')));
  return {wallet: state?.wallet ?? 0, income: all.reduce((n, t) => n + Math.max(0, t.amount), 0), spent: all.reduce((n, t) => n - Math.min(0, t.amount), 0), lines: all};
}

// 企画展 ---------------------------------------------------------------
export const ROOM = {gallery: {w: 10, min: 1, max: 1}, museum: {w: 20, min: 2, max: 5}};
export const roleOf = (i, n) => i === 0 ? '導入' : i === n - 1 ? '余韻' : '対比';
export const ROLE_TEXT = {導入: '最初に出会う一枚。足をとめてもらう役です。', 対比: '前の一枚と見くらべる絵。ちがいが話を深めます。', 余韻: '帰り道まで心に残る、最後の一枚です。'};
export const SPACING = [['even', 'ひとしく'], ['near', '近づけて'], ['wide', 'ゆったり'], ['pause', '前後に間をおく']];
/** 企画展の札。labels[i] の頭に種別、そのあとに一文 */
export const labelNote = l => String(l ?? '').replace(/^(真作|模写研究)[\s　]*/, '').trim();
export const labelWith = (altered, note = '') => (altered ? '模写研究' : '真作') + (note.trim() ? '　' + note.trim() : '');
export function exhibitable(state, room = 'museum') {
  const seen = new Set(); return (state?.instances ?? []).filter(i => { const ok = i.location === 'bag' && (i.owner === 'loan' ? room === 'museum' : i.owner === 'player' && !i.loan && !!state.appraisals?.[i.id]) && !seen.has(i.artId); if (ok) seen.add(i.artId); return ok; });
}
// 壁の額の大きさは、展示室と同じ見せ方（長い辺 1.2〜2.2m）で見積もる
export function wallSize(d) { const w = Number.isFinite(d?.w) ? d.w : 60, h = Number.isFinite(d?.h) ? d.h : 45, L = Math.max(w, h), s = Math.max(1.2, Math.min(2.2, 1.5 * (L / 60) ** .45)) / L; return {w: w * s, h: h * s, bar: .13 + L * s * .022}; }
const LABEL = .72, span = d => { const s = wallSize(d); return {left: s.w / 2 + s.bar, right: s.w / 2 + s.bar + LABEL, bare: s.w / 2 + s.bar, h: s.h}; };
/** 並びと間隔から、壁の左右の位置を決める */
export function arrange(works, spacing = 'even', width = ROOM.museum.w) {
  const S = works.map(a => span(a?.dimensions)), n = S.length; if (!n) return []; const total = S.reduce((t, s) => t + s.left + s.right, 0), room = Math.max(0, width - 1.6 - total);
  const even = Math.min(1.4, room / Math.max(1, n - 1)), gaps = Array.from({length: n - 1}, (_, i) => spacing === 'near' ? Math.min(.35, even) : spacing === 'wide' ? room / Math.max(1, n - 1) : spacing === 'pause' && n > 2 ? (i === 0 || i === n - 2 ? Math.min(2.4, room / 2.4) : Math.min(.35, room * .06)) : even);
  if (spacing === 'pause' && n === 2) gaps[0] = Math.min(3, room);
  let x = (width - total - gaps.reduce((a, b) => a + b, 0)) / 2; return S.map((s, i) => { x += s.left; const at = x; x += s.right + (gaps[i] ?? 0); return Math.round(at * 100) / 100; });
}
export function museumWarnings(ex, works) {
  const out = [], add = (level, text) => out.push({level, text}), P = ex.placements ?? [], {min, max, w: width} = ROOM.museum;
  if (!ex.title?.trim()) add('block', '展示の題名を入れてください');
  if (P.length < min) add('block', `作品を${min}点以上えらんでください`); if (P.length > max) add('block', `作品は${max}点までです`);
  const S = works.map(a => span(a?.dimensions)), order = P.map((p, i) => i).sort((a, b) => P[a].x - P[b].x);
  order.forEach((i, k) => {
    const j = order[k + 1], no = `${i + 1}点目`; if (P[i].x - S[i].bare < .1 || P[i].x + S[i].bare > width - .1) add('tip', `${no}が、壁の端に近すぎます`);
    if (j !== undefined) { const a = P[i].x + S[i].bare, b = P[j].x - S[j].left; if (a > b) add('block', `${i + 1}点目と${j + 1}点目が重なっています`); else if (a + LABEL > b + .02) add('tip', `${no}の札が、となりの額にかくれます`); }
    const {y} = P[i]; if (y - S[i].h / 2 < .5) add('tip', `${no}が低く、床に近すぎます`); else if (y + S[i].h / 2 > 3.3) add('tip', `${no}が高く、天井に近すぎます`); else if (y < 1.25 || y > 2.05) add('tip', `${no}が、目の高さからずれています`);
    if ((P[i].note ?? '').length > 60) add('tip', `${no}の札の文は、60字までが読みやすいです`);
  });
  if (order.some((i, k) => i !== k)) add('tip', '壁の並びが、導入から余韻への順とちがいます');
  const {angle = 30, intensity = 1} = ex.light ?? {}; if (intensity < .5) add('tip', '光が弱く、札が読みにくそうです'); if (intensity > 1.5) add('tip', '光が強く、絵が白っぽく見えそうです'); if (angle < 18) add('tip', '光が真上に近く、額の影が絵にかかりそうです');
  return out.sort((a, b) => (a.level === 'block' ? 0 : 1) - (b.level === 'block' ? 0 : 1));
}
export function seatWorks(ex, ids, workOf, spacing = 'even') {
  const old = new Map((ex.placements ?? []).map(p => [p.instanceId, p])), xs = arrange(ids.map(workOf), spacing);
  return ids.map((id, i) => ({wall: 'north', y: 1.6, frame: 'gold', ...old.get(id), instanceId: id, x: xs[i]}));
}
