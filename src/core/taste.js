// 住民の好みと、展示のお気に入り度。整数だけで計算し、同じ記録からは必ず同じ答えになる。
import {find,roll} from './rules.js'

const near=([low,high],v)=>v>=low&&v<=high
const clamp=(v,low,high)=>Math.max(low,Math.min(high,v))
const lit=(spec,light)=>(!spec.intensity||near(spec.intensity,light.intensity))&&(!spec.temperature||near(spec.temperature,light.temperature))
const artists=art=>typeof art.artist==='string'?art.artist:art.artist?.ja

/** 二点以上で、色・作者・描かれた物のどれかが全部そろっていれば true */
export function themed(arts,tastes) {
  if(arts.length<2) return false
  const same=f=>f(arts[0])&&arts.every(a=>f(a)===f(arts[0]))
  return same(a=>a.hue)||same(artists)||(tastes.works[arts[0].id]??[]).some(m=>arts.every(a=>tastes.works[a.id]?.includes(m)))
}

/** 住民ひとりから見た展示。gains は、まだ取れていない「伸びる所」 */
export function fondness(s,ex,data,resident) {
  const T=data.tastes,t=T.residents[resident],p=T.points
  const arts=ex.placements.map(x=>find(data.artworks,find(s.instances,x.instanceId)?.artId)).filter(Boolean),n=arts.length||1
  const share=(point,test)=>Math.floor(point*arts.filter(test).length/n)
  const got={
    hue:share(p.hue,a=>t.hues.includes(a.hue)),
    motif:share(p.motif,a=>(T.works[a.id]??[]).some(m=>t.motifs.includes(m))),
    wall:t.walls.includes(ex.wallColor)?p.wall:0,
    light:lit(T.lights[t.light],ex.light)?p.light:0,
    floor:ex.floor===t.floor?p.floor:0,
    music:ex.music===t.music?p.music:0,
    theme:themed(arts,T)?p.theme:0
  }
  const over=Math.max(0,ex.fee-t.fee),fee=Math.min(p.feeMax,Math.floor(over/p.feeStep))
  const score=clamp(p.base+Object.values(got).reduce((a,b)=>a+b,0)+(t.kind===ex.kind?p.kind:0)-fee,0,100)
  const gains=Object.keys(got).filter(k=>got[k]*2<p[k]&&(k!=='theme'||n>1))
    .map(k=>({key:k,gain:p[k]-got[k]})).sort((a,b)=>b.gain-a.gain)
  if(fee) gains.unshift({key:'fee',gain:fee})
  return {score,band:score>=T.bands.love?'love':score>=T.bands.like?'like':'calm',themed:got.theme>0,over,gains}
}

const days=(a,b)=>Math.max(0,Math.round((Date.parse(b)-Date.parse(a))/864e5))
/** 偽物を本物と信じて買った時の、信用のへこみ。日がたつと少しずつ戻る */
export const dent=(s,data)=>s.trust&&data?.tastes?Math.max(0,s.trust.dent-days(s.trust.day,s.clock.lastDayKey)*data.tastes.trust.perDay):0
/** 鑑定の結果を、信用となかよし度に映す。見ぬけなければ下がり、見立てが当たれば戻る */
export function judge(s,data,{truth,correct},day) {
  const t=data.tastes?.trust,now=dent(s,data)
  if(!t) return
  if(truth==='altered'&&!correct) {
    s.trust={dent:Math.min(t.max,now+t.hit),day}
    for(const r of Object.values(s.residents)) if(r.met) r.friendship=Math.max(0,r.friendship-t.friend)
  } else if(correct&&now) s.trust={dent:Math.max(0,now-t.right),day}
}

/** 一日に見に来る確率（%）。好きな展示ほど高く、気軽に払える額をこえるほど下がる */
export function chance(s,ex,data,resident) {
  const {score,over}=fondness(s,ex,data,resident),v=data.tastes.visits
  return clamp(v.base+Math.floor(score*v.rate/100)-Math.floor(over/v.feeStep)-dent(s,data),v.least,v.most)
}

const pick=(list,n)=>list[n%list.length]
/** 感想にそえる一言と、「次はこうしたら？」。だいすきな展示には、提案をしない */
export function reaction(s,ex,data,resident,day) {
  const T=data.tastes,t=T.residents[resident],words=data.reactions[resident],n=roll(s.seed+':say:'+resident+':'+day)
  const f=fondness(s,ex,data,resident),m=n>>>4
  // そろえた喜びと、模写研究への一言は、二回に一回ほど。同じ言葉ばかりにしない
  const lines=f.themed&&m%2===0?words.theme:ex.kind==='study'&&m%3===0?words.study:words[f.band]
  let hint=null
  if(f.band!=='love'&&f.gains.length) {
    const key=f.gains[0].key==='fee'?'fee':pick(f.gains.slice(0,3),n>>>8).key
    const names={hue:()=>pick(t.hues,n>>>12)+'色',motif:()=>T.motifs[pick(t.motifs,n>>>12)],wall:()=>T.walls[pick(t.walls,n>>>12)],
      light:()=>T.lights[t.light].name,floor:()=>T.floors[t.floor],music:()=>T.songs[t.music]}
    hint=pick(words.hints[key],n>>>16)
    if(names[key]) hint=hint.replace('{'+key+'}',names[key]())
  }
  return {liking:f.score,reaction:pick(lines,n>>>20),hint}
}

/** 島の評判。最近20回の来訪を、新しいほど重く平均する。来訪がなければ null。偽物をつかまされた分は、ここから引く */
export function reputation(s,data) {
  const all=s.exhibitions.flatMap(e=>e.visits).filter(v=>Number.isInteger(v.liking))
    .map((v,i)=>({...v,i})).sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:a.i-b.i).slice(-20)
  const down=dent(s,data)
  if(!all.length&&!down) return null
  const total=all.length*(all.length+1)/2,mean=all.length?Math.floor(all.reduce((n,v,i)=>n+v.liking*(i+1),0)/total):data.tastes.points.base,score=Math.max(0,mean-down)
  const b=data.tastes.bands
  return {score,visits:all.length,down,band:score>=b.love?'love':score>=b.like?'like':'calm'}
}
