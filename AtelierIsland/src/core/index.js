export function makeClock(epochMs,timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA',{
    timeZone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(epochMs)
  const {year,month,day,hour,minute}=Object.fromEntries(parts.map(p=>[p.type,p.value]))
  return {epochMs,dayKey:[year,month,day].join('-'),hour:+hour,minute:+minute,month:+month}
}

export function createGame({seed,clock,data}) {
  let n=Math.imul(seed,2654435761)>>>0
  function pick(list) {
    n=(Math.imul(n,1664525)+1013904223)>>>0
    return list[Math.floor(n/4294967296*list.length)]
  }
  const works=data.artworks.slice(0,3)
  const choices=works.map(a=>data.variants.filter(v=>v.artId===a.id))
  const selected=choices.map(pick)
  if(!selected.some(v=>v.truth==='original')) {
    const i=pick([0,1,2])
    selected[i]=choices[i].find(v=>v.truth==='original')
  }
  const instances=selected.map(({artId,id},i)=>({
    id:'i'+(i+1),variantId:id,artId,owner:'sepio',location:'shop',loan:null,transactionId:null
  }))
  return {
    schemaVersion:1,seed,clock:{lastEpochMs:clock.epochMs,lastDayKey:clock.dayKey},wallet:1500,
    player:{area:'outdoor',x:56,z:88,heading:0,name:'',islandName:''},
    offers:instances.map(({id,artId},i)=>({id:'o'+(i+1),instanceId:id,artId,price:500,status:'forSale'})),
    instances,guesses:{},hintsUsed:{},appraisals:{},transactions:{},exhibitions:[],furniture:[],
    memories:[],mail:[],processedDays:{},unlocks:[],records:[],residents:{ryumi:{firstVisitDone:false}},
    terrainDiff:[],settings:{}
  }
}

const find=(list,id)=>list.find(x=>x.id===id)
const variant=(s,data,o)=>find(data.variants,find(s.instances,o.instanceId).variantId)
export function publicOffers(s,data) {
  return s.offers.map(o=>{
    const {id:offerId,artId,price,status}=o
    const g=s.guesses[offerId]
    const guess=g ? {verdict:g.verdict==='original'?'真作':'模写',points:structuredClone(g.points),at:g.at} : null
    return {offerId,artId,asset:variant(s,data,o).asset,referenceAsset:find(data.artworks,artId).image.path,price,status,guess}
  })
}
export function hintsFor(s,data,id) {
  const o=find(s.offers,id)
  if(!o) return []
  // 真作にも同じ作品の改変版のヒントを使う。文面や比べる場所の数から答えが分からないようにする。
  let v=variant(s,data,o)
  if(v.truth==='original') {
    const pool=data.variants.filter(x=>x.artId===o.artId&&x.truth==='altered')
    if(pool.length) v=pool[roll(s.seed+':hint:'+id)%pool.length]
  }
  return v.hints.slice(0,s.hintsUsed[id]??0)
}
function roll(text) {
  let h=2166136261
  for(const c of text) h=Math.imul(h^c.charCodeAt(0),16777619)
  h=Math.imul(h^h>>>15,2246822507)
  return (h^h>>>13)>>>0
}
// いまリュミが来るべき展示。初回は必ず、以降は一日一度まで・日付で決まる確率。開幕時も再開時もこれだけで判断する。
export function visitDue(s,clock) {
  const ex=s.exhibitions.find(e=>e.state==='open')
  if(!ex) return null
  if(!s.residents.ryumi.firstVisitDone) return {exhibitionId:ex.id,resident:'ryumi',first:true}
  if(visitedSince(s,'ryumi',clock.dayKey)||roll(s.seed+':'+ex.id+':'+clock.dayKey)%100>=60) return null
  return {exhibitionId:ex.id,resident:'ryumi',first:false}
}
const visitedSince=(s,resident,day)=>s.exhibitions.some(e=>e.visits.some(v=>v.resident===resident&&v.day>=day))
const unit=n=>Number.isFinite(n)&&n>=0&&n<=1
const trades=['offer.buy','instance.return','instance.sell','instance.donate']
export function dispatch(state,a,{clock,data}) {
  const fail=(code='INVALID',message='この操作はできません。')=>({ok:false,state,events:[],error:{code,message}})
  const {type,txId}=a
  const trade=trades.includes(type)
  if(trade) {
    if(typeof txId!=='string'||!txId.trim()) return fail('INVALID_TX')
    if(Object.hasOwn(state.transactions,txId)) return {ok:true,state,events:[]}
  }
  const day=clock.dayKey>state.clock.lastDayKey ? clock.dayKey : state.clock.lastDayKey
  const time={lastDayKey:day,lastEpochMs:Math.max(clock.epochMs,state.clock.lastEpochMs)}
  const events=[]
  if(type==='player.move') {
    const {area,x,z,heading}=a
    if(!['gallery','outdoor'].includes(area)||![x,z,heading].every(Number.isFinite)) return fail()
    return {ok:true,state:{...state,clock:time,player:{...state.player,area,x,z,heading}},events}
  }
  const s=structuredClone(state)
  s.clock=time
  const offerAction=['offer.buy','guess.record','hint.reveal'].includes(type)
  const o=s.offers.find(x=>offerAction?x.id===a.offerId:x.instanceId===a.instanceId)
  const item=o&&find(s.instances,o.instanceId)
  if(offerAction||trade||type==='appraise') {
    if(!item) return fail('NOT_FOUND')
    if(offerAction&&o.status==='sold') return fail('SOLD','この作品は売り切れです。')
    if(!offerAction&&item.owner!=='player') return fail('NOT_OWNED','持ち物にない作品です。')
    if(!offerAction&&(item.location!=='bag'||item.loan)) return fail('IN_USE','展示中または貸出中です。')
  }
  let amount=0
  switch(type) {
    case 'guess.record': {
      const {points=[],verdict,reason=''}=a
      if(!['original','altered'].includes(verdict)||!Array.isArray(points)||
        !points.every(p=>unit(p?.x)&&unit(p?.y))||typeof reason!=='string') return fail()
      s.guesses[o.id]={verdict,points:points.map(({x,y})=>({x,y})),reason,at:clock.epochMs}
      break
    }
    case 'hint.reveal':
      s.hintsUsed[o.id]=Math.min(3,(s.hintsUsed[o.id]??0)+1)
      break
    case 'offer.buy':
      if(!s.guesses[o.id]) return fail('NO_GUESS','先に予想を記録しましょう。')
      if(s.wallet<o.price) return fail('NO_FUNDS','パレットが足りません。')
      amount=-o.price
      o.status='sold'
      item.owner='player'
      item.location='bag'
      break
    case 'appraise': {
      if(s.appraisals[item.id]) return fail('APPRAISED')
      const {truth,regions}=variant(s,data,o)
      const g=s.guesses[o.id]
      const regionHit=g.points.some(p=>regions.some(r=>
        p.x>=r.x-.02&&p.x<=r.x+r.w+.02&&p.y>=r.y-.02&&p.y<=r.y+r.h+.02))
      const result={truth,correct:g.verdict===truth,regionHit}
      s.appraisals[item.id]={...result,day}
      events.push({type:'appraised',instanceId:item.id,...result})
      break
    }
    case 'instance.return':
      if(s.appraisals[item.id]?.truth!=='altered') return fail('NOT_RETURNABLE')
      amount=o.price
      item.owner='sepio'
      item.location='shop'
      o.status='forSale'
      delete s.guesses[o.id]
      delete s.appraisals[item.id]
      break
    case 'instance.sell':
    case 'instance.donate':
      if(s.appraisals[item.id]?.truth!=='original') return fail('NOT_AUTHENTIC')
      // 最初の一枚展の前に、飾れる絵が一枚もなくなるのを防ぐ
      if(!s.residents.ryumi.firstVisitDone&&!s.instances.some(i=>i!==item&&i.owner==='player')&&
        !s.offers.some(x=>x.status==='forSale'&&s.wallet>=x.price))
        return fail('LAST_PIECE','最初の一枚展をひらくまで、この一枚は手もとに残しておきましょう。')
      if(type==='instance.sell') amount=o.price
      item.owner=amount?'sepio':'museum'
      item.location='returned'
      break
    default: return other(s,a,data,events,fail,clock.dayKey)
  }
  if(trade) {
    item.transactionId=txId
    // 手もとを離れた絵の、ひらいていない下書きは片づける
    if(type!=='offer.buy') s.exhibitions=s.exhibitions.filter(e=>e.state!=='draft'||e.placements[0].instanceId!==item.id)
    s.wallet+=amount
    s.transactions={...s.transactions,[txId]:{type,instanceId:item.id,amount,day}}
  }
  return {ok:true,state:s,events}
}

import {accessible,plan,revise,visit,deliver} from './gallery.js'

function other(s,a,data,events,fail,today) {
  const {type,id,resident}=a
  const ex=find(s.exhibitions,type==='visit.complete'?a.exhibitionId:id)
  const item=find(s.instances,type==='exhibit.create'?a.instanceId:ex?.placements[0].instanceId)
  const available=item?.owner==='player'&&item.location==='bag'&&!item.loan
  switch(type) {
    case 'exhibit.create': {
      if(!available||!s.appraisals[item.id]) return fail('UNAVAILABLE')
      const draft=plan(s,item)
      s.exhibitions.push(draft)
      events.push({type:'exhibit.created',id:draft.id})
      break
    }
    case 'exhibit.update':
      if(ex?.state!=='draft'||!revise(ex,a.patch)||ex.placements[0].instanceId!==item.id) return fail()
      break
    case 'exhibit.preview':
      if(ex?.state!=='draft'||!available||!s.appraisals[item.id]) return fail()
      ex.state='preview'
      item.location='wall'
      break
    case 'exhibit.back':
      if(ex?.state!=='preview') return fail()
      ex.state='draft'
      item.location='bag'
      break
    case 'exhibit.open':
      if(ex?.state!=='preview'||s.exhibitions.some(e=>e.state==='open')) return fail()
      ex.state='open'
      events.push({type:'exhibit.opened',id})
      if(!s.residents.ryumi.firstVisitDone) events.push({type:'visit.scheduled',resident:'ryumi',exhibitionId:id})
      break
    case 'visit.complete':
      if(ex?.state!=='open'||typeof resident!=='string'||!resident) return fail()
      if(visitedSince(s,resident,today)) return fail('VISITED','きょうはもう来てくれました。')
      visit(s,ex,find(data.artworks,item.artId),resident,today,events,data.voices?.[resident]?.[item.artId])
      break
    case 'exhibit.close':
      if(ex?.state!=='open'||ex.settled) return fail('NOT_OPEN')
      item.location='bag'
      item.loan=null
      ex.state='settled'
      ex.settled=true
      s.wallet+=ex.earnings
      events.push({type:'exhibit.settled',id,earnings:ex.earnings})
      break
    case 'furniture.place': {
      const {kind,x,z,w,d,rot=0}=a
      if(![x,z,w,d,rot].every(Number.isFinite)||w<=0||d<=0||typeof kind!=='string') return fail()
      let n=1
      while(find(s.furniture,'f'+n)) n++
      s.furniture.push({id:'f'+n,kind,x,z,w,d,rot})
      if(!accessible(s.furniture)) return fail('BLOCKED_EXIT','出口と展示壁までの通り道を空けてください。')
      break
    }
    case 'furniture.remove':
      if(!find(s.furniture,id)) return fail()
      s.furniture=s.furniture.filter(f=>f.id!==id)
      break
    case 'tick':
      deliver(s,data,today,events)
      break
    case 'mail.read': {
      const mail=find(s.mail,id)
      if(!mail) return fail()
      mail.read=true
      break
    }
    case 'settings.set':
      s.settings={...s.settings,...structuredClone(a.patch)}
      break
    case 'profile.set':
      for(const k of ['name','islandName']) if(typeof a[k]==='string') s.player[k]=a[k]
      break
    default: return fail('UNKNOWN_ACTION')
  }
  return {ok:true,state:s,events}
}
export {validateSave,serialize,parseSave,createSaveStore} from './save.js'
