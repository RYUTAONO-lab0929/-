// 録音の実測: 速さ・調の推定、音量、くり返し位置。node tools/music/measure.mjs <依頼BPM> <file>
// 速さと調は推定値。耳での確認の代わりにはならない。
import {execFileSync} from 'node:child_process';
const SR = 11025, HOP = 128, N = 4096;
export function pcm(file) { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], {maxBuffer: 1 << 28}); return new Float32Array(b.buffer, b.byteOffset, b.length >> 2); }
export function envelope(x) { const e = []; for (let i = 0; i + HOP <= x.length; i += HOP) { let s = 0; for (let j = 0; j < HOP; j++) s += x[i + j] ** 2; e.push(Math.sqrt(s / HOP)); } return e; }
export function tempo(env, hint) {
  const on = env.map((v, i) => Math.max(0, Math.log(v + 1e-4) - Math.log((env[i - 1] ?? v) + 1e-4))), m = on.reduce((a, b) => a + b, 0) / on.length, o = on.map(v => v - m), rate = SR / HOP;
  let best = {bpm: hint, s: -Infinity}; for (let bpm = hint * .88; bpm <= hint * 1.12; bpm += .1) { const lag = 60 / bpm * rate; let s = 0, n = 0; for (const k of [1, 2, 4]) { const L = Math.round(lag * k); for (let i = L; i < o.length; i++) s += o[i] * o[i - L] / k; n++; } if (s / n > best.s) best = {bpm, s: s / n}; }
  return Math.round(best.bpm * 10) / 10;
}
/** 無音の頭と、終わりの消えぎわを除いた、くり返しに使える範囲 */
export function loopBounds(env, bpm) {
  const w = Math.round(SR / HOP), sec = []; for (let i = 0; i + w <= env.length; i += w >> 2) { let s = 0; for (let j = 0; j < w; j++) s += env[i + j] ** 2; sec.push(10 * Math.log10(s / w + 1e-12)); }
  const mid = [...sec].sort((a, b) => a - b)[sec.length >> 1], first = env.findIndex(v => 20 * Math.log10(v + 1e-9) > mid - 26), step = (w >> 2) * HOP / SR;
  let last = sec.length - 1; while (last > 0 && sec[last] < mid - 9) last--;
  const start = Math.max(0, first * HOP / SR - .02), bar = 240 / bpm, end = last * step + .5, bars = Math.floor((end - start) / bar);
  return {loopStart: +start.toFixed(3), loopEnd: +(start + bars * bar).toFixed(3), bars};
}
export function key(x) {
  const bins = new Float64Array(12), win = Float64Array.from({length: N}, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), hop = Math.max(N, Math.floor(x.length / 60));
  for (let p = 0; p + N < x.length; p += hop) for (let m = 45; m < 84; m++) { const c = 2 * Math.cos(2 * Math.PI * 440 * 2 ** ((m - 69) / 12) / SR); let a = 0, b = 0; for (let i = 0; i < N; i++) { const t = x[p + i] * win[i] + c * a - b; b = a; a = t; } bins[m % 12] += Math.sqrt(Math.max(0, a * a + b * b - c * a * b)); }
  const P = {'': [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], m: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]}, names = 'C C# D D# E F F# G G# A A# B'.split(' '), mean = bins.reduce((a, b) => a + b) / 12;
  let best = ['', -Infinity]; for (const [q, p] of Object.entries(P)) { const pm = p.reduce((a, b) => a + b) / 12; for (let r = 0; r < 12; r++) { let s = 0, d = 0; for (let i = 0; i < 12; i++) { s += (bins[(i + r) % 12] - mean) * (p[i] - pm); d += (p[i] - pm) ** 2; } if ((s /= Math.sqrt(d)) > best[1]) best = [names[r] + q, s]; } }
  return best[0];
}
export function measure(file, hint) { const x = pcm(file), e = envelope(x), bpm = tempo(e, hint); return {bpm, key: key(x), ...loopBounds(e, bpm), seconds: +(x.length / SR).toFixed(2)}; }
if (process.argv[1]?.endsWith('measure.mjs')) console.log(JSON.stringify(measure(process.argv[3], +process.argv[2])));
