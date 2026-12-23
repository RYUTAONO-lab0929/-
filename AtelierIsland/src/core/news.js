// 「アトリエじま だより」。ペルネの話す中身を、島の記録と台本（data/news.json）だけから決める。同じ日の同じ記録なら、同じ放送になる。
import {arrivals,people,present,roll} from './rules.js'
import {dent,reputation} from './taste.js'
import {visitsDue} from './residents.js'

const back=(day,n)=>new Date(Date.parse(day)-n*864e5).toISOString().slice(0,10)
const fill=(text,words)=>Object.entries(words).reduce((t,[k,v])=>t.replace('{'+k+'}',v),text)
const band=hour=>hour<5?null:hour<12?'morning':hour<17?'noon':hour<20?'evening':'night'

/** きょうの放送がまだなら true。夜ふかしの間は待って、朝5時から */
export const newsDue=(s,clock)=>clock.hour>=5&&s.clock.lastDayKey===clock.dayKey&&(s.settings.news??'')<clock.dayKey
/** 放送を聞いた印。同じ時間帯のひとことも、済みにする */
export const newsHeard=clock=>({news:clock.dayKey,newsHour:clock.dayKey+':'+band(clock.hour)})

/** skies は、きょうの天気を6時間ごとに4つ */
export function newsView(s,data,clock,skies) {
  const N=data.news,L=N.lines,day=clock.dayKey,rows=[],name=id=>data.talk.residents[id].name
  const add=(id,text)=>rows.push({id,head:N.heads[id],text})
  const now=Math.floor(clock.hour/6),sky=skies[now],turn=skies.findIndex((w,i)=>i>now&&w!==sky)
  const change=turn<0?null:sky==='clear'?(skies[turn]==='snow'?'toSnow':'toRain'):skies[turn]==='clear'?(sky==='snow'?'snowStops':'rainStops'):null
  if(N.days[day.slice(5)]) add('day',N.days[day.slice(5)])
  if(s.mail.some(m=>!m.read)) add('mail',L.mail)

  // 前の放送の日から、きのうまでに来たお客さま
  const from=s.settings.news??back(day,1),came=s.exhibitions.flatMap(e=>e.visits.filter(v=>v.day>=from&&v.day<day).map(v=>({...v,fee:e.fee})))
  if(came.length) {
    const best=came.reduce((a,v)=>(v.liking??0)>(a.liking??0)?v:a),earned=came.reduce((n,v)=>n+v.fee,0)
    const when=from===back(day,1)?L.yesterday:L.lately,one=came.length===1,who=name(best.resident)
    add('visits',fill(one?L.one:L.visits,{when,n:came.length,name:who})+
      ((best.liking??0)>=data.tastes.bands.like?one?L.oneLiked:fill(L.liked,{name:who}):'')+(earned?fill(L.earned,{n:earned}):''))
  }
  const due=visitsDue(s,clock,data)
  if(due.length) add('guests',fill(L.guests,{names:due.map(v=>name(v.resident)).join('と')}))
  const hurt=dent(s,data)
  if(hurt) add('trust',fill(L.trust,{n:Math.ceil(hurt/data.tastes.trust.perDay)}))

  const left=s.offers.filter(o=>o.status==='forSale').length,ship=s.shipment
  const ready=(!left||Date.parse(day)-Date.parse(ship.day)>=3*864e5)&&!(ship.day===day&&ship.today>=3)
  if(ready) add('ship',L.ship+(ship.n>=5?L.hard:''))
  // 島に越してきたのに、まだ会っていない住民。初めからいる3人は言わない
  const stranger=people.find(id=>arrivals[id]&&present(s,id)&&!s.residents[id].met&&!s.residents[id].firstVisitDone)
  if(stranger) add('new',fill(L.new,{name:name(stranger)}))
  const asks=s.requests.filter(r=>r.day===day&&r.state==='open').length
  if(asks) add('ask',fill(L.ask,{n:asks}))
  if(!s.exhibitions.some(e=>e.state==='open'&&(e.room??'gallery')==='gallery')&&
    s.instances.some(i=>i.owner==='player'&&i.location==='bag'&&s.appraisals[i.id])) add('wall',L.wall)
  const fame=hurt?null:reputation(s,data)
  if(fame&&fame.band!=='calm') add('fame',L[fame.band])
  if(!ready&&left) add('left',fill(L.left,{n:left}))

  const b=band(clock.hour)
  return {title:N.title,date:`${+day.slice(5,7)}月${+day.slice(8)}日　${'日月火水木金土'[new Date(day).getUTCDay()]}曜日`,hello:N.hello[b==='night'?'evening':b??'evening'],
    rows:[{id:'sky',head:N.heads.sky,text:fill(N.sky[change??sky],{when:N.sky.when[Math.max(0,turn)]})},...rows.slice(0,N.max)],
    bye:N.byes[roll(s.seed+':news:'+day)%N.byes.length]}
}

/** 昼・夕方・夜になった時のひとこと。一日に一度ずつ。放送を聞く前や、もう言った時は null */
export function newsHour(s,data,clock) {
  const b=band(clock.hour),key=clock.dayKey+':'+b
  if(!data.news.hours[b]||s.settings.news!==clock.dayKey||s.settings.newsHour===key) return null
  const list=data.news.hours[b]
  return {text:data.news.onAir+'　'+list[roll(s.seed+':hour:'+key)%list.length],patch:{newsHour:key}}
}
