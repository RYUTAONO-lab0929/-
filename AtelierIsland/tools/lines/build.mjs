// 会話の組み立て。node tools/lines/build.mjs で data/lines を作り直す。同じ入力なら同じ結果。
import {writeFileSync,mkdirSync,rmSync,existsSync} from 'node:fs'; import path from 'node:path'; import {fileURLToPath,pathToFileURL} from 'node:url'
import {loadSource,merge,gate,RESIDENTS} from './parse.mjs'; import {loadSlots} from './slots.mjs'
export const LIMITS={target:30000,pairCap:4,lineCap:24,artShare:.4,maxChars:60}
const len=s=>[...s].length
export function hash(t){let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619);h=Math.imul(h^h>>>15,2246822507);return (h^h>>>13)>>>0}
const fill=(text,v)=>{let ok=true;const s=text.replace(/\{(\w+)\}/g,(_,k)=>{if(v?.[k]===undefined)ok=false;return v?.[k]??''});return ok?s:null}
const slotOK=(x,v)=>Object.entries(x??{}).every(([k,want])=>{
  if(k==='slot') return true
  if(k.endsWith('!')) return !want.split(',').includes(String(v?.[k.slice(0,-1)]))
  return want==='1'?v?.[k]!==undefined:want.split(',').includes(String(v?.[k]))
})
const b36=n=>n.toString(36)
export function compose({groups},{tables,people},limits=LIMITS,room=limits.target,reserved=new Set()) {
  const out=[],texts=new Set(reserved),lineUse=new Map(),pairUse=new Map(),perWork=new Map()
  const queues=groups.map((g,gi)=>{
    const vals=(g.slot==='people'?people[g.resident]:g.slot?tables[g.slot]:[{}])??[]
    // 布や写真に「絵」「筆」と言わせない
    const fits=(f,v)=>slotOK(f.extra,v)&&slotOK(g.extra,v)&&!(g.slot==='art'&&!v.flat&&/絵|筆|画面|画家|描/.test(f.text))&&fill(f.text,v)
    const list=[]
    for(const [vi,v] of vals.entries()) {
      const As=g.A.map((f,i)=>[i,f,fits(f,v)]).filter(x=>x[2]), Bs=g.B.map((f,i)=>[i,f,fits(f,v)]).filter(x=>x[2])
      // 作品は点数が多いので、閲覧用の作品は、組み合わせを16分の1に先にしぼる
      for(const [ai,a,at] of As) for(const [bi,b,bt] of Bs) {
        const key=`${g.resident}.${g.name}.${b36(ai)}-${b36(bi)}`
        const o=hash(key+'|'+(v.id??v.n??vi)); if(v.src==='catalog'&&o%16) continue
        list.push({o,key,vi,v,a,b,at,bt})
      }
    }
    list.sort((x,y)=>x.o-y.o||(x.key<y.key?-1:x.key>y.key?1:x.vi-y.vi))
    // 鑑定できる作品は、よく目の前に来る。閲覧用の作品と一つずつ交互に組む。
    if(g.slot==='art') { const m=list.filter(e=>e.v.src==='main'),c=list.filter(e=>e.v.src!=='main'); list.length=0
      for(let i=0;i<Math.max(m.length,c.length);i++){if(m[i])list.push(m[i]);if(c[i])list.push(c[i])} }
    return {g,list,p:0,art:g.slot==='art',n:0}
  })
  const artMax=Math.floor(limits.target*limits.artShare); let artN=0
  const total={},cap=Math.ceil(room/RESIDENTS.length); for(const r of RESIDENTS) total[r]=0
  for(let live=true;live&&out.length<room;) { live=false
    for(const q of queues) { const r=q.g.resident; if(q.p>=q.list.length||total[r]>=cap||out.length>=room||(q.art&&artN>=artMax)) continue
      while(q.p<q.list.length) { const e=q.list[q.p++]
        if(len(e.at)>limits.maxChars||len(e.bt)>limits.maxChars) continue
        if((pairUse.get(e.key)??0)>=limits.pairCap||(lineUse.get(e.at)??0)>=limits.lineCap||(lineUse.get(e.bt)??0)>=limits.lineCap) continue
        const text=e.at+'/'+e.bt; if(texts.has(text)) continue
        let when=merge(q.g.when,e.a.when,e.b.when,e.v.when,(e.v.id&&/item/.test(q.g.extra.gate??''))?{item:[e.v.id]}:{}); if(!when) continue
        when=gate(r,text,when,q.g.topic); if(!when) continue
        texts.add(text); pairUse.set(e.key,(pairUse.get(e.key)??0)+1); lineUse.set(e.at,(lineUse.get(e.at)??0)+1); lineUse.set(e.bt,(lineUse.get(e.bt)??0)+1)
        out.push({id:`${e.key}.${q.art?b36(hash(e.v.id)):b36(e.vi)}`,kind:'composed',resident:r,topic:q.g.topic,lines:[e.at,e.bt],when,at:[e.a.at,e.b.at]})
        total[r]++; q.n++; if(q.art) artN++; live=true; break
      } } }
  return out
}
export function build(root) {
  const src=loadSource(path.join(root,'tools/lines/src')), slots=loadSlots(root), seen=new Set(), dup=[]
  const written=[]
  for(const w of src.written) { const text=w.lines.join('/'); if(seen.has(text)){dup.push(w.at+' '+text);continue} seen.add(text)
    if(w.when===null) throw Error('両立しない条件 '+w.at)
    const when=gate(w.resident,text,w.when,w.topic); if(!when) throw Error('両立しない解放条件 '+w.at)
    written.push({id:`${w.resident}.w.${b36(hash(text))}`,kind:'written',resident:w.resident,topic:w.topic,lines:w.lines,when,at:[w.at]}) }
  const composed=compose(src,slots,LIMITS,Math.max(0,LIMITS.target-written.length),seen)
  return {entries:[...written,...composed],src,slots,dup}
}
export function pack(entries) {   // 文と条件は表にまとめ、番号で指す
  const strings=[],si=new Map(),whens=[{}],wi=new Map([['{}',0]])
  const S=s=>{if(!si.has(s)){si.set(s,strings.length);strings.push(s)}return si.get(s)}
  const W=w=>{const k=JSON.stringify(w);if(!wi.has(k)){wi.set(k,whens.length);whens.push(w)}return wi.get(k)}
  const rows=entries.map(e=>[e.id,e.kind==='written'?0:1,e.lines.map(S),W(e.when)])
  return {strings,whens,entries:rows}
}
const ART_SHARD=600
export function write(root,{entries,slots}) {
  const dir=path.join(root,'data/lines'); if(existsSync(dir)) rmSync(dir,{recursive:true}); mkdirSync(dir,{recursive:true})
  const by=new Map(); for(const e of entries){const k=e.resident+'/'+e.topic;(by.get(k)??by.set(k,[]).get(k)).push(e)}
  const shards=[]; let bytes=0
  for(const k of [...by.keys()].sort()) { const [resident,topic]=k.split('/'), all=by.get(k)
    const gen=all.filter(e=>!e.when.artId), art=all.filter(e=>e.when.artId), parts=[]
    if(gen.length) parts.push({list:gen})
    const n=Math.max(1,Math.ceil(art.length/ART_SHARD)); if(art.length) for(let i=0;i<n;i++) parts.push({list:art.filter(e=>hash(e.when.artId[0])%n===i),bucket:[i,n]})
    for(const {list,bucket} of parts) { if(!list.length) continue
      const file=`${resident}/${topic}${bucket?'-works-'+bucket[0]:''}.json`; mkdirSync(path.join(dir,resident),{recursive:true})
      const text=JSON.stringify({schemaVersion:1,resident,topic,...pack(list)}); writeFileSync(path.join(dir,file),text); bytes+=Buffer.byteLength(text)
      const written=list.filter(e=>e.kind==='written').length
      shards.push({path:'data/lines/'+file,resident,topic,...(bucket?{bucket}:{}),written,composed:list.length-written}) } }
  const n=k=>entries.filter(e=>e.kind===k).length
  const index={schemaVersion:1,counts:{total:entries.length,written:n('written'),composed:n('composed')},
    byResident:Object.fromEntries(RESIDENTS.map(r=>[r,{written:entries.filter(e=>e.resident===r&&e.kind==='written').length,composed:entries.filter(e=>e.resident===r&&e.kind==='composed').length}])),
    frames:null,limits:LIMITS,works:slots.artCount,shards}
  return {index,bytes,dir}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'), b=build(root), {index,bytes,dir}=write(root,b)
  const per=r=>b.src.groups.filter(g=>g.resident===r).reduce((t,g)=>t+g.A.length+g.B.length,0)
  index.frames=Object.fromEntries(RESIDENTS.map(r=>[r,per(r)]))
  writeFileSync(path.join(dir,'index.json'),JSON.stringify(index))
  if(b.dup.length) console.log('重複した原稿:\n'+b.dup.join('\n'))
  console.log(JSON.stringify({...index.counts,byResident:index.byResident,frames:index.frames,works:index.works,shards:index.shards.length,MB:+(bytes/1e6).toFixed(2)},null,1))
}
