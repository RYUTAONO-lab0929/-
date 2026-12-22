import test from 'node:test';import assert from 'node:assert/strict';import {register} from 'node:module';
register('./hooks.mjs',import.meta.url);
const THREE=await import('three'),{createCharacter,CAST_IDS,MOTIONS,MOODS}=await import('../../src/cast/index.js');
const finite=(c)=>{c.group.updateMatrixWorld(true);let good=true;c.group.traverse(o=>{for(const v of o.matrixWorld.elements)if(!Number.isFinite(v))good=false;});return good;};
const box=(c)=>{const m=c.group.children[0],b=new THREE.Box3(),v=new THREE.Vector3(),n=m.geometry.attributes.position.count;c.group.updateMatrixWorld(true);m.skeleton.update();for(let i=0;i<n;i+=3){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);b.expandByPoint(v);}return b;};

test('契約どおりの4人がそろう',()=>assert.deepEqual([...CAST_IDS],['perne','sepio','ryumi','player']));
test('知らないidは断る',()=>assert.throws(()=>createCharacter('nobody')));
for(const id of CAST_IDS){
  test(`${id}: 形・大きさ・予算`,()=>{
    const c=createCharacter(id);for(const k of ['setMotion','setMood','setSpeed','lookAt','onFootstep','update','dispose'])assert.equal(typeof c[k],'function',k);
    assert.ok(c.height>=1.1&&c.height<=1.5);const b=box(c);assert.ok(b.min.y>-.02&&b.min.y<.03,`足元 ${b.min.y}`);assert.ok(Math.abs(b.max.y-c.height)<.09,`身長 ${b.max.y} / ${c.height}`);
    let tri=0,draw=0;c.group.traverse(o=>{if(o.isMesh){draw++;tri+=o.geometry.index.count/3;}});assert.ok(tri<=61000,`三角形 ${tri}`);assert.ok(draw<=25);
    const w=c.group.children[0].geometry.attributes.skinWeight;for(let i=0;i<w.count;i+=17)assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-4);c.dispose();
  });
  test(`${id}: どの動きと気持ちでも骨が有限で、床に沈まない`,()=>{
    const c=createCharacter(id);for(const m of MOTIONS){c.setMotion(m);for(const f of MOODS){c.setMood(f);for(const dt of [.016,.1,NaN,3,0,.033])c.update(dt);assert.ok(finite(c),`${m}/${f}`);}c.setMood('neutral');for(let i=0;i<40;i++)c.update(.033);assert.ok(box(c).min.y>-.05,`${m}: ${box(c).min.y}`);}c.dispose();
  });
  test(`${id}: 見る・やめる・壊れた座標`,()=>{const c=createCharacter(id);c.group.position.set(5,0,5);c.group.rotation.y=.7;for(const v of [{x:9,y:1,z:5},{x:5,y:1,z:5},{x:NaN,y:0,z:0},null,{x:5,y:40,z:5.2}]){c.lookAt(v);for(let i=0;i<30;i++)c.update(.033);assert.ok(finite(c));}c.dispose();});
}
test('左を見ると頭が左へ向く',()=>{const c=createCharacter('perne');c.lookAt({x:3,y:1,z:3});for(let i=0;i<60;i++)c.update(.033);c.group.updateMatrixWorld(true);const d=new THREE.Vector3(0,0,1).transformDirection(c.bones.head.matrixWorld);assert.ok(d.x>.4&&d.z>0);c.dispose();});
test('座面の高さに合わせて座れる',()=>{const c=createCharacter('player');c.setMotion('sit');for(let i=0;i<90;i++)c.update(.033);const a=c.bones.hips.position.y;c.setSeatHeight(.45);for(let i=0;i<30;i++)c.update(.033);assert.ok(Math.abs(c.bones.hips.position.y-a-(.45-c.seatHeight))<.02);c.dispose();});
test('形は使い回し、全員片付けたら手放す',()=>{const a=createCharacter('player',{color:'#3366aa'}),b=createCharacter('player'),g=a.group.children[0].geometry;assert.equal(g,b.group.children[0].geometry);assert.notEqual(a.group.children[0].material,b.group.children[0].material);let gone=0;g.addEventListener('dispose',()=>gone++);const s=new THREE.Scene();s.add(a.group,b.group);a.dispose();a.dispose();assert.equal(gone,0);assert.equal(a.group.parent,null);b.update(.016);b.dispose();assert.equal(gone,1);a.update(.016);});
test('絵の道具がなくても作れ、渡せばそれを使う',()=>{let asked=0;const c=createCharacter('perne',{createCanvas:()=>{asked++;return null;}});assert.equal(asked,1);c.dispose();});
