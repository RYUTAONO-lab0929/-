// 島の地形。DOM・three・現在時刻・Math.randomに触らない純粋関数だけ。同じseedなら必ず同じ島になる。
// 高さは0.5mごとの格子点(heights)、種類は1mごとのマス(tiles)で持つ。海面はy=0。
export const WIDTH = 112, HEIGHT = 96, SECTION = 16;
export const TILE = {deep:0, sea:1, sand:2, grass:3, stone:4, wood:5, river:6, cliff:7, rock:8};
export const GROUND_Y = 0.9;   // 港や家の地面の高さ
export const STEP_Y = 1.6;     // 段差1つ分
const NX = WIDTH * 2 + 1, NZ = HEIGHT * 2 + 1;

// 手で作った場所。どのseedでも同じ。
export const HARBOUR = {
  quay:{x0:54, z0:78, x1:66, z1:87}, pier:{x0:55, z0:87, x1:58, z1:94}, basin:{x0:46, z0:82, x1:54, z1:97},
  gallery:{x0:55, z0:67.6, x1:65, z1:75}, home:{x0:42.5, z0:69.6, x1:48.5, z1:74.6},
};
export const ROADS = [
  {w:1.5, pts:[[60,79],[60,75.4]]},
  {w:1.25, pts:[[57,79],[53.4,77.2],[49.5,77.2],[45.5,76.4],[45.5,75]]},
  {w:1.25, pts:[[53.4,77.2],[52,72],[51.6,66],[53.4,61],[56,56]]},               // 港 → 広場
  {w:2.6, pts:[[56,52],[56,41]]},                                               // 広場 → 大美術館の大階段
  {w:1.2, pts:[[65,79.6],[69,77.4],[71,74],[72,72.6]]},                         // 港 → 商店街
  {w:1.7, pts:[[67.6,72.4],[84,72.4]]},                                         // 商店街
  {w:1.0, pts:[[67.6,72.4],[66.9,68],[66.7,62],[66.6,57]]},                     // 商店街 → 工房
  {w:1.0, pts:[[71,75],[73.6,80],[74,87.5]]},                                   // 商店街 → 連絡船
  {w:1.45, pts:[[56,56],[66,56.8],[80,56.8]]},                                  // 広場 → 工房
  {w:1.0, pts:[[80,56.8],[83,60],[92,60],[95.2,60.6]]},                         // 工房 → 音楽堂
  {w:.95, pts:[[84,72.4],[84,66],[83,60]]},
  {w:.9, pts:[[80,56.8],[80.4,50],[80.4,46.6]]},                                // 工房 → 湖畔
  {w:1.0, pts:[[56,41.4],[66,41],[80.4,42.6],[80.4,46.6],[92,46.6]]},           // 大美術館 → 庭園 → 湖畔
  {w:1.0, pts:[[66,41],[66.2,34],[67.4,29],[74.6,28.4],[81,27]]},               // 庭園 → 花畑
  {w:.9, pts:[[74.6,28.4],[74.6,17.4]]},                                        // 花畑の中の道
  {w:.9, pts:[[67.4,29],[65,22],[61.6,17.4]]},                                  // 花畑 → みはらしの丘
  {w:.95, pts:[[81,27],[86,27.6],[91.5,26],[92,21.4],[87.5,19.4],[83.4,21.4],[81,27]]}, // 彫刻の森をめぐる道
  {w:.9, pts:[[92,46.6],[95.4,42],[95.6,34],[91.5,26]]},                        // 湖の東
  {w:1.0, pts:[[56,56],[47,55.2],[38,55],[29,55.6],[22,57]]},                   // 石橋 → 西
  {w:.9, pts:[[28,55.6],[25,50],[24,40]]},                                      // 果樹園
  {w:.85, pts:[[22,57],[17,64],[14,72]]},                                       // 西の浜
];
export const PLAZAS = [{x:56,z:55,r:7},{x:56,z:41.4,r:4.4},{x:22,z:57,r:2.2},{x:75,z:56.4,r:2.6},{x:95.2,z:60.8,r:3.6},{x:60.6,z:16,r:2.4},{x:74,z:86.4,r:1.8},{x:87.6,z:23.6,r:1.6},{x:92.6,z:46.4,r:1.7}];
export const BRIDGE = {x0:33, x1:43, z:55, w:3, rise:.75};
export const BRIDGES = [BRIDGE, {x0:84.2, x1:90.4, z:60, w:2.4, rise:.42}, {x0:82.4, x1:88, z:46.6, w:2, rise:.5, wood:true}];
export const FERRY_PIER = {x0:72.6, z0:87, x1:75.4, z1:94};
export const LAKE = {x:88, z:38.2, rx:6, rz:4, y:2.18};
export const lakeDist = (x,z) => { const a = Math.atan2((z-LAKE.z)/LAKE.rz,(x-LAKE.x)/LAKE.rx), k = 1+.07*Math.sin(a*3+.6)+.05*Math.sin(a*5+2), u = (x-LAKE.x)/LAKE.rx, v = (z-LAKE.z)/LAKE.rz; return (Math.hypot(u,v)-k)*4.6; };
// 平らにならした場所。h は南端、h2 があれば北端の高さ
export const PADS = [
  {id:'plaza', x0:47.5, z0:48.6, x1:65.6, z1:59.4, h:2.5, m:4.6},
  {id:'museum', x0:46.6, z0:28.8, x1:65.4, z1:44.2, h:4.1, m:5},
  {id:'park', x0:65, z0:31, x1:79.6, z1:44.4, h:4.1, m:5},
  {id:'workshop', x0:65, z0:47.8, x1:81.4, z1:59, h:2.5, m:4.6},
  {id:'market', x0:66, z0:64.6, x1:85, z1:79, h:GROUND_Y, m:4},
  {id:'flowerfield', x0:66.6, z0:16.4, x1:81, z1:29, h:3.3, h2:4.9, m:5},
  {id:'lookout', x0:57, z0:11.4, x1:64.4, z1:18.6, h:4.1, m:5.4},
  {id:'lake', x0:80.6, z0:33.4, x1:96.6, z1:48.6, h:2.5, m:5},
  {id:'sculpture', x0:81.4, z0:16.4, x1:96, z1:29.4, h:2.5, m:4.6},
  {id:'musichall', x0:89.6, z0:48.6, x1:101, z1:65, h:1.3, m:4.4},
  {id:'bridge-e', x0:43.4, z0:52, x1:48, z1:58, h:2.5, m:3.4},
  {id:'bridge-w', x0:17, z0:49.4, x1:32.6, z1:59.4, h:2.5, m:4.4},
  {id:'orchard', x0:17.4, z0:36, x1:31, z1:47.4, h:2.5, m:4.4},
];
/** 手で作った区画。自動の木や草むらを置かない */
export const BUILT = [
  {x0:42.6,z0:56.6,x1:48,z1:61.5},
  {x0:47,z0:47.4,x1:81.6,z1:62.4}, {x0:47,z0:29,x1:80,z1:47.4}, {x0:66,z0:63,x1:86,z1:81}, {x0:66.4,z0:15.4,x1:81.4,z1:30},
  {x0:56.4,z0:9,x1:65,z1:20}, {x0:80,z0:33,x1:97,z1:49}, {x0:81,z0:16,x1:96.6,z1:29.6}, {x0:89,z0:48.4,x1:101.6,z1:65}, {x0:69,z0:80,x1:80,z1:96}, {x0:17,z0:49,x1:33,z1:60}, {x0:17,z0:35.6,x1:31.4,z1:48},
];

const clamp = (v,a,b) => v < a ? a : v > b ? b : v;
const mix = (a,b,t) => a + (b-a)*t;
export const smooth = (a,b,v) => { const t = clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); };
export function rng(seed) { let a = (seed ^ 0x9e3779b9) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ a>>>15, 1|a); t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14)>>>0)/4294967296; }; }
function hash(x,z,s) { let h = Math.imul(x,374761393) ^ Math.imul(z,668265263) ^ Math.imul(s|0,1274126177); h = Math.imul(h ^ h>>>13,1274126177); return ((h ^ h>>>16)>>>0)/4294967296; }
export function noise(x,z,s) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x-xi, fz = z-zi, u = fx*fx*(3-2*fx), v = fz*fz*(3-2*fz);
  return mix(mix(hash(xi,zi,s),hash(xi+1,zi,s),u), mix(hash(xi,zi+1,s),hash(xi+1,zi+1,s),u), v)*2-1;
}
const fbm = (x,z,s) => noise(x,z,s)*.6 + noise(x*2.1+7,z*2.1+3,s+11)*.28 + noise(x*4.3,z*4.3,s+23)*.12;
const smin = (a,b,k) => { const h = clamp(.5+.5*(b-a)/k,0,1); return mix(b,a,h) - k*h*(1-h); };
export function segDist(px,pz,a,b) {
  const dx = b[0]-a[0], dz = b[1]-a[1], t = clamp(((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  return {d:Math.hypot(px-a[0]-dx*t, pz-a[1]-dz*t), t};
}
export function pathDist(px,pz,pts) {
  let best = {d:1e9,t:0,i:0};
  for (let i=0;i<pts.length-1;i++) { const r = segDist(px,pz,pts[i],pts[i+1]); if (r.d<best.d) best = {d:r.d,t:r.t,i}; }
  return best;
}
const BOUNDS = ROADS.map(r => ({x0:Math.min(...r.pts.map(p=>p[0])),x1:Math.max(...r.pts.map(p=>p[0])),z0:Math.min(...r.pts.map(p=>p[1])),z1:Math.max(...r.pts.map(p=>p[1]))}));
export const roadDist = (x,z) => { let d = 1e9; for (let i=0;i<ROADS.length;i++) { const r = ROADS[i], b = BOUNDS[i], dx = Math.max(b.x0-x,x-b.x1,0), dz = Math.max(b.z0-z,z-b.z1,0); if (Math.sqrt(dx*dx+dz*dz)-r.w < d) d = Math.min(d, pathDist(x,z,r.pts).d - r.w); } for (const p of PLAZAS) d = Math.min(d, Math.hypot(x-p.x,z-p.z)-p.r); return d; };
export const inRect = (x,z,r,m=0) => x>=r.x0-m && x<=r.x1+m && z>=r.z0-m && z<=r.z1+m;
const rectDist = (x,z,r) => { const dx = Math.max(r.x0-x,x-r.x1), dz = Math.max(r.z0-z,z-r.z1); return dx<0&&dz<0 ? Math.max(dx,dz) : Math.hypot(Math.max(dx,0),Math.max(dz,0)); };
// 1なら完全に固定、0ならseed任せ
const fixedMask = (x,z) => 1 - smooth(0,9, rectDist(x,z,{x0:36,z0:62,x1:72,z1:96}));

export function generateTerrain(seed = 1) {
  seed = seed|0;
  // 雑音。mx,mz は「固定するか」を決める場所
  const n2 = (x,z,f,salt,mx=x,mz=z) => { const m = fixedMask(mx,mz), a = m<1 ? fbm(x*f,z*f,seed*17+salt) : 0, b = m>0 ? fbm(x*f,z*f,90210+salt) : 0; return mix(a,b,m); };
  // 川。河口と橋の近くは固定
  const j = i => (hash(i,5,seed)-.5)*4;
  const river = [[52+j(1),14],[49+j(2),20],[42+j(3),27],[39+j(4),36],[37+j(5)*.4,45],[38,55],[37.5,63],[38.5,71],[37.5,79],[38,86],[39,95]];
  const brook = [[87,41.6],[85.2,46.6],[85.4,53],[87.3,60],[87.4,72],[89+j(10),82],[90+j(11),94]];
  const heights = new Float32Array(NX*NZ), land = new Float32Array(NX*NZ);
  const elev = (x,z,s) => {
    const north = 1 - z/HEIGHT;
    let e = 4.4*smooth(6,31,s)*(.22+.95*north) + n2(x,z,.055,41)*.75*smooth(6,16,s) - .1;
    const flat = 1 - smooth(0,15, rectDist(x,z,{x0:33,z0:66.5,x1:78,z1:96}));
    e = mix(e, 0, flat);
    return clamp(e,0,3.4);
  };
  const terrace = e => { const f = Math.floor(e), t = e-f; return GROUND_Y + STEP_Y*(f + smooth(.86,1,t) + t*.05); };
  for (let k=0;k<NZ;k++) for (let i=0;i<NX;i++) {
    const x = i/2, z = k/2, o = k*NX+i;
    const w = x - (6.5 + n2(3,z,.09,1,x,z)*4), e = (WIDTH-6.5 + n2(9,z,.09,2,x,z)*4) - x, no = z - (6 + n2(x,3,.1,3,x,z)*3.4);
    let so = (90.6 + n2(x,9,.1,4,x,z)*2) - z;
    let s = smin(smin(w,e,9), smin(no,so,9), 9);
    const rocky = smooth(26,10,z) + (z>74 && (x<20||x>94) ? .7 : 0);
    s += n2(x,z,.35,5)*.5*rocky;
    // 港の船だまりと岸壁
    const basin = -rectDist(x,z,{x0:46.6,z0:82,x1:54,z1:99});
    const spit = rectDist(x,z,{x0:42.5,z0:74,x1:46,z1:89.5});
    if (z>70 && x>40 && x<58) s = Math.max(s, 2.2-spit*1.1);
    let h = s<0 ? Math.max(-2.6, s*(.3+rocky*.5)) : Math.min(GROUND_Y, s*(.22+rocky*.5));
    const el = elev(x,z,s), rd = roadDist(x,z);
    if (s>4) { const t = terrace(el), ramp = GROUND_Y + STEP_Y*clamp(el-.35,0,3.2); h = Math.max(h, mix(t, ramp, 1-smooth(.6,3.4,rd))); }
    else if (s>0) h = Math.max(h, Math.min(GROUND_Y, h));
    { let sum=0, top=0, mix2=0; for (const p of PADS) { const d=rectDist(x,z,p); if (d>=p.m) continue; const w=1-smooth(0,p.m,Math.max(0,d)), y=p.h2===undefined?p.h:mix(p.h2,p.h,clamp((z-p.z0)/(p.z1-p.z0),0,1)); sum+=w*w; mix2+=w*w*y; top=Math.max(top,w); }
      if (top>0 && s>0) h = mix(h, mix2/sum, top*smooth(0,3,s)); }
    { const d=lakeDist(x,z); if (d<1.2) h = mix(h, LAKE.y-1.1, 1-smooth(-1.3,.5,d)); }
    // 岸壁の外側は垂直に落とす（石積みの模型で隠れる）
    if (inRect(x,z,{x0:54.5,z0:78,x1:66,z1:86.5})) h = GROUND_Y - .02;
    else if (z>86.5 && x>=54 && x<=60) h = Math.min(h, -1.7);
    else if (z>86.5 && x>60 && x<67) h = Math.min(h, mix(-1.7, GROUND_Y-.02-(z-87)*.24, smooth(60,64.5,x)));
    if (basin>0 && x<54.5 && z>82.3) h = Math.min(h, mix(.2,-1.8, smooth(0,1.6, Math.min(x-46.6, 9)+ (x>50?9:0))));
    if (basin>-.01 && z<=82.3 && z>=82 && x>=47.5 && x<=54) h = GROUND_Y-.02;
    heights[o] = h; land[o] = s;
  }
  const hAt0 = (x,z) => sample(heights,x,z);
  // 川床：下流に向かって水面が必ず下がるように
  const makeStream = (pts,wide) => {
    const out = [];
    for (let i=0;i<pts.length-1;i++) { const L = Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]), c = Math.ceil(L/.8);
      const p0 = pts[Math.max(0,i-1)], p1 = pts[i], p2 = pts[i+1], p3 = pts[Math.min(pts.length-1,i+2)];
      for (let q=0;q<c;q++) { const t=q/c, cr = a => .5*((2*p1[a])+(-p0[a]+p2[a])*t+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t*t+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t*t*t);
        out.push({x:cr(0), z:cr(1), w:wide(i+t), y:0}); } }
    let y = 99;
    for (const p of out) { y = Math.min(y, Math.max(.02, hAt0(p.x,p.z)-.32)); p.y = y; }
    return out;
  };
  const streams = [makeStream(river, i => i<4?1.2:i<8?1.7:1.7+(i-8)*1.6), makeStream(brook, i => .9+i*.25)];
  const riverMask = new Uint8Array(NX*NZ);
  for (const st of streams) for (const p of st) { const R = p.w+2;
    for (let k=Math.max(0,Math.floor((p.z-R)*2)); k<=Math.min(NZ-1,(p.z+R)*2); k++) for (let i=Math.max(0,Math.floor((p.x-R)*2)); i<=Math.min(NX-1,(p.x+R)*2); i++) {
      const d = Math.hypot(i/2-p.x,k/2-p.z), o = k*NX+i, bed = p.y - .75, bank = mix(bed, Math.max(heights[o],p.y+.12), smooth(p.w-.5,p.w+.9,d));
      if (d<p.w+.9) heights[o] = Math.min(heights[o], bank);
      if (d<p.w && land[o]>0) riverMask[o] = 1;
    } }
  // マス
  const N = WIDTH*HEIGHT, tiles = new Uint8Array(N), level = new Uint8Array(N), walkable = new Uint8Array(N);
  for (let z=0;z<HEIGHT;z++) for (let x=0;x<WIDTH;x++) {
    const o = z*WIDTH+x, cx = x+.5, cz = z+.5, h = hAt0(cx,cz), s = land[(z*2+1)*NX+x*2+1];
    const a = hAt0(x,z), b = hAt0(x+1,z), c = hAt0(x,z+1), d = hAt0(x+1,z+1), slope = Math.max(a,b,c,d)-Math.min(a,b,c,d);
    let t = TILE.grass, ok = 1;
    if (h < -1.2) { t = TILE.deep; ok = 0; } else if (h < .06) { t = TILE.sea; ok = 0; }
    else if (riverMask[(z*2+1)*NX+x*2+1] || lakeDist(cx,cz)<-.1) { t = TILE.river; ok = 0; }
    else if (slope > (roadDist(cx,cz)<.2 ? 1.15 : .95)) { t = z<26 && s<6 ? TILE.rock : TILE.cliff; ok = 0; }
    else if (s < 4.4) t = z<20 ? TILE.rock : TILE.sand;
    if (ok && roadDist(cx,cz) < .1) t = TILE.stone;
    if (inRect(cx,cz,HARBOUR.quay)) { t = TILE.stone; ok = 1; }
    if (inRect(cx,cz,HARBOUR.pier)) { t = TILE.wood; ok = 1; }
    if (inRect(cx,cz,FERRY_PIER)) { t = TILE.wood; ok = 1; }
    for (const b of BRIDGES) if (inRect(cx,cz,{x0:b.x0,x1:b.x1,z0:b.z-b.w/2,z1:b.z+b.w/2})) { t = b.wood ? TILE.wood : TILE.stone; ok = 1; }
    tiles[o] = t; walkable[o] = ok; level[o] = clamp(Math.round((h-GROUND_Y)/STEP_Y),0,3);
  }
  const terrain = {seed, width:WIDTH, height:HEIGHT, tiles, level, walkable, heights, land, nx:NX, nz:NZ, streams, plants:null};
  terrain.plants = scatterPlants(terrain);
  return terrain;
}

function sample(H,x,z) {
  const fx = clamp(x*2,0,NX-1.001), fz = clamp(z*2,0,NZ-1.001), i = Math.floor(fx), k = Math.floor(fz), u = fx-i, v = fz-k, o = k*NX+i;
  // 模型と同じ対角線で割って補間する
  return u+v<1 ? H[o]+(H[o+1]-H[o])*u+(H[o+NX]-H[o])*v : H[o+NX+1]+(H[o+NX]-H[o+NX+1])*(1-u)+(H[o+1]-H[o+NX+1])*(1-v);
}
export const groundHeight = (t,x,z) => sample(t.heights,x,z);
export const bridgeHeight = (t,x,b=BRIDGE) => { const u = clamp((x-b.x0)/(b.x1-b.x0),0,1), y0 = sample(t.heights,b.x0-.5,b.z), y1 = sample(t.heights,b.x1+.5,b.z); return mix(y0,y1,u)+Math.sin(u*Math.PI)*b.rise+.04; };
/** 足元の高さ。桟橋と橋の上も含む。 */
export function heightAt(t,x,z) {
  if (inRect(x,z,HARBOUR.pier,.05)) return GROUND_Y+.02;
  if (inRect(x,z,HARBOUR.quay)) return GROUND_Y+.04;
  if (inRect(x,z,FERRY_PIER,.05)) return GROUND_Y+.02;
  for (const b of BRIDGES) if (x>=b.x0 && x<=b.x1 && Math.abs(z-b.z)<=b.w/2+.1) return bridgeHeight(t,x,b);
  return Math.max(sample(t.heights,x,z), -.3);
}
export const tileAt = (t,x,z) => x<0||z<0||x>=WIDTH||z>=HEIGHT ? TILE.deep : t.tiles[Math.floor(z)*WIDTH+Math.floor(x)];
export function surfaceOf(tile) { return tile===TILE.wood ? 'wood' : tile===TILE.stone||tile===TILE.cliff||tile===TILE.rock ? 'stone' : tile===TILE.grass||tile===TILE.river ? 'grass' : 'sand'; }

// 区画ごとの木の濃さと種類（地図の行A〜F、西→東）
const DENSITY = ['0.1 .7 .25 .35 .35 .2 .15','.12 .8 .35 .3 .12 .75 .2','.12 .5 .35 .16 .3 .25 .12','.12 .3 .25 .12 .25 .3 .12','.12 .25 .5 .4 .3 .3 .12','.1 .15 .2 0 .15 .15 .1'].map(r=>r.split(' ').map(Number));
function scatterPlants(t) {
  const list = [], r = rng(t.seed*7919+3), hand = {x0:41,z0:64.5,x1:71,z1:96};
  for (let z=2;z<HEIGHT-2;z+=2.3) for (let x=2;x<WIDTH-2;x+=2.3) {
    const px = x+(r()-.5)*2.2, pz = z+(r()-.5)*2.2, a = r(), k = r(), sc = r();
    if (inRect(px,pz,hand) || BUILT.some(b=>inRect(px,pz,b))) continue;
    const tile = tileAt(t,px,pz), den = DENSITY[Math.min(5,Math.floor(pz/16))][Math.min(6,Math.floor(px/16))];
    if (tile!==TILE.grass || roadDist(px,pz)<1.5 || a>den*(1.7+noise(px*.16,pz*.16,t.seed+9)*2.2) || inRect(px,pz,{x0:BRIDGE.x0-2,x1:BRIDGE.x1+2,z0:52,z1:58})) continue;
    let ok = true; for (const d of [[.9,0],[-.9,0],[0,.9],[0,-.9]]) if (tileAt(t,px+d[0],pz+d[1])!==TILE.grass) ok = false;
    if (!ok) continue;
    const north = pz<34, orchard = px<32&&px>14&&pz>32&&pz<48;
    const kind = orchard ? 'fruit' : k<(north?.55:.14) ? 'pine' : k<(north?.62:.3) ? 'blossom' : k<.45 ? 'olive' : 'round';
    list.push({kind, x:+px.toFixed(3), z:+pz.toFixed(3), s:+(.82+sc*.42).toFixed(3), r:+(r()*6.283).toFixed(3)});
  }
  return list;
}

/** 0,1の配列で歩けるマスを返す。solids=[{x,z,r}|{x0,z0,x1,z1}] の中心が入るマスは塞ぐ。 */
export function walkGrid(t, solids = []) {
  const g = Uint8Array.from(t.walkable);
  const block = (x,z) => { if (x>=0&&z>=0&&x<WIDTH&&z<HEIGHT) g[z*WIDTH+x] = 0; };
  for (const s of solids) {
    const b = s.r!==undefined ? {x0:s.x-s.r,z0:s.z-s.r,x1:s.x+s.r,z1:s.z+s.r} : s;
    for (let z=Math.floor(b.z0);z<b.z1;z++) for (let x=Math.floor(b.x0);x<b.x1;x++) {
      const ox = Math.min(b.x1,x+1)-Math.max(b.x0,x), oz = Math.min(b.z1,z+1)-Math.max(b.z0,z);
      if (ox>.38 && oz>.38) block(x,z);
    }
  }
  return g;
}
/** 幅優先で (from) から到達できるマスの距離表。-1は届かない。 */
export function flood(grid, from) {
  const dist = new Int32Array(WIDTH*HEIGHT).fill(-1), q = [Math.floor(from.z)*WIDTH+Math.floor(from.x)];
  if (!grid[q[0]]) return dist; dist[q[0]] = 0;
  for (let i=0;i<q.length;i++) { const o = q[i], x = o%WIDTH;
    for (const [d,ok] of [[1,x<WIDTH-1],[-1,x>0],[WIDTH,o<WIDTH*(HEIGHT-1)],[-WIDTH,o>=WIDTH]]) if (ok && grid[o+d] && dist[o+d]<0) { dist[o+d] = dist[o]+1; q.push(o+d); } }
  return dist;
}
export function reaches(dist, p, r = 1) { for (let z=Math.floor(p.z-r);z<=p.z+r;z++) for (let x=Math.floor(p.x-r);x<=p.x+r;x++) if (x>=0&&z>=0&&x<WIDTH&&z<HEIGHT && dist[z*WIDTH+x]>=0 && Math.hypot(x+.5-p.x,z+.5-p.z)<=r+.5) return true; return false; }

/** 外周が海か、港・美術館・自宅・広場が歩いて往来できるかを調べる。 */
export function validateTerrain(t, solids = []) {
  const errors = [];
  if (t.width!==WIDTH || t.height!==HEIGHT || t.tiles.length!==WIDTH*HEIGHT) errors.push('島の大きさが112x96ではない');
  for (let x=0;x<WIDTH;x++) for (const z of [0,1,HEIGHT-2,HEIGHT-1]) if (t.tiles[z*WIDTH+x]>TILE.sea) errors.push(`外周が海ではない (${x},${z})`);
  for (let z=0;z<HEIGHT;z++) for (const x of [0,1,WIDTH-2,WIDTH-1]) if (t.tiles[z*WIDTH+x]>TILE.sea) errors.push(`外周が海ではない (${x},${z})`);
  for (const h of t.heights) if (!Number.isFinite(h) || h<-3 || h>8) { errors.push('高さが範囲外'); break; }
  const d = flood(walkGrid(t,solids), {x:56.5,z:92.2});
  for (const [name,p] of Object.entries({美術館:{x:60,z:76},自宅:{x:45.5,z:76},広場:{x:56,z:56},石橋の西:{x:29,z:56}})) if (!reaches(d,p,1)) errors.push(`港から${name}へ歩けない`);
  return {ok:!errors.length, errors};
}
