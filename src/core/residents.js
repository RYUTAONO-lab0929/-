import {count,find,people,present,roll,spend} from './rules.js'
import {chance} from './taste.js'

// 台詞の like は返事。好物の指定がないときは住民の仕事に合わせる。
const favorites={
  perne:['gift-tea','gift-frame'],sepio:['shell-whelk','shell-scallop'],ryumi:['gift-postcard','pigment-blue'],
  mimosa:['flower-sunflower','flower-rose'],grano:['stone-marble','stone-ochre'],nocta:['pigment-indigo','flower-iris']
}
export function giftLikes(data,id) {
  if(!people.includes(id)) return []
  const r=data.talk?.residents?.[id]
  const likes=r?.likes??r?.gift?.likes??favorites[id]??[]
  return likes.filter(key=>!data.items||find(data.items.items,key))
}

export function socialAction(s,a,data) {
  const id=a.type==='creation.gift'?a.to:a.resident,day=s.clock.lastDayKey
  if(!present(s,id)) return 'NOT_UNLOCKED'
  const r=s.residents[id]
  r.met=true
  if(a.type==='resident.talk') {
    if(r.lastTalk!==day) { r.lastTalk=day; r.friendship++ }
    count(s,'talk')
    count(s,'talk:'+id)
    return
  }
  if(r.lastGift===day) return 'GIFTED'
  if(a.type==='creation.gift') {
    const pic=find(s.creations,a.id)
    if(pic?.location!=='bag') return 'NOT_OWNED'
    pic.location='given'
    pic.to=id
    count(s,'creation.gift')
    count(s,'creation.gift:'+id)
    r.friendship+=4
  } else {
    if(!find(data.items?.items,a.itemId)||!spend(s,{[a.itemId]:1})) return 'NO_ITEMS'
    s.memories.push({resident:id,event:'gift',target:a.itemId,day})
    r.friendship+=giftLikes(data,id).includes(a.itemId)?4:2
  }
  r.lastGift=day
  count(s,'gift')
  count(s,'gift:'+id)
}

export const visitedSince=(s,resident,day)=>s.exhibitions.some(e=>e.visits.some(v=>v.resident===resident&&v.day>=day))
/** きょう見に来る住民。一日に来る人数には限りがあり、好きな展示ほど来やすい */
export function visitsDue(s,clock,data) {
  const open=s.exhibitions.filter(e=>e.state==='open')
  if(!open.length) return []
  const day=clock.dayKey, due=[], came=people.filter(id=>visitedSince(s,id,day)).length
  for(const resident of people) {
    if(!present(s,resident)||visitedSince(s,resident,day)) continue
    const first=!s.residents[resident].firstVisitDone
    const hash=roll(s.seed+':'+day+':'+resident)
    const ex=resident==='ryumi'?open[0]:open[hash%open.length]
    const odds=data?.tastes?chance(s,ex,data,resident):resident==='ryumi'?60:45
    if(resident==='ryumi'?first||roll(s.seed+':'+ex.id+':'+day)%100<odds:hash%100<odds)
      due.push({exhibitionId:ex.id,resident,first})
  }
  // 島に来た順ではなく、その日のくじの順。最初の来訪を待つリュミだけは先に来る。
  const turn=v=>v.resident==='ryumi'&&v.first?-1:roll(s.seed+':turn:'+day+':'+v.resident)
  return due.sort((a,b)=>turn(a)-turn(b)).slice(0,Math.max(0,(data?.tastes?.visits.perDay??3)-came))
}
export const visitDue=(s,clock,data)=>visitsDue(s,clock,data).find(v=>v.resident==='ryumi')??null
