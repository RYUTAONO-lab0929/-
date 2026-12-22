// 部屋の間取りと、絵の掛け方。three も DOM も使わない純粋な計算だけ（tests/rooms から直接試す）。
import {pushOut} from '../collision.js';
const N = Math.PI, E = Math.PI/2, W = -Math.PI/2;
const box = (x0,z0,x1,z1,id) => ({id,x0,z0,x1,z1});

export const STAGE = {x:4.7, z:7.55, z1:11.55, r:1.3, y:.18};
export const MUSEUM = {
  id:'museum', size:{w:20,d:12}, height:7, exit:{x:10,half:1},
  windows:[2.35,5.95], bay3:9.6,
  spots:{
    entry:{x:10,z:10.7,heading:N}, exit:{x:10,z:11.6,heading:0}, stage:{x:3.35,z:9.75,heading:.75}, reception:{x:14.3,z:9.55,heading:0}, archive:{x:18.55,z:9.3,heading:E}, artwall:{x:10,z:2.3,heading:N}, bench:{x:6.5,z:5.4,heading:N}, bench2:{x:13.5,z:5.4,heading:N},
    view:[[8.6,3.1],[11.6,3.0],[5.4,3.0],[14.8,3.1],[2.9,3.3],[17.2,3.3]].map(([x,z])=>({x,z,heading:N})),
    path:[{x:10,z:11.2,heading:N},{x:10,z:8.2,heading:N},{x:10,z:4.2,heading:N}],
  },
  interactables:[
    {id:'museum-exit',kind:'exit',x:10,z:11.6,r:1.1,label:'外へ出る'},
    {id:'museum-bench-1',kind:'bench',x:6.5,z:5.4,r:1.25,label:'ながいすに すわる',heading:N},
    {id:'museum-bench-2',kind:'bench',x:13.5,z:5.4,r:1.25,label:'ながいすに すわる',heading:N},
    {id:'museum-archive',kind:'archive',x:18.75,z:9.3,r:1.2,label:'資料のひきだしを見る'},
    {id:'museum-stage',kind:'stage',x:3.35,z:9.75,r:1.35,label:'小さな舞台'},
    {id:'museum-reception',kind:'reception',x:14.3,z:10.75,r:1.15,label:'受付'},
  ],
  solids:[
    box(1.5,0,18.5,1.15,'rope'), {id:'plinth-w',x:.95,z:.95,r:.45}, {id:'plinth-e',x:19.05,z:.95,r:.45},
    box(5.4,5.1,7.6,5.7,'bench-1'), box(12.4,5.1,14.6,5.7,'bench-2'),
    {id:'palm-w',x:.95,z:4.15,r:.38}, {id:'palm-e',x:19.05,z:4.15,r:.38},
    box(.5,7.95,2.35,9.45,'piano'), {id:'music-stand',x:4.05,z:10.45,r:.17}, {id:'gramophone',x:.8,z:10.9,r:.36},
    box(19.3,7.75,20,11.5,'drawers'), box(16.5,8.85,17.75,10.35,'archive-table'),
    box(13.2,10.05,15.4,10.65,'reception'),
  ],
};
export const ABROAD = {
  id:'abroad', size:{w:12,d:9}, height:4.3, exit:{x:6,half:1},
  spots:{
    entry:{x:6,z:7.8,heading:N}, exit:{x:6,z:8.6,heading:0}, host:{x:9.2,z:5.35,heading:0}, counter:{x:9.2,z:7.15,heading:N}, borrow:{x:3.35,z:5.75,heading:0}, shop:{x:10.75,z:4.3,heading:E}, press:{x:3.0,z:4.6,heading:N}, furnace:{x:9.7,z:2.6,heading:2.75}, window:{x:6.1,z:1.35,heading:N},
    view:[{x:6.1,z:1.45,heading:N},{x:5.2,z:4.4,heading:W},{x:9.0,z:2.95,heading:2.6}],
  },
  interactables:[
    {id:'abroad-exit',kind:'exit',x:6.35,z:8.55,r:1.15,label:'船の鐘を鳴らして 島へ帰る'},
    {id:'abroad-host',kind:'host',x:9.2,z:6.35,r:1.25,label:'工房の人と話す'},
    {id:'abroad-borrow',kind:'borrow',x:3.35,z:6.8,r:1.5,label:'作品を借りる相談'},
    {id:'abroad-shop',kind:'shop',shopId:'abroad',x:11.2,z:4.3,r:1.3,label:'おみやげの棚'},
  ],
  solids:[
    box(1.75,2.65,4.3,4.1,'press'), box(0,4.75,.95,6.6,'ink-table'), box(4.75,0,7.45,.75,'window-table'),
    {id:'furnace',x:10.75,z:1.05,r:1.05}, box(11.2,3.05,12,5.65,'shelf'), box(8.05,5.95,10.35,6.65,'counter'),
    box(2.2,6.35,4.5,7.25,'loan-table'), {id:'bell',x:7.45,z:8.55,r:.16}, box(0,7.65,1.05,8.8,'crates'), {id:'barrel',x:11.2,z:8.0,r:.42},
    box(0,0,1.0,.95,'plan-chest'),
  ],
};

export function collideIn(plan, solids, x, z, radius=.3) {
  const p={x,z}, {w,d}=plan.size;
  for (let i=0;i<4;i++) { for (const s of solids) pushOut(p,radius,s); p.x=Math.max(radius+.12,Math.min(w-radius-.12,p.x)); p.z=Math.max(radius+.12,Math.min(d-radius+(Math.abs(p.x-plan.exit.x)<plan.exit.half-radius?.3:0),p.z)); }
  return p;
}
/** 舞台は角を丸めた低い台。段差は歩いて上がれる */
export function onStage(x, z) { if (x>STAGE.x||z<STAGE.z||z>STAGE.z1) return false; const cx=STAGE.x-STAGE.r; if (x<=cx) return true; const c0=STAGE.z+STAGE.r, c1=STAGE.z1-STAGE.r; return z<c0?Math.hypot(x-cx,z-c0)<=STAGE.r:z>c1?Math.hypot(x-cx,z-c1)<=STAGE.r:true; }
export const museumHeight = (x,z) => onStage(x,z)?STAGE.y:0;

// ---- 絵の掛け方 ----
/** 掛けられる範囲（m）。k は 1cm を何 m に見せるかの上限。札は額の右下 */
export const HANG = {x0:1.7, x1:18.3, y0:1.12, y1:4.36, defaultY:2.5, kMax:.042, minLong:1.25, minMean:.8, maxW:5.4, maxH:2.75, gap:.4, label:{w:.62,h:.38,gap:.14}};
const pos = (v,d) => Number.isFinite(v)&&v>0?v:d, bars = (w,h) => Math.min(.24,.12+Math.max(w,h)*.032);

function sizeAt(it, k, f, H) {
  const cw=pos(it.widthCm,60), ch=pos(it.heightCm,45); let s=k*1;
  s=Math.max(s, H.minLong*f/Math.max(cw,ch), H.minMean*f/Math.sqrt(cw*ch));      // 小さい絵は読める大きさまで持ち上げる
  s=Math.min(s, H.maxW/cw, H.maxH/ch); const w=cw*s, h=ch*s, bar=bars(w,h);
  return {w,h,bar,left:w/2+bar,right:w/2+bar+H.label.gap+H.label.w};
}
/**
 * 本当の大きさの比を保って 1〜5 点を並べる。全員に同じ倍率を使い、最大の絵と横幅の合計が収まるまで下げる。
 * items: [{widthCm, heightCm, x?, y?}] → 同じ順で [{x,y,w,h,bar,label:{x,y,w,h},left,right,trueScale}]
 */
export function hangLayout(items, opts={}) {
  const H={...HANG,...opts}, n=items.length; if (!n) return [];
  const room=H.x1-H.x0, total=(k,f)=>items.reduce((a,it)=>{const s=sizeAt(it,k,f,H);return a+s.left+s.right;},0)+(n-1)*H.gap;
  let k=H.kMax, f=1; for (const it of items) k=Math.min(k,H.maxW/pos(it.widthCm,60),H.maxH/pos(it.heightCm,45));
  const shrink=(test)=>{let lo=0,hi=1;if(test(1))return 1;for(let i=0;i<40;i++){const m=(lo+hi)/2;test(m)?lo=m:hi=m;}return lo;};
  k*=shrink(t=>total(k*t,1)<=room); if (total(k,1)>room) f=shrink(t=>total(k*t,t)<=room); if (f<1) k*=f;
  const S=items.map(it=>sizeAt(it,k,f,H));
  // 位置：指定があれば尊重し、重なる分だけ左右へゆずり合う。一つでも指定がなければ均等に並べる
  const placed=items.every(it=>Number.isFinite(it.x)), order=items.map((_,i)=>i); let want;
  if (placed) { want=items.map(it=>it.x); order.sort((a,b)=>want[a]-want[b]||a-b); }
  else { const g=(room-total(k,f)+(n-1)*H.gap)/(n+1); let c=H.x0; want=S.map(s=>{const x=c+g+s.left;c=x+s.right;return x;}); }
  const off=[]; order.forEach((id,i)=>{off[i]=i?off[i-1]+S[order[i-1]].right+H.gap+S[id].left:0;});
  const blocks=[]; order.forEach((id,i)=>{let b={sum:want[id]-off[i],n:1};while(blocks.length&&blocks.at(-1).sum/blocks.at(-1).n>b.sum/b.n){const a=blocks.pop();b={sum:a.sum+b.sum,n:a.n+b.n};}blocks.push(b);});
  const lo=H.x0+S[order[0]].left, hi=H.x1-S[order[n-1]].right-off[n-1], xs=[]; let i=0;
  for (const b of blocks) for (let j=0;j<b.n;j++,i++) xs[order[i]]=Math.max(lo,Math.min(Math.max(lo,hi),b.sum/b.n))+off[i];
  return S.map((s,j)=>{ const y=Math.max(H.y0+s.h/2+s.bar,Math.min(H.y1-s.h/2-s.bar,Number.isFinite(items[j].y)?items[j].y:H.defaultY)), x=xs[j];
    return {x,y,w:s.w,h:s.h,bar:s.bar,left:s.left,right:s.right,trueScale:s.w/pos(items[j].widthCm,60),label:{x:x+s.right-H.label.w/2,y:Math.max(1.32,y-s.h/2+.12),w:H.label.w,h:H.label.h}}; });
}

/**
 * 展示画像の出し入れ。いま要る画像だけを持ち、要らなくなった物は捨てる。
 * 後から届いた古い画像は使わずに捨てる。同じ画像は読み直さない（準備画面で何度も呼ばれるため）。
 */
export function createArtLoader(load) {
  let want=new Map();
  return {
    set(list) { // [{url, ready(tex), fail()}]
      const next=new Map(), fresh=[];
      for (const it of list) { if (!it.url) continue; let e=next.get(it.url); if (!e) { e=want.get(it.url); if (e) e.cbs=[]; else { e={tex:null,cbs:[]}; fresh.push([it.url,e]); } next.set(it.url,e); } if (e.tex) it.ready(e.tex); else e.cbs.push(it); }
      for (const [url,e] of want) if (next.get(url)!==e) { e.dead=true; e.cbs=[]; e.tex?.dispose(); e.tex=null; }
      want=next;
      for (const [url,e] of fresh) load(url, t=>{ if (e.dead) { t.dispose(); return; } e.tex=t; for (const c of e.cbs) c.ready(t); e.cbs=[]; }, ()=>{ if (e.dead) return; for (const c of e.cbs) c.fail?.(); e.cbs=[]; if (want.get(url)===e) want.delete(url); });
    },
    get size() { return want.size; },
    dispose() { this.set([]); },
  };
}

// ---- 時刻 ----
const KEYS=[ // 時, 日の色, 強さ, 窓の外の色, 夜
  [0,0x9db4f0,.95,0x27335f,1],[4.6,0xa3a6dc,.35,0x4c5588,.9],[5.4,0xffc3a2,.25,0xb9a9c0,.45],[6.6,0xffcf9f,2.5,0xffe0c4,0],[9,0xffe3bc,3.3,0xdff0ea,0],[12,0xfff0d8,3.1,0xd6ecf4,0],[15.5,0xffdca6,3.2,0xe4eeec,0],[17.5,0xffab68,3.0,0xffcf9c,.05],[18.8,0xe88b78,.7,0xa585a8,.6],[20,0x97adf0,.8,0x2c3768,1],[24,0x9db4f0,.95,0x27335f,1]];
const ss=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
/** 時刻から窓の光を決める。side: 朝は東(1)、昼すぎと夜は西(-1)。向きが入れ替わる時は光が弱まる。out を使い回せる */
export function lightAt(hour, out={sun:[0,0,0],sky:[0,0,0]}) {
  const h=((hour%24)+24)%24; let i=0; while (i<KEYS.length-2&&KEYS[i+1][0]<=h) i++; const a=KEYS[i],b=KEYS[i+1],t=(h-a[0])/(b[0]-a[0]);
  for (let c=0;c<3;c++) { const s=16-8*c; out.sun[c]=(((a[1]>>s)&255)*(1-t)+((b[1]>>s)&255)*t)/255; out.sky[c]=(((a[3]>>s)&255)*(1-t)+((b[3]>>s)&255)*t)/255; }
  const am=h>=5&&h<12.4; out.side=am?1:-1; out.night=a[4]+(b[4]-a[4])*t; out.day=1-out.night;
  out.power=(a[2]+(b[2]-a[2])*t)*ss(Math.abs(h-12.4)/.7)*ss(Math.abs(h-5)/.5);
  out.slope=h>=5&&h<=19?.5+.55*Math.sin((h-5)/14*Math.PI):.8; out.drift=h>=5&&h<=19?(h-12)*-.03:.12; return out;
}
