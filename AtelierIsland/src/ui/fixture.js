// data/ と core がない時だけ使う、仮の3作品と仮の規則。絵は確認用の図で、名画ではない。
const draw = (hue, alt) => { const c = Object.assign(document.createElement('canvas'), {width: 1200, height: 900}), g = c.getContext('2d'); g.fillStyle = `hsl(${hue} 45% 78%)`; g.fillRect(0, 0, 1200, 900); g.fillStyle = `hsl(${hue + 30} 40% 45%)`; g.beginPath(); g.ellipse(600, 900, 620, 330, 0, 0, 7); g.fill(); g.fillStyle = '#fff4d8'; g.beginPath(); g.arc(alt ? 860 : 780, 220, 70, 0, 7); g.fill(); g.font = '40px sans-serif'; g.fillStyle = '#333'; g.fillText('仮の絵', 60, 850); return c.toDataURL('image/jpeg', .9); };
const NONE = '不明';
export function data() {
  const artworks = [['青', 205], ['緑', 130], ['橙', 25]].map(([hue, h], i) => ({id: 'demo' + i, museum: NONE, accession: NONE, titles: {ja: `仮の絵 ${i + 1}`, original: NONE}, artist: {ja: '確認用'}, date: {text: NONE}, dimensions: {h: 45, w: 60, unit: 'cm'}, hitokoto: '画面を確かめるための、仮の絵です。', highlights: [1, 2, 3].map(n => ({title: `見どころ ${n}`, text: '仮の説明です。', region: {x: .55, y: .1, w: .2, h: .3}})), detail: {}, sources: [], rights: {status: '自作の仮素材', credit: NONE}, image: {path: draw(h), width: 1200, height: 900}, tags: [hue], palette: [], hue, updatedOn: '2026-12-22'}));
  const variants = artworks.flatMap((a, i) => [false, true].map(alt => ({id: `v${i}${alt ? 'b' : 'a'}`, artId: a.id, asset: draw([205, 130, 25][i], alt), truth: alt ? 'altered' : 'original', regions: alt ? [{id: 'r1', x: .6, y: .12, w: .2, h: .25}] : [], evidence: {visual: '丸の位置', explanation: '仮の説明です。'}, hints: ['仮の時代', '右上のあたり', '丸の位置']})));
  return {artworks, variants};
}
const find = (l, id) => l.find(x => x.id === id);
export const core = {
  makeClock: t => { const d = new Date(t); return {epochMs: t, dayKey: d.toISOString().slice(0, 10), hour: d.getUTCHours(), minute: d.getUTCMinutes(), month: d.getUTCMonth() + 1}; },
  createGame: ({data}) => { const inst = data.artworks.map((a, i) => ({id: 'i' + i, variantId: `v${i}${i ? 'b' : 'a'}`, artId: a.id, owner: 'sepio', location: 'shop'})); return {wallet: 1500, player: {area: 'outdoor', x: 56, z: 88}, offers: inst.map((x, i) => ({id: 'o' + i, instanceId: x.id, artId: x.artId, price: 500, status: 'forSale'})), instances: inst, guesses: {}, hintsUsed: {}, appraisals: {}, exhibitions: [], mail: [], settings: {}}; },
  publicOffers: (s, d) => s.offers.map(o => ({offerId: o.id, artId: o.artId, asset: find(d.variants, find(s.instances, o.instanceId).variantId).asset, referenceAsset: find(d.artworks, o.artId).image.path, price: o.price, status: o.status, guess: s.guesses[o.id] ?? null})),
  hintsFor: (s, d, id) => find(d.variants, find(s.instances, find(s.offers, id).instanceId).variantId).hints.slice(0, s.hintsUsed[id] ?? 0),
  dispatch(old, a, {data: d, clock}) {
    const s = structuredClone(old), no = code => ({ok: false, state: old, events: [], error: {code}}), o = find(s.offers, a.offerId) ?? s.offers.find(x => x.instanceId === a.instanceId), it = o && find(s.instances, o.instanceId), ex = find(s.exhibitions, a.id ?? a.exhibitionId);
    const run = {
      'guess.record': () => { s.guesses[o.id] = {verdict: a.verdict, points: a.points, reason: a.reason}; }, 'hint.reveal': () => { s.hintsUsed[o.id] = Math.min(3, (s.hintsUsed[o.id] ?? 0) + 1); },
      'offer.buy': () => { if (s.wallet < o.price) return 'NO_FUNDS'; s.wallet -= o.price; o.status = 'sold'; it.owner = 'player'; it.location = 'bag'; },
      appraise: () => { const v = find(d.variants, it.variantId), g = s.guesses[o.id]; s.appraisals[it.id] = {truth: v.truth, correct: g.verdict === v.truth, regionHit: g.points.some(p => v.regions.some(r => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h))}; },
      'instance.return': () => { s.wallet += o.price; o.status = 'forSale'; it.owner = 'sepio'; delete s.guesses[o.id]; delete s.appraisals[it.id]; }, 'instance.donate': () => { it.owner = 'museum'; },
      'exhibit.create': () => { const st = s.appraisals[it.id].truth === 'altered'; s.exhibitions.push({id: 'e' + s.exhibitions.length, kind: st ? 'study' : 'authentic', theme: '', title: '小さな一枚展', placements: [{instanceId: it.id, wall: 'north', x: 5, y: 1.6, frame: 'wood'}], labels: [st ? '模写研究' : '真作'], wallColor: '#eee6d6', floor: 'wood', light: {angle: 30, temperature: 4000, intensity: 1}, music: null, fee: 0, state: 'draft', visits: [], earnings: 0}); },
      'exhibit.update': () => { Object.assign(ex, a.patch); }, 'exhibit.preview': () => { ex.state = 'preview'; }, 'exhibit.back': () => { ex.state = 'draft'; }, 'exhibit.open': () => { ex.state = 'open'; },
      'visit.complete': () => { ex.visits.push({resident: a.resident, day: clock.dayKey, comment: 'きらりん。仮の感想です。'}); s.mail.push({id: 'm1', from: 'ryumi', artId: d.artworks[0].id, hue: '青', day: clock.dayKey, read: false, text: '仮の手紙です。' }); },
      'mail.read': () => { find(s.mail, a.id).read = true; }, 'settings.set': () => { Object.assign(s.settings, a.patch); }, 'profile.set': () => { s.player.name = a.name; }, tick() {},
    }[a.type];
    const bad = run ? run() : 'UNKNOWN_ACTION'; return typeof bad === 'string' ? no(bad) : {ok: true, state: s, events: []};
  },
};
