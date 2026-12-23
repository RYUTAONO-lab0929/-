// 品物の絵: 全部の品物と道具に、立体の作りかたと 256×256 の透明つきPNGがあり、余りもない。
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync, readdirSync} from 'node:fs'; import {register} from 'node:module'; import {inflateSync} from 'node:zlib';
register('./hooks.mjs',new URL('../world/',import.meta.url));
const ctx=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='measureText'?()=>({width:10}):k==='createImageData'||k==='getImageData'?(...a)=>{ const [w,h]=a.slice(-2); return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}; }:()=>new Proxy({},{get:()=>()=>{}}),set:(o,k,v)=>{ o[k]=v; return true; }});
globalThis.document??={createElement:()=>{ const c=ctx(); return {width:1,height:1,style:{},getContext:()=>c}; },createElementNS:()=>({style:{},addEventListener(){}})};
const {ITEM_IDS,buildItem}=await import('../../src/items/models.js'), {itemMaterials}=await import('../../src/items/shape.js'), url=p=>new URL('../../'+p,import.meta.url), json=n=>JSON.parse(readFileSync(url(`data/${n}.json`)));
/** 手帳に出る道具は、物語の褒美（reward.tools）と、作りかたの道具（recipe.tool）から来る */
const items=json('items'), tools=new Set(items.recipes.map(r=>r.tool).filter(Boolean)); (function walk(o) { if (o&&typeof o==='object') for (const [k,v] of Object.entries(o)) { if (k==='tools'&&Array.isArray(v)) v.forEach(t=>typeof t==='string'&&tools.add(t)); walk(v); } })(json('story'));
const want=[...new Set([...items.items.map(i=>i.id),...tools])].sort();

test('品物と道具の全部に、立体の作りかたがある',()=>assert.deepEqual([...ITEM_IDS].sort(),want));
test('立体は組み立てられ、材料がそろい、数でない頂点がない',()=>{ const mats=itemMaterials(new Proxy({},{get:()=>null}),null);
  for (const id of want) { const {group}=buildItem(id,{mats}); let n=0; group.traverse(o=>{ if (!o.geometry) return; n++; assert.ok(o.material?.isMaterial&&(o.isInstancedMesh||o.name in mats||o.material.map),`${id}: 材料 ${o.name} がない`); for (const [k,a] of Object.entries(o.geometry.attributes)) for (const v of a.array) if (!Number.isFinite(v)) assert.fail(`${id}: ${o.name} の ${k} が数でない`); }); assert.ok(n,`${id}: 空`); } });
test('絵は過不足なくあり、256×256で、すみは透明、まん中は不透明',()=>{
  assert.deepEqual(readdirSync(url('assets/items')).filter(f=>!f.startsWith('.')).sort(),want.map(i=>i+'.png').sort());
  for (const id of want) { const b=readFileSync(url(`assets/items/${id}.png`)), at={}; assert.equal(b.toString('hex',0,8),'89504e470d0a1a0a',id); for (let p=8;p<b.length;) { const n=b.readUInt32BE(p); at[b.toString('latin1',p+4,p+8)]=b.subarray(p+8,p+8+n); p+=n+12; }
    assert.deepEqual([at.IHDR.readUInt32BE(0),at.IHDR.readUInt32BE(4),at.IHDR[8],at.IHDR[9]],[256,256,8,3],`${id}: 大きさか形式`); assert.ok(at.tRNS,`${id}: 透明がない`); assert.ok(b.length<45*1024,`${id}: ${b.length} バイトは重い`);
    const raw=inflateSync(at.IDAT), alpha=(x,y)=>at.tRNS[raw[y*257+1+x]]??255; for (const [x,y] of [[0,0],[255,0],[0,255],[255,255]]) assert.equal(alpha(x,y),0,`${id}: すみが透明でない`); let solid=0; for (let y=0;y<256;y++) for (let x=0;x<256;x++) if (alpha(x,y)>200) solid++; assert.ok(solid>256*256*.06,`${id}: ほとんど写っていない`); }
});
