// 島の元気。まだよみがえっていない区画は色あせ、解放すると中心から色が広がる。
import * as THREE from 'three';
import {U} from '../shading.js';
import {smooth} from '../terrain.js';
const W=56, H=48;
const AREAS = {flowerfield:[[74,22,10.5]],workshop:[[69,54,6.5]],museum:[[56,37,12.5]],archive:[[47.6,37,5]],market:[[75.5,70.5,11.5],[56,55,8]],bridge:[[38,55,9],[24,47,17],[14,68,11]],mimosa:[[70,71,7]],grano:[[76.8,56,7]],nocta:[[91,56,6]],musichall:[[97,57.5,9.5]],portal:[[60.6,15.5,9]],ferry:[[74,88.5,10]],garden:[[88,41,11.5],[73,38,9.5]],sculpture:[[88,23,10.5]],festival:[[56,55,60]]};
export function createLife() {
  const cur=new Float32Array(W*H), goal=new Float32Array(W*H), data=new Uint8Array(W*H*4).fill(255), tex=new THREE.DataTexture(data,W,H); tex.magFilter=tex.minFilter=THREE.LinearFilter; tex.needsUpdate=true;
  let first=true, wave=-1, ox=56, oz=56, last=new Set();
  const write=()=>{ for (let i=0;i<cur.length;i++) data[i*4]=cur[i]*255; tex.needsUpdate=true; };
  return {tex, set(on) {
    const base=.5+.35*Math.min(1,[...on].filter(k=>AREAS[k]).length/14); for (const k of on) if (!last.has(k)&&AREAS[k]) [ox,oz]=AREAS[k][0]; last=new Set(on);
    for (let k=0;k<H;k++) for (let i=0;i<W;i++) { const x=(i+.5)*2, z=(k+.5)*2, dx=Math.max(41-x,x-68,0), dz=Math.max(66-z,0); let v=Math.max(base,1-smooth(0,7,Math.hypot(dx,dz))); for (const id of on) for (const [ax,az,r] of AREAS[id]||[]) v=Math.max(v,1-(1-base)*smooth(r,r+5,Math.hypot(x-ax,z-az))); goal[k*W+i]=v; }
    if (first) { cur.set(goal); first=false; write(); } else wave=0; },
  update(dt) { if (wave<0) return; wave+=dt; let left=false; for (let k=0;k<H;k++) for (let i=0;i<W;i++) { const o=k*W+i, d=goal[o]-cur[o]; if (Math.abs(d)<.003) continue; left=true; if (Math.hypot((i+.5)*2-ox,(k+.5)*2-oz)<wave*9) cur[o]+=d*Math.min(1,dt*2.2); } if (!left||wave>16) { cur.set(goal); wave=-1; } write(); },
  bind(on) { U.uLife.value=on?tex:U.uLife.white; }, dispose() { tex.dispose(); U.uLife.value=U.uLife.white; }};
}
