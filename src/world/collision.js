// 当たり判定。丸い体を、壁・置物・歩けないマスから押し出す。純粋関数。
import {WIDTH, HEIGHT} from './terrain.js';
export const ROOM = {w:10, d:8, h:3.6};

export function pushOut(p, radius, s) {
  if (s.r !== undefined) {
    const dx = p.x-s.x, dz = p.z-s.z, d = Math.hypot(dx,dz), m = s.r+radius;
    if (d < m) { if (d < 1e-6) p.z += m; else { p.x = s.x+dx/d*m; p.z = s.z+dz/d*m; } }
    return;
  }
  const qx = Math.max(s.x0,Math.min(p.x,s.x1)), qz = Math.max(s.z0,Math.min(p.z,s.z1)), dx = p.x-qx, dz = p.z-qz, d = Math.hypot(dx,dz);
  if (d >= radius) return;
  if (d > 1e-6) { p.x = qx+dx/d*radius; p.z = qz+dz/d*radius; return; }
  const e = [p.x-s.x0, s.x1-p.x, p.z-s.z0, s.z1-p.z], i = e.indexOf(Math.min(...e));
  if (i===0) p.x = s.x0-radius; else if (i===1) p.x = s.x1+radius; else if (i===2) p.z = s.z0-radius; else p.z = s.z1+radius;
}
export function collideOutdoor(terrain, solids, x, z, radius) {
  const p = {x:Math.max(1,Math.min(WIDTH-1,x)), z:Math.max(1,Math.min(HEIGHT-1,z))};
  for (let pass=0; pass<3; pass++) {
    for (const s of solids) pushOut(p,radius,s);
    const R = Math.ceil(radius), cx = Math.floor(p.x), cz = Math.floor(p.z);
    // 近いマスから順に。角に引っかからないよう、直接隣り合うマスを先に見る
    for (const [i,k] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]].concat(R>1?[[2,0],[-2,0],[0,2],[0,-2]]:[],[[1,1],[-1,1],[1,-1],[-1,-1]])) {
      const tx = cx+i, tz = cz+k; if (tx<0||tz<0||tx>=WIDTH||tz>=HEIGHT || terrain.walkable[tz*WIDTH+tx]) continue;
      pushOut(p,radius,{x0:tx,z0:tz,x1:tx+1,z1:tz+1});
    }
  }
  return p;
}
export function collideRoom(solids, x, z, radius) {
  const p = {x,z};
  for (let pass=0; pass<3; pass++) {
    for (const s of solids) pushOut(p,radius,s);
    p.x = Math.max(radius+.12,Math.min(ROOM.w-radius-.12,p.x)); p.z = Math.max(radius+.12,Math.min(ROOM.d-radius+(Math.abs(p.x-5)<1-radius?.3:0),p.z));
  }
  return p;
}
/** 家具（回転つき）を、安全側の箱に直す */
export function furnitureSolid(f) { const c = Math.abs(Math.cos(f.rot||0)), s = Math.abs(Math.sin(f.rot||0)), w = (f.w||1)*c+(f.d||1)*s, d = (f.w||1)*s+(f.d||1)*c; return {id:f.id,x0:f.x-w/2,z0:f.z-d/2,x1:f.x+w/2,z1:f.z+d/2}; }
