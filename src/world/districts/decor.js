// 屋外に自由に置く飾り。種類ごとの形を部品から組み、置かれた分をまとめて1つの網にする。
import * as THREE from 'three';
import {Kit, mat4, mul, rbox, cyl, ball, lathe, tube, lumpy, P, bench} from './parts.js';
import {lamp} from '../harbour.js';
import {bird} from './works.js';
export const DECOR_SIZE = {bench:{w:2,d:1},lamp:{w:1,d:1},planter:{w:1,d:1},flowerbed:{w:2,d:2},arch:{w:3,d:1},statue:{w:1,d:1},easel:{w:1,d:1},flag:{w:1,d:1}};
const kindOf = k => String(k||'').replace(/^decor-/,'');
export function createDecor(mats, height, flowerMat, flowerGeos) {
  const group=new THREE.Group(); group.name='decor'; const own=[];
  const clear=()=>{ for (const m of own) m.geometry?.dispose(), m.dispose?.(); own.length=0; group.clear(); };
  function set(list) {
    clear(); const lamps=[], solids=[], k=new Kit(171), blooms={}; const put=(kind,m)=>(blooms[kind]??=[]).push(m);
    for (const d of list||[]) { const kind=kindOf(d.kind); if (!DECOR_SIZE[kind]) continue; const y=height(d.x,d.z), B=mat4(d.x,y,d.z,0,d.rot||0), b=(...a)=>mul(B,mat4(...a)), c=Math.abs(Math.cos(d.rot||0)), s=Math.abs(Math.sin(d.rot||0)), sz=DECOR_SIZE[kind];
      const solid=(w,q)=>{ const W=w*c+q*s, D=w*s+q*c; solids.push({id:d.id,x0:d.x-W/2,z0:d.z-D/2,x1:d.x+W/2,z1:d.z+D/2}); };
      if (kind==='bench') { k.base=B; bench(k,0,0,.05,0,{cushions:[P.coral,P.lilac]}); k.base=null; solid(1.6,.5); }
      else if (kind==='lamp') { const l=lamp(k,d.x,y,d.z,-(d.rot||0)); lamps.push(l); solids.push({id:d.id,x:d.x,z:d.z,r:.16}); }
      else if (kind==='planter') { k.add(rbox(.82,.42,.56,.05),'wood',P.wood,b(0,.22,0)); for (const e of [.1,.34]) k.add(rbox(.86,.05,.6,.02),'metal',P.gold,b(0,e,0)); k.add(lumpy(ball(.3,2),.06,6,2),'leaf','#6b8f57',b(0,.46,0,0,0,0,1.3,.55,.85),{top:'#a7bb72',sway:.2}); for (let i=0;i<7;i++) put(['rose','poppy','cornflower'][i%3],b(-.3+i*.1,.3,(i%3-1)*.13,0,i,0,.8)); solid(.86,.6); }
      else if (kind==='flowerbed') { for (let i=0;i<12;i++) { const a=i/12*6.283; k.add(rbox(.46,.24,.2,.07),'stone',i%2?'#d9ccb4':'#cbbca2',b(Math.cos(a)*.86,.08,Math.sin(a)*.86,0,Math.PI/2-a)); } k.add(cyl(.84,.84,.16,20),'felt','#7a5b44',b(0,.06,0)); for (let i=0;i<26;i++) { const a=i*2.4, R=.13*Math.sqrt(i); put(i<6?'sunflower':i<14?'rose':i<20?'iris':'cornflower',b(Math.cos(a)*R,.12,Math.sin(a)*R,0,(i%3-1)*.3-(d.rot||0),0,i<6?.85:.9)); } solids.push({id:d.id,x:d.x,z:d.z,r:.92}); }
      else if (kind==='arch') { for (const e of [-1,1]) { for (const q of [-.2,.2]) k.add(cyl(.04,.045,2.1,6),'wood',P.cream,b(e*1.2,1.05,q)); for (let i=0;i<5;i++) k.add(rbox(.04,.04,.42,.01),'wood',P.cream,b(e*1.2,.35+i*.4,0)); const X=e*1.2, p=[d.x+Math.cos(d.rot||0)*X,d.z-Math.sin(d.rot||0)*X]; solids.push({id:d.id,x:p[0],z:p[1],r:.24}); for (let i=0;i<5;i++) k.add(lumpy(ball(.19,1),.05,7,i),'leaf','#668b55',b(e*(1.2+.04*(i%2)),.35+i*.42,.02,0,i,0,.95),{top:'#a7bb72',sway:.15}); } for (const q of [-.2,.2]) k.add(tube(Array.from({length:9},(_,i)=>{const a=i/8*Math.PI;return[-Math.cos(a)*1.2,2.1+Math.sin(a)*.72,q];}),.04,18,6),'wood',P.cream,B); for (let i=0;i<9;i++) { const a=i/8*Math.PI; k.add(lumpy(ball(.2,1),.05,7,i),'leaf','#668b55',b(-Math.cos(a)*1.2,2.1+Math.sin(a)*.74,0),{top:'#a7bb72',sway:.15}); } for (let i=0;i<20;i++) { const a=i/19*Math.PI, side=i%2?1:-1; k.add(lumpy(ball(.065,1),.02,9,i),'felt',i%3?'#ec9aa8':'#fbe3d3',i<14?b(-Math.cos(a*1.3)*1.2,2.1+Math.max(0,Math.sin(a*1.3))*.8+.05,side*.17+.06):b(side*1.2,.5+(i-14)*.26,.2)); } }
      else if (kind==='statue') { k.add(rbox(.72,.16,.72,.04),'marble','#dcd4c4',b(0,.08,0)); k.add(rbox(.52,.62,.52,.05),'marble','#ece6d8',b(0,.46,0)); k.add(rbox(.66,.1,.66,.03),'marble','#f4efe4',b(0,.82,0)); bird(k,b(0,.86,0,0,-.4),1.5); solid(.74,.74); }
      else if (kind==='easel') { for (const e of [-1,1]) k.add(cyl(.024,.03,1.5,6),'wood',P.wood,b(e*.22,.72,.06,-.13,0,e*-.13)); k.add(cyl(.024,.028,1.45,6),'wood',P.dark,b(0,.7,-.24,.2)); k.add(rbox(.72,.05,.12,.02),'wood',P.dark,b(0,.58,.17)); k.add(rbox(.72,.56,.05,.02),'paint','#fbf1dd',b(0,.9,.14,-.13)); k.add(rbox(.64,.24,.012,.004),'paint',P.sky,b(0,1.02,.155,-.13)); k.add(rbox(.64,.2,.012,.004),'paint','#8aab74',b(0,.8,.183,-.13)); k.add(ball(.05,1),'paint',P.coral,b(.16,1.04,.165,0,0,0,1,1,.3)); solid(.7,.5); }
      else { k.add(cyl(.045,.06,3.1,7),'wood',P.cream,b(0,1.55,0)); k.add(ball(.09,1),'metal',P.gold,b(0,3.14,0)); k.add(lathe([[0,0],[.24,0],[.2,.14],[.07,.18],[0,.18]],10),'stone',P.stone,b()); k.add(new THREE.PlaneGeometry(1.05,.66,8,3).translate(.53,0,0),'cloth',P.coral,b(.03,2.72,0),{sway:x=>x*1.2}); k.add(new THREE.PlaneGeometry(1.05,.18,8,1).translate(.53,0,.006),'cloth',P.cream,b(.03,2.72,0),{sway:x=>x*1.2}); solids.push({id:d.id,x:d.x,z:d.z,r:.2}); }
    }
    if (Object.keys(k.b).length) { const g=k.build(mats); for (const m of [...g.children]) { group.add(m); own.push(m); } }
    for (const [kind,ms] of Object.entries(blooms)) { const m=new THREE.InstancedMesh(flowerGeos(kind),flowerMat,ms.length); ms.forEach((q,i)=>m.setMatrixAt(i,q)); m.castShadow=true; m.receiveShadow=true; m.computeBoundingSphere(); group.add(m); own.push({dispose:()=>m.dispose()}); }
    return {lamps, solids};
  }
  return {group, set};
}
