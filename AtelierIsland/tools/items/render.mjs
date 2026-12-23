// 開発専用: 品物の絵を assets/items/<id>.png（256×256、透明）に書き出す。ATELIER_PW に playwright-core の index.mjs を指定。
// node tools/items/render.mjs [--only id,id] [--sheet 見くらべ.png] [--cols 6] [--port 5387]
import {pathToFileURL, fileURLToPath} from 'node:url'; import {spawn} from 'node:child_process'; import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'; import path from 'node:path'; import {deflateSync, crc32} from 'node:zlib';
const arg=(n,d)=>{ const i=process.argv.indexOf('--'+n); return i>0?process.argv[i+1]:d; }, root=fileURLToPath(new URL('../../',import.meta.url)), out=path.join(root,'assets/items'), port=arg('port','5387'), N=256;
/** 半透明もふくめた256色に減らして書く。色は k 平均で選び、ごく弱い誤差拡散で段差を消す */
function encode(px) {
  const n=N*N, f=new Float32Array(n*4), idx=new Uint8Array(n); for (let i=0;i<n;i++) { const a=px[i*4+3]/255; for (let c=0;c<3;c++) f[i*4+c]=px[i*4+c]*a; f[i*4+3]=a*255; }
  const solid=[]; for (let i=0;i<n;i++) if (px[i*4+3]>2) solid.push(i); const K=255;
  // はじめの色は、いちばん広がった箱を半分に割る方法で選ぶ
  const span=b=>{ let r=0,ch=0; for (let c=0;c<4;c++) { let lo=1e9,hi=-1e9; for (const i of b) { const v=f[i*4+c]; if (v<lo) lo=v; if (v>hi) hi=v; } if (hi-lo>r) { r=hi-lo; ch=c; } } return {b,ch,w:r*Math.sqrt(b.length)}; }, boxes=[span(solid)];
  while (boxes.length<K) { boxes.sort((a,b)=>a.w-b.w); const q=boxes.pop(); if (q.b.length<2) { boxes.push(q); break; } q.b.sort((a,b)=>f[a*4+q.ch]-f[b*4+q.ch]); const m=q.b.length>>1; boxes.push(span(q.b.slice(0,m)),span(q.b.slice(m))); }
  const pal=new Float32Array((K+1)*4), P=boxes.length; boxes.forEach(({b},k)=>{ for (let c=0;c<4;c++) pal[(k+1)*4+c]=b.reduce((s,i)=>s+f[i*4+c],0)/b.length; });
  const near=(r,g,b,a)=>{ let m=1e12,k=1; for (let j=1;j<=P;j++) { const o=j*4,d=(r-pal[o])**2+(g-pal[o+1])**2+(b-pal[o+2])**2+(a-pal[o+3])**2; if (d<m) { m=d; k=j; } } return k; };
  for (let t=0;t<4;t++) { const s=new Float64Array((P+1)*5); for (const i of solid) { const k=near(f[i*4],f[i*4+1],f[i*4+2],f[i*4+3])*5; for (let c=0;c<4;c++) s[k+c]+=f[i*4+c]; s[k+4]++; } for (let k=1;k<=P;k++) if (s[k*5+4]) for (let c=0;c<4;c++) pal[k*4+c]=s[k*5+c]/s[k*5+4]; }
  const e=f.slice(); for (const i of solid) { const o=i*4,k=near(e[o],e[o+1],e[o+2],e[o+3]); idx[i]=k; const x=i%N; for (let c=0;c<4;c++) { const d=(e[o+c]-pal[k*4+c])*.55; for (const [j,w] of [[1,7],[N-1,3],[N,5],[N+1,1]]) { const q=i+j; if (q<n&&!(j===1&&x===N-1)&&px[q*4+3]>2) e[q*4+c]+=d*w/16; } } }
  const plte=Buffer.alloc((P+1)*3), trns=Buffer.alloc(P+1), raw=Buffer.alloc(n+N); for (let k=1;k<=P;k++) { const a=pal[k*4+3]/255; trns[k]=Math.round(a*255); for (let c=0;c<3;c++) plte[k*3+c]=Math.min(255,Math.round(a?pal[k*4+c]/a:0)); } for (let y=0;y<N;y++) raw.set(idx.subarray(y*N,y*N+N),y*(N+1)+1);
  const chunk=(t,d)=>{ const b=Buffer.alloc(d.length+12); b.writeUInt32BE(d.length,0); b.write(t,4,'latin1'); d.copy(b,8); b.writeUInt32BE(crc32(b.subarray(4,8+d.length)),8+d.length); return b; }, ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(N,0); ihdr.writeUInt32BE(N,4); ihdr[8]=8; ihdr[9]=3;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),chunk('PLTE',plte),chunk('tRNS',trns),chunk('IDAT',deflateSync(raw,{level:9,memLevel:9})),chunk('IEND',Buffer.alloc(0))]);
}
const {chromium}=await import(pathToFileURL(process.env.ATELIER_PW).href), server=spawn(process.execPath,['tools/play.mjs','--port',port,'--no-open'],{cwd:root,stdio:'ignore'}); let browser, bad=0; const t0=Date.now();
try {
  await new Promise(r=>setTimeout(r,500)); browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']}); const page=await browser.newPage(); page.on('console',m=>{ if (['error','warning'].includes(m.type())) { console.log(m.type()+': '+m.text().slice(0,600)); if (m.type()==='error') bad++; } }); page.on('pageerror',e=>{ console.log('pageerror: '+e.message); bad++; });
  await page.goto(`http://127.0.0.1:${port}/tools/items/render.html`); await page.waitForFunction(()=>window.ready,null,{timeout:9000}); const all=await page.evaluate(()=>window.ids), only=arg('only')?.split(',').filter(Boolean), ids=only?all.filter(i=>only.some(o=>i.includes(o))):all; mkdirSync(out,{recursive:true}); let sum=0,max=['',0];
  for (const id of ids) { const b=encode(Buffer.from(await page.evaluate(i=>window.shoot(i),id),'base64')); writeFileSync(path.join(out,id+'.png'),b); sum+=b.length; if (b.length>max[1]) max=[id,b.length]; }
  console.log(`${ids.length}点 ${(sum/1024).toFixed(0)}KB 最大 ${max[0]} ${(max[1]/1024).toFixed(1)}KB ${((Date.now()-t0)/1000).toFixed(1)}秒`);
  if (arg('sheet')) { const names=Object.fromEntries(JSON.parse(readFileSync(path.join(root,'data/items.json'),'utf8')).items.map(i=>[i.id,i.name])); writeFileSync(arg('sheet'),Buffer.from(await page.evaluate(([l,c])=>window.sheet(l,c),[ids.map(i=>[i,names[i]??i,`/assets/items/${i}.png?${Date.now()}`]),+arg('cols','6')]),'base64')); }
} finally { await browser?.close(); server.kill(); }
process.exitCode=bad?1:0;
