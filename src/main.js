// 統合担当: 各モジュールをつなぎ、入力・カメラ・通しプレイの流れだけを持つ。規則は core に置く。
import * as THREE from 'three';
import * as core from './core/index.js';
import {createWorld, recommendRenderer} from './world/index.js';
import {createCharacter} from './cast/index.js';
import {createAudio} from './audio/index.js';
import {createUI} from './ui/index.js';
import {createInput} from './input.js';
import {createPlay, PEOPLE, musicFor} from './play.js';

const boot = document.getElementById('boot'), fade = document.getElementById('fade');
const params = new URLSearchParams(location.search), dev = params.has('dev');
const wait = ms => new Promise(r => setTimeout(r, ms));
const json = async p => { const r = await fetch(p); if (!r.ok) throw new Error(`${p} を読めません (${r.status})`); return r.json(); };

async function start() {
  const [art, vari, cueFile, island, voices, story, items, talk, tastes, reactions, soundtrack, signs, news] = await Promise.all(['artworks', 'variants', 'cues', 'island', 'voices', 'story', 'items', 'talk', 'tastes', 'reactions', 'soundtrack', 'signs', 'news'].map(n => json(`./data/${n}.json`)));
  const data = {artworks: art.artworks, variants: vari.variants, voices, story, items, talk, tastes, reactions, soundtrack, signs, news, island};

  // --- 時計（devのときだけずらせる） ---
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let clockOffset = dev && params.get('at') ? Date.parse(params.get('at')) - Date.now() : 0;
  const getClock = () => core.makeClock(Date.now() + clockOffset, timeZone);

  // --- 保存 ---
  const store = core.createSaveStore(localStorage);
  let state = null, storageOk = true, stale = false;
  // 保存できたものだけを成功とする。位置と時計だけは、保存できなくても遊び続けられる
  // 最後に始めた窓が持ち主。時計だけでも毎秒保存するので、持ち主を決めないと窓どうしが締め出しあう
  const OWNER = 'atelier.owner', me = crypto.randomUUID();
  const claim = () => { try { localStorage.setItem(OWNER, me); } catch { /* 保存できない時は persist が知らせる */ } };
  const lost = () => { const o = localStorage.getItem(OWNER); return !!o && o !== me; };
  const persist = next => {
    if (lost()) { handOver(); return false; }
    let r; try { r = store.save(next); } catch (e) { r = {ok: false, error: {code: 'WRITE_FAILED', message: e.message}}; }
    if (r.ok) { storageOk = true; return true; }
    if (r.error.code === 'STALE') handOver(); else if (storageOk) ui.toast('保存できませんでした。空き容量を確かめてください');
    storageOk = false; return false;
  };
  async function handOver() {
    if (stale) return; stale = true;
    await ui.dialogue({speaker: null, name: '島の記録', lines: ['別の窓で、島の続きが進んでいます。この窓は、いちばん新しい記録から開きなおします。'], choices: [{id: 'reload', label: '開きなおす'}]});
    location.reload();
  }
  function act(action) {
    if (!state || stale) return {ok: false, events: [], error: {code: 'NO_GAME', message: 'いまは操作できません'}};
    const a = !['player.move', 'tick'].includes(action.type) && !action.txId ? {...action, txId: crypto.randomUUID()} : action;
    const r = core.dispatch(state, a, {clock: getClock(), data});
    if (r.ok) {
      if (r.state !== state && !persist(r.state) && !(['player.move', 'tick', 'painting.leave'].includes(a.type) || a.type === 'travel.go' && a.to === 'home')) return {ok: false, events: [], error: {code: 'SAVE_FAILED', message: '保存できなかったので、まだ決まっていません。もう一度ためしてください。'}};
      if (stale) return {ok: false, events: [], error: {code: 'STALE', message: '別の窓で続きが進んでいます'}};
      state = r.state; react(a, r.events ?? []);
    }
    return {ok: r.ok, events: r.events ?? [], error: r.error};
  }

  // --- 描画 ---
  const canvas = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  recommendRenderer(renderer);
  let ratio = Math.min(devicePixelRatio, 2);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 260);
  const resize = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const audio = createAudio({cues: cueFile.cues});
  const sfx = n => { if (state?.settings.effects !== false) audio.sfx(n); };
  const ui = createUI({root: document.getElementById('ui'), getState: () => state, act, sfx, getClock,
    data: {...data, cues: cueFile.cues, storyView: () => state ? core.storyView(state, data) : null, shopView: id => state ? core.shopView(state, data, id) : [], giftLikes: id => core.giftLikes(data, id), reputation: () => state ? core.reputation(state, data) : null, publicOffers: () => state ? core.publicOffers(state, data) : [], hints: id => state ? core.hintsFor(state, data, id) : []}});
  const world = createWorld({renderer, scene, camera, island, seed: 1});
  const spots = world.spots, painting = {area: 'outdoor', x: 53.2, z: 80.4, heading: -0.9};   // リュミがふだん海を描く場所

  // --- キャスト ---
  const actors = {};
  for (const id of ['player', ...PEOPLE]) {
    const c = createCharacter(id, {}); scene.add(c.group);
    actors[id] = {id, c, area: 'outdoor', x: 0, z: 0, heading: 0, path: null, speed: 0};
  }
  const place = (a, s) => { a.area = s.area; a.x = s.x; a.z = s.z; a.heading = s.heading ?? a.heading; a.path = null; };
  const P = actors.player;
  place(P, spots.spawn); place(actors.sepio, spots.sepio); place(actors.perne, spots.perne); place(actors.ryumi, painting);
  for (const id of PEOPLE.slice(3)) actors[id].area = 'away';
  actors.sepio.c.setMotion('work'); actors.perne.c.setMotion('idle'); actors.ryumi.c.setMotion('work');
  P.c.onFootstep(() => { if (state?.settings.footsteps !== false) audio.step(world.surfaceAt(P.area, P.x, P.z)); });

  // --- 天候: 日付とseedで固定。初日は晴れ ---
  function weatherFor(clock) {
    if (dev && params.get('weather')) return params.get('weather');
    if (!state || !Object.keys(state.processedDays).length && !state.exhibitions.length) return 'clear';
    let h = 2166136261; for (const ch of clock.dayKey + ':' + Math.floor(clock.hour / 6) + ':' + state.seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const n = (h >>> 0) % 100; return n < 24 ? ([12, 1, 2].includes(clock.month) ? 'snow' : 'rain') : 'clear';
  }

  // --- 展示 ---
  const resolveAsset = instanceId => {
    const inst = state.instances.find(i => i.id === instanceId), v = data.variants.find(v => v.id === inst.variantId), a = data.artworks.find(a => a.id === inst.artId);
    return {url: './' + v.asset.replace(/^\.?\//, ''), widthCm: a.dimensions.w, heightCm: a.dimensions.h, title: a.titles.ja, artist: a.artist.ja};
  };
  const openExhibit = (room = 'gallery') => state?.exhibitions.findLast(e => e.state === 'open' && (e.room ?? 'gallery') === room) ?? null;
  const showExhibit = ex => { if (ex) return world.setExhibit(ex, resolveAsset); for (const room of ['gallery', 'museum']) world.setExhibit(openExhibit(room), resolveAsset, room); };

  // --- 場面転換と設定 ---
  let area = 'outdoor', busy = false, started = false;
  const reduced = () => !!state?.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function setArea(a) { area = a; world.setArea(a); snapCamera = true; refreshAmbience(); }
  async function travel(spot, sound = 'frame.latch') {
    fade.classList.add('on'); sfx(sound); await wait(reduced() ? 60 : 300);
    place(P, spot); setArea(spot.area); saveMove(); await wait(120); fade.classList.remove('on');
  }
  let ambienceKey = '';
  function refreshAmbience() {
    const c = getClock(), weather = weatherFor(c), ex = openExhibit(area === 'museum' ? 'museum' : 'gallery');
    world.setTime({hour: c.hour, minute: c.minute}); world.setWeather(weather);
    if (state) ui.hud({wallet: state.wallet, clock: c, weather, area});
    const ctx = {hour: c.hour, weather, viewing: !!viewing, special: null, live: liveCue, holiday: null, ...musicFor(area, ['gallery', 'museum'].includes(area) ? ex?.music : null, soundtrack, c, weather, !!viewing), ...(started ? {} : {special: 'opening'})};
    const key = JSON.stringify(ctx); if (key !== ambienceKey) { ambienceKey = key; audio.setContext(ctx); }
  }
  let viewing = false, liveCue = null, shownDay = null;
  const applySettings = () => { const s = state?.settings ?? {}; if (s.volumes) audio.setVolumes(s.volumes); input.setKeys(s.keys); };
  function react(action, events) {
    if (action.type === 'settings.set') applySettings();
    if (action.type === 'offer.buy') sfx('coin');
    for (const e of events) if (e.type === 'mail.arrived' || e.type === 'postcard.arrived') ui.toast('郵便受けに、絵葉書が届いています');
      else if (e.type === 'chapter.done') play.onChapter(e);
    if (/^exhibit\.(open|close)$/.test(action.type)) showExhibit();
    if (shownDay !== state.clock.lastDayKey) { shownDay = state.clock.lastDayKey; play.syncGathered(); }
    if (action.type.startsWith('furniture.')) world.setFurniture(state.furniture);
    if (/^(project|decor|instance|festival|exhibit\.close)/.test(action.type) || events.some(e => e.type === 'chapter.done')) play.syncWorld();
    if (action.type !== 'player.move' && action.type !== 'tick') refreshAmbience();
  }

  // --- 会話 ---
  const NAMES = Object.fromEntries(PEOPLE.map(id => [id, talk.residents[id].name]));
  async function say(who, lines, choices, mood = 'happy') {
    const a = actors[who], prev = a.motion ?? 'idle';
    a.c.setMotion('talk'); a.c.setMood(mood); a.heading = Math.atan2(P.x - a.x, P.z - a.z); audio.duck(true);
    try { return await ui.dialogue({speaker: who, name: NAMES[who], lines, choices}); }
    finally { audio.duck(false); a.c.setMotion(prev); a.c.setMood('neutral'); }
  }
  const must = r => { if (!r.ok) ui.toast(r.error?.message ?? 'いまはできません'); return r.ok; };
  const bag = () => state.instances.filter(i => i.owner === 'player' && i.location === 'bag');

  async function talkSepio() {
    if (await play.greet('sepio')) return;
    const pub = core.publicOffers(state, data), sale = pub.filter(o => o.status === 'forSale'), first = !Object.keys(state.guesses).length;
    const unseen = bag().some(i => i.owner === 'player' && !state.appraisals[i.id]), days = (Date.parse(getClock().dayKey) - Date.parse(state.shipment.day)) / 864e5;
    if (!sale.length || days >= 3) {
      const c = await play.smallTalk('sepio', [{id: 'ship', label: 'つぎの船荷をひらいてもらう'}, ...(sale.length ? [{id: 'look', label: 'いまの額を見る'}] : [])]);
      if (c === 'ship') { if (!must(act({type: 'shipment.next'}))) return; sfx('frame.open'); await say('sepio', ['おや、よい風です。新しい額が三つ、届きました。', ...(unseen ? ['先の包みも、館長にお見せするのをお忘れなく。'] : [])]); }
      else if (c !== 'look') return;
      await play.during('piece.special-04', () => view(() => ui.openAppraisal())); return;
    }
    const c = await say('sepio', first
      ? ['おや、お目が高い。船旅の額が三つ、いま開いたところです。', 'ほんものも、模写もまじっています。買う前に、じっと見くらべてくださいな。']
      : ['額はまだありますよ。いそがず、どうぞじっくり。'], [{id: 'look', label: '額を見る'}, ...(first ? [] : [{id: 'chat', label: 'おしゃべりをする'}]), {id: 'later', label: '今日は見送る'}]);
    if (c === 'chat') return play.smallTalk('sepio');
    if (c !== 'look') return;
    sfx('frame.open'); await play.during('piece.special-04', () => view(() => ui.openAppraisal()));
    const n = bag().filter(i => !state.appraisals[i.id]).length;
    if (n) await say('sepio', ['よい旅を、小さな額。', '館長は展示室の近くにいますよ。包みをひらくのは、館長の前でどうぞ。']);
  }
  async function view(fn) { viewing = true; refreshAmbience(); try { return await fn(); } finally { viewing = false; refreshAmbience(); } }

  async function talkPerne() {
    if (await play.greet('perne')) return;
    const fresh = bag().filter(i => i.owner === 'player' && !state.appraisals[i.id]);
    for (const inst of fresh) {
      await say('perne', ['ほうほう、これはよい包みだねぇ。', 'では、じっくりねぇ。きみの見立ても、いっしょに見せておくれ。'], null, 'think');
      const r = act({type: 'appraise', instanceId: inst.id}); if (!must(r)) return;
      sfx('stamp'); input.rumble(); const v = state.appraisals[inst.id]; actors.perne.c.setMood(v.truth === 'altered' && !v.correct ? 'think' : 'joy');
      if (await afterVerdict(await view(() => ui.showVerdict(inst.id)), inst.id)) return;
    }
    const ready = bag().filter(i => i.owner === 'player' && state.appraisals[i.id]), ex = openExhibit();
    if (ex) {
      if (core.visitDue(state, getClock(), data)?.first) return say('perne', ['リュミが、こちらへ向かっているよ。展示室で、いっしょに待っていてあげておくれ。']);
      const c = await say('perne', [ex.visits.length ? 'リュミの感想、もう読んだかい。よい一枚展だねぇ。' : '開いたばかりの展示室は、すこし静かで、よい匂いがするねぇ。'],
        [{id: 'keep', label: 'このまま続ける'}, {id: 'close', label: '会期を閉じる'}, {id: 'chat', label: 'おしゃべりをする'}]);
      if (c === 'chat') return play.smallTalk('perne');
      if (c === 'close') { const r = act({type: 'exhibit.close', id: ex.id}); if (must(r)) await say('perne', ['おつかれさま。精算は手帳に書いておいたよ。絵も、きみのかばんへ戻したからねぇ。']); }
      return;
    }
    if (!ready.length) return say('perne', ['やあ、よく来たねぇ。わたしは館長のペルネ。', '港でセピオが額をひらいているよ。気になる一枚を、じっと見ておいで。', '偽物を本物と思って買うと、島の評判が下がってしまうからねぇ。図録と、よーく見くらべておくれ。']);
    const c = await say('perne', ['どの一枚を飾ろうかねぇ。'], [...(ready.length <= 3 ? ready.map(i => ({id: i.id, label: `『${data.artworks.find(a => a.id === i.artId).titles.ja}』`})) : [{id: 'pick', label: '絵をえらぶ'}]), {id: 'chat', label: 'おしゃべりをする'}, {id: 'no', label: 'またあとで'}]);
    if (c === 'chat') return play.smallTalk('perne');
    const picked = c === 'pick' ? (await ui.openExhibitPicker({room: 'gallery', max: 1}))?.[0] : c, inst = ready.find(i => i.id === picked); if (!inst) return;
    await afterVerdict(await view(() => ui.showVerdict(inst.id)), inst.id);
  }
  async function afterVerdict(result, instanceId) {
    const choice = typeof result === 'string' ? result : result?.choice;
    if (choice !== 'exhibit' && choice !== 'study') return false;
    if (area !== 'gallery') await travel(spots.galleryInside);
    await plan(instanceId); return true;
  }

  async function plan(instanceId) {
    let ex = state.exhibitions.find(e => ['draft', 'preview'].includes(e.state) && (e.room ?? 'gallery') === 'gallery' && e.placements.some(p => p.instanceId === instanceId));
    if (!ex) { if (!must(act({type: 'exhibit.create', instanceId}))) return; ex = state.exhibitions.at(-1); }
    return runPlanner(ex);
  }
  async function runPlanner(ex) {
    const room = ex.room ?? 'gallery';
    planning = true; showExhibit(ex);
    let r; try { r = await ui.openExhibitPlanner(ex.id, {onPreview: e => showExhibit(e)}); } finally { planning = false; showExhibit(); }
    if (r === 'open' && openExhibit(room)) { sfx('frame.latch'); await wait(700); sfx('bell'); const due = play.dueHere(); if (due) await play.visit(due); else ui.caption('静かな開幕です。お客さまは、またべつの日に来るかもしれません'); }
  }
  let planning = false;

  const walk = (a, pts) => new Promise(done => { a.path = {pts: pts.map(p => ({x: p.x, z: p.z})), done}; a.speed = 1.7; a.c.setMotion('walk'); });

  let seated = null;
  const readMail = async m => { sfx('paper'); await ui.openMail(m.id); if (!m.read) act({type: 'mail.read', id: m.id}); };
  // --- 近くで見る・景色を見る: カメラだけを動かし、どのボタンでも戻る ---
  let scenicCam = null, endLook = null;
  const hold = cam => new Promise(done => { scenicCam = cam; endLook = () => { endLook = null; scenicCam = null; done(); }; });
  const scenic = v => hold({pos: new THREE.Vector3(...v.position), look: new THREE.Vector3(...v.target), fov: v.fov});
  const approach = r => { scenicCam = null; if (!r) return; const d = Math.max(r.h * 1.3, r.w * 1.3 / camera.aspect) / (2 * Math.tan(16 * Math.PI / 180)); scenicCam = {pos: new THREE.Vector3(r.x, r.y, (r.z ?? .1) + d), look: new THREE.Vector3(r.x, r.y, 0), fov: 32}; };
  const play = createPlay({core, data, ui, world, act, sfx, getClock, actors, say, must, travel, view, wait, walk, place, P, painting, approach, reduced, scenic, readMail, saveMove: () => saveMove(), runPlanner, state: () => state, area: () => area,
    weather: () => weatherFor(getClock()), skies: () => [0, 1, 2, 3].map(i => weatherFor({...getClock(), hour: i * 6})), rumble: () => input.rumble(), live: id => { liveCue = id; refreshAmbience(); }, flash: () => { P.c.setMood('surprise'); setTimeout(() => P.c.setMood('neutral'), 2500); }});
  async function interact(it) {
    if (it.actor) return ({sepio: talkSepio, perne: talkPerne}[it.actor] ?? (() => play.talk(it.actor)))();
    if (area !== 'gallery' && !['sepio', 'perne', 'door', 'bench'].includes(it.kind)) return play.interact(it);
    switch (it.kind) {
      case 'sepio': return talkSepio();
      case 'perne': return talkPerne();
      case 'door': return travel(spots.galleryInside);
      case 'exit': return travel(spots.galleryDoor);
      case 'bench': seated = it; P.c.setSeatHeight(it.seat ?? 0.46); P.x = it.x; P.z = it.z; P.heading = it.heading ?? (area === 'outdoor' ? 0 : Math.PI); P.c.setMotion('sit'); return;
      case 'artwallslot': {
        const ex = openExhibit(); if (ex) { await play.gaze(ex, it.instanceId); return; }
        const ready = bag().filter(i => i.owner === 'player' && state.appraisals[i.id]);
        if (!ready.length) return ui.toast('ここに、最初の一枚が飾られるのを待っています');
        return ready.length === 1 ? plan(ready[0].id) : talkPerneFor(ready);
      }
    }
  }
  async function talkPerneFor(ready) {
    if (ready.length > 3) { const id = (await ui.openExhibitPicker({room: 'gallery', max: 1}))?.[0]; return id && plan(id); }
    const c = await ui.dialogue({speaker: null, name: '展示の壁', lines: ['どの一枚を飾りますか。'], choices: [...ready.slice(0, 3).map(i => ({id: i.id, label: data.artworks.find(a => a.id === i.artId).titles.ja})), {id: 'no', label: 'やめる'}]});
    if (ready.some(i => i.id === c)) return plan(c);
  }
  function nearest() {
    let best = null, bd = 1e9;
    const list = [...world.interactables(area).filter(i => !['sepio', 'perne'].includes(i.kind)),
      ...play.extraPoints(), ...PEOPLE.filter(k => actors[k].area === area && !actors[k].path).map(k => ({id: k, actor: k, x: actors[k].x, z: actors[k].z, r: 2.1, label: `${NAMES[k]}と話す`}))];
    for (const i of list) { const d = Math.hypot(i.x - P.x, i.z - P.z); const near = d + (i.first ? -9 : i.kind === 'sign' ? 0.9 : 0); if (d < (i.r ?? 1.6) && near < bd) { bd = near; best = i; } }   // 立て札は、そばの人や物に先をゆずる
    return best;
  }

  // --- 入力 ---
  const free = () => started && !busy && !ui.isModal();
  const run = async fn => { if (busy) return; busy = true; try { await fn(); } catch (e) { console.error(e); ui.toast('うまくいきませんでした。もう一度ためしてください'); } finally { busy = false; } };
  const input = createInput({onAction(name, ev) {
    audio.resume();
    if (ui.isModal() || !started) return ui.handleInput(name, ev);
    if (endLook) { if (['interact', 'back'].includes(name)) endLook(); return; }
    if (busy) return;
    if (name === 'interact') { if (seated) return stand(); const it = nearest(); if (it) run(() => interact(it)); }
    else if (name === 'notebook') { sfx('ui.page'); ui.openNotebook(); }
    else if (name === 'compare') run(() => play.decorate());
    else if (name === 'menu') ui.openSettings();
    else if (name === 'back') { if (seated) stand(); else ui.openSettings(); }
  }, passKeys: () => ui.isModal() || !started, onDevice: d => { ui.setInputDevice(d); shown = undefined; },
    onPad: on => ui.toast(on ? 'コントローラーがつながりました' : 'コントローラーの接続が切れました')});
  const stand = () => { P.c.setSeatHeight(null); P.c.setMotion('idle'); P.z += 0.9; const q = world.collide(area, P.x, P.z, 0.32); P.x = q.x; P.z = q.z; seated = null; };
  addEventListener('pointerdown', () => audio.resume());

  // --- 毎フレーム ---
  let last = performance.now(), snapCamera = true, moved = 0, slowTimer = 0, shown;
  const focus = new THREE.Vector3(), camPos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  const away = a => a === 'painting' || a === 'abroad';
  const saveMove = () => { if (state && (P.area === state.player.area || !away(P.area) && !away(state.player.area))) { act({type: 'player.move', area: P.area, x: P.x, z: P.z, heading: P.heading}); moved = 0; } };
  const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  function step(a, dt) {
    if (!a.path) return; const p = a.path.pts[0];
    if (!p) { const d = a.path.done; a.path = null; a.c.setSpeed(0); a.c.setMotion('idle'); d(); return; }
    const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), s = a.speed * dt;
    if (d <= s) { a.x = p.x; a.z = p.z; a.path.pts.shift(); } else { a.x += dx / d * s; a.z += dz / d * s; a.heading = turn(a.heading, Math.atan2(dx, dz), 1 - Math.exp(-10 * dt)); }
    a.c.setSpeed(a.speed);
  }
  const samples = [], roomCam = {position: new THREE.Vector3(), look: new THREE.Vector3()}, vec = v => v.isVector3 ? [v.x, v.y, v.z] : v;
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - last; last = now; const dt = Math.min(raw / 1000, 0.05);
    if (dev) { samples.push(raw); if (samples.length > 600) samples.shift(); }
    input.poll(now); const ax = input.axes(); if (ax && (ui.isModal() || !started)) ui.handleAxis(ax, dt);
    if (free() && !seated) {
      const m = input.axis(), len = Math.min(1, Math.hypot(m.x, m.y));
      if (len > 0.12) {
        const speed = 3.6 * len, ang = Math.atan2(m.x, m.y), nx = P.x + Math.sin(ang) * speed * dt, nz = P.z + Math.cos(ang) * speed * dt;
        const q = world.collide(area, nx, nz, 0.32), real = Math.hypot(q.x - P.x, q.z - P.z) / Math.max(dt, 1e-4);
        P.x = q.x; P.z = q.z; P.heading = turn(P.heading, ang, 1 - Math.exp(-14 * dt)); P.c.setMotion('walk'); P.c.setSpeed(Math.min(real, speed)); P.walking = true; moved += real * dt;
      } else if (P.walking) { P.c.setMotion('idle'); P.c.setSpeed(0); P.walking = false; saveMove(); }
      if (moved > 6) saveMove();
    } else if (P.walking) { P.c.setMotion('idle'); P.c.setSpeed(0); P.walking = false; }
    for (const a of Object.values(actors)) {
      step(a, dt); const vis = a.area === area; a.c.group.visible = vis; if (!vis) continue;
      a.c.group.position.set(a.x, world.heightAt(a.area, a.x, a.z), a.z); a.c.group.rotation.y = a.heading;
      if (a !== P) a.c.lookAt(!a.path && Math.hypot(a.x - P.x, a.z - P.z) < 4 ? tmp.set(P.x, world.heightAt(P.area, P.x, P.z) + 1, P.z) : null);
      a.c.update(dt);
    }
    // カメラ: 斜め上から穏やかに追う。室内は展示壁を見せる
    const py = world.heightAt(area, P.x, P.z), k = snapCamera ? 1 : 1 - Math.exp(-(reduced() ? 9 : 4.5) * dt);
    if (area === 'gallery') { tmp.set(planning ? 5.9 : 5 + (P.x - 5) * 0.45, 1.45, planning ? 1.2 : P.z * 0.35 + 0.6); camPos.set(tmp.x, planning ? 2.3 : 4.3, planning ? 9.2 : tmp.z + 10.2); }
    else { tmp.set(P.x, py + 0.9, P.z - 0.6); camPos.set(P.x, py + 8.4, P.z + 12.6); }
    let fov = 32; const rc = area === 'gallery' || area === 'outdoor' ? null : world.areaCamera();
    if (rc) { const r = world.room(area), v = r.cameraAt?.({x: P.x, y: py, z: P.z}, roomCam); fov = rc.fov ?? 32; if (planning && area === 'museum') { camPos.set(14.4, 4.6, 26); tmp.set(14.4, 2.3, 0); } else if (v) { camPos.set(...vec(v.position)); tmp.set(...vec(v.look)); } else { camPos.set(P.x + rc.offset[0], py + rc.offset[1], P.z + rc.offset[2]); tmp.set(P.x + rc.look[0], py + rc.look[1], P.z + rc.look[2]); } }
    if (scenicCam) { camPos.copy(scenicCam.pos); tmp.copy(scenicCam.look); fov = scenicCam.fov; }
    if (Math.abs(camera.fov - fov) > .01) { camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix(); }
    P.c.group.visible = P.area === area && !scenicCam;
    look.lerp(tmp, k); camera.position.lerp(camPos, k); camera.lookAt(look); snapCamera = false;
    if (play.hasCards() && free() && !seated) run(play.showCards);
    focus.set(P.x, py + 0.7, P.z); world.update(dt, {focus, reducedMotion: reduced()});
    const it = free() && !seated ? nearest() : null, label = seated ? '立つ' : it?.label ?? null;
    if (label !== shown) { shown = label; ui.prompt(label); }
    if ((slowTimer += dt) > 1) { slowTimer = 0; if (started) act({type: 'tick'}); refreshAmbience(); }
    renderer.render(scene, camera);
  }

  // --- 開始 ---
  setArea('outdoor'); showExhibit(null);
  await renderer.compileAsync?.(scene, camera); boot.remove(); requestAnimationFrame(frame);
  // 別の窓が始まったら、操作を待たずにすぐ手を引く
  addEventListener('storage', e => { if (state && e.key === OWNER && lost()) handOver(); });
  addEventListener('pagehide', saveMove); document.addEventListener('visibilitychange', () => { if (document.hidden) saveMove(); });
  // 台帳にない作品を指す記録は、遊び始めると壊れるので、読めない記録として扱う
  const checked = r => r?.ok && r.state && !core.knownWorks(r.state, data) ? {ok: false, error: {code: 'INVALID_SAVE'}} : r;
  // 前の窓が書きかけの保存を終えるまで、少し待ってから読む
  const own = async () => { claim(); await wait(250); };
  const loaded = checked(store.load());
  let saved = loaded?.ok === false ? null : loaded?.state ?? null;
  if (loaded?.ok === false && loaded.error?.code !== 'EMPTY') {
    const c = await ui.dialogue({speaker: null, name: '島の記録', lines: ['いちばん新しい記録が読めませんでした。元の記録は、そのまま残してあります。'], choices: [{id: 'restore', label: 'ひとつ前の記録で続ける'}, {id: 'title', label: 'タイトルへ'}]});
    if (c === 'restore') { await own(); const again = checked(store.load()), b = again.ok ? again : checked(store.peekBackup()).ok ? store.restoreBackup() : null; if (b?.ok) saved = b.state; else ui.toast('前の記録も見つかりませんでした'); }
  }
  let t; for (;;) {
  t = await ui.titleScreen({hasSave: !!saved}); await own();
  // タイトルで待つあいだに別の窓が進んでいることがあるので、始める直前に読みなおす
  if (t.mode === 'continue' && saved) { const now = checked(store.load()); state = now.ok && now.state ? now.state : saved; break; }
  {
    // 前の記録は消さずに別名で残し、新しい記録を書けるようにする
    const fresh = store.startOver(Date.now()); if (!fresh.ok) { await ui.dialogue({speaker: null, name: '島の記録', lines: ['前の記録をしまう場所が足りないので、新しい島は始めていません。', '前の記録は、そのまま残っています。空き容量を確かめてください。']}); continue; }
    state = core.createGame({seed: dev && params.get('seed') ? +params.get('seed') : crypto.getRandomValues(new Uint32Array(1))[0], clock: getClock(), data}); act({type: 'profile.set', name: t.name, islandName: t.islandName}); break; }
  }
  started = true; applySettings();
  // 内覧の途中で終わっていた展示は、下書きへ戻して続きができるようにする
  for (const e of state.exhibitions.filter(e => e.state === 'preview')) act({type: 'exhibit.back', id: e.id});
  if (t.mode === 'continue') { place(P, {...state.player}); if (!await world.prepareArea(P.area)) place(P, spots.spawn); world.setUnlocks(state.unlocks); const q = world.collide(P.area, P.x, P.z, 0.32); P.x = q.x; P.z = q.z; }
  setArea(P.area); world.setFurniture(state.furniture); play.syncWorld(); showExhibit(); act({type: 'tick'}); refreshAmbience();
  play.resumeCards(); if (t.mode !== 'continue') act({type: 'settings.set', patch: core.newsHeard(getClock())});   // 引っ越しの日は、放送はなし。あくる日から
  if (t.mode !== 'continue') play.theme('piece.story-01'); if (t.mode !== 'continue') ui.caption('波の音。船着場で、だれかが額をひらいています');
  // 中断で来訪が済んでいない開催中の展示は、再開時に必ず続ける
  if (core.visitDue(state, getClock(), data)?.first) { place(P, spots.galleryInside); setArea('gallery'); run(() => play.visit(play.dueHere())); }
  setInterval(() => { if (!free() || stale || seated || play.hasCards()) return; if (play.newsDue()) return run(play.news); play.newsHour(); const due = play.dueHere(); if (due) run(() => play.visit(due)); }, 1500);

  if (dev) window.__atelier = {get state() { return state; }, act, world, actors, ui, audio, renderer, spots, input,
    advance(h) { clockOffset += h * 3600e3; act({type: 'tick'}); refreshAmbience(); return getClock(); },
    // 通しの確認用。いまの場所で調べられる点を、IDや種類で引く
    points: () => [...world.interactables(area), ...play.extraPoints(), ...PEOPLE.filter(k => actors[k].area === area).map(k => ({id: k, kind: 'actor', x: actors[k].x, z: actors[k].z + 1}))],
    find(id) { const i = this.points().filter(i => i.id === id).at(-1); return i ? {x: i.x, z: i.z} : null; }, kind(k) { return this.points().find(i => i.kind === k)?.id ?? null; }, wall() { return this.kind('artwallslot'); }, host() { return this.kind('host'); }, borrow() { return this.kind('borrow'); }, exit() { return this.kind('exit'); },
    near: () => nearest()?.id ?? null, next: () => play.nextStep(), busy: () => busy, area: () => area, day: () => getClock().dayKey, appraising: () => viewing,
    warp(x, z, a = area) { P.x = x; P.z = z; if (a !== area) { P.area = a; setArea(a); } snapCamera = true; }, go: () => { const it = nearest(); if (it) run(() => interact(it)); return it?.id; },
    perf() { const s = [...samples].sort((a, b) => a - b); return {n: s.length, median: s[s.length >> 1], p95: s[Math.floor(s.length * .95)], calls: renderer.info.render.calls, tris: renderer.info.render.triangles}; }};
}
start().catch(e => { console.error(e); boot.textContent = '島の準備ができませんでした。\n' + e.message; if (!boot.isConnected) document.body.append(boot); });
