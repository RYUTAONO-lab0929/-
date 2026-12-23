import {judge} from './taste.js'
import {accessible,discardDrafts,deliver,galleryAction} from './gallery.js'
import {count,find,inside,roll,validDate} from './rules.js'
import {advance,completedChapter,dailyRequests,initialProgress,storyAction} from './story.js'
import {economyAction} from './economy.js'
import {borrow,cargo,nextShipment} from './shipment.js'
import {socialAction} from './residents.js'
export {storyView} from './story.js'
export {shopView} from './economy.js'
export {visitDue,visitsDue,giftLikes} from './residents.js'
export {fondness,reputation,dent} from './taste.js'
export {arrivals} from './rules.js'

export function makeClock(epochMs,timeZone) {
  if(!Number.isSafeInteger(epochMs)||typeof timeZone!=='string') throw new RangeError('INVALID_CLOCK')
  const parts = new Intl.DateTimeFormat('en-CA',{
    timeZone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(epochMs)
  const {year,month,day,hour,minute}=Object.fromEntries(parts.map(p=>[p.type,p.value]))
  return {epochMs,dayKey:[year,month,day].join('-'),hour:+hour,minute:+minute,month:+month}
}

export function createGame({seed,clock,data}) {
  return {
    schemaVersion:2,seed,clock:{lastEpochMs:clock.epochMs,lastDayKey:clock.dayKey},wallet:1500,
    ...initialProgress(clock.dayKey),...cargo(data,data.artworks.slice(0,3),seed,1),
    player:{area:'outdoor',x:56,z:88,heading:0,name:'',islandName:''},
    guesses:{},hintsUsed:{},appraisals:{},transactions:{},exhibitions:[],furniture:[],
    memories:[],mail:[],processedDays:{},unlocks:[],records:[],terrainDiff:[],settings:{}
  }
}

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

const messages={
  NO_FUNDS:'パレットが足りません。',NO_ITEMS:'持ちものが足りません。',NOT_UNLOCKED:'まだ利用できません。',
  BLOCKED_EXIT:'出口と展示壁までの通り道を空けてください。',BLOCKED:'そこには置けません。通り道を空けてください。',
  GATHERED:'きょうはもう採りました。',GIFTED:'きょうはもう贈りました。',WRONG_TIME:'時間や季節を変えてみましょう。',
  VISITED:'きょうはもう来てくれました。',STILL_FOR_SALE:'売り切れるか、船が来てから三日たつと、次の船を呼べます。',
  COME_TOMORROW:'次の船は明日です。',SOLD_TODAY:'きょうの買い手は、もう帰りました。また、あした。',DONE:'もう済んでいます。'
}
const unit=n=>Number.isFinite(n)&&n>=0&&n<=1
const trades=['offer.buy','instance.return','instance.sell','instance.donate']
const requiresTx=new Set([...trades,'item.sell','shop.buy','request.done','project.fund','creation.sell',
  'gather','craft','creation.save','creation.gift','resident.gift','decor.place','decor.remove','loan.borrow','painting.find'])
export function dispatch(state,a,{clock,data}) {
  const fail=(code='INVALID',message='この操作はできません。')=>({ok:false,state,events:[],error:{code,message}})
  if(typeof a?.type!=='string'||!Number.isSafeInteger(clock?.epochMs)||!validDate(clock.dayKey)) return fail()
  const {type,txId}=a,trade=trades.includes(type)
  if(txId!==undefined||requiresTx.has(type)||(type==='fish.land'&&a.hit)) {
    if(typeof txId!=='string'||!txId.trim()) return fail('INVALID_TX')
    if(Object.hasOwn(state.transactions,txId)) return {ok:true,state,events:[]}
  }
  const day=clock.dayKey>state.clock.lastDayKey ? clock.dayKey : state.clock.lastDayKey
  const time={lastDayKey:day,lastEpochMs:Math.max(clock.epochMs,state.clock.lastEpochMs)}
  const events=[]
  if(type==='player.move') {
    const {area,x,z,heading}=a
    if(!inside(a)||area==='abroad'&&!state.projects.ferry||area==='painting'&&!state.unlocks.includes('portal')) return fail()
    // 通常の移動では大きな取引履歴を複製しない。
    if(!txId&&!completedChapter(state,data)) return {ok:true,state:{...state,clock:time,player:{...state.player,area,x,z,heading}},events}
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
      judge(s,data,result,day)
      count(s,'appraise')
      if(result.correct) count(s,'appraise.right')
      events.push({type:'appraised',instanceId:item.id,...result})
      break
    }
    case 'instance.return':
      if(s.appraisals[item.id]?.truth!=='altered') return fail('NOT_RETURNABLE')
      amount=o.price
      item.owner='sepio'
      // 船が入れ替わった後の返却は返金だけ。現在の3点を置き換えない。
      if(s.offers.indexOf(o)<3) {
        item.location='shop'
        o.status='forSale'
      } else {
        item.location='returned'
        s.offers.splice(s.offers.indexOf(o),1)
        delete s.hintsUsed[o.id]
      }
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
    default: {
      const code=other(s,a,data,events,clock)
      if(code) return fail(code,messages[code])
    }
  }
  if(trade) {
    item.transactionId=txId
    if(type!=='offer.buy') discardDrafts(s,item.id)
    s.wallet+=amount
    count(s,{'offer.buy':'buy','instance.return':'return','instance.sell':'sell.art','instance.donate':'donate'}[type])
  }
  if(txId) {
    const instanceId=trade?item.id:type==='loan.borrow'?s.instances.at(-1).id:null
    // 任意の文字列をキーにできるよう、計算されたプロパティ名を使う。
    s.transactions={...s.transactions,[txId]:{type,instanceId,amount:s.wallet-state.wallet,day}}
  }
  advance(s,data,events)
  // 未精算の入場料も含め、安全に精算できる範囲だけ受け付ける。
  const balance=s.exhibitions.reduce((n,e)=>e.state==='open'?n+e.earnings:n,s.wallet)
  if(!Number.isSafeInteger(balance)||s.wallet<0||!Object.values(s.items).every(Number.isSafeInteger)||
    !Object.values(s.story.counts).every(Number.isSafeInteger)) return fail()
  return {ok:true,state:s,events}
}

function other(s,a,data,events,clock) {
  const {type,id}=a
  switch(type) {
    case 'player.move': {
      const {area,x,z,heading}=a
      Object.assign(s.player,{area,x,z,heading})
      break
    }
    case 'shipment.next': return nextShipment(s,data)
    case 'loan.borrow': return borrow(s,a,data)
    case 'resident.talk': case 'resident.gift': case 'creation.gift': return socialAction(s,a,data)
    case 'gather': case 'fish.land': case 'craft': case 'item.sell': case 'shop.buy':
    case 'creation.save': case 'creation.sell': case 'decor.place': case 'decor.remove':
      return economyAction(s,a,data,events,clock)
    case 'furniture.place': {
      const {kind,x,z,w,d,rot=0}=a
      if(![x,z,w,d,rot].every(Number.isFinite)||w<=0||d<=0||typeof kind!=='string') return 'INVALID'
      let n=1
      while(find(s.furniture,'f'+n)) n++
      s.furniture.push({id:'f'+n,kind,x,z,w,d,rot})
      if(!accessible(s.furniture)) return 'BLOCKED_EXIT'
      break
    }
    case 'furniture.remove':
      if(!find(s.furniture,id)) return 'INVALID'
      s.furniture=s.furniture.filter(f=>f.id!==id)
      break
    case 'tick':
      deliver(s,data,clock.dayKey,events)
      dailyRequests(s,data)
      break
    case 'mail.read': {
      const mail=find(s.mail,id)
      if(!mail) return 'INVALID'
      if(!mail.read) count(s,'mail.read')
      mail.read=true
      break
    }
    case 'settings.set':
      s.settings={...s.settings,...structuredClone(a.patch)}
      break
    case 'profile.set':
      for(const k of ['name','islandName']) if(typeof a[k]==='string') s.player[k]=a[k]
      break
    default: return type.startsWith('exhibit.')||type==='visit.complete'?
      galleryAction(s,a,data,events,clock):storyAction(s,a,data,events)
  }
}
export {knownWorks,validateSave,serialize,parseSave,createSaveStore} from './save.js'
export {signView} from './signs.js'
export {newsDue,newsHeard,newsView,newsHour} from './news.js'
