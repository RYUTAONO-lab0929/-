// 島の形を画面なしで全部組み立て、数でない頂点（NaN）が一つもないことを確かめる
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'; import {register} from 'node:module';
register('./hooks.mjs',import.meta.url);
const ctx=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='measureText'?()=>({width:10}):k==='createImageData'||k==='getImageData'?(...a)=>{const [w,h]=a.slice(-2);return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};}:()=>new Proxy({},{get:()=>()=>{}}),set:(o,k,v)=>{o[k]=v;return true;}});
globalThis.document??={createElement:()=>{ const c=ctx(); return {width:1,height:1,style:{},getContext:()=>c}; },createElementNS:()=>({style:{},addEventListener(){}})};
const THREE=await import('three'), W=n=>import(`../../src/world/${n}.js`), island=JSON.parse(readFileSync(new URL('../../data/island.json',import.meta.url)));
const {generateTerrain}=await W('terrain'), {UNLOCKS}=await W('districts/layout');
const terrain=generateTerrain(1), mats=new Proxy({},{get:(o,k)=>o[k]??=new THREE.MeshBasicMaterial({name:String(k)})});
function check(root, label) {
  let n=0; root.traverse(o=>{ const g=o.geometry; if (!g) return; for (const [k,a] of [...Object.entries(g.attributes),...(o.isInstancedMesh?[['instanceMatrix',o.instanceMatrix]]:[])]) for (let i=0;i<a.array.length;i++) if (!Number.isFinite(a.array[i])) assert.fail(`${label}: ${o.parent?.name}/${o.name} の ${k}[${i}] が数でない`); n++; const lim=g.attributes.position.count; if (g.index) for (let i=0;i<g.index.count;i++) if (g.index.array[i]>=lim) assert.fail(`${label}: ${o.name} の並びが範囲の外`); });
  return n;
}
test('街区：どの解放の状態でも、頂点は全部まともな数', async () => {
  const {createDistricts}=await W('districts/index'), lamps=[], d=createDistricts({terrain,island,mats,baseMats:mats,lamps});
  for (const set of [[],...UNLOCKS.map(u=>[u]),[...UNLOCKS,'lv1','lv2','lv3','fest']]) { d.on.clear(); set.forEach(u=>d.on.add(u)); d.apply(); }
  d.setDecor(['bench','lamp','planter','flowerbed','arch','statue','easel','flag'].map((k,i)=>({id:k,kind:'decor-'+k,x:70+i*2,z:45,rot:i*.7}))); d.setGathered(['flower-1']);
  assert.ok(check(d.group,'街区')>60); for (const l of lamps) assert.ok(Number.isFinite(l.x+l.y+l.z)); assert.ok(d.decorState.solids.length>=8);
  for (const s of d.decorState.solids) for (const v of Object.values(s)) if (typeof v==='number') assert.ok(Number.isFinite(v));
});
test('どの解放も、街区の見た目を実際に変える', async () => {
  const {createDistricts}=await W('districts/index'), d=createDistricts({terrain,island,mats,baseMats:mats,lamps:[]});
  const look=()=>{ d.apply(); let s=''; d.group.traverse(o=>{ if (o.geometry&&o.name!=='gather') s+=`${o.visible?1:0}:${o.geometry.drawRange.count},`; }); return s; }, state=a=>{ d.on.clear(); a.forEach(u=>d.on.add(u)); return look(); }, base=state([]);
  for (const u of [...UNLOCKS,'fest']) assert.notEqual(state([u]),base,u);
  for (const [a,b] of [[['museum'],['museum','lv1']],[['museum','lv1'],['museum','lv1','lv2']],[['museum','lv1','lv2'],['museum','lv1','lv2','lv3']]]) assert.notEqual(state(b),state(a),b.at(-1));
});
test('地面・水・港・家・草木の頂点も、全部まともな数', async () => {
  const g=await W('ground'), h=await W('harbour'), b=await W('buildings'), f=await W('foliage'), T=new Proxy({},{get:()=>new THREE.Texture()}), root=new THREE.Group(), lamps=[];
  root.add(g.createGround(terrain,T),g.createPaving(terrain,mats),g.createWater(terrain,new THREE.Texture()).group); const p=h.createHarbour(T,mats,mats,island); root.add(p.group,b.createBuildings(mats,p.flowers,lamps),f.createFoliage(terrain,p).group); assert.ok(check(root,'島')>20);
});
