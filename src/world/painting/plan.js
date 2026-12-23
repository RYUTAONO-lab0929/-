// 絵画世界の間取り。岸の形、高さ、当たり判定、発見点、原画と同じ構図の視点。three も DOM も使わない純粋な計算。
export const SIZE = {w:48, d:40};
export const PRINT = {w:2400, h:1613};                       // 構図を測る方眼（所蔵画像の画素数と同じ縦横比）
const FOV = 40, HORIZON = 1186, EYE = [24,3.4,28];
const T = Math.tan(FOV*Math.PI/360), PITCH = Math.atan((HORIZON/PRINT.h-.5)*2*T), CP = Math.cos(PITCH), SP = Math.sin(PITCH);
export const VIEW = {position:EYE, target:[EYE[0], EYE[1]+SP*20, EYE[2]-CP*20], fov:FOV};
/** 方眼の(px,py)を、視点から北へ D m の所へ置く。視点に立つと、必ず方眼どおりに重なる */
export function unproject(px, py, D, out) {
  const X = (px/PRINT.w*2-1)*T*PRINT.w/PRINT.h, Y = (1-2*py/PRINT.h)*T, k = D/(CP-Y*SP);
  out.x = EYE[0]+X*k; out.y = EYE[1]+(Y*CP+SP)*k; out.z = EYE[2]-D; return out;
}
/** その行の視線が高さ h の水面に届く距離。届かなければ Infinity */
export function reach(py, h=0) { const Y = (1-2*py/PRINT.h)*T, s = (Y*CP+SP)/(CP-Y*SP); return s<-1e-4 ? (h-EYE[1])/s : Infinity; }

export function rng(seed) { let a = seed>>>0; return () => { a = a+0x6D2B79F5>>>0; let t = Math.imul(a^a>>>15,1|a); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export const smooth = (a,b,x) => { const t = Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
const wob = (x,z) => Math.sin(x*.9+z*.37)*.5+Math.sin(z*1.13-x*.41+2)*.3+Math.sin(x*2.3+z*1.9)*.2;

// 岸：太い線分の集まり。dist は水ぎわからの内側の距離（水の上は負）
const LAND = [[10,31,38,31,10.4],[6,27,5.8,14,4],[42,27,41,14.5,3],[13,24.4,12.6,23.6,4.3],[20.5,26,21.5,25,4.6],[27.4,23.6,30,23.2,4.6],[36.6,24,36,22,2.9],[35.6,21,33,17.4,1.6]];
export const PIER = {x0:11.4,x1:13.2,z0:11.4,z1:21.5,y:.78};
function seg(x,z,s) { const dx=s[2]-s[0], dz=s[3]-s[1], t=Math.max(0,Math.min(1,((x-s[0])*dx+(z-s[1])*dz)/(dx*dx+dz*dz||1))), qx=x-s[0]-dx*t, qz=z-s[1]-dz*t; return {d:s[4]-Math.hypot(qx,qz), qx, qz}; }
export function landDistance(x,z) { let d=-1e9; for (const s of LAND) d=Math.max(d,seg(x,z,s).d); return d; }
const pierDistance = (x,z) => Math.min(x-PIER.x0,PIER.x1-x,z-PIER.z0,PIER.z1-z);
export function groundHeight(x,z) {
  const d = landDistance(x,z); if (d<0) return Math.max(-1.6,d*.3);
  return smooth(0,5,d)*.62+d*.012+wob(x,z)*.05*smooth(.6,2.5,d)+1.5*smooth(4.8,1.1,Math.hypot(x-24,(z-29.6)*1.05));
}
export function heightAt(x,z) { const g = groundHeight(x,z); return pierDistance(x,z)>=0 ? Math.max(g,g+(PIER.y-g)*smooth(1.2,-.9,landDistance(x,z))) : g; }
export const surfaceAt = (x,z) => pierDistance(x,z)>=0 && landDistance(x,z)<.8 ? 'wood' : Math.hypot(x-24,z-29.6)<3.4 || (x<11&&z<18) ? 'stone' : 'sand';

// 岩 [x,z,半径,高さ]
export const ROCKS = [
  [2.9,13.2,1.25,2.7],[8.3,12.9,1.15,2.5],[5.5,11.1,1.5,2.9],[2.6,17.6,1,1.2],[9,21.8,.8,.8],[16.2,22,.85,.8],[18.3,22.6,.5,.45],[26.8,31,.6,.8],[21.4,30.6,.65,.75],
  [32.2,21.4,.75,.75],[43.6,16.4,.8,1],[45.7,25.4,1.3,1.9],[43.6,30.6,1.1,1.4],[2.4,24.6,1.2,1.9],[4.4,37.1,.9,1.1],[43.8,36.9,.9,1],[34.6,29.4,.6,.55],[14,30.2,.55,.5]];
export const PINES = [[2.6,30.6,4.6],[4.8,34.4,3.4],[45.2,34,4.8]];
export const BEACHED = {x:39.2,z:24.2,rot:.95,len:7.4};      // 浜に上げた押送舟
export const GATE = {x:28.6,z:34.4};
const c = Math.cos(BEACHED.rot), s = Math.sin(BEACHED.rot);
export const SOLIDS = [...ROCKS.map(([x,z,r])=>({x,z,r:r*.92})), ...PINES.map(([x,z])=>({x,z,r:.35})),
  ...[-3,-2,-1,0,1,2,3].map(t=>({x:BEACHED.x+c*t,z:BEACHED.z-s*t,r:.85-Math.abs(t)*.13})),
  {x:GATE.x-1.45,z:GATE.z,r:.24},{x:GATE.x+1.45,z:GATE.z,r:.24},{x:20.6,z:33.6,r:.3},{x:28.9,z:20.5,r:.4}];
const free = (x,z,r) => x>=r+.59&&x<=SIZE.w-r-.59&&z>=r+.59&&z<=SIZE.d-r-.59&&(pierDistance(x,z)>=r-1e-6||landDistance(x,z)>=r+.22-1e-6)&&SOLIDS.every(o=>Math.hypot(x-o.x,z-o.z)>=o.r+r-1e-6);
/** 岸と桟橋の外、岩の中には入れない。境では沿って滑る */
export function collide(x,z,r=.3) {
  let px = Number.isFinite(x)?x:24, pz = Number.isFinite(z)?z:34.5; const need = r+.22;
  for (let pass=0; pass<6; pass++) {
    let moved = false;
    for (const o of SOLIDS) { const dx=px-o.x, dz=pz-o.z, m=o.r+r, d=Math.hypot(dx,dz); if (d<m-1e-9) { moved=true; if (d<1e-6) pz=o.z+m; else { px=o.x+dx/d*m; pz=o.z+dz/d*m; } } }
    px=Math.max(r+.6,Math.min(SIZE.w-r-.6,px)); pz=Math.max(r+.6,Math.min(SIZE.d-r-.6,pz));
    if (pierDistance(px,pz)>=r-1e-9 || landDistance(px,pz)>=need-1e-9) { if (!moved) break; continue; }
    // いちばん近い足場へ戻す
    let best=1e9, bx=px, bz=pz;
    for (const q of LAND) { const {d,qx,qz}=seg(px,pz,q), k=need-d, l=Math.hypot(qx,qz)||1; if (k<best) { best=k; bx=px-qx/l*k; bz=pz-qz/l*k; } }
    const cx=Math.max(PIER.x0+r,Math.min(PIER.x1-r,px)), cz=Math.max(PIER.z0+r,Math.min(PIER.z1-r,pz)), k=Math.hypot(cx-px,cz-pz); if (k<best) { bx=cx; bz=cz; }
    px=bx; pz=bz;
  }
  // 岩と水のすき間に押しこまれたら、近くの空いた足場を探す
  if (!free(px,pz,r)) for (let q=.1;q<6;q+=.1) for (let i=0;i<20;i++) { const x=px+Math.cos(i*.314159)*q, z=pz+Math.sin(i*.314159)*q; if (free(x,z,r)) return {x,z}; }
  return {x:px,z:pz};
}
export const FIND = ['viewpoint','boat','foam','fuji','shell-cave'];
export const POINTS = [
  {id:'viewpoint',kind:'find',x:24,z:29.6,r:1.2,label:'原画と同じ景色を見る'},
  {id:'boat',kind:'find',x:36.6,z:23.4,r:1.4,label:'押送舟をしらべる'},
  {id:'foam',kind:'find',x:12.3,z:12.7,r:1.2,label:'つめのような波がしらを見る'},
  {id:'fuji',kind:'find',x:28,z:20.8,r:1.3,label:'波のむこうの富士を見る'},
  {id:'shell-cave',kind:'find',x:5.6,z:13.5,r:1.3,label:'貝の岩かげをのぞく'},
  {id:'about',kind:'sign',x:20.6,z:34.3,r:1.2,label:'「この世界について」を読む'},
  {id:'exit',kind:'exit',x:28.6,z:35.2,r:1.4,label:'掛け軸をくぐって帰る'}];
const N = Math.PI, at = (id,heading=N) => { const p=POINTS.find(o=>o.id===id); return {x:p.x,z:p.z,heading}; };
export const SPOTS = {entry:{x:24,z:34.8,heading:N}, exit:at('exit',0), sign:at('about'), viewpoint:at('viewpoint'), boat:at('boat',2.2), foam:at('foam',2.6), fuji:at('fuji',2.9), 'shell-cave':at('shell-cave')};
export const NOTICE = {title:'この世界について', lines:['葛飾北斎「冨嶽三十六景 神奈川沖浪裏」をもとに、想像で組み立てた岸です。','原画に岸や桟橋は描かれていません。波と舟も、遊べる形に作り直しています。','本物の絵は、図録でじっくり見てください。']};
