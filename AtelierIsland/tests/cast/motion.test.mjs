import test from 'node:test';import assert from 'node:assert/strict';
import {createMotion,CH,MOTIONS,MOODS,NCH} from '../../src/cast/motion.js';
const {build:perne}=await import('../../src/cast/chars/perne.js'),{build:sepio}=await import('../../src/cast/chars/sepio.js'),{build:ryumi}=await import('../../src/cast/chars/ryumi.js'),{build:mimosa}=await import('../../src/cast/chars/mimosa.js'),{build:grano}=await import('../../src/cast/chars/grano.js'),{build:nocta}=await import('../../src/cast/chars/nocta.js'),{build:player}=await import('../../src/cast/chars/player.js');
const more=await Promise.all(['polka','fuki','loupe','marino','coco','oribe'].map(n=>import(`../../src/cast/chars/${n}.js`).then(m=>m.build)));
const specs=[perne,sepio,ryumi,mimosa,grano,nocta,...more,player].map(b=>b().spec),ok=(p)=>{for(let i=0;i<NCH;i++)if(!Number.isFinite(p[i]))return false;return true;};
const run=(m,s,dt=1/60)=>{for(let t=0;t<s-1e-9;t+=dt)m.update(dt);};

for(const spec of specs){
  test(`${spec.id}: 歩幅と足音が速さに合う`,()=>{
    for(const v of [spec.walk.v0,1.7,3.2]){
      const m=createMotion(spec),steps=[];m.onFootstep(s=>steps.push(s));m.setMotion('walk');m.setSpeed(v);run(m,1);steps.length=0;run(m,4);
      assert.ok(Math.abs(steps.length-m.state.freq*8)<=2,`足音${steps.length} 期待${m.state.freq*8}`);
      for(let i=1;i<steps.length;i++)assert.notEqual(steps[i],steps[i-1],'左右交互');
      assert.ok(v*(spec.walk.duty-(spec.walk.dutyFast||.1)*Math.min(1,Math.max(0,(v-spec.walk.v0)/2)))/m.state.freq<=spec.walk.stride+1e-9,'歩幅の上限');
    }
  });
  test(`${spec.id}: 接地中の足は地面に対して滑らない`,()=>{
    const m=createMotion(spec);m.setMotion('walk');m.setSpeed(1);run(m,1.5);let x=0,seen=0;
    for(const k of [0,1]){let prev=null;for(let i=0;i<240;i++){const v=1+.3*Math.sin(i/30);m.setSpeed(v);const was=m.state.down[k];m.update(1/60);x+=v/60;const w=x+m.pose[k?CH.fRz:CH.fLz];
      if(was&&m.state.down[k]&&prev!==null){assert.ok(Math.abs(w-prev)<.0015,`滑り${w-prev}`);seen++;}prev=m.state.down[k]?w:null;}}
    assert.ok(seen>60);
  });
  test(`${spec.id}: 止まっている時は足音がない`,()=>{const m=createMotion(spec);let n=0;m.onFootstep(()=>n++);run(m,2);m.setMotion('walk');m.setSpeed(0);run(m,3);assert.equal(n,0);});
  test(`${spec.id}: 7つの気持ちは互いに見分けられる姿勢になる`,()=>{
    const face=['eye','arc','lidL','lidR','browV','browL','browR','mo','mc','na','earLa'].map(k=>CH[k]),seen=[];
    for(const mood of MOODS){const m=createMotion(spec);m.state.blinkAt=99;assert.equal(m.setMood(mood),true);run(m,2);seen.push(face.map(i=>m.pose[i]));}
    for(let a=0;a<seen.length;a++)for(let b=a+1;b<seen.length;b++)assert.ok(Math.hypot(...seen[a].map((v,i)=>v-seen[b][i]))>.25,`${MOODS[a]}と${MOODS[b]}が近すぎる`);
  });
  test(`${spec.id}: 動きの切り替えで姿勢が飛ばない`,()=>{
    const m=createMotion(spec);run(m,1);const keys=['hx','hy','hz','ca','na','nb','hLx','hLy','hLz','hRx','hRy','hRz','pRx','pRy','pRz'].map(k=>CH[k]);let prev=Float64Array.from(m.pose);
    for(const mo of ['talk','work','sit','walk','idle']){m.setMotion(mo);for(let i=0;i<50;i++){m.update(1/60);for(const k of keys)assert.ok(Math.abs(m.pose[k]-prev[k])<.16,`${mo} ${k} ${m.pose[k]-prev[k]}`);prev=Float64Array.from(m.pose);}}
  });
  test(`${spec.id}: おかしな時間幅でも数値が壊れない`,()=>{
    const m=createMotion(spec);const odd=[0,NaN,Infinity,-1,undefined,1e-9,10,.5,1/240,.0333];
    for(const mo of MOTIONS)for(const md of MOODS){m.setMotion(mo);m.setMood(md);m.setSpeed(md==='joy'?NaN:2);for(const dt of odd){m.update(dt);assert.ok(ok(m.pose),`${mo}/${md}/${dt}`);}}
  });
}
test('知らない名前は受け付けず、今の状態を保つ',()=>{const m=createMotion(specs[0]);assert.equal(m.setMotion('fly'),false);assert.equal(m.setMood('?'),false);assert.equal(m.state.motion,'idle');assert.equal(m.state.mood,'neutral');});
test('首は可動域を超えない',()=>{const m=createMotion(specs[1]);m.look(9,9,true);run(m,3);assert.ok(Math.abs(m.pose[CH.nb])<=1.05&&Math.abs(m.pose[CH.na])<=.6);});
test('セピオの頬の色は気持ちだけで決まり、真贋の情報を受け取る口がない',()=>{const m=createMotion(specs[1]);run(m,2);const a=m.pose[CH.blush];m.setMood('happy');run(m,2);assert.ok(m.pose[CH.blush]>a+.5);assert.ok(!/truth|altered|original/.test(createMotion.toString()));});

test('歩き方だけで見分けられる: テンポ・左右の揺れ・足の高さ・上下動の組が全員違う',()=>{
  const g=specs.map(spec=>{const m=createMotion(spec);m.setMotion('walk');m.setSpeed(spec.walk.v0);run(m,2);let lo=9,hi=-9,x=0,f=0;for(let i=0;i<120;i++){m.update(1/60);const y=m.pose[CH.hy];lo=Math.min(lo,y);hi=Math.max(hi,y);x=Math.max(x,Math.abs(m.pose[CH.hc]));f=Math.max(f,m.pose[CH.fLy]);}return [m.state.freq/.4,x/.03,f/.03,(hi-lo)/.02];});
  for(let a=0;a<g.length;a++)for(let b=a+1;b<g.length;b++)assert.ok(Math.hypot(...g[a].map((v,i)=>v-g[b][i]))>.6,`${specs[a].id}と${specs[b].id}の歩きが近い`);});
test('揺れもの: 振り向くとショールや小物が遅れて動き、やがて止まる',()=>{const m=createMotion(specs.find(s=>s.id==='mimosa'));run(m,2);m.look(1.1,0,true);let far=0;for(let i=0;i<30;i++){m.update(1/60);far=Math.max(far,Math.abs(m.pose[CH.sb]));}assert.ok(far>.02,`揺れ ${far}`);run(m,4);assert.ok(Math.abs(m.pose[CH.sb])<.05);});
