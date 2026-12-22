import test from 'node:test'; import assert from 'node:assert/strict';
import {MUSEUM, ABROAD, HANG, STAGE, hangLayout, collideIn, museumHeight, onStage, createArtLoader, lightAt} from '../../src/world/rooms/layout.js';

const R=.32, STEP=.1;
// 入口から実際の当たり判定で歩ける場所を塗り広げる
function reach(plan) { const seen=new Set(), key=(i,j)=>i+','+j, todo=[[Math.round(plan.spots.entry.x/STEP),Math.round(plan.spots.entry.z/STEP)]], pts=[]; seen.add(key(...todo[0]));
  while (todo.length) { const [i,j]=todo.pop(); pts.push([i*STEP,j*STEP]); for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) { const u=i+a,v=j+b,k=key(u,v); if (seen.has(k)) continue; seen.add(k); const x=u*STEP,z=v*STEP,p=collideIn(plan,plan.solids,x,z,R); if (Math.hypot(p.x-x,p.z-z)<1e-6) todo.push([u,v]); } } return pts; }
for (const plan of [MUSEUM,ABROAD]) {
  const pts=reach(plan), near=(x,z)=>Math.min(...pts.map(p=>Math.hypot(p[0]-x,p[1]-z)));
  test(`${plan.id}: 入口からすべての相互作用点へ歩ける`,()=>{ for (const it of plan.interactables) assert.ok(near(it.x,it.z)<it.r*.85,`${it.id} ${near(it.x,it.z)}`); assert.equal(new Set(plan.interactables.map(i=>i.id)).size,plan.interactables.length); });
  test(`${plan.id}: 立ち位置は空いていて、そこまで行ける`,()=>{ const S=plan.spots; for (const [id,s] of [...Object.entries(S).filter(([k,v])=>!Array.isArray(v)&&!/^bench/.test(k)),...S.view.map((v,i)=>['view'+i,v]),...(S.path||[]).map((v,i)=>['path'+i,v])]) { const p=collideIn(plan,plan.solids,s.x,s.z,.28); assert.ok(Math.hypot(p.x-s.x,p.z-s.z)<.02,`${id} が物に重なる`); assert.ok(near(s.x,s.z)<.12,`${id} へ行けない`); assert.ok(Number.isFinite(s.heading)); } });
  test(`${plan.id}: 壁の外へ出ず、出口だけ少し外へ出られる`,()=>{ const {w,d}=plan.size; for (const [x,z] of [[-5,-5],[w+5,d+5],[w/2,-3],[w+3,d/2],[-3,d/2]]) { const p=collideIn(plan,plan.solids,x,z,R); assert.ok(p.x>=R&&p.x<=w-R&&p.z>=R&&p.z<=d-R+.31); } assert.ok(collideIn(plan,plan.solids,plan.exit.x,d+2,R).z>d-R); assert.ok(collideIn(plan,plan.solids,2.6,d+2,R).z<=d-R+1e-9); });
}
test('abroad は shop と borrow と exit を持つ',()=>{ const k=ABROAD.interactables; assert.equal(k.find(i=>i.kind==='shop').shopId,'abroad'); assert.ok(k.some(i=>i.kind==='borrow')&&k.some(i=>i.kind==='exit')); });
test('舞台の上だけ高い',()=>{ assert.equal(museumHeight(MUSEUM.spots.stage.x,MUSEUM.spots.stage.z),STAGE.y); assert.equal(museumHeight(10,6),0); assert.ok(!onStage(STAGE.x-.01,STAGE.z+.01)); });

const sets={
  名画2点:[[37.9,25.7],[101.6,81.3]], 三点:[[31.8,40.6],[37.9,25.7],[101.6,81.3]], 睡蓮の大画面と小品:[[602,200],[21,16],[45,39],[30,30]],
  掛け軸と絵巻:[[20,190],[320,24],[18,140],[500,30],[9,9]], 大画面五点:[[600,200],[438,363],[777,349],[260,325],[430,300]], 豆絵五点:[[5,4],[4,6],[7,3],[3,9],[6,6]], 縦長五点:[[10,200],[12,210],[9,180],[20,300],[15,150]], 横長五点:[[400,10],[300,12],[500,20],[350,9],[610,15]],
};
const check=(items,L,name)=>{ assert.equal(L.length,items.length); const s=L.map((o,i)=>({...o,i})).sort((a,b)=>a.x-b.x);
  for (const o of s) { assert.ok(o.x-o.left>=HANG.x0-1e-6&&o.x+o.right<=HANG.x1+1e-6,`${name} はみ出し`); assert.ok(o.y-o.h/2-o.bar>=HANG.y0-1e-6&&o.y+o.h/2+o.bar<=HANG.y1+1e-6,`${name} 上下`); assert.ok(Math.abs(o.w/o.h-items[o.i].widthCm/items[o.i].heightCm)<1e-6*Math.max(1,o.w/o.h),`${name} 縦横比`); assert.ok(o.label.x-o.label.w/2>=o.x+o.w/2+o.bar-1e-6); }
  for (let i=1;i<s.length;i++) assert.ok(s[i].x-s[i].left-(s[i-1].x+s[i-1].right)>=HANG.gap-1e-6,`${name} 重なり`); };
for (const [name,v] of Object.entries(sets)) test(`掛け方: ${name}`,()=>{ const base=v.map(([widthCm,heightCm])=>({widthCm,heightCm}));
  check(base,hangLayout(base),name); for (const xs of [[10,10,10,10,10],[1,2,3,4,5],[20,15,10,5,0],[3,6.5,10,13.5,17],[19,19,1,1,10],[-9,99,5,5,5]]) { const it=base.map((b,i)=>({...b,x:xs[i],y:1+i*.8})); check(it,hangLayout(it),name+xs); } });
test('大きさの比は本物どおり。小さすぎる絵だけ持ち上げる',()=>{ const L=hangLayout([{widthCm:101.6,heightCm:81.3},{widthCm:60,heightCm:73},{widthCm:50,heightCm:61}]); assert.ok(Math.max(...L.map(o=>o.trueScale))-Math.min(...L.map(o=>o.trueScale))<1e-9);
  const M=hangLayout([{widthCm:600,heightCm:200},{widthCm:20,heightCm:15}]); assert.ok(M[1].w>=HANG.minLong-1e-9&&M[1].trueScale>M[0].trueScale&&M[0].w>M[1].w*2); });
test('余裕があれば指定の位置をそのまま使う',()=>{ const L=hangLayout([{widthCm:40,heightCm:30,x:14,y:2.6},{widthCm:40,heightCm:30,x:5,y:2.2}]); assert.deepEqual([L[0].x,L[0].y,L[1].x,L[1].y].map(v=>+v.toFixed(6)),[14,2.6,5,2.2]); });
test('壊れた値でも並ぶ',()=>{ const it=[{},{widthCm:NaN,heightCm:-3,x:NaN},{widthCm:50,heightCm:50}]; for (const o of hangLayout(it)) for (const k of ['x','y','w','h']) assert.ok(Number.isFinite(o[k])&&o[k]>0); assert.deepEqual(hangLayout([]),[]); });

test('画像: 遅れて届いた古い画像は使わずに捨てる',()=>{ const wait={}, n={}; const tex=u=>({u,dead:0,dispose(){this.dead++;}}), L=createArtLoader((u,ok,ng)=>{n[u]=(n[u]||0)+1;(wait[u]??=[]).push([ok,ng]);}); const got=[], ask=u=>({url:u,ready:t=>got.push(t.u),fail:()=>got.push('x'+u)});
  L.set([ask('a'),ask('b')]); L.set([ask('b'),ask('c')]); const a=tex('a'); wait.a[0][0](a); assert.equal(a.dead,1); assert.deepEqual(got,[]);
  const b=tex('b'); wait.b[0][0](b); assert.deepEqual(got,['b']); assert.equal(n.b,1); L.set([ask('b'),ask('a')]); assert.deepEqual(got,['b','b']); assert.equal(n.a,2);
  const c=tex('c'); wait.c[0][0](c); assert.equal(c.dead,1); wait.a[1][1](); assert.deepEqual(got,['b','b','xa']); assert.equal(b.dead,0); L.dispose(); assert.equal(b.dead,1); assert.equal(L.size,0); });
test('画像: 消す→同じ絵に戻す、でも古い通信に左右されない',()=>{ const w=[], L=createArtLoader((u,ok)=>w.push(ok)), t=()=>({d:0,dispose(){this.d++;}}), got=[]; const q={url:'a',ready:x=>got.push(x)}; L.set([q]); L.set([]); L.set([q]); const t1=t(),t2=t(); w[0](t1); assert.equal(t1.d,1); assert.equal(got.length,0); w[1](t2); assert.equal(got[0],t2); });

test('光: 朝は東、午後と夜は西。切り替わりで明るさが飛ばない',()=>{ assert.equal(lightAt(8).side,1); assert.equal(lightAt(16).side,-1); assert.equal(lightAt(23).side,-1); assert.ok(lightAt(23).night===1&&lightAt(10).night===0); let p=lightAt(0); for (let h=0;h<=24.001;h+=1/60) { const q=lightAt(h); if (q.side!==p.side) assert.ok(q.power<.05&&p.power<.05,`${h}`); assert.ok(Math.abs(q.power-p.power)<.2,`${h}`); p=q; } });
