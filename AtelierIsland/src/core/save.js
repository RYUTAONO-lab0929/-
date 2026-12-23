import {initialProgress,newcomers} from './story.js'
import {count,discoveries,founders,inside,people,positive,validPixels,validDate as date} from './rules.js'
import {accessible,validPlan} from './gallery.js'

const map=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const money=n=>Number.isSafeInteger(n)&&n>=0
const key=v=>typeof v==='string'&&!!v.trim()
const distinct=list=>Array.isArray(list)&&list.every(key)&&new Set(list).size===list.length
const unique=list=>Array.isArray(list)&&distinct(list.map(x=>x?.id))
const truth=v=>['original','altered'].includes(v)
const flags=(obj,day)=>Object.entries(obj).every(([k,v])=>v===true&&day(k.slice(0,10))&&k[10]===':'&&key(k.slice(11)))
const tradeCounts={'offer.buy':'buy','instance.sell':'sell.art','instance.donate':'donate','instance.return':'return'}

// 住民が6人だったころの記録に、新しい住民を「まだ会っていない」で足す。
function welcome(s) {
  if(map(s?.residents)&&founders.every(id=>map(s.residents[id])))
    for(const [id,r] of Object.entries(newcomers())) if(!Object.hasOwn(s.residents,id)) s.residents[id]=r
  return s
}

// parseSave が読み取ったオブジェクトだけを移行する。残っている履歴から進行も引き継ぐ。
function migrate(s) {
  if(s.offers?.length!==3||s.instances?.length!==3||typeof s.residents?.ryumi?.firstVisitDone!=='boolean')
    throw new Error('INVALID_SAVE')
  const previous=s.residents
  Object.assign(s,initialProgress(s.clock.lastDayKey),{schemaVersion:2})
  for(const id of people) Object.assign(s.residents[id],previous[id])
  for(const t of Object.values(s.transactions)) {
    if(!Object.hasOwn(tradeCounts,t.type)) throw new Error('INVALID_SAVE')
    count(s,tradeCounts[t.type])
    if(t.type==='instance.return') count(s,'appraise')
  }
  for(const v of Object.values(s.appraisals)) {
    count(s,'appraise')
    if(v.correct) count(s,'appraise.right')
  }
  for(const e of s.exhibitions) {
    e.room='gallery'
    if(['open','closed','settled'].includes(e.state)) {
      count(s,'exhibit.open')
      s.story.counts['exhibit.works']=1
    }
    if(e.settled) count(s,'exhibit.close')
    for(const v of e.visits) {
      count(s,'visit:'+v.resident)
      if(people.includes(v.resident)) s.residents[v.resident].firstVisitDone=true
    }
  }
  for(const m of s.mail) if(m.read) count(s,'mail.read')
  return s
}

function inventory(s,items,day) {
  const ship=s.shipment
  if(!positive(ship.n)||!day(ship.day)||!positive(ship.today)||ship.today>3||ship.today>ship.n||
    s.offers.length<3||new Set(s.offers.slice(0,3).map(o=>o.artId)).size!==3) return false
  const offset=(ship.n-1)*3
  if(!Number.isSafeInteger(offset+3)||!s.offers.slice(0,3).every((o,j)=>o.id==='o'+(offset+j+1))||
    s.offers.slice(3).some(o=>o.status!=='sold')) return false
  const offers=new Set(s.offers.map(o=>o.id)),offered=new Set()
  for(const o of s.offers) {
    const i=items.get(o.instanceId)
    if(!i||i.id!=='i'+o.id.slice(1)||offered.has(i.id)||i.artId!==o.artId||o.price!==500||i.owner==='loan'||
      !['forSale','sold'].includes(o.status)||(o.status==='forSale')!==(i.location==='shop')) return false
    offered.add(i.id)
    const g=s.guesses[o.id]
    if((o.status==='sold'||g!==undefined)&&(!truth(g?.verdict)||!Number.isSafeInteger(g.at)||typeof g.reason!=='string'||
      !Array.isArray(g.points)||!g.points.every(t=>[t?.x,t?.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)))) return false
    if(o.status==='sold') {
      const expected=i.owner==='museum'?'instance.donate':i.owner==='sepio'?'instance.sell':'offer.buy'
      if(s.transactions[i.transactionId]?.type!==expected) return false
    } else if(i.transactionId!==null&&s.transactions[i.transactionId]?.type!=='instance.return') return false
    const v=s.appraisals[i.id]
    if(v&&(o.status!=='sold'||!g||v.correct!==(v.truth===g.verdict))) return false
    if(o.status==='sold'&&i.owner!=='player'&&v?.truth!=='original') return false
  }
  if(!Object.keys(s.guesses).every(k=>offers.has(k))||
    !Object.entries(s.hintsUsed).every(([k,n])=>offers.has(k)&&money(n)&&n<=3)) return false
  const loans=new Set()
  for(const i of items.values()) {
    if(!key(i.variantId)||!key(i.artId)||!['bag','shop','returned','wall'].includes(i.location)||
      !['loan','player','museum','sepio'].includes(i.owner)||
      (i.transactionId!==null&&s.transactions[i.transactionId]?.instanceId!==i.id)) return false
    if(i.owner==='loan') {
      if(s.transactions[i.transactionId]?.type!=='loan.borrow') return false
      if(i.location==='returned'&&i.loan===null) continue
      if(!['bag','wall'].includes(i.location)||!key(i.loan?.from)||loans.has(i.artId)||
        (i.loan.exhibitionId!==null&&!s.exhibitions.some(e=>e.id===i.loan.exhibitionId))) return false
      loans.add(i.artId)
    } else if(i.loan!==null||(i.location==='shop'&&i.owner!=='sepio')||
      (i.owner==='player')!==['bag','wall'].includes(i.location)||
      (!offered.has(i.id)&&(i.owner!=='sepio'||i.location!=='returned'||s.transactions[i.transactionId]?.type!=='instance.return'))||
      (i.owner==='museum'&&s.appraisals[i.id]?.truth!=='original')) return false
  }
  return loans.size<=2&&Object.entries(s.transactions).every(([id,t])=>key(id)&&key(t?.type)&&
    (Object.hasOwn(tradeCounts,t.type)||t.type==='loan.borrow'?items.has(t.instanceId):t.instanceId===null)&&
    (!Object.hasOwn(tradeCounts,t.type)||t.amount===(t.type==='offer.buy'?-500:t.type==='instance.donate'?0:500))&&
    Number.isSafeInteger(t.amount)&&day(t.day))&&
    Object.entries(s.appraisals).every(([id,v])=>offered.has(id)&&truth(v?.truth)&&day(v.day)&&
      typeof v.correct==='boolean'&&typeof v.regionHit==='boolean')
}

function exhibitions(s,items,day) {
  const rooms=new Set(),walls=new Set(),visits=new Set(),visitors=new Map()
  for(const e of s.exhibitions) {
    if(!/^e[1-9]\d*$/.test(e.id)||!validPlan(e)||!['draft','preview','open','settled','closed'].includes(e.state)||
      !Array.isArray(e.visits)||!money(e.earnings)||e.earnings!==e.fee*e.visits.length||
      e.settled!==(e.state==='settled')||(['draft','preview'].includes(e.state)&&e.visits.length)) return false
    if(e.state==='open') {
      if(rooms.has(e.room)) return false
      rooms.add(e.room)
    }
    const art=new Set()
    let study=false
    for(const p of e.placements) {
      const i=items.get(p.instanceId)
      if(!i||art.has(i.artId)) return false
      art.add(i.artId)
      if(e.settled||e.state==='closed') continue
      if(!i.loan&&(i.owner!=='player'||!s.appraisals[i.id])) return false
      if(s.appraisals[i.id]?.truth==='altered') study=true
      if(e.state==='draft') continue
      if(walls.has(i.id)||i.location!=='wall'||i.loan&&i.loan.exhibitionId!==e.id) return false
      walls.add(i.id)
    }
    if(!e.settled&&e.state!=='closed'&&study!==(e.kind==='study')) return false
    for(const v of e.visits) {
      const k=v?.day+':'+v?.resident
      if(!day(v?.day)||!key(v.resident)||!key(v.comment)||visits.has(k)||
        v.liking!==undefined&&(!money(v.liking)||v.liking>100||!key(v.reaction)||v.hint!==null&&!key(v.hint))) return false
      visits.add(k)
      visitors.set(v.resident,(visitors.get(v.resident)??0)+1)
    }
  }
  const opened=s.exhibitions.filter(e=>['open','settled','closed'].includes(e.state))
  const counts=s.story.counts
  return people.every(id=>s.residents[id].firstVisitDone===visitors.has(id)&&
      (counts['visit:'+id]??0)===(visitors.get(id)??0))&&
    (counts['exhibit.open']??0)===opened.length&&
    (counts['exhibit.open:museum']??0)===opened.filter(e=>e.room==='museum').length&&
    (counts['exhibit.works']??0)===opened.reduce((n,e)=>Math.max(n,e.placements.length),0)&&
    (counts['exhibit.close']??0)===opened.filter(e=>e.settled).length&&
    s.instances.every(i=>(i.location==='wall')===walls.has(i.id))
}

function progress(s,day) {
  const {chapter,counts,seen,done,finished}=s.story
  if(!positive(chapter)||chapter>11||typeof finished!=='boolean'||![counts,seen,done].every(map)||
    Object.keys(done).length!==chapter-(finished?0:1)||!Object.values(done).every(day)||
    !Object.entries(counts).every(([k,n])=>key(k)&&money(n))||
    !Object.entries(seen).every(([id,d])=>day(d)&&counts['seen:'+id]===1)) return false
  const chapterIds=['move-in','first-atelier','old-museum','market','settlers','lost-picture','into-picture','voyage','landscape','festival-prep','festival']
  const completed=Object.keys(done).length
  if(!chapterIds.slice(0,completed).every(id=>Object.hasOwn(done,id))) return false
  const {found,visits,home}=s.painting
  if(!distinct(found)||!found.every(id=>discoveries.includes(id)&&counts['painting.find:'+id]===1)||
    !money(visits)||visits!==(counts['painting.enter']??0)||found.length!==(counts['painting.find']??0)||
    home!==undefined&&(!map(home)||!inside(home))) return false
  if((counts.gather??0)!==Object.keys(s.gathered).length||(counts.creation??0)!==s.creations.length||
    (counts['creation.gift']??0)!==s.creations.filter(c=>c.location==='given').length||
    (counts.borrow??0)!==s.instances.filter(i=>i.owner==='loan').length||
    (counts['mail.read']??0)!==s.mail.filter(m=>m.read).length||
    s.decor.length>(counts.decor??0)||Object.keys(counts).some(k=>
      k.startsWith('seen:')&&!seen[k.slice(5)]||k.startsWith('fund:')&&!s.projects[k.slice(5)])) return false
  return distinct(s.tools)&&distinct(s.unlocks)&&flags(s.gathered,day)&&flags(s.processedDays,day)&&
    Object.entries(s.items).every(([k,n])=>key(k)&&positive(n))&&
    Object.entries(s.projects).every(([k,p])=>day(p?.day)&&s.unlocks.includes(k)&&counts['fund:'+k]===1)&&
    s.requests.length<=2&&s.requests.every(r=>day(r.day)&&r.day===s.requests[0].day&&['open','done'].includes(r.state))&&
    s.creations.every(c=>day(c.day)&&c.size===16&&validPixels(c)&&['bag','sold','wall','given'].includes(c.location)&&
      (c.location==='given'?people.includes(c.to):c.to===null))&&
    s.decor.every(d=>key(d.kind)&&inside({area:'outdoor',x:d.x,z:d.z,heading:d.rot}))&&
    people.every(id=>{
      const r=s.residents[id]
      return typeof r?.met==='boolean'&&money(r.friendship)&&typeof r.firstVisitDone==='boolean'&&
        [r.lastTalk,r.lastGift].every(v=>v===null||day(v))
    })
}

export function validateSave(s) {
  if(!map(s)||s.schemaVersion!==2||!Number.isSafeInteger(s.seed)||!money(s.wallet)||
    !Number.isSafeInteger(s.clock?.lastEpochMs)||!date(s.clock.lastDayKey)) return false
  if(!['guesses','hintsUsed','appraisals','transactions','processedDays','settings','player','residents',
    'items','shipment','projects','story','painting','gathered'].every(k=>map(s[k]))||
    !['records','terrainDiff','memories'].every(k=>Array.isArray(s[k]))||
    !['offers','instances','exhibitions','furniture','mail','decor','creations','requests'].every(k=>unique(s[k]))) return false
  const p=s.player
  if(!inside(p)||typeof p.name!=='string'||typeof p.islandName!=='string') return false
  const dates=new Set()
  const day=d=>{
    if(dates.has(d)) return true
    if(!date(d)||d>s.clock.lastDayKey) return false
    dates.add(d)
    return true
  }
  const items=new Map(s.instances.map(i=>[i.id,i]))
  if(s.trust!==undefined&&!(map(s.trust)&&Number.isInteger(s.trust.dent)&&s.trust.dent>=0&&s.trust.dent<=100&&day(s.trust.day))) return false
  return inventory(s,items,day)&&progress(s,day)&&exhibitions(s,items,day)&&
    s.memories.every(m=>day(m?.day)&&key(m.resident)&&key(m.event)&&key(m.target))&&
    s.mail.every(m=>day(m.day)&&m.kind==='postcard'&&key(m.from)&&key(m.artId)&&key(m.text)&&typeof m.read==='boolean')&&
    s.furniture.every(f=>typeof f.kind==='string'&&[f.x,f.z,f.w,f.d,f.rot].every(Number.isFinite)&&f.w>0&&f.d>0)&&
    (!s.furniture.length||accessible(s.furniture))
}

function checked(state) {
  if(!validateSave(state)) throw new Error('INVALID_SAVE')
  return state
}
// 作品と画像の番号が、いまの台帳にあり、組み合わせも正しいか。形の検査とは別に、台帳を持つ側が確かめる。
export const knownWorks=(state,data)=>state.instances.every(i=>data.artworks.some(a=>a.id===i.artId)&&
  data.variants.some(v=>v.id===i.variantId&&v.artId===i.artId))
export const serialize=state=>JSON.stringify(checked(state))
export function parseSave(text) {
  const s=JSON.parse(text)
  return checked(s?.schemaVersion===1?migrate(s):welcome(s))
}

// localStorageと同じ同期API。空きと破損を区別し、復元は明示的な操作だけで行う。
export function createSaveStore(storage) {
  const main='atelier.save',backup=main+'.backup',temp=main+'.tmp'
  // 最後に読んだ・書いた内容。別の窓が先へ進めた記録を、古い内容で上書きしないために覚えておく。
  let known
  function write(key,text) {
    storage.setItem(key,text)
    if(storage.getItem(key)!==text) throw new Error('WRITE_FAILED')
  }
  function stage(text) {
    write(temp,text)
    return parseSave(storage.getItem(temp))
  }
  function read(key) {
    try {
      const text=storage.getItem(key)
      if(text==null) return {ok:false,error:{code:'EMPTY',message:'記録がありません。'}}
      return {ok:true,state:parseSave(text)}
    } catch {
      return {ok:false,error:{code:'INVALID_SAVE',message:'記録を読み取れません。'}}
    }
  }
  const failed=()=>({ok:false,error:{code:'WRITE_FAILED',message:'記録を書き込めませんでした。'}})
  return {
    peekBackup() { return read(backup) },
    load() { known=storage.getItem(main); return read(main) },
    // 新しく始める。前の記録は消さず、別の名前で残す。
    startOver(stamp) {
      try {
        const old=storage.getItem(main)
        if(old!=null) { write(main+(read(main).ok?'.previous':'.broken-'+stamp),old); storage.removeItem(main) }
        known=null
        return {ok:true}
      } catch { return failed() }
    },
    save(state) {
      if(known!==undefined&&storage.getItem(main)!==known)
        return {ok:false,error:{code:'STALE',message:'別の窓で、島の続きが進んでいます。'}}
      const current=read(main)
      if(!current.ok&&current.error.code!=='EMPTY') return current
      if(!validateSave(state)) return {ok:false,error:{code:'INVALID_SAVE',message:'記録の内容を確認してください。'}}
      try {
        const text=serialize(state)
        const old=current.ok?serialize(current.state):null
        if(old===text) return {ok:true}
        stage(text)
        if(old!=null) write(backup,old)
        write(main,text)
        known=text
        storage.removeItem?.(temp)
        return {ok:true}
      } catch { return failed() }
    },
    restoreBackup() {
      const previous=read(backup)
      if(!previous.ok) return previous
      try {
        const text=serialize(previous.state)
        stage(text)
        write(main,text)
        known=text
        storage.removeItem?.(temp)
        return previous
      } catch { return failed() }
    }
  }
}
