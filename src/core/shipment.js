import {count,find,roll} from './rules.js'

// 船荷が進むほど、ちがいの小さい模写が来る。本物が来る割合は、模写の数が増えても変わらない（三つに一つ、かつ三点に一点は必ず）
export const LEVELS=[{until:2,from:1,to:2},{until:5,from:1,to:3},{until:9,from:2,to:4},{until:Infinity,from:3,to:5}]
function choose(works,variants,seed,ship) {
  let n=Math.imul(seed,2654435761)>>>0
  function pick(list) {
    n=(Math.imul(n,1664525)+1013904223)>>>0
    return list[Math.floor(n/4294967296*list.length)]
  }
  const level=LEVELS.find(l=>ship<=l.until)
  const originals=works.map(a=>variants.find(v=>v.artId===a.id&&v.truth==='original'))
  const selected=works.map((a,i)=>{
    const copies=variants.filter(v=>v.artId===a.id&&v.truth==='altered'),fit=copies.filter(v=>v.difficulty>=level.from&&v.difficulty<=level.to)
    const real=pick([true,false,false]),copy=pick(fit.length?fit:copies)
    return real?originals[i]:copy
  })
  if(!selected.some(v=>v.truth==='original')) {
    const i=pick([0,1,2])
    selected[i]=originals[i]
  }
  return selected
}

export function cargo(data,works,seed,n) {
  const offset=(n-1)*3
  const instances=choose(works,data.variants,seed,n).map(({artId,id},i)=>({
    id:'i'+(offset+i+1),variantId:id,artId,owner:'sepio',location:'shop',loan:null,transactionId:null
  }))
  return {instances,offers:instances.map(({id,artId},i)=>({id:'o'+(offset+i+1),instanceId:id,artId,price:500,status:'forSale'}))}
}

export function nextShipment(s,data) {
  const ship=s.shipment, day=s.clock.lastDayKey
  if(ship.day===day&&ship.today>=3) return 'COME_TOMORROW'
  // 暦日どうしを比較する。現地の一日が23時間でも翌日として数える。
  if(s.offers.some(o=>o.status==='forSale')&&Date.parse(day)-Date.parse(ship.day)<3*86400000) return 'STILL_FOR_SALE'
  ship.today=ship.day===day?ship.today+1:1
  ship.day=day
  ship.n++
  const seed=roll(s.seed+':ship:'+ship.n)
  const owned=new Set(s.instances.filter(i=>i.owner==='player'||i.owner==='museum'||i.loan).map(i=>i.artId))
  const rank=a=>roll(seed+':'+a.id)
  const works=data.artworks.slice().sort((a,b)=>Number(owned.has(a.id))-Number(owned.has(b.id))||rank(a)-rank(b)).slice(0,3)
  const {instances,offers}=cargo(data,works,seed,ship.n)
  for(const o of s.offers) if(o.status==='forSale') {
    find(s.instances,o.instanceId).location='returned'
    delete s.guesses[o.id]
    delete s.hintsUsed[o.id]
  }
  // 返金の取引履歴や精算済み展示が参照する個体は残す。
  s.instances=s.instances.filter(i=>i.location!=='returned'||i.transactionId||i.owner!=='sepio')
  s.instances.push(...instances)
  s.offers=[...offers,...s.offers.filter(o=>o.status==='sold')]
}

export function borrow(s,a,data) {
  if(s.player.area!=='abroad'||!s.projects.ferry) return 'NOT_UNLOCKED'
  const variant=data.variants.find(v=>v.artId===a.artId&&v.truth==='original')
  if(!variant) return 'NOT_FOUND'
  if(s.instances.filter(i=>i.loan).length>=2||s.instances.some(i=>i.artId===a.artId&&(i.owner==='player'||i.loan))) return 'UNAVAILABLE'
  if(a.exhibitionId!=null&&find(s.exhibitions,a.exhibitionId)?.state!=='draft') return 'INVALID'
  count(s,'borrow')
  s.instances.push({id:'l'+s.story.counts.borrow,variantId:variant.id,artId:a.artId,owner:'loan',location:'bag',
    loan:{from:'abroad',exhibitionId:a.exhibitionId??null},transactionId:a.txId})
}
