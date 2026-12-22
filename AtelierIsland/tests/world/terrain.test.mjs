import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import {generateTerrain, validateTerrain, walkGrid, flood, reaches, heightAt, HARBOUR, WIDTH, TILE} from '../../src/world/terrain.js';
import {collideOutdoor, collideRoom} from '../../src/world/collision.js';
const island = JSON.parse(readFileSync(new URL('../../data/island.json',import.meta.url)));
const S = island.spots;

test('seed 0..99: 外周は海、港・美術館・自宅を歩いて往来できる', () => {
  for (let seed=0; seed<100; seed++) {
    const t = generateTerrain(seed), v = validateTerrain(t, island.solids);
    assert.deepEqual(v.errors, [], `seed ${seed}`);
    const d = flood(walkGrid(t,island.solids), S.galleryDoor);
    for (const k of ['spawn','sepio','perne','home','bench','mailbox']) assert.ok(reaches(d,S[k],1.2), `seed ${seed}: 美術館から${k}`);
  }
});
test('同じseedは同じ島、違うseedは違う島、港だけは共通', () => {
  const a = generateTerrain(42), b = generateTerrain(42), c = generateTerrain(43);
  assert.deepEqual(a, b); assert.notDeepEqual(a.tiles, c.tiles);
  for (let z=66; z<96; z++) for (let x=44; x<70; x++) assert.equal(a.tiles[z*WIDTH+x], c.tiles[z*WIDTH+x], `港のマス ${x},${z}`);
  for (let z=HARBOUR.quay.z0; z<94; z+=.7) for (let x=48; x<66; x+=.7) assert.equal(heightAt(a,x,z), heightAt(c,x,z));
});
test('島は4段の高さと、海・砂・草・川・崖を持つ', () => {
  for (const seed of [1,7,33]) { const t = generateTerrain(seed); assert.deepEqual([...new Set(t.level)].sort(), [0,1,2,3]);
    for (const k of ['deep','sea','sand','grass','stone','wood','river','cliff']) assert.ok(t.tiles.includes(TILE[k]), `${seed} ${k}`); }
});
test('島の台帳: 触れる物は全部、手が届く場所まで歩ける', () => {
  const t = generateTerrain(1), d = flood(walkGrid(t,island.solids), S.spawn);
  for (const i of island.interactables.filter(i=>i.area==='outdoor')) assert.ok(reaches(d,i,i.r-.3), i.id);
  for (const i of island.interactables.filter(i=>i.area==='gallery')) { const p = collideRoom(island.roomSolids,i.x,i.z,.3); assert.ok(Math.hypot(p.x-i.x,p.z-i.z)<i.r, i.id); }
  for (const l of island.lamps) assert.ok(t.walkable[Math.floor(l.z)*WIDTH+Math.floor(l.x)], '街灯が海の上');
});
test('最初の散歩: 実際の当たり判定で引っかからず、20秒以内', () => {
  const t = generateTerrain(1), speed = 2.6;
  for (const [name,route,limit] of [['firstWalk',island.routes.firstWalk,20],['galleryToHome',island.routes.galleryToHome,20]]) {
    let p = {x:route[0][0],z:route[0][1]}, time = 0;
    for (const [x,z] of route.slice(1)) while (Math.hypot(x-p.x,z-p.z)>.15) {
      const d = Math.hypot(x-p.x,z-p.z), k = Math.min(1,speed/30/d); p = collideOutdoor(t,island.solids,p.x+(x-p.x)*k,p.z+(z-p.z)*k,.32); time += 1/30;
      assert.ok(time<limit, `${name}: (${p.x.toFixed(1)},${p.z.toFixed(1)})で止まった`);
    }
  }
});
test('体は建物・海・室内の壁に入らない', () => {
  const t = generateTerrain(3); let p = {x:56.5,z:90};
  for (let i=0;i<200;i++) p = collideOutdoor(t,island.solids,p.x+.1,p.z,.32);
  assert.ok(p.x<=58, '桟橋から落ちた '+p.x);
  p = collideOutdoor(t,island.solids,60,74.9,.32); assert.ok(p.z>=75.3);
  p = collideRoom(island.roomSolids,-3,20,.3); assert.ok(p.x>=.3&&p.x<=9.7&&p.z<=8.1);
});
