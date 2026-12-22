// 街区の配置表。three も DOM も使わない。木の位置と、いま有効な当たり判定を world と試験の両方で使う。
/** 条件文字列。'' いつも / '+market' 解放後 / '-market' 解放前。空白でつなぐと「かつ」 */
export const met = (w,on) => !w || w.split(' ').every(q=>q[0]==='-'?!on.has(q.slice(1)):on.has(q.slice(1)));
/** unlock は解放後だけ、until は解放前だけ */
export const active = (p,on) => (!p.unlock||on.has(p.unlock)) && (!p.until||!on.has(p.until));
export const UNLOCKS = ['flowerfield','workshop','museum','archive','market','bridge','mimosa','grano','nocta','musichall','portal','ferry','garden','sculpture','festival'];
export const HARBOUR_TREES = [
  {kind:'blossom',x:65.4,z:85.7,s:.98,r:.6},
  {kind:'round',x:53.1,z:73.6,s:1.05,r:1},
  {kind:'olive',x:67.4,z:80.6,s:1.05,r:2},
  {kind:'blossom',x:50.6,z:74.4,s:.9,r:3},
  {kind:'pine',x:52.2,z:67.3,s:1.2,r:2},
  {kind:'round',x:56.8,z:65.4,s:1.2,r:0},
  {kind:'olive',x:62.4,z:65.2,s:1.3,r:2},
  {kind:'round',x:65.6,z:66,s:1.2,r:5},
  {kind:'fruit',x:41.4,z:72.4,s:1,r:1},
  {kind:'fruit',x:40.8,z:68.6,s:1.05,r:3},
  {kind:'round',x:44.4,z:67.2,s:1.2,r:2},
  {kind:'blossom',x:48.7,z:67.8,s:1.1,r:4},
  {kind:'olive',x:43.8,z:81.6,s:.95,r:1},
  {kind:'pine',x:43.7,z:86.2,s:.9,r:1},
  {kind:'round',x:69.4,z:82.4,s:1.1,r:1},
  {kind:'olive',x:69.3,z:88.3,s:1,r:5},
];
const orchard = []; for (const x of [18.4,21.4,26.8,29.8]) for (const z of [37.4,40.6,43.8]) orchard.push({kind:'fruit',x:x+(z*7%3)*.12,z:z+(x*5%3)*.12,s:.95+(x*z%5)*.03});
export const DISTRICT_TREES = [
  {kind:'round',x:63.2,z:50.6,s:1.1},
  {kind:'olive',x:67,z:48.2,s:1.1},
  {kind:'round',x:73.2,z:48,s:1.2},
  {kind:'blossom',x:62.9,z:59.6,s:.9},
  {kind:'olive',x:79.4,z:48.6,s:1.05},
  {kind:'pine',x:91.2,z:52.2,s:1.15},
  {kind:'pine',x:102.6,z:60.6,s:1},
  {kind:'blossom',x:101.8,z:64.6,s:.95},
  {kind:'olive',x:92,z:66.8,s:1.05},
  {kind:'olive',x:79,z:80.6,s:1},
  {kind:'blossom',x:70.2,z:81.4,s:.9},
  {kind:'round',x:46.4,z:49.9,s:1.05},
  {kind:'blossom',x:66.4,z:76.2,s:.9},
  {kind:'olive',x:68,z:64.2,s:1.05},
  {kind:'round',x:72.8,z:63.9,s:1.1},
  {kind:'blossom',x:77.6,z:63.6,s:1.1},
  {kind:'round',x:82.4,z:64,s:1.05},
  {kind:'blossom',x:86,z:76.6,s:.95},
  {kind:'round',x:67.8,z:33.4,s:1.15},{kind:'blossom',x:78.6,z:33.2,s:1.1},{kind:'round',x:79,z:39.4,s:1.05},{kind:'blossom',x:68,z:44.6,s:.95},{kind:'olive',x:78.4,z:46,s:1},
  {kind:'round',x:47.8,z:32.2,s:1.2},{kind:'pine',x:45.6,z:35.8,s:1.2},{kind:'olive',x:47.4,z:43.4,s:1.1},{kind:'round',x:64.6,z:31.4,s:1.2},{kind:'olive',x:63.8,z:46.4,s:1},{kind:'blossom',x:48.6,z:46.6,s:1.05},{kind:'pine',x:53,z:28.6,s:1.25},{kind:'round',x:59.6,z:28.4,s:1.2},
  {kind:'pine',x:82.4,z:17.6,s:1.2},{kind:'pine',x:85.2,z:16.4,s:1.3},{kind:'round',x:89.8,z:17,s:1.15},{kind:'pine',x:93.6,z:17.8,s:1.25},{kind:'olive',x:95.2,z:21.6,s:1.1},{kind:'pine',x:95.4,z:26.6,s:1.2},{kind:'pine',x:81.8,z:23.6,s:1.1},{kind:'blossom',x:86,z:21.6,s:.9},
  {kind:'round',x:82,z:34.8,s:1.15},{kind:'olive',x:85.4,z:32.8,s:1.05},{kind:'blossom',x:93,z:33.4,s:1.05},{kind:'olive',x:81.6,z:39.4,s:1},{kind:'blossom',x:96.8,z:45,s:1},
  {kind:'pine',x:57.4,z:11.2,s:1.1},{kind:'olive',x:66.8,z:20.2,s:.95},{kind:'blossom',x:56.8,z:17.4,s:.9},{kind:'round',x:66.6,z:15.6,s:1},{kind:'olive',x:80.8,z:16,s:1},
  {kind:'fruit',x:46.4,z:66.3,s:1},{kind:'fruit',x:49.6,z:64.4,s:1.05},{kind:'fruit',x:54.6,z:64.9,s:.95},{kind:'fruit',x:50,z:69.6,s:.9},
  {kind:'round',x:17.4,z:51.4,s:1.15},{kind:'olive',x:24.2,z:51.4,s:.95},{kind:'blossom',x:32.6,z:58.6,s:1},{kind:'round',x:18.4,z:59.6,s:1.05},...orchard,
];
/** 当たり判定の一覧。on は Set（解放ID） */
export function solidsFor(island, on, {trees=[], decor=[]}={}) {
  return [...island.solids, ...(island.districtSolids||[]).filter(s=>active(s,on)), ...trees.filter(p=>met(p.w,on)).map(p=>({x:p.x,z:p.z,r:.26*(p.s||1)})), ...decor];
}
export const allTrees = t => [...t.plants, ...HARBOUR_TREES, ...DISTRICT_TREES];
/** 足元だけを引けるよう、8mごとの箱に分ける */
export function bucket(solids) {
  const g=new Map(), S=8; for (const s of solids) { const b=s.r!==undefined?{x0:s.x-s.r,z0:s.z-s.r,x1:s.x+s.r,z1:s.z+s.r}:s; for (let k=Math.floor((b.z0-2)/S);k<=Math.floor((b.z1+2)/S);k++) for (let i=Math.floor((b.x0-2)/S);i<=Math.floor((b.x1+2)/S);i++) { const q=k*64+i; g.has(q)?g.get(q).push(s):g.set(q,[s]); } }
  const none=[]; return (x,z)=>g.get(Math.floor(z/S)*64+Math.floor(x/S))||none;
}
