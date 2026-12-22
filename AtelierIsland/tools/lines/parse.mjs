// 原稿の読み取り。書式は tools/lines/src/*.txt の先頭を参照。
import {readFileSync,existsSync,readdirSync} from 'node:fs'; import path from 'node:path'
export const RESIDENTS=['perne','sepio','ryumi','mimosa','grano','nocta']
const num=s=>s.split('-').map(Number)
export function parseWhen(text) {
  const w={},x={}
  for(const tok of (text??'').trim().split(/\s+/).filter(Boolean)) {
    const [k,v]=tok.split('=')
    if(k==='w') w.weather=v.split(','); else if(k==='h') w.hours=num(v); else if(k==='s') w.season=v.split(','); else if(k==='m') w.months=v.split(',').map(Number)
    else if(k==='f'){const [a,b]=v.split('-');w.friendship=[Number(a),b?Number(b):999]} else if(k==='u') w.unlocks=v.split(','); else if(k==='nu') w.notUnlocks=v.split(',')
    else if(k==='i') w.item=v.split(','); else if(k==='a') w.artId=v.split(','); else if(k==='c') w.chapter=num(v); else if(k==='area') w.area=v.split(',')
    else x[k]=v
  }
  return {when:w,extra:x}
}
const strip=l=>{const m=l.match(/^\[([^\]]*)\]\s*(.*)$/);return m?{...parseWhen(m[1]),text:m[2]}:{when:{},extra:{},text:l}}
export function loadSource(dir) {
  const written=[],groups=[]
  for(const r of RESIDENTS) for(const f of existsSync(dir)?readdirSync(dir).filter(f=>f.startsWith(r+'.')&&f.endsWith('.txt')).sort():[]) {
    let g=null,part=null,head=null
    for(const [ln,raw] of readFileSync(path.join(dir,f),'utf8').split('\n').entries()) {
      const l=raw.trim(); if(!l||l.startsWith('//')) continue
      const at=`${f}:${ln+1}`
      if(l.startsWith('@@')) { const [a,b]=l.slice(2).split('|'); const [name,topic]=a.trim().split(/\s+/); const p=parseWhen(b)
        g={resident:r,name,topic,slot:p.extra.slot??null,extra:p.extra,when:p.when,A:[],B:[],at}; groups.push(g); head=null; part=null; continue }
      if(l.startsWith('@')) { const [a,b]=l.slice(1).split('|'); head={topic:a.trim(),...parseWhen(b)}; g=null; continue }
      if(g&&(l==='A'||l==='B')){part=l;continue}
      const s=strip(l)
      if(g){ if(!part) throw Error('A/B がない '+at); g[part].push({...s,at}) }
      else { if(!head) throw Error('見出しがない '+at); written.push({resident:r,topic:head.topic,lines:s.text.split('/').map(t=>t.trim()),when:merge(head.when,s.when),at}) }
    }
  }
  return {written,groups}
}
const hoursSet=([a,b])=>{const o=[];for(let h=a;h!==b;h=(h+1)%24){o.push(h);if(o.length>24)break}return o}
// 二つの条件を両方満たす条件。両立しなければ null。
export function merge(...list) {
  const o={}
  for(const w of list) for(const [k,v] of Object.entries(w??{})) {
    if(o[k]===undefined){o[k]=v;continue}
    if(k==='unlocks'||k==='notUnlocks') o[k]=[...new Set([...o[k],...v])]
    else if(k==='friendship'||k==='chapter'){o[k]=[Math.max(o[k][0],v[0]),Math.min(o[k][1],v[1])];if(o[k][0]>o[k][1])return null}
    else if(k==='hours'){const b=new Set(hoursSet(v)),s=hoursSet(o[k]).filter(h=>b.has(h));if(!s.length)return null
      if(s.some((h,i)=>i&&h!==(s[i-1]+1)%24)) return null; o[k]=[s[0],(s.at(-1)+1)%24]}
    else {o[k]=o[k].filter(x=>v.includes(x));if(!o[k].length)return null}
  }
  if(o.unlocks&&o.notUnlocks?.some(u=>o.unlocks.includes(u))) return null
  if(o.season&&o.months) { const S={春:[3,4,5],夏:[6,7,8],秋:[9,10,11],冬:[12,1,2]}; if(!o.months.some(m=>o.season.some(s=>S[s].includes(m)))) return null }
  return o
}
// 文に出てくる名前から、必要な解放を足す。会っていない住民や、まだ無い建物を話さない。
const GATE=[[/ミモザ/,'mimosa'],[/グラノ/,'grano'],[/ノクタ/,'nocta'],[/音楽堂/,'musichall'],[/大美術館|常設室/,'museum'],[/商店街/,'market'],[/石橋/,'bridge'],[/庭園/,'garden'],
 [/彫刻の森/,'sculpture'],[/資料庫/,'archive'],[/花畑/,'flowerfield'],[/渡し船|海外の工房/,'ferry']]
export function gate(resident,text,when,topic) {
  // 「この絵」は、絵のある部屋でだけ
  if(topic==='art'&&!when.artId&&/この(絵|余白|一枚|色|空気|青|部屋|前)|ここ/.test(text)) { when=merge(when,{area:['gallery','museum','abroad']}); if(!when) return null }
  const need=GATE.filter(([re,u])=>u!==resident&&re.test(text)&&!when?.notUnlocks?.includes(u)).map(([,u])=>u)
  return need.length?merge(when,{unlocks:need}):when
}
