// 釣り。影が寄り、つんつんと予兆があり、ぐいっと沈んだらA。合図は、形・文字・音・振動で同時に出す。
import {h, cls, fill, button} from '../dom.js';
import {createFishing, createSubmitter, itemOf, failText} from './logic.js';
import {itemIcon, rumble, say} from './common.js';

const TEXT = {
  ready: ['水のなかに、影がひとつ', 'うきを投げてみましょう'], cast: ['それっ', ''], wait: ['そのまま、待って…', '「つん」は、まだ。大きく沈んだら引きます'],
  nibble: ['つん、つん', 'まだ、まだ'], bite: ['いま！ 引いて！', 'うきが沈みました'],
};
const MISS = {early: ['ちょっと、早かったね', '影は、まだ近くにいます。大きく沈むまで待ってみましょう'], late: ['するり。エサだけ、なくなっていた', '魚もおなかがすいていたみたい。もう一度、投げてみましょう']};

export function openFishing(ctx, {spotId, onCue} = {}) {
  const {shell, data, getState, act, sfx, guide, badge, still, settings} = ctx, submit = createSubmitter(act);
  return new Promise(resolve => {
    let assist = !!settings().fishingAssist, game, raf = 0, prev = 0, hit = false, any = false, misses = 0, stage = 'ready', nib = -9, bite = -9, splash = -9, clock = 0, landing = false, closed = false;
    const cv = h('canvas.mk-sea', {'aria-hidden': 'true'}), g = cv.getContext('2d'), big = h('p.mk-fish-big'), sub = h('p.mk-fish-sub'), live = h('p.sr', {'aria-live': 'assertive'}), msg = h('div'), picture = h('div.mk-fish-pic', {hidden: true});
    const pull = button('投げる', () => press(), {kind: 'primary', key: badge('interact')}), again = button('もう一度', () => again_(), {kind: 'primary'}), done = button('おわる', () => layer.close());
    const assistB = h('button.switch.mk-assist', {role: 'switch', onclick: () => setAssist(!assist)}, h('span', {}, h('b', {text: 'ゆっくり釣り'}), h('small', {text: '早く引いても逃げません。待つ時間も長めです'})), h('span.switch-state', {}, badge('compare'), h('i'), h('em')));
    const acts = h('div.mk-fish-acts', {}, pull, again, done), card = h('div.mk-fish-card', {}, picture, h('div.mk-fish-say', {}, big, sub, msg), acts);
    const cue = type => { const [s, ms] = {cast: [.12, 60], nibble: [.2, 60], bite: [.85, 320], hit: [.5, 160], miss: [.1, 80]}[type] ?? []; if (s) rumble(ctx, s, ms); try { onCue?.({type, spotId, strong: s, ms}); } catch (e) { console.warn(e); } };
    const talk = ([a, b]) => { big.textContent = a; sub.textContent = b; live.textContent = `${a}。${b}`; };
    function setAssist(v) { assist = v; const r = act({type: 'settings.set', patch: {fishingAssist: v}}); if (r?.ok) ctx.sync?.(); sfx('ui.tap'); drawAssist(); if (stage === 'ready') game = createFishing(Math.random, assist); }
    function drawAssist() { assistB.setAttribute('aria-checked', String(assist)); assistB.querySelector('em').textContent = assist ? 'オン' : 'オフ'; }
    function set(s) {
      stage = s; const playing = !['ready', 'done'].includes(s); cls(card, 'mk-bite', s === 'bite'); el.dataset.stage = s; pull.hidden = s === 'done'; again.hidden = s !== 'done'; done.hidden = s !== 'done' && s !== 'ready'; assistB.hidden = playing;
      pull.firstChild.textContent = s === 'ready' ? '投げる' : '引く'; if (TEXT[s]) talk(TEXT[s]);
    }
    function again_() { if (landing) return; game = createFishing(Math.random, assist); picture.hidden = true; fill(picture); fill(msg); again.firstChild.textContent = 'もう一度'; nib = bite = splash = -9; set('ready'); shell.focus(pull); press(); }
    function press() {
      const r = game.press(); if (!r) return;
      if (r === 'cast') { sfx('brush'); cue('cast'); set('cast'); }
      if (r === 'early-ok') talk(['まだ、まだ', '大きく沈むまで、ゆっくり待ちましょう']);
      if (r === 'hit') end(true); if (r === 'miss') end(false);
    }
    async function end(ok) {
      hit = ok; splash = clock; cue(ok ? 'hit' : 'miss'); sfx(ok ? 'bell' : 'step.sand'); set('done'); if (ok) { talk(['かかった！', '']); } else { misses++; talk(MISS[game.why] ?? MISS.late); if (misses > 1 && !assist) sub.textContent = '「ゆっくり釣り」にすると、もっと長く待てます'; }
      await land(ok);
    }
    // 結果を島の記録へ。書けなかった時は、釣れたことを忘れずにもう一度ためせる
    async function land(ok) {
      landing = true; again.hidden = done.hidden = true; const before = {...getState()?.items}, r = await submit({type: 'fish.land', spotId, hit: ok}); landing = false; if (closed) return; again.hidden = done.hidden = false;
      if (!r?.ok) { say(msg, `${failText(r?.error)}${ok ? '　魚は、まだ手の中です。' : ''}`, true); if (ok) { again.hidden = true; const retry = button('もう一度しまう', async () => { retry.remove(); fill(msg); await new Promise(f => setTimeout(f, 240)); land(true); }, {kind: 'primary'}); acts.prepend(retry); shell.focus(retry); } else shell.focus(again); return; }
      if (ok) { any = true; const now = getState()?.items ?? {}, id = Object.keys(now).find(k => (now[k] ?? 0) > (before[k] ?? 0)) ?? r.events?.find(e => e.itemId)?.itemId, item = id && itemOf(data, id);
        if (item) { fill(picture, itemIcon(item)); picture.hidden = false; talk([`${item.name}が釣れた！`, item.text ?? '']); } else talk(['釣れた！', 'かばんにしまいました']); sfx('stamp'); }
      shell.focus(again);
    }

    // ---- 水面。切り紙を重ねたような海 ----
    function paint(now) {
      raf = requestAnimationFrame(paint); const dt = Math.min(60, now - (prev || now)); prev = now; clock += dt / 1000; const calm = still();
      for (const e of game.update(dt)) {
        if (e === 'splash') { splash = clock; sfx('step.sand'); set('wait'); } if (e === 'nibble') { nib = clock; sfx('ui.tap'); cue('nibble'); talk(TEXT.nibble); }
        if (e === 'bite') { bite = clock; sfx('bell'); cue('bite'); set('bite'); } if (e === 'miss') end(false);
      }
      if (stage === 'wait' && nib > 0 && clock - nib > .55 && big.textContent === TEXT.nibble[0]) talk(TEXT.wait);
      const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); const u = Math.min(W / 1440, H / 810), t = calm ? 0 : clock, hor = H * .27;
      let q = g.createLinearGradient(0, 0, 0, hor); q.addColorStop(0, '#f6dfbd'); q.addColorStop(1, '#fdf3dc'); g.fillStyle = q; g.fillRect(0, 0, W, hor + 4);
      g.fillStyle = '#e9b79a'; g.beginPath(); g.arc(W * .78, hor - 34 * u, 46 * u, 0, 7); g.fill();
      for (const [c, y, a, f, o] of [['#b9cdb3', 26, 44, .0042, 1], ['#8fb39a', 8, 34, .0065, 3]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, hor + 4); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, hor - Math.max(0, y * u + a * u * Math.sin(x / u * f + o))); g.lineTo(W, hor + 4); g.fill(); }
      const tones = ['#9ecfc9', '#83bfc0', '#6aadb4', '#559ba6', '#458a98', '#397a8a'];
      tones.forEach((c, i) => { const y0 = hor + (H - hor) * [0, .1, .23, .39, .58, .8][i], amp = (4 + i * 2.6) * u, len = (90 + i * 46) * u; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 14; x += 14) g.lineTo(x, y0 + Math.sin(x / len + t * (.5 + i * .07) * (i % 2 ? 1 : -1) + i * 2) * amp); g.lineTo(W, H); g.fill(); g.strokeStyle = 'rgba(255,253,240,.45)'; g.lineWidth = 2 * u; g.setLineDash([26 * u, 18 * u]); g.beginPath(); for (let x = 0; x <= W + 14; x += 14) { const y = y0 + 9 * u + Math.sin(x / len + t * (.5 + i * .07) * (i % 2 ? 1 : -1) + i * 2) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]); });
      const bx = W * .47, by = H * .5, since = clock - nib, tug = since < .5 && stage !== 'bite' ? Math.sin(since / .5 * Math.PI) : 0, sunk = stage === 'bite' ? 1 : 0;
      // 影。待つあいだ、うきへ近づく
      const out = stage === 'ready' ? 1 : game.phase === 'wait' ? Math.max(.12, 1 - game.t / game.plan.bite) : stage === 'cast' ? 1 : hit ? 0 : stage === 'done' ? 1.15 : .02, sw = calm ? 0 : Math.sin(clock * 2.2) * 9;
      const fx = bx - 26 * u - out * 330 * u + sw * u * out, fy = by + 62 * u + out * 46 * u, wag = calm ? 0 : Math.sin(clock * (stage === 'bite' ? 22 : 6)) * .22;
      if (!(stage === 'done' && hit)) { g.save(); g.translate(fx, fy); g.fillStyle = 'rgba(18,52,66,.6)'; g.beginPath(); g.ellipse(0, 0, 74 * u, 23 * u, 0, 0, 7); g.fill(); g.translate(-64 * u, 0); g.rotate(wag); g.beginPath(); g.moveTo(8 * u, 0); g.lineTo(-40 * u, -24 * u); g.quadraticCurveTo(-26 * u, 0, -40 * u, 24 * u); g.fill(); g.restore(); }
      const flying = stage === 'cast' ? Math.min(1, game.t / game.plan.cast) : 1, tipX = W * .73, tipY = H * .2 + (stage === 'bite' ? 46 * u : 0) + tug * 10 * u;
      const px = tipX + (bx - tipX) * flying, py = stage === 'cast' ? tipY + 60 * u + (by - tipY - 60 * u) * flying - Math.sin(flying * Math.PI) * 120 * u : by + tug * 11 * u + sunk * 30 * u + (calm ? 0 : Math.sin(clock * 1.9) * 3 * u), shown = stage !== 'ready' && stage !== 'done';
      // 竿と糸
      g.lineCap = 'round'; g.strokeStyle = '#5c3a22'; g.lineWidth = 13 * u; g.beginPath(); g.moveTo(W * .93, H * 1.02); g.quadraticCurveTo(W * .86, H * .5, tipX, tipY); g.stroke(); g.strokeStyle = '#c4935a'; g.lineWidth = 7 * u; g.stroke();
      g.strokeStyle = '#fffdf4'; g.lineWidth = 2.4 * u; g.beginPath(); g.moveTo(tipX, tipY); shown ? g.quadraticCurveTo((tipX + px) / 2, Math.max(tipY, py) + (sunk ? -30 : 26) * u, px, py - 30 * u) : g.lineTo(tipX + 8 * u, tipY + 90 * u); g.stroke();
      const ring = (age, max, n, w) => { if (age < 0 || age > 1.3) return; for (let k = 0; k < n; k++) { const r = calm ? max * (.5 + k * .25) : (age * 1.1 + k * .18) * max; g.globalAlpha = calm ? .8 : Math.max(0, .95 - age * .75 - k * .12); g.strokeStyle = '#fffdf4'; g.lineWidth = w * u; g.beginPath(); g.ellipse(bx, by + 4 * u, r * u, r * .36 * u, 0, 0, 7); g.stroke(); } g.globalAlpha = 1; };
      ring(clock - splash, 130, 3, 4); if (stage === 'wait') ring(since * 1.4, 62, 1, 4); if (stage === 'bite') ring(calm ? .3 : (clock - bite) % .8, 190, 4, 7);
      if (shown) { g.save(); g.translate(px, py); if (stage !== 'cast') { g.beginPath(); g.rect(-60 * u, -120 * u, 120 * u, 120 * u + (by - py) + 6 * u); g.clip(); } g.rotate(calm ? 0 : Math.sin(clock * 1.6) * .06 + tug * .25); g.fillStyle = '#fffaf0'; g.strokeStyle = '#3a2820'; g.lineWidth = 3 * u; g.beginPath(); g.ellipse(0, -8 * u, 18 * u, 23 * u, 0, 0, 7); g.fill(); g.fillStyle = '#c14b3c'; g.beginPath(); g.ellipse(0, -8 * u, 18 * u, 23 * u, 0, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(0, -8 * u, 18 * u, 23 * u, 0, 0, 7); g.moveTo(-18 * u, -8 * u); g.lineTo(18 * u, -8 * u); g.moveTo(0, -31 * u); g.lineTo(0, -48 * u); g.stroke(); g.restore(); }
      // 文字のしるし。色や動きが見えなくても分かる
      const word = stage === 'bite' ? '！' : stage === 'wait' && since < .6 ? 'つん' : ''; if (word) { const R = (stage === 'bite' ? 66 : 42) * u, X = bx - 120 * u, Y = by - 104 * u; g.fillStyle = stage === 'bite' ? '#5e1f35' : '#fbf2e1'; g.strokeStyle = stage === 'bite' ? '#fffdf4' : '#3a2820'; g.lineWidth = (stage === 'bite' ? 7 : 3) * u; g.beginPath(); g.moveTo(X + R * .5, Y + R * .7); g.lineTo(X + R * 1.25, Y + R * 1.2); g.lineTo(X + R * .85, Y + R * .3); g.fill(); g.stroke(); g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); g.stroke(); g.fillStyle = stage === 'bite' ? '#fff5e2' : '#3a2820'; g.font = `600 ${(stage === 'bite' ? 86 : 30) * u}px "Hiragino Maru Gothic ProN",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, X, Y + 4 * u); }
    }
    const el = h('div.screen.mk-fishing', {}, cv, h('header.mk-fish-top', {}, assistB), card, live, guide([[['interact'], '投げる・引く'], [['compare'], 'ゆっくり釣り'], [['back'], 'おわる']]));
    cv.addEventListener('pointerdown', () => { if (stage !== 'done') press(); });
    const layer = shell.open(el, {label: '釣り', back: () => { if (!landing) layer.close(); }, initial: () => stage === 'done' ? again : pull,
      onAction(a, c) {
        const playing = stage !== 'ready' && stage !== 'done';
        if (a === 'interact' && (playing || c.active === pull)) { if (!c.repeat) press(); return true; }
        if (a === 'compare') { if (!c.repeat && !playing) setAssist(!assist); return true; }
        return playing ? a !== 'back' : !['up', 'down', 'left', 'right', 'interact', 'back'].includes(a);
      }, onClose() { closed = true; cancelAnimationFrame(raf); sfx('ui.page'); resolve({hit: any}); }});
    game = createFishing(Math.random, assist); drawAssist(); set('ready'); raf = requestAnimationFrame(paint); shell.focus(pull);
  });
}
