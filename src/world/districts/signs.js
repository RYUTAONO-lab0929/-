// 街区の看板。全部を1枚の絵に描いて、板だけ切り出す。
import * as THREE from 'three';
import {canvas, tex, stitchBorder, sprig, FONT} from '../textures.js';
import {rng} from '../terrain.js';
const STYLE = {cream:['#f1dfbd','#513a2b','#b98a4a'], wine:['#7a2e47','#f6dc9c','#dcae50'], forest:['#3f5d49','#f6e6b8','#dcae50'], navy:['#343a63','#f6dc9c','#dcae50'], sky:['#5f8fae','#fff4dc','#f3d9a0'], coral:['#c9705f','#fff1dc','#f6d9a6'], slate:['#69675f','#f4ead6','#cdbb98'], chalk:['#3f4a45','#f7efdc','#9fb58d'], yellow:['#f0c661','#5a4128','#fff1cf'], old:['#c9bda6','#7a6c5b','#a3937b']};
// [名前, 文字, 幅, 高さ, 様式, 文字の大きさ]
const LIST = [
  ['museum','大 美 術 館',760,150,'forest',84],['museum-old','大美術館',760,150,'old',76],['market','パレット商店街',760,150,'coral',76],
  ['mimosa','ミモザの花屋',500,130,'yellow',58],['frames','えのぐと がくぶち',500,130,'sky',50],['cafe','喫茶 ひだまり',500,130,'wine',56],['workshop','みんなの工房',500,130,'forest',58],['grano','グラノの石工房',500,130,'slate',56],
  ['musichall','よるの音楽堂',640,150,'navy',74],['ferry','れんらく船のりば',500,130,'sky',52],['garden','みずうみの庭',500,130,'forest',56],['sculpture','彫刻の森',500,130,'slate',60],['field','いろの花畑',500,130,'coral',58],
  ['closed','ただいま 休館中',400,120,'old',44],['soon','もうすぐ 開店',400,120,'chalk',46],['works','工事のおしらせ',400,120,'cream',46],['open','あいてます',400,120,'chalk',50],['menu','きょうの ケーキ',400,120,'chalk',42],
  ['archive','資料庫',400,120,'forest',56],['portal','絵の むこうへ',400,120,'wine',48],['festival','芸術祭',640,170,'coral',104],
  ['p-plaza','ひろば',330,110,'cream',52],['p-museum','大美術館',330,110,'cream',52],['p-market','商店街',330,110,'cream',52],['p-harbour','みなと',330,110,'cream',52],['p-work','工房',330,110,'cream',52],['p-lake','みずうみ',330,110,'cream',52],['p-field','花畑',330,110,'cream',52],['p-hall','音楽堂',330,110,'cream',52],['p-wood','彫刻の森',330,110,'cream',52],['p-hill','みはらし丘',330,110,'cream',50],['p-ferry','連絡船',330,110,'cream',52],['p-bridge','石橋',330,110,'cream',52],['p-orchard','果樹園',330,110,'cream',52],['p-west','西の浜',330,110,'cream',52],
];
const W = 1540; const place = {}; let H = 0;
{ let x=0, y=0, row=0; for (const [id,,w,h] of LIST) { if (x+w>W) { x=0; y+=row+6; row=0; } place[id]=[x,y,w,h]; x+=w+6; row=Math.max(row,h); } H=y+row; }
let atlas = null;
export function atlasTexture() {
  if (atlas) return atlas;
  return atlas = tex(canvas(W,H,g=>{ const r=rng(18); for (const [id,text,w,h,st,f] of LIST) { const [x,y]=place[id], [bg,ink,edge]=STYLE[st], dark=!['cream','old','yellow'].includes(st); g.save(); g.translate(x,y); g.beginPath(); g.rect(0,0,w,h); g.clip(); g.fillStyle=bg; g.fillRect(0,0,w,h);
    for (let i=0;i<34;i++) { g.strokeStyle=`rgba(${dark?'255,235,205':'110,70,30'},${.03+r()*.05})`; g.lineWidth=1+r()*4; const q=r()*h; g.beginPath(); g.moveTo(0,q); g.lineTo(w,q+6*(r()-.5)); g.stroke(); }
    stitchBorder(g,w,h,11,edge,4); g.fillStyle=ink; g.font=`700 ${f}px ${FONT}`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(text,w/2,h/2+3,w-46); if (w>600&&st!=='old') { sprig(g,28,h/2,64,0,edge,3); sprig(g,w-28,h/2,64,Math.PI,edge,3); } if (st==='old') for (let i=0;i<220;i++) { g.fillStyle=`rgba(200,188,166,${.3+r()*.4})`; g.fillRect(r()*w,r()*h,2+r()*14,1+r()*3); } g.restore(); } }),{repeat:false});
}
export const forgetSigns = () => { atlas?.dispose(); atlas=null; };
/** 看板の絵を貼った板。縦横比は絵に合わせる */
export function plate(id, w, h) { const [x,y,sw,sh]=place[id]; h??=w*sh/sw; const g=new THREE.PlaneGeometry(w,h), u=g.attributes.uv; for (let i=0;i<4;i++) u.setXY(i,(x+1+u.getX(i)*(sw-2))/W,1-(y+1+(1-u.getY(i))*(sh-2))/H); return g; }
