import {count,find,positive,roll} from './rules.js'
import {visitsDue,visitedSince} from './residents.js'
import {reaction} from './taste.js'

// 家具の中心座標と回転角（ラジアン）から、安全側の外接矩形を求める。
export function bounds({x,z,w,d,rot}) {
  const c=Math.abs(Math.cos(rot)), s=Math.abs(Math.sin(rot))
  const dx=(w*c+d*s)/2, dz=(w*s+d*c)/2
  return {left:x-dx,right:x+dx,top:z-dz,bottom:z+dz}
}
export function accessible(list) {
  const boxes=list.map(bounds)
  if(boxes.some(b=>b.left<0||b.right>10||b.top<0||b.bottom>8||
    (b.right>4&&b.left<6&&b.bottom>6.5))) return false
  // 20cmごとに歩ける位置を調べる。壁や家具から32cm空ける。
  const queue=[[25,37]], seen=new Set()
  for(let i=0;i<queue.length;i++) {
    const [x,z]=queue[i], key=z*51+x
    if(x<2||x>48||z<2||z>38||seen.has(key)) continue
    seen.add(key)
    if(boxes.some(b=>x/5>b.left-.32&&x/5<b.right+.32&&z/5>b.top-.32&&z/5<b.bottom+.32)) continue
    if(x===25&&z===6) return true
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
  }
  return false
}

function features(art) {
  return [art.hue,art.tags?.[0],art.highlights?.[0]?.title]
    .filter(v=>v&&v!=='不明').map(v=>'「'+v+'」').join('、')||'この絵'
}
export function deliver(s,data,day,events) {
  const first=s.memories.find(m=>m.resident==='ryumi'&&m.event==='firstVisit')
  const id='ryumi-postcard'
  if(!first||day<=first.day||s.mail.some(m=>m.id===id)) return
  const art=data.artworks.find(a=>a.id===first.target)
  if(!art) return
  const next=new Date(first.day+'T00:00:00Z')
  next.setUTCDate(next.getUTCDate()+1)
  const sent=next.toISOString().slice(0,10)
  const key=sent+':'+id
  if(s.processedDays[key]) return
  s.processedDays[key]=true
  s.mail.push({id,kind:'postcard',from:'ryumi',artId:art.id,hue:art.hue,day:sent,read:false,
    text:data.voices?.ryumi?.[art.id]?.postcard??'きらりん。'+features(art)+'。あの一枚を思い出しながら、絵葉書を描いたよ。見せてくれてありがとう。'})
  events.push({type:'mail.arrived',id})
}

const altered=(s,id)=>s.appraisals[id]?.truth==='altered'
export function validPlan(ex) {
  const museum=ex.room==='museum'
  return (museum||ex.room==='gallery')&&Array.isArray(ex.placements)&&
    (museum?ex.placements.length>=2&&ex.placements.length<=5:ex.placements.length===1)&&
    ex.placements.every(p=>p?.wall==='north'&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
      p.x>=0&&p.x<=(museum?20:10)&&p.y>=0&&p.y<=3.6&&typeof p.frame==='string')&&
    ['study','authentic'].includes(ex.kind)&&['theme','title','wallColor','floor'].every(k=>typeof ex[k]==='string')&&
    positive(ex.period)&&(ex.music===null||typeof ex.music==='string')&&
    Number.isSafeInteger(ex.fee)&&ex.fee>=0&&Array.isArray(ex.labels)&&ex.labels.every(l=>typeof l==='string')&&
    (ex.kind!=='study'||ex.labels.some(l=>l.includes('模写研究')))&&
    ['angle','temperature','intensity'].every(k=>Number.isFinite(ex.light?.[k]))&&ex.light.angle>=12&&ex.light.angle<=60
}

function available(s,ids) {
  const works=ids.map(id=>find(s.instances,id))
  return works.every(i=>i?.location==='bag'&&(i.owner==='loan'||(i.owner==='player'&&!i.loan&&s.appraisals[i.id])))&&
    new Set(works.map(i=>i.artId)).size===ids.length
}
function plan(s,ids,room) {
  const study=ids.some(id=>altered(s,id))
  return {
    id:'e'+(1+s.exhibitions.reduce((max,e)=>Math.max(max,+e.id.slice(1)),0)),room,
    kind:study?'study':'authentic',theme:'',title:study?'模写研究展':room==='museum'?'企画展':'小さな一枚展',period:1,
    placements:ids.map((instanceId,i)=>({instanceId,wall:'north',x:(room==='museum'?20:10)*(i+1)/(ids.length+1),y:1.6,frame:'gold'})),
    labels:ids.map(id=>altered(s,id)?'模写研究':'真作'),wallColor:'#eee6d6',floor:'wood',
    light:{angle:30,temperature:4000,intensity:1},music:null,fee:0,
    state:'draft',settled:false,visits:[],earnings:0
  }
}
function revise(s,ex,patch) {
  if(!patch||typeof patch!=='object'||Array.isArray(patch)) return false
  const ids=new Set(ex.placements.map(p=>p.instanceId))
  for(const key of ['theme','title','period','wallColor','floor','music','fee','labels','placements']) {
    if(Object.hasOwn(patch,key)) ex[key]=structuredClone(patch[key])
  }
  if(patch.light) ex.light={...ex.light,...structuredClone(patch.light)}
  if(!Array.isArray(ex.placements)||!Array.isArray(ex.labels)||!ex.labels.every(t=>typeof t==='string')) return false
  for(const [i,p] of ex.placements.entries()) {
    if(!ids.delete(p?.instanceId)) return false
    if(i>=ex.labels.length) ex.labels.push('')
    if(altered(s,p.instanceId)) {
      if(!ex.labels[i].includes('模写研究')) ex.labels[i]=('模写研究 '+ex.labels[i].replace(/^真作/,'')).trim()
    } else if(!ex.labels[i]||ex.labels[i]==='模写研究') ex.labels[i]='真作'
  }
  return ids.size===0&&validPlan(ex)
}

function visit(s,ex,data,resident,day,events) {
  const hash=roll(s.seed+':'+resident+':'+day)
  const item=find(s.instances,ex.placements[hash%ex.placements.length].instanceId)
  const art=find(data.artworks,item.artId)
  const text=data.talk?.residents?.[resident]?.art
  const lines=text?.byHue?.[art.hue]??text?.default
  const line=Array.isArray(lines)?lines[hash%lines.length]:lines
  // その絵のために書いた感想があれば、いちばんに使う
  const comment=data.voices?.[resident]?.[art.id]?.comment??(line?line+(art.highlights?.[0]?.title?'　目がとまったのは、「'+art.highlights[0].title+'」。':''):
    (resident==='ryumi'?'きらりん。':'')+features(art)+'。もう少し、ここで眺めていたいな。')
  const more=data.tastes&&data.reactions?reaction(s,ex,data,resident,day):null
  ex.visits.push({resident,day,comment,...more})
  ex.earnings+=ex.fee
  const r=s.residents[resident]
  if(!r.firstVisitDone) {
    r.firstVisitDone=true
    s.memories.push({resident,event:'firstVisit',target:art.id,day})
  }
  count(s,'visit:'+resident)
  events.push({type:'visited',resident,exhibitionId:ex.id,comment,...more})
}

export function discardDrafts(s,id) {
  s.exhibitions=s.exhibitions.filter(e=>e.state!=='draft'||!e.placements.some(p=>p.instanceId===id))
  for(const i of s.instances) if(i.loan?.exhibitionId&&!find(s.exhibitions,i.loan.exhibitionId)) i.loan.exhibitionId=null
}
export function galleryAction(s,a,data,events,clock) {
  const {type,id,resident}=a
  const ex=find(s.exhibitions,type==='visit.complete'?a.exhibitionId:id)
  const ids=ex?.placements.map(p=>p.instanceId)
  const works=ids?.map(id=>find(s.instances,id))
  switch(type) {
    case 'exhibit.create': {
      const selected=a.instanceIds??[a.instanceId],room=a.room??'gallery'
      if(!Array.isArray(selected)||!available(s,selected)) return 'UNAVAILABLE'
      if(room==='museum'&&!s.unlocks.includes('museum')) return 'NOT_UNLOCKED'
      const draft=plan(s,selected,room)
      if(!validPlan(draft)) return 'INVALID'
      s.exhibitions.push(draft)
      events.push({type:'exhibit.created',id:draft.id})
      break
    }
    case 'exhibit.discard':
      if(ex?.state!=='draft') return 'INVALID'
      s.exhibitions=s.exhibitions.filter(e=>e!==ex)
      for(const i of s.instances) if(i.loan?.exhibitionId===id) i.loan.exhibitionId=null
      break
    case 'exhibit.update':
      if(ex?.state!=='draft'||!revise(s,ex,a.patch)) return 'INVALID'
      break
    case 'exhibit.preview':
      if(ex?.state!=='draft'||!available(s,ids)) return 'UNAVAILABLE'
      ex.state='preview'
      for(const i of works) {
        i.location='wall'
        if(i.loan) i.loan.exhibitionId=id
      }
      break
    case 'exhibit.back':
      if(ex?.state!=='preview') return 'INVALID'
      ex.state='draft'
      for(const i of works) {
        i.location='bag'
        if(i.loan) i.loan.exhibitionId=null
      }
      break
    case 'exhibit.open':
      if(ex?.state!=='preview'||s.exhibitions.some(e=>e.room===ex.room&&e.state==='open')) return 'INVALID'
      ex.state='open'
      count(s,'exhibit.open')
      if(ex.room==='museum') count(s,'exhibit.open:museum')
      s.story.counts['exhibit.works']=Math.max(s.story.counts['exhibit.works']??0,ids.length)
      events.push({type:'exhibit.opened',id})
      if(!s.residents.ryumi.firstVisitDone&&visitsDue(s,clock,data)[0]?.exhibitionId===id)
        events.push({type:'visit.scheduled',resident:'ryumi',exhibitionId:id})
      break
    case 'visit.complete':
      if(ex?.state!=='open') return 'NOT_OPEN'
      if(visitedSince(s,resident,clock.dayKey)) return 'VISITED'
      if(!visitsDue(s,clock,data).some(v=>v.resident===resident&&v.exhibitionId===ex.id)) return 'NOT_DUE'
      visit(s,ex,data,resident,clock.dayKey,events)
      break
    case 'exhibit.close':
      if(ex?.state!=='open'||ex.settled) return 'NOT_OPEN'
      for(const i of works) {
        i.location=i.loan?'returned':'bag'
        if(i.loan) discardDrafts(s,i.id)
        i.loan=null
      }
      for(const i of s.instances) if(i.loan?.exhibitionId===ex.id) i.loan.exhibitionId=null
      ex.state='settled'
      ex.settled=true
      s.wallet+=ex.earnings
      count(s,'exhibit.close')
      events.push({type:'exhibit.settled',id,earnings:ex.earnings})
      break
    default: return 'UNKNOWN_ACTION'
  }
}
