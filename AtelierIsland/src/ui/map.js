// 手帳の地図。島の地形データから描くので、歩ける島とずれない。
const FALLBACK = {deep: 0, sea: 1, sand: 2, grass: 3, stone: 4, wood: 5, river: 6, cliff: 7, rock: 8};
const INK = {deep: '#8fc3d2', sea: '#b5dcdd', sand: '#f2dcae', grass: '#b4cf96', stone: '#e3d6bf', wood: '#c39365', river: '#93cbd6', cliff: '#9d9a80', rock: '#aaa392'};
export async function drawMap(el, player) {
  const T = await import('../world/terrain.js'), t = T.generateTerrain(1), W = t.width, H = t.height, k = 10, g = el.getContext('2d'), tile = T.TILE ?? FALLBACK;
  el.width = W * k; el.height = H * k; const names = Object.fromEntries(Object.entries(tile).map(([n, i]) => [i, n]));
  const at = (x, y) => names[t.tiles[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))]] ?? 'deep';
  const wet = n => n === 'deep' || n === 'sea' || n === 'river';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = at(x, y), j = (Math.imul(x * 73 + y * 151, 2654435761) >>> 24) / 255 - .5; g.fillStyle = INK[n] ?? INK.grass; g.fillRect(x * k, y * k, k + .5, k + .5);
    g.fillStyle = j > 0 ? `rgba(255,255,255,${j * .16})` : `rgba(60,40,20,${-j * .1})`; g.fillRect(x * k, y * k, k + .5, k + .5);
    if (!wet(n)) { g.strokeStyle = '#6d5a43'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); if (wet(at(x + 1, y))) { g.moveTo((x + 1) * k, y * k); g.lineTo((x + 1) * k, (y + 1) * k); } if (wet(at(x - 1, y))) { g.moveTo(x * k, y * k); g.lineTo(x * k, (y + 1) * k); } if (wet(at(x, y + 1))) { g.moveTo(x * k, (y + 1) * k); g.lineTo((x + 1) * k, (y + 1) * k); } if (wet(at(x, y - 1))) { g.moveTo(x * k, y * k); g.lineTo((x + 1) * k, y * k); } g.stroke(); }
    if (n === 'grass' && (x * 7 + y * 13) % 17 === 0) { g.strokeStyle = '#6f9a62'; g.lineWidth = 2; g.beginPath(); g.moveTo(x * k + 3, y * k + 8); g.lineTo(x * k + 5, y * k + 3); g.lineTo(x * k + 7, y * k + 8); g.stroke(); }
  }
  g.lineJoin = 'round'; const box = (r, c) => { if (!r) return; g.fillStyle = c; g.strokeStyle = '#5a3427'; g.lineWidth = 3; g.beginPath(); g.rect(r.x0 * k, r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.fill(); g.stroke(); };
  box(T.HARBOUR?.gallery, '#fff2dc'); box(T.HARBOUR?.home, '#e9a08e');
  return {width: W, height: H};
}
