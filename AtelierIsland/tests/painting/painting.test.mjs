// 絵画世界の検証。画面もWebGLも使わない。
import test from 'node:test'; import assert from 'node:assert/strict'; import {registerHooks} from 'node:module';
const V=new URL('../../vendor/three/',import.meta.url).href;
registerHooks({resolve:(s,c,n)=>s==='three'?{url:V+'three.module.js',format:'module',shortCircuit:true}:s.startsWith('three/addons/')?{url:V+'addons/'+s.slice(13),format:'module',shortCircuit:true}:n(s,c)});
const P=await import('../../src/world/painting/plan.js'), {createPaintingWorld}=await import('../../src/world/painting/index.js');
const R=.3, STEP=.25;
/** 当たり判定だけを頼りに、入口から歩いて行ける場所を塗りつぶす */
function flood(x,z) { const key=(a,b)=>Math.round(a/STEP)+','+Math.round(b/STEP), seen=new Map(), q=[[Math.round(x/STEP),Math.round(z/STEP)]]; seen.set(q[0].join(','),1);
  while(q.length){ const [i,k]=q.pop(); for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ const u=i+a,v=k+b,n=u+','+v; if(seen.has(n)) continue; const c=P.collide(u*STEP,v*STEP,R); if(Math.hypot(c.x-u*STEP,c.z-v*STEP)>1e-6) continue; seen.set(n,1); q.push([u,v]); } } return {seen,near:p=>{ for(const n of seen.keys()){ const [i,k]=n.split(',').map(Number); if(Math.hypot(i*STEP-p.x,k*STEP-p.z)<=p.r*.6) return true; } return false; }}; }
test('発見点・看板・出口のすべてに入口から歩いて行ける。どの点からも出口へ戻れる',()=>{
  assert.deepEqual(P.POINTS.filter(p=>p.kind==='find').map(p=>p.id).sort(),[...P.FIND].sort());
  const f=flood(P.SPOTS.entry.x,P.SPOTS.entry.z); for(const p of P.POINTS) assert.ok(f.near(p),p.id); assert.ok(f.seen.size>3000,'歩ける広さ');
  const exit=P.POINTS.find(p=>p.kind==='exit'); for(const id of P.FIND){ const s=P.SPOTS[id]; assert.ok(flood(Math.round(s.x/STEP)*STEP,Math.round(s.z/STEP)*STEP).near(exit),id); }
});
test('立ち位置はそのまま立てて、当たり判定は決して水や岩の中に残さない',()=>{
  for(const [id,s] of Object.entries(P.SPOTS)){ const c=P.collide(s.x,s.z,R); assert.ok(Math.hypot(c.x-s.x,c.z-s.z)<.02,id); }
  const r=P.rng(4); for(let i=0;i<6000;i++){ const c=P.collide(r()*70-10,r()*60-10,R); assert.ok(c.x>=0&&c.x<=48&&c.z>=0&&c.z<=40); for(const s of P.SOLIDS) assert.ok(Math.hypot(c.x-s.x,c.z-s.z)>s.r+R-.01,`岩 ${s.x},${s.z} <- ${c.x},${c.z}`); assert.ok(P.heightAt(c.x,c.z)>-.02,`水 ${c.x},${c.z}`); }
  assert.ok(Number.isFinite(P.collide(NaN,Infinity).x));
});
test('高さはどこでも有限で、歩ける所に急な段がない',()=>{
  for(let x=-10;x<=60;x+=.5) for(let z=-20;z<=60;z+=.5) assert.ok(Number.isFinite(P.heightAt(x,z)));
  for(const n of flood(24,34.75).seen.keys()){ const [i,k]=n.split(',').map(Number), h=P.heightAt(i*STEP,k*STEP); for(const [a,b] of [[1,0],[0,1]]){ const x=(i+a)*STEP,z=(k+b)*STEP,c=P.collide(x,z,R); if(Math.hypot(c.x-x,c.z-z)<1e-6) assert.ok(Math.abs(P.heightAt(x,z)-h)<.3,`段 ${x},${z}`); } }
});
test('Roomの契約、三角形の上限、同じ形の再現、印の切り替え、後片づけ',()=>{
  const make=()=>createPaintingWorld({}), a=make(), b=make(), H=r=>{ let h=0,t=0,m=0; r.group.traverse(o=>{ if(!o.geometry) return; m++; const p=o.geometry.attributes.position.array; for(let i=0;i<p.length;i+=7) { assert.ok(Number.isFinite(p[i]),o.name); h=(h*31+Math.round(p[i]*1e3))|0; } t+=(o.geometry.index?.count??p.length/3)/3; }); return {h,t,m}; };
  const A=H(a),B=H(b); assert.equal(A.h,B.h); assert.ok(A.t<400000,`三角形 ${A.t}`); assert.ok(A.m<120);
  assert.deepEqual(a.size,{w:48,d:40}); for(const k of ['spots','interactables','solids','camera','background','viewCamera']) assert.ok(a[k],k); assert.ok('fog' in a); for(const k of ['collide','heightAt','surfaceAt','setTime','update','dispose','setFound']) assert.equal(typeof a[k],'function',k);
  assert.ok(a.interactables.some(i=>i.kind==='exit')&&a.interactables.some(i=>i.kind==='sign')); let lights=0; a.group.traverse(o=>{ if(o.isLight) lights++; }); assert.ok(lights>0);
  const vis=()=>{ let n=''; a.group.traverse(o=>{ n+=o.visible?1:0; }); return n; }, v0=vis(); a.setFound(['foam']); assert.notEqual(vis(),v0); a.setFound([]); assert.equal(vis(),v0);
  a.update(1/60,{focus:{x:24,y:1,z:30},reducedMotion:true}); a.update(NaN,{}); let freed=0; a.group.traverse(o=>o.geometry?.addEventListener('dispose',()=>freed++)); a.dispose(); a.dispose(); assert.ok(freed>10); assert.equal(a.group.children.length,0); b.dispose();
});
test('視点に立つと、方眼の点が原画と同じ画面の場所に来る',()=>{
  const {position:p,target:t,fov}=P.VIEW, f=[t[0]-p[0],t[1]-p[1],t[2]-p[2]], l=Math.hypot(...f), F=f.map(v=>v/l), up=[0,-F[2],F[1]], k=Math.tan(fov*Math.PI/360), o={};
  for(const [x,y,D] of [[830,898,26],[1530,1040,150],[1420,520,31],[2200,1208,17],[300,1600,18]]){ P.unproject(x,y,D,o); const d=[o.x-p[0],o.y-p[1],o.z-p[2]], w=d[1]*F[1]+d[2]*F[2], u=(d[1]*up[1]+d[2]*up[2])*Math.sign(up[1]); assert.ok(Math.abs((d[0]/w/k*P.PRINT.h/P.PRINT.w+1)/2*P.PRINT.w-x)<.01); assert.ok(Math.abs((1-u/w/k)/2*P.PRINT.h-y)<.01); }
});
