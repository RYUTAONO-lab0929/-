import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync, existsSync} from 'node:fs';
import {generateTerrain, WIDTH, HEIGHT, heightAt} from '../../src/world/terrain.js';
import {collideOutdoor} from '../../src/world/collision.js';
import {UNLOCKS, solidsFor, allTrees, bucket, active} from '../../src/world/districts/layout.js';
const read = n => JSON.parse(readFileSync(new URL(`../../data/${n}.json`,import.meta.url)));
const island = read('island'), terrain = generateTerrain(1), trees = allTrees(terrain), R = .32, STEP = .4, W = Math.round(WIDTH/STEP), H = Math.round(HEIGHT/STEP);
/** 実際の当たり判定で動けた分だけ広げる。値は歩いた距離(m) */
const cache = new Map();
function walk(ids, decor=[]) {
  const key = ids.join()+decor.length; if (cache.has(key)) return cache.get(key);
  const near = bucket(solidsFor(island,new Set(ids),{trees,decor})), hit = (x,z) => collideOutdoor(terrain,near(x,z),x,z,R), free = new Int8Array(W*H), dist = new Float32Array(W*H).fill(-1), s = island.spots.spawn;
  const open = o => { if (!free[o]) { const x=(o%W)*STEP, z=Math.floor(o/W)*STEP, p=hit(x,z); free[o] = Math.hypot(p.x-x,p.z-z)<.03 ? 1 : -1; } return free[o]>0; };
  let q = [Math.round(s.z/STEP)*W+Math.round(s.x/STEP)]; dist[q[0]] = 0; const D = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.415],[1,-1,1.415],[-1,1,1.415],[-1,-1,1.415]];
  while (q.length) { const next = []; for (const o of q) { const x=o%W, z=(o-x)/W; for (const [a,b,l] of D) { const i=x+a, k=z+b; if (i<0||k<0||i>=W||k>=H) continue; const n=k*W+i, d=dist[o]+l*STEP; if ((dist[n]<0||d<dist[n]-.01)&&open(n)) { dist[n]=d; next.push(n); } } } q = next; }
  const at = (p,r=.45) => { let best=1e9; for (let k=Math.floor((p.z-r)/STEP);k<=(p.z+r)/STEP;k++) for (let i=Math.floor((p.x-r)/STEP);i<=(p.x+r)/STEP;i++) { const d=dist[k*W+i]; if (d>=0&&Math.hypot(i*STEP-p.x,k*STEP-p.z)<=r) best=Math.min(best,d); } return best; };
  const out = {at, hit}; cache.set(key,out); return out;
}
const outdoor = island.interactables.filter(i=>i.area==='outdoor');
const SETS = [[], ['flowerfield','workshop'], UNLOCKS];

test('台帳：IDの重複なし、解放IDは共通語だけ、場所は島の中', () => {
  for (const list of [island.interactables,island.gather,island.fishing,[...island.solids,...island.districtSolids]]) assert.equal(new Set(list.map(i=>i.id)).size, list.length);
  assert.equal(new Set([...island.gather,...island.fishing,...outdoor].map(i=>i.id)).size, island.gather.length+island.fishing.length+outdoor.length);
  for (const i of [...island.interactables,...island.gather,...island.fishing,...island.districtSolids]) for (const k of ['unlock','until']) if (i[k]) assert.ok(UNLOCKS.includes(i[k])||/^lv[123]$/.test(i[k]), `${i.id} ${i[k]}`);
  for (const i of [...outdoor,...island.gather,...island.fishing]) { assert.ok(i.x>0&&i.x<WIDTH&&i.z>0&&i.z<HEIGHT,i.id); assert.ok(i.label&&i.r>0,i.id); }
  assert.ok(island.gather.length>=30); assert.ok(island.fishing.length>=3); for (const g of island.gather) assert.match(g.id,/^(flower|shell|stone|fruit)-\d+$/);
  for (const s of ['market','flower','stone']) assert.ok(outdoor.some(i=>i.kind==='shop'&&i.shopId===s), s);
});
test('触れる物・拾う物・釣り場・立ち位置は、使える間ずっと港から歩いて届く', () => {
  for (const ids of SETS) { const on=new Set(ids), w=walk(ids); for (const i of outdoor.filter(i=>active(i,on))) assert.ok(w.at(i,i.r-.25)<1e9, `${i.id} [${ids.length}]`); for (const g of [...island.gather,...island.fishing].filter(i=>active(i,on))) assert.ok(w.at(g,.6)<1e9, `${g.id} [${ids.length}]`); }
});
test('どの解放も、ほかの解放なしで届く', () => {
  for (const u of UNLOCKS) { const w=walk([u]), on=new Set([u]); assert.ok(w.at(island.places[u],.6)<1e9, u); for (const i of [...outdoor,...island.gather,...island.fishing].filter(i=>i.unlock===u&&active(i,on))) assert.ok(w.at(i,Math.max(.6,i.r-.25))<1e9, `${u}: ${i.id}`); }
});
test('人と目的地の立ち位置に体が置け、一番遠くても60秒以内', () => {
  let far=['',0]; for (const ids of SETS) { const w=walk(ids); for (const [id,p] of [...Object.entries(island.places),...Object.entries(island.spots).filter(([,p])=>p.area==='outdoor')]) { if (id==='ferryReturn'&&!ids.includes('ferry')) continue; const d=w.at(p,1); assert.ok(d<1e9,`${id} [${ids.length}]`); if (!island.solids.some(s=>s.id===id)&&!['mailbox','bench'].includes(id)) { const q=w.hit(p.x,p.z); assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<.3,`${id} が物に重なる`); } if (d>far[1]) far=[id,d]; } for (const g of [...island.gather,...island.fishing].filter(g=>active(g,new Set(ids)))) { const d=w.at(g,.6); if (d>far[1]) far=[g.id,d]; } }
  assert.ok(far[1]/3.6<60, `${far[0]} まで ${(far[1]/3.6).toFixed(0)}秒`);
});
test('最初から花・貝・果物・石が五つずつ届く。物語に要る種類は、花畑までで三つずつ', () => {
  const w=walk([]); for (const k of ['flower','shell','fruit','stone']) assert.ok(island.gather.filter(g=>g.id.startsWith(k)&&!g.unlock&&w.at(g,.6)<1e9).length>=5,k);
  const items=['flower-sunflower','flower-iris','flower-poppy','flower-cornflower','flower-rose','shell-scallop','shell-whelk','stone-lapis','stone-marble','stone-ochre','fruit-orange'];
  for (const it of items) assert.ok(island.gather.filter(g=>g.itemId===it&&!g.hours&&!g.months&&(!g.unlock||g.unlock==='flowerfield')).length>=3,it);
  assert.ok(island.gather.filter(g=>g.itemId==='shell-scallop'&&!g.unlock).length>=3);
});
test('物語の目的地は全部 places にあり、その章までに開くものだけで届く', {skip:!existsSync(new URL('../../data/story.json',import.meta.url))}, () => {
  const story=read('story'), have=new Set(); for (const id of ['sepio','perne','ryumi','mimosa','grano','nocta',...UNLOCKS]) assert.ok(island.places[id],id);
  for (const c of story.chapters) { for (const s of c.steps) { if (s.spot?.area==='outdoor') { const p=island.places[s.spot.id]; assert.ok(p,`${s.id}: ${s.spot.id}`); assert.ok(walk([...have]).at(p,1)<1e9,`${c.n}章 ${s.id}`); } for (const n of s.need) { const m=/^fund:(.+)$/.exec(n.count); if (m) { const u=story.projects.find(q=>q.id===m[1]).unlock, sign=outdoor.find(i=>i.projectId===m[1]); assert.ok(sign&&sign.until===u,m[1]); have.add(u); } } } for (const u of c.reward.unlocks||[]) have.add(u); }
  for (const s of story.shops) assert.ok(outdoor.some(i=>i.shopId===s.id),s.id);
});
test('石橋を直すと、西へまっすぐ渡れる（直る前は上流を大回り）', () => { const w={x:29,z:55.6}; assert.ok(walk(['bridge']).at(w,.6)*1.6<walk([]).at(w,.6)); });
test('keepClear：道と入口をふさぐ場所を覆い、庭園の近くに飾りを置ける余地がある', () => {
  const inside=(x,z,m)=>island.keepClear.some(k=>k.r!==undefined?Math.abs(x-k.x)<k.r+m&&Math.abs(z-k.z)<k.r+m:x>k.x0-m&&x<k.x1+m&&z>k.z0-m&&z<k.z1+m);
  for (const k of island.keepClear) assert.ok(k.r!==undefined?k.r>0:k.x1>k.x0&&k.z1>k.z0);
  for (const p of [...Object.values(island.places),...outdoor,...island.gather]) assert.ok(inside(p.x,p.z,0));
  let room=0; for (let z=30;z<50;z++) for (let x=64;x<98;x++) if (!inside(x+.5,z+.5,1)) room++; assert.ok(room>=12,`余地 ${room}`);
  // 余地すべてに物を置いても、目的地へ行ける
  const decor=[]; for (let z=2;z<94;z+=2) for (let x=2;x<110;x+=2) if (!inside(x,z,.5)) decor.push({x0:x-.5,z0:z-.5,x1:x+.5,z1:z+.5}); const w=walk(UNLOCKS,decor); for (const [id,p] of Object.entries(island.places)) assert.ok(w.at(p,1)<1e9,`飾りで ${id} がふさがる`);
});
test('足もとの高さは、歩ける所で急に変わらない', () => { for (const b of [[33,43,55],[84.2,90.4,60],[82.4,88,46.6]]) for (let x=b[0]-1;x<b[1]+1;x+=.1) assert.ok(Math.abs(heightAt(terrain,x+.1,b[2])-heightAt(terrain,x,b[2]))<.45,`${x},${b[2]}`); });
