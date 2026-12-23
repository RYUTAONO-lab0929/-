// 物語・暮らしの流れ。main.js から道具（env）を受け取り、会話、店、工房、部屋、来訪、章の進行だけを扱う。規則は core に置く。
import {pickLine, shardPaths} from './core/lines.js';
import {createRotation, outdoorScene, pickTune, turnOf} from './audio/soundtrack.js';
export const PEOPLE = ['perne', 'sepio', 'ryumi', 'mimosa', 'grano', 'nocta', 'polka', 'fuki', 'loupe', 'marino', 'coco', 'oribe'];
const FIND_TEXT = {
  viewpoint: 'ここに立つと、波と富士が、絵と同じ場所にそろって見えます', boat: '波をくぐる舟。漕ぎ手たちが、体をふせています', foam: 'つめのような波しぶき。ひとつずつ、形がちがいます',
  fuji: '大きな波の谷間に、小さな富士。遠さが、よくわかります', 'shell-cave': '岩のかげに、潮の音をためた貝がらがあります',
};
// 場所の曲。展示の曲と、その時だけの曲（live）が、これより先に選ばれる
const ROOM_CUE = {museum: 'piece.gallery-02', abroad: 'piece.travel-02', painting: 'piece.painting-01'};
/** いまの場所の曲。展示に選んだ曲があれば、それを守る。なければ候補の中を、時間で入れかえる */
export function musicFor(area, exhibitCue, track, clock, weather, viewing) {
  const inside = area === 'gallery' || !!ROOM_CUE[area], scene = ROOM_CUE[area] ?? (inside ? 'gallery' : outdoorScene(clock.hour, weather)), turn = turnOf(track, clock);
  return {area: inside ? 'gallery' : area, exhibitCueId: inside && exhibitCue || pickTune(track, scene, turn), viewCueId: viewing ? pickTune(track, 'viewing', turn) : null};
}
/** 章の始まりに一度だけ流す曲 */
const CHAPTER_CUE = {4: 'piece.story-06', 6: 'piece.story-11', 7: 'piece.story-14', 10: 'piece.story-21', 11: 'piece.story-22', 12: 'piece.story-24'};
const SHOP_CUE = {market: 'piece.shop-02', flower: 'flower', stone: 'stone'};
const between = (h, [a, b]) => a < b ? h >= a && h < b : h >= a || h < b;

export function createPlay(env) {
  const {core, data, ui, world, act, sfx, getClock, actors, say, must, travel, view, wait, walk, place, P} = env;
  const S = () => env.state(), spots = world.spots, recent = [], cards = [];
  const present = id => !core.arrivals[id] || S().unlocks.includes(core.arrivals[id]);
  const fair = () => !!S()?.story.counts.festival && !S().story.finished;
  function fairSpot(id) { const c = world.places.musichall, i = PEOPLE.indexOf(id), row = i > 5 ? 1.5 : 0, a = (i % 6 - (row ? 2 : 2.5)) * .5, p = world.collide('outdoor', c.x + Math.sin(a) * (4.6 + row), c.z - .9 + Math.cos(a) * (3.6 + row), .4); return {...p, heading: Math.atan2(c.x - p.x, c.z - .5 - p.z)}; }
  const home = id => fair() ? fairSpot(id) : id === 'ryumi' ? env.painting : world.places[id] ?? spots[id];
  const nextStep = () => S() ? core.storyView(S(), data).next : null;
  const stepSpec = id => data.story.chapters.flatMap(c => c.steps).find(s => s.id === id);
  const sceneAt = id => { const n = nextStep(), spec = n && stepSpec(n.id); return spec?.scene && spec.spot?.id === id ? spec : null; };
  const openIn = room => S()?.exhibitions.findLast(e => e.state === 'open' && (e.room ?? 'gallery') === room) ?? null;
  const itemName = id => data.items.items.find(i => i.id === id)?.name ?? id;
  const narrate = (name, lines, choices) => ui.dialogue({speaker: null, name, lines, choices});

  // --- その時だけの曲 ---
  // base は時間で終わる曲、over は画面や場面のあいだの曲。over が先
  const next = createRotation(data.soundtrack), tune = id => id && next(id, turnOf(data.soundtrack, {...getClock(), hour: 0, minute: 0}));
  let base = null, over = null; const sync = () => env.live(over ?? base);
  function theme(scene, ms = 100000) { const id = tune(scene); base = id; sync(); setTimeout(() => { if (base === id) { base = null; sync(); } }, ms); }
  async function during(scene, fn) { if (!scene) return fn(); const before = over; over = tune(scene); sync(); try { return await fn(); } finally { over = before; sync(); } }

  // --- 物語 ---
  async function playScene(spec) {
    const who = spec.scene.speaker, r = await during(PEOPLE.includes(who) ? `resident.${who}` : null, () => ui.openScene(spec)); if (r.seen) must(act({type: 'story.seen', stepId: spec.id})); return r.seen;
  }
  /** 章が終わったら、手があいた時に扉絵を出す */
  const onChapter = e => cards.push(e.chapter);
  /** 扉絵を見る前に閉じていたら、続きから見せる。印のない古い記録は、見終えたものとする */
  function resumeCards() { const done = Object.keys(S().story.done).length, shown = S().settings.chapterCard; if (shown === undefined) act({type: 'settings.set', patch: {chapterCard: done}}); else for (let n = shown + 1; n <= done; n++) if (!cards.includes(n)) cards.push(n); }
  async function showCards() {
    while (cards.length) {
      const n = cards[0], all = data.story.chapters; sfx('bell');
      await ui.openChapterCard(n, 'outro'); if (CHAPTER_CUE[n + 1]) theme(CHAPTER_CUE[n + 1]); if (n < all.length) await ui.openChapterCard(n + 1, 'intro');
      else await narrate('みんなのアトリエじま', ['大芸術祭は、島の新しい一日になりました。', 'このあとも、絵を集めたり、飾ったり、好きなように暮らせます。']);
      act({type: 'settings.set', patch: {chapterCard: Math.max(n, S().settings.chapterCard ?? 0)}}); cards.shift();
    }
  }
  function syncWorld() {
    const s = S(); if (!s) return; world.setUnlocks(s.unlocks); world.setDecor(s.decor); world.setFound(s.painting.found); world.setFestival(!!s.story.counts.festival);
    const gifts = s.instances.filter(i => i.owner === 'museum').length; world.setMuseumLevel(gifts >= 10 ? 3 : gifts >= 5 ? 2 : gifts ? 1 : 0); syncGathered();
    for (const id of PEOPLE) if (!actors[id].path && actors[id].area !== 'museum' && actors[id].area !== 'gallery') { place(actors[id], {...home(id), area: present(id) ? 'outdoor' : 'away'}); }
  }
  const syncGathered = () => { const day = getClock().dayKey + ':'; world.setGathered(Object.keys(S().gathered).filter(k => k.startsWith(day)).map(k => k.slice(day.length))); };

  // --- 会話 ---
  // 三万件の会話は、話しかけた住民の分だけ読む。間に合わない時や読めない時は、手もとの台詞で話す
  const book = new Map(), said = []; let lineIndex = null;
  const fetchJson = async p => { const r = await fetch(new URL('../' + p, import.meta.url)); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.json(); };
  const shown = () => { const s = S(), open = s.exhibitions.filter(e => e.state === 'open').flatMap(e => e.placements); const i = open.length && s.instances.find(i => i.id === open[Math.floor(Math.random() * open.length)].instanceId); return i ? i.artId : undefined; };
  function linesOf(id, artId) {
    const key = `${id}|${artId ?? ''}`; if (!book.has(key)) book.set(key, (async () => { const index = await (lineIndex ??= fetchJson('data/lines/index.json')); return Promise.all(shardPaths(index, {resident: id, artId}).map(p => { if (!book.has(p)) book.set(p, fetchJson(p)); return book.get(p); })); })().catch(e => { console.warn('会話の台帳', e); lineIndex = null; for (const [k, v] of book) if (k === key || k.startsWith(`data/lines/${id}/`)) book.delete(k); return null; }));
    return book.get(key);
  }
  async function chat(id) {
    const words = data.reactions[id]?.rumor; if (words && core.dent(S(), data) && Math.random() < .4) return [words[Math.floor(Math.random() * words.length)]];   // 偽物のうわさ
    const s = S(), c = getClock(), artId = shown(), shards = await Promise.race([linesOf(id, artId), wait(900)]); if (!shards || Math.random() < .3) return daily(id);
    const l = pickLine(shards, {resident: id, recent: said, seed: Math.floor(Math.random() * 2 ** 31), context: {weather: env.weather(), hour: c.hour, month: c.month, friendship: s.residents[id].friendship, unlocks: s.unlocks, chapter: s.story.chapter, area: env.area(), artId}});
    if (!l) return daily(id); said.push(l.id); if (said.length > 300) said.shift(); return l.lines;
  }
  function daily(id) {
    const s = S(), c = getClock(), weather = env.weather(), ok = (w = {}) => (!w.weather || w.weather === weather) && (!w.hours || between(c.hour, w.hours)) && (!w.chapter || s.story.chapter >= w.chapter[0] && s.story.chapter <= w.chapter[1]) && (!w.unlock || s.unlocks.includes(w.unlock)) && (!w.months || w.months.includes(c.month));
    const list = data.talk.residents[id].daily.map((d, i) => ({...d, key: id + i})).filter(d => ok(d.when)), fresh = list.filter(d => !recent.includes(d.key)), pool = fresh.length ? fresh : list;
    const hot = pool.filter(d => d.when?.chapter || d.when?.unlock || d.when?.weather), from = hot.length && Math.random() < .6 ? hot : pool, d = from[Math.floor(Math.random() * from.length)];
    if (!d) return [data.talk.residents[id].catchphrase]; recent.push(d.key); if (recent.length > 40) recent.shift(); return d.lines;
  }
  const canGift = id => { const s = S(); return s.residents[id].lastGift !== s.clock.lastDayKey && (Object.keys(s.items).length || s.creations.some(c => c.location === 'bag')); };
  async function gift(id) {
    const s = S(), pics = s.creations.filter(c => c.location === 'bag').map(c => ({id: 'c:' + c.id, label: `自分の絵『${c.title || '無題'}』`})), items = Object.entries(s.items).map(([k, n]) => ({id: 'i:' + k, label: `${itemName(k)}（${n}）`})), all = [...pics, ...items];
    for (let page = 0; ;) {
      const part = all.slice(page * 4, page * 4 + 4), more = all.length > 4;
      const c = await narrate('贈りもの', ['なにを贈りますか。'], [...part, ...(more ? [{id: 'more', label: 'ほかのもの'}] : []), {id: 'no', label: 'やめておく'}]);
      if (c === 'more') { page = (page + 1) % Math.ceil(all.length / 4); continue; }
      if (!c || c === 'no') return;
      const key = c.slice(2), r = c[0] === 'c' ? act({type: 'creation.gift', id: key, to: id}) : act({type: 'resident.gift', resident: id, itemId: key}); if (!must(r)) return;
      sfx('paper'); const g = data.talk.residents[id].gift, love = c[0] === 'c' || core.giftLikes(data, id).includes(key), lines = [love ? g.like : g.ok].flat();
      return say(id, [lines[Math.floor(Math.random() * lines.length)]], null, love ? 'joy' : 'happy');
    }
  }
  /** 会話の始まり。初対面のあいさつと、物語の場面を先に済ませる。場面を見たら true */
  async function greet(id) {
    const first = !S().residents[id].met; act({type: 'resident.talk', resident: id});
    if (first && !['perne', 'sepio', 'ryumi'].includes(id)) await during(`resident.${id}`, () => say(id, data.talk.residents[id].meet));
    const spec = sceneAt(id); if (!spec) return first && !['perne', 'sepio', 'ryumi'].includes(id); await playScene(spec); return true;
  }
  async function smallTalk(id, extra = []) {
    const lines = await chat(id), choices = [...extra, ...(canGift(id) ? [{id: 'gift', label: '贈りものをする'}] : [])];
    if (!choices.length) { await say(id, lines); return null; }
    const c = await say(id, lines, [...choices, {id: 'bye', label: 'またね'}]); if (c === 'gift') { await gift(id); return null; } return c;
  }
  const SHOP_OF = {mimosa: 'flower', grano: 'stone'};
  async function talk(id) {
    if (await greet(id)) return;
    const shop = SHOP_OF[id], c = await smallTalk(id, [...(shop ? [{id: 'shop', label: 'お店を見る'}] : []), ...(id === 'nocta' && S().projects.musichall ? [{id: 'play', label: '演奏をきく'}] : [])]);
    if (c === 'shop') return during(SHOP_CUE[shop], () => ui.openShop(shop)); if (c === 'play') return concert();
  }

  // --- 音楽堂と芸術祭 ---
  async function concert() {
    actors.nocta.c.setMotion('work'); theme('piece.special-03', 49000); sfx('bell'); ui.caption('ノクタの指揮で、音楽堂がゆっくり鳴りはじめます'); await wait(4000);
    await say('nocta', ['耳をすませてごらん。最後の音は、きみの足音に渡しておくよ。']); actors.nocta.c.setMotion('idle');
  }
  async function musicHall() {
    const s = S(), can = s.story.chapter >= 10 && !s.story.counts.rehearsal;
    const c = await narrate('音楽堂', ['舞台に、やわらかい明かりがついています。'], [...(can ? [{id: 'reh', label: '通し稽古をする'}] : []), {id: 'play', label: '演奏をきく'}, {id: 'no', label: 'あとにする'}]);
    if (c === 'reh') { await concert(); if (must(act({type: 'rehearsal'}))) await say('nocta', ['よし、通ったね。あとは本番の夜を待つだけさ。'], null, 'joy'); }
    if (c === 'play') return concert();
  }
  async function festival() {
    const s = S(); if (s.story.counts.festival) return concert();
    const view = nextStep(); if (view?.id !== 'open-festival') return narrate('広場の舞台', [s.story.chapter < 11 ? '芸術祭の準備が進むと、ここから始まりを告げられます。' : 'まだ、先にすることがあります。手帳の「物語」を見てみましょう。']);
    if (!openIn('museum')) return narrate('広場の舞台', ['先に、大展示室で展示をひらきましょう。', '芸術祭は、展示がひらいている間に始められます。']);
    const missing = PEOPLE.slice(0, 6).filter(id => !s.residents[id].met); if (missing.length) return narrate('広場の舞台', [`まだ、${data.talk.residents[missing[0]].name}に声をかけていません。`]);
    if (await narrate('広場の舞台', ['みんなが、こちらを見ています。', '大芸術祭の始まりを告げますか。'], [{id: 'yes', label: '始まりを告げる'}, {id: 'no', label: 'もう少し待つ'}]) !== 'yes') return;
    if (!must(act({type: 'festival.open'}))) return; world.setFestival(true); sfx('bell'); theme('piece.special-05', 180000); env.rumble();
    for (const id of PEOPLE.filter(present)) { const f = [data.talk.residents[id].festival].flat(); actors[id].c.setMood('joy'); await narrate(data.talk.residents[id].name, [f[0]]); }
  }

  // --- 展示 ---
  const roomSpots = room => room === 'museum' ? world.room('museum')?.spots : null;
  async function planMuseum() {
    const old = S().exhibitions.filter(e => e.room === 'museum' && ['draft', 'preview'].includes(e.state));
    let ex = old.at(-1);
    if (ex) { const c = await narrate('大展示室', ['前に考えた、企画の下書きがあります。'], [{id: 'go', label: '続きから考える'}, {id: 'new', label: '新しく絵を選ぶ'}, {id: 'no', label: 'あとにする'}]); if (!c || c === 'no') return; if (c === 'new') ex = null; }
    if (!ex) {
      const ids = await ui.openExhibitPicker({room: 'museum'}); if (!ids?.length) return;
      const r = act({type: 'exhibit.create', instanceIds: ids, room: 'museum'}); if (!must(r)) return; ex = S().exhibitions.at(-1);
      for (const e of old) act({type: 'exhibit.discard', id: e.id});   // 新しい企画ができてから、前の下書きを片づける
    }
    return env.runPlanner(ex);
  }
  async function closeShow(ex) { const r = act({type: 'exhibit.close', id: ex.id}); if (!must(r)) return; sfx('coin'); await narrate('会期のおわり', [`『${ex.title}』は、ぶじに閉幕しました。`, '絵は、かばんと、もとの持ち主のところへ戻りました。']); }
  /** 飾ってある絵を、画面いっぱいに開いて見る。カメラも、その絵へ寄っていく */
  async function gaze(ex, instanceId, canClose = false) {
    const s = S(), rects = world.room(env.area()).artworkRects?.() ?? [], works = ex.placements.map(p => { const inst = s.instances.find(i => i.id === p.instanceId), v = data.variants.find(v => v.id === inst?.variantId); return {id: p.instanceId, art: data.artworks.find(a => a.id === inst?.artId), asset: v?.asset, study: s.appraisals[p.instanceId]?.truth === 'altered'}; }).filter(w => w.art && w.asset);
    if (!works.length) return null; const move = i => env.approach(rects.find(r => r.instanceId === works[i].id)), index = Math.max(0, works.findIndex(w => w.id === instanceId));
    try { move(index); await wait(env.reduced() ? 60 : 620); return await view(() => ui.openGaze({works, index, onMove: move, canClose})); } finally { env.approach(null); }
  }
  async function museumWall(it) {
    const ex = openIn('museum'); if (!ex) return planMuseum();
    if (await gaze(ex, it.instanceId, true) === 'close') return closeShow(ex);
  }
  // --- アトリエじま だより ---
  const newsDue = () => ['outdoor', 'gallery', 'museum'].includes(env.area()) && core.newsDue(S(), getClock());
  /** その日の最初の放送。中身は島の記録から決まる。聞き終えたら、もうその日は流れない */
  async function news() { const c = getClock(), v = core.newsView(S(), data, c, env.skies()); sfx('bell'); await ui.openNews(v); act({type: 'settings.set', patch: core.newsHeard(c)}); }
  function newsHour() { const w = core.newsHour(S(), data, getClock()); if (w && act({type: 'settings.set', patch: w.patch}).ok) ui.toast(w.text); }
  /** 来訪。部屋にいる時だけ、一人ずつ */
  const dueHere = () => { const room = env.area(); return !['gallery', 'museum'].includes(room) ? null : core.visitsDue(S(), getClock(), data).find(v => (S().exhibitions.find(e => e.id === v.exhibitionId)?.room ?? 'gallery') === room) ?? null; };
  async function visit(due) {
    const room = env.area(), R = actors[due.resident], ex = S().exhibitions.find(e => e.id === due.exhibitionId); if (!ex || R.path) return;
    const back = {...home(due.resident), area: 'outdoor'}, rs = roomSpots(room), door = rs ? {...rs.entry} : {x: 5, z: 7.6}, stand = rs ? rs.view?.[0] ?? rs.artwall : spots.ryumiView;
    place(R, {area: room, x: door.x, z: door.z, heading: Math.PI}); R.motion = 'idle'; R.c.setMotion('idle'); R.c.setMood('surprise'); ui.caption('扉のむこうから、小さな足音がします');
    if (Math.hypot(P.x - door.x, P.z - door.z) < 1.4) { const q = world.collide(room, door.x + 1.8, door.z - 2, .32); P.x = q.x; P.z = q.z; }
    await walk(R, [stand]); R.heading = Math.PI; R.c.setMood('think'); await wait(1500); R.c.setMood('joy');
    const leave = () => walk(R, [door]).then(() => { place(R, back); R.motion = due.resident === 'ryumi' ? 'work' : 'idle'; R.c.setMotion(R.motion); R.c.setMood('happy'); });
    const r = act({type: 'visit.complete', exhibitionId: ex.id, resident: due.resident}); if (!must(r)) { leave(); return; }
    const {comment, reaction, hint} = S().exhibitions.find(e => e.id === ex.id).visits.findLast(v => v.resident === due.resident), more = [reaction, hint].filter(Boolean);
    const lines = due.resident !== 'ryumi' ? [comment, ...more] : due.first ? ['わあ。扉をあけたら、絵がこっちを見ていたの。', comment, ...more, 'この色、わすれないうちに帰って描かなくちゃ。あした、郵便受けを見てみてね。'] : ['また来ちゃった。絵って、日によってちがう顔をするの。', comment, ...more];
    await say(due.resident, lines, null, 'joy'); leave();   // 帰り道は待たせない。見送りながら自由に動ける
  }

  // --- 部屋の行き来 ---
  async function enter(room, sound) {
    if (!await world.prepareArea(room)) return ui.toast('ここは、まだ準備中です'), false;
    const e = world.room(room).spots.entry; await travel({area: room, x: e.x, z: e.z, heading: e.heading ?? Math.PI}, sound); return true;
  }
  async function toAbroad() {
    if (!await world.prepareArea('abroad')) return ui.toast('船は、まだ準備中です'); env.saveMove(); if (!must(act({type: 'travel.go', to: 'abroad'}))) return;
    await enter('abroad', 'bell'); const spec = nextStep() && stepSpec(nextStep().id); if (spec?.scene && spec.spot?.area === 'abroad') return playScene(spec); await narrate(data.talk.abroad.name, data.talk.abroad.enter);
  }
  async function toPainting() {
    if (!await world.prepareArea('painting')) return ui.toast('光る額は、まだ静かです'); env.saveMove(); if (!must(act({type: 'painting.enter'}))) return; env.flash(); await enter('painting', 'brush'); ui.caption('紙と潮の匂い。ここは、神奈川沖浪裏の岸です');
  }
  async function leaveRoom() {
    const a = env.area();
    if (a === 'gallery') return travel(spots.galleryDoor);
    if (a === 'museum') { const m = world.places.museum; return travel({area: 'outdoor', x: m.x, z: m.z + .6, heading: 0}); }
    if (a === 'abroad') { ui.caption(data.talk.abroad.leave[0]); if (must(act({type: 'travel.go', to: 'home'}))) { theme('piece.travel-01', 60000); return travel({area: 'outdoor', ...world.places.ferry}, 'bell'); } }
    if (a === 'painting') { if (must(act({type: 'painting.leave'}))) return travel({...S().player}, 'brush'); }
  }
  async function find(it) {
    if (S().painting.found.includes(it.id)) { if (it.id === 'viewpoint') return during('piece.special-01', () => env.scenic(world.room('painting').viewCamera)); return ui.caption(FIND_TEXT[it.id]); }
    if (it.id === 'viewpoint') await during('piece.special-01', () => env.scenic(world.room('painting').viewCamera));
    if (!must(act({type: 'painting.find', spotId: it.id}))) return; world.setFound(S().painting.found); sfx('stamp'); env.rumble(); ui.caption(FIND_TEXT[it.id]); ui.toast(`発見 ${S().painting.found.length} / 5　100 P`);
  }

  // --- 屋外 ---
  async function workshop() {
    const s = S(), decor = Object.keys(s.items).some(k => k.startsWith('decor-')) || s.decor.length;
    const c = await narrate('工房', ['大きな机に、朝の光が落ちています。', 'なにをしますか。'], [{id: 'craft', label: '顔料や道具を作る'}, {id: 'draw', label: '絵を描く'}, ...(decor ? [{id: 'decor', label: '飾りの置きかたを聞く'}] : []), {id: 'no', label: 'あとにする'}]);
    if (c === 'craft') return during('piece.shop-04', () => ui.openWorkshop()); if (c === 'draw') return during('piece.shop-06', () => ui.openStudio()); if (c === 'decor') return narrate('工房', ['外の好きな場所に立って、「見くらべる」のボタンを押してみましょう。', '持っている飾りを、その場に置けます。']);
  }
  async function decorate() {
    if (env.area() !== 'outdoor') return; const s = S();
    if (!Object.keys(s.items).some(k => k.startsWith('decor-')) && !s.decor.length) return ui.toast('飾りは、工房で作るか、お店で買えます');
    let ghost = null; await ui.openDecor({position: {x: P.x, z: P.z + 0, heading: P.heading}, onPreview: p => { ghost = p; world.setDecor(!p ? S().decor : p.removing ? S().decor.filter(d => d.id !== p.id) : [...S().decor, {...p, id: 'preview'}]); }}); world.setDecor(S().decor); return ghost;
  }
  async function archive() {
    const c = await narrate('資料庫', ['紙の匂いのする、静かな部屋です。'], [{id: 'mine', label: '作品の来歴を読む'}, {id: 'world', label: '世界の図録をながめる'}, {id: 'no', label: 'あとにする'}]);
    if (c === 'mine') return ui.openArchive(); if (c === 'world') return ui.openWorldBook();
  }
  async function sign(it) {
    const has = k => S().unlocks.includes(k); if (it.id.startsWith('sign-') || (it.id === 'museum-label' && S().projects.museum)) return ui.openSignpost(core.signView(data.signs, it.id, has));
    if (it.id.startsWith('project-')) return ui.openProjects(it.id.slice(8));
    if (it.id === 'archive-door') return archive(); if (it.id === 'festival-stage') return festival();
    if (it.id === 'about') { const n = world.room('painting').notice; return narrate(n.title, n.lines); }
    if (it.id === 'museum-label' && !S().projects.museum) return ui.openProjects('museum');
    const text = it.text ?? data.island.signs?.[it.id]; return narrate('立て札', [text].flat().filter(Boolean).length ? [text].flat() : [it.label ?? '島の道しるべです。']);
  }
  async function gather(g) {
    const r = act({type: 'gather', spotId: g.id});
    if (!r.ok) return ui.toast({GATHERED: 'ここは、きょうはもうつみました。', WRONG_TIME: 'いまの季節や時間には、とれないようです。'}[r.error?.code] ?? r.error?.message);
    P.c.setMotion('work'); sfx(g.id.startsWith('stone') ? 'step.stone' : 'step.grass'); const got = r.events.find(e => e.type === 'gathered').itemId; ui.toast(`${itemName(got)}を手に入れました`, got); syncGathered(); await wait(450); P.c.setMotion('idle');
  }
  async function mailbox() {
    const s = S(), m = s.mail.findLast(m => !m.read), open = s.requests.some(r => r.state === 'open');
    if (!m && !s.mail.length && !open) return ui.toast('郵便受けは、まだからっぽです');
    if (m || !open) return env.readMail(m ?? s.mail.at(-1));
    const c = await narrate('郵便受け', ['きょうのお願いごとが、届いています。'], [{id: 'req', label: 'お願いを見る'}, ...(s.mail.length ? [{id: 'mail', label: '手紙を読みかえす'}] : []), {id: 'no', label: 'あとにする'}]);
    if (c === 'req') return ui.openRequests(); if (c === 'mail') return env.readMail(s.mail.at(-1));
  }

  /** その場で調べられる点のうち、world が持たないもの */
  function extraPoints() {
    const out = []; if (env.area() !== 'outdoor') return out;
    for (const g of world.gatherSpots()) out.push({...g, kind: 'gather', r: g.r ?? 1.2}); for (const f of world.fishingSpots()) out.push({...f, kind: 'fishing', r: f.r ?? 1.3});
    const n = nextStep(), spec = n && stepSpec(n.id);
    if (spec?.scene && spec.spot?.area === 'outdoor' && !PEOPLE.includes(spec.spot.id)) { const p = world.places[spec.spot.id]; if (p) out.push({id: 'story', kind: 'story', spec, x: p.x, z: p.z, r: 2.6, label: spec.text, first: true}); }
    return out;
  }
  async function interact(it) {
    switch (it.kind) {
      case 'story': return playScene(it.spec);
      case 'gather': return gather(it);
      case 'fishing': return during('piece.shop-07', () => ui.openFishing({spotId: it.id, onCue: e => { if (['bite', 'hit'].includes(e.type)) env.rumble(); }}));
      case 'exit': return leaveRoom();
      case 'museum-door': return enter('museum');
      case 'shop': { const shop = it.shopId ?? 'market'; return during(SHOP_CUE[shop], () => ui.openShop(shop)); }
      case 'workshop': return workshop();
      case 'easel': return during('piece.shop-06', () => ui.openStudio());
      case 'portal': return toPainting();
      case 'ferry': return toAbroad();
      case 'musichall': return musicHall();
      case 'sign': return sign(it);
      case 'find': return find(it);
      case 'archive': return archive();
      case 'borrow': return ui.openBorrow();
      case 'stage': return ui.caption('小さな舞台です。芸術祭の夜には、ここにも音が届きます');
      case 'reception': { const n = S().instances.filter(i => i.owner === 'museum').length; return narrate('受付', [n ? `島のみんなの収蔵品は、${n}点になりました。` : '寄贈された絵は、島のみんなの収蔵品になります。']); }
      case 'host': { const spec = nextStep() && stepSpec(nextStep().id); if (spec?.scene && spec.spot?.area === 'abroad') return playScene(spec); const d = data.talk.abroad.daily; return narrate(data.talk.abroad.name, d[Math.floor(Math.random() * d.length)].lines); }
      case 'artwallslot': return museumWall(it);
      case 'mailbox': return mailbox();
    }
  }
  return {during, theme, present, home, greet, talk, smallTalk, interact, extraPoints, decorate, syncWorld, syncGathered, onChapter, resumeCards, showCards, hasCards: () => cards.length > 0, dueHere, visit, nextStep, closeShow, gaze, newsDue, news, newsHour};
}
