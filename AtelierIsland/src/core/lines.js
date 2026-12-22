// 住民の会話を一件えらぶ純粋関数。読み込んだ shard だけを見て、同じ入力なら同じ結果を返す。
import {roll} from './rules.js'

export const SEASONS={春:[3,4,5],夏:[6,7,8],秋:[9,10,11],冬:[12,1,2]}
// 贈りものと祭りの台詞は、場面が合うときだけ。話題を指定されない限り選ばない。
const SCENE_ONLY=new Set(['gift','festival'])
const RECENT_FRAMES=30
const cache=new WeakMap()

export function seasonOf(month,hemisphere='north') {
  if(!month) return undefined
  const m=hemisphere==='south'?(month+5)%12+1:month
  return Object.keys(SEASONS).find(s=>SEASONS[s].includes(m))
}
export function decodeShard(shard) {
  if(!shard?.entries) return []
  if(!cache.has(shard)) cache.set(shard,shard.entries.map(([id,kind,lines,when])=>({
    id,kind:kind?'composed':'written',resident:shard.resident,topic:shard.topic,lines:lines.map(i=>shard.strings[i]),when:shard.whens[when]})))
  return cache.get(shard)
}
const inHours=([from,to],h)=>from===to||(from<to?h>=from&&h<to:h>=from||h<to)
const inRange=([from,to],v)=>v>=from&&v<=to
const has=(list,v)=>v!==undefined&&v!==null&&list.includes(v)

// 条件が一つでも確かめられないときは false。わからないまま、事実と食い違う文を出さない。
export function matches(when={},c={}) {
  const season=c.season??seasonOf(c.month,c.hemisphere), unlocks=c.unlocks??[]
  for(const [k,v] of Object.entries(when)) {
    if(k==='weather'){if(!has(v,c.weather))return false}
    else if(k==='hours'){if(!Number.isInteger(c.hour)||!inHours(v,c.hour))return false}
    else if(k==='months'){if(!has(v,c.month))return false}
    else if(k==='season'){if(!has(v,season))return false}
    else if(k==='friendship'){if(!Number.isFinite(c.friendship)||!inRange(v,c.friendship))return false}
    else if(k==='chapter'){if(!Number.isFinite(c.chapter)||!inRange(v,c.chapter))return false}
    else if(k==='unlocks'){if(!v.every(u=>unlocks.includes(u)))return false}
    else if(k==='notUnlocks'){if(!c.unlocks||v.some(u=>unlocks.includes(u)))return false}
    else if(k==='artId'){if(!has(v,c.artId))return false}
    else if(k==='item'){if(!has(v,c.item))return false}
    else if(k==='area'){if(!has(v,c.area))return false}
    else return false
  }
  return true
}
// 組み立てた文の id は「住民.枠.A-B.値」。同じ枠文が続かないよう、枠の部分を取り出す。
export function framesOf(id) {
  const m=/^(\w+\.\w+)\.(\w+)-(\w+)\.\w+$/.exec(id)
  return m?[m[1]+'.A'+m[2],m[1]+'.B'+m[3]]:[]
}
const weight=e=>{
  const w=e.when
  let n=e.kind==='written'?4:1
  if(w.artId||w.item) n*=6; if(w.area) n*=3
  if(w.weather||w.hours||w.months) n*=2; if(w.season||w.friendship) n*=1.5
  return n
}
/**
 * @param shards 読み込み済みの shard の配列（足りなくてもよい）
 * @param q {resident, topic?, context, recent?:[id 古い順], seed}
 * @returns {id, lines}|null 条件に合う文がひとつも無いときは null
 */
export function pickLine(shards,{resident,topic,context={},recent=[],seed}={}) {
  const all=(shards??[]).filter(s=>s?.resident===resident&&(topic?s.topic===topic:!SCENE_ONLY.has(s.topic))).flatMap(decodeShard).filter(e=>matches(e.when,context))
  if(!all.length) return null
  const used=new Map(recent.map((id,i)=>[id,i])), frames=new Set(recent.slice(-RECENT_FRAMES).flatMap(framesOf))
  let pool=all.filter(e=>!used.has(e.id)); const fresh=pool.filter(e=>!framesOf(e.id).some(f=>frames.has(f)))
  if(fresh.length) pool=fresh
  if(!pool.length) { const last=all.reduce((a,b)=>used.get(b.id)<used.get(a.id)?b:a); return {id:last.id,lines:[...last.lines]} }
  pool.sort((a,b)=>a.id<b.id?-1:1)   // shard の読み込み順に左右されない
  let n=roll(`${seed}:${resident}:${topic??''}`)/4294967296*pool.reduce((t,e)=>t+weight(e),0)
  const e=pool.find(e=>(n-=weight(e))<0)??pool.at(-1)
  return {id:e.id,lines:[...e.lines]}
}
// index.json から、いま要る shard の path だけを返す。作品ごとの文は bucket で分けてある。
export function shardPaths(index,{resident,topic,artId}={}) {
  return index.shards.filter(s=>s.resident===resident&&(topic?s.topic===topic:!SCENE_ONLY.has(s.topic))&&(!s.bucket||(artId&&roll(artId)%s.bucket[1]===s.bucket[0]))).map(s=>s.path)
}
