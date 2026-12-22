import {count,discoveries,find,founders,grant,people,roll,spend,unlocked} from './rules.js'

export const newcomers=()=>Object.fromEntries(people.map(id=>[id,{met:false,friendship:0,lastTalk:null,lastGift:null,firstVisitDone:false}]))
export function initialProgress(day) {
  return {
    shipment:{n:1,day,today:1},items:{},tools:[],gathered:{},creations:[],
    residents:newcomers(),
    story:{chapter:1,done:{},seen:{},counts:{},finished:false},projects:{},decor:[],
    painting:{found:[],visits:0},requests:[]
  }
}

function progress(s,step) {
  let now=0,need=0
  const requirements=step.need?.slice()??[]
  if(step.scene&&!requirements.some(r=>r.count==='seen:'+step.id)) requirements.push({count:'seen:'+step.id,gte:1})
  for(const r of requirements) {
    need+=r.gte
    now+=Math.min(s.story.counts[r.count]??0,r.gte)
  }
  return [now,need]
}
export function storyView(s,data) {
  const c=data.story?.chapters?.find(c=>c.n===s.story.chapter)
  const chapter=c?{n:c.n,id:c.id,title:c.title}:null
  const steps=(c?.steps??[]).map(step=>{
    const {id,text,hint,spot}=step, [now,need]=progress(s,step)
    return {id,text,hint,spot:structuredClone(spot??null),done:now>=need,progress:[now,need]}
  })
  return {chapter,steps,next:steps.find(step=>!step.done)??null,finished:s.story.finished}
}

export function completedChapter(s,data) {
  if(s.story.finished) return null
  const c=data.story?.chapters?.find(c=>c.n===s.story.chapter)
  if(!c||s.story.done[c.id]) return null
  return c.steps.every(step=>{
    const [now,need]=progress(s,step)
    return now>=need
  })?c:null
}

export function advance(s,data,events) {
  for(let c=completedChapter(s,data);c;c=completedChapter(s,data)) {
    s.story.done[c.id]=s.clock.lastDayKey
    grant(s,c.reward)
    events.push({type:'chapter.done',chapter:c.n,reward:structuredClone(c.reward??{})})
    if(c.n===data.story.chapters.length) s.story.finished=true
    else s.story.chapter++
  }
}

export function dailyRequests(s,data) {
  const day=s.clock.lastDayKey
  if(!data.story?.requests?.length||s.requests[0]?.day===day) return
  const score=r=>roll(s.seed+':'+day+':'+r.id)
  s.requests=data.story.requests.filter(r=>!r.unlock||s.unlocks.includes(r.unlock)).sort((a,b)=>score(a)-score(b)).slice(0,2)
    .map(({id})=>({id,day,state:'open'}))
}

function move(s,area,spot,x,z) {
  Object.assign(s.player,{area,x:spot?.x??x,z:spot?.z??z,heading:spot?.heading??0})
}
export function storyAction(s,a,data,events) {
  const {story,island}=data, day=s.clock.lastDayKey
  switch(a.type) {
    case 'story.seen':
      if(!story?.chapters?.some(c=>find(c.steps,a.stepId))) return 'NOT_FOUND'
      if(!s.story.seen[a.stepId]) {
        s.story.seen[a.stepId]=day
        count(s,'seen:'+a.stepId)
      }
      break
    case 'request.done': {
      const req=find(s.requests,a.id), spec=find(story?.requests,a.id)
      if(!req||!spec||req.day!==day) return 'NOT_FOUND'
      if(req.state==='done') return 'DONE'
      if(!spend(s,{[spec.itemId]:spec.n})) return 'NO_ITEMS'
      req.state='done'
      grant(s,spec.reward)
      count(s,'request')
      break
    }
    case 'project.fund': {
      const p=find(story?.projects,a.projectId)
      if(!p) return 'NOT_FOUND'
      if(s.projects[p.id]) return 'DONE'
      if(p.chapter>s.story.chapter) return 'NOT_UNLOCKED'
      if(p.cost>s.wallet) return 'NO_FUNDS'
      if(!spend(s,p.items)) return 'NO_ITEMS'
      s.wallet-=p.cost
      s.projects[p.id]={day}
      grant(s,{unlocks:[p.unlock??p.id]})
      count(s,'fund:'+p.id)
      break
    }
    case 'travel.go':
      if(!s.projects.ferry) return 'NOT_UNLOCKED'
      if(a.to==='abroad'&&s.player.area==='outdoor') {
        move(s,'abroad',null,6,8)
        count(s,'travel')
      } else if(a.to==='home'&&s.player.area==='abroad') move(s,'outdoor',island?.places?.ferry,56,88)
      else return 'INVALID'
      break
    case 'painting.enter':
      if(!unlocked(s,'portal')) return 'NOT_UNLOCKED'
      if(['painting','abroad'].includes(s.player.area)) return 'INVALID'
      s.painting.home={area:s.player.area,x:s.player.x,z:s.player.z,heading:s.player.heading}
      move(s,'painting',null,24,38)
      s.painting.visits++
      count(s,'painting.enter')
      break
    case 'painting.leave': {
      if(s.player.area!=='painting') return 'INVALID'
      const home=s.painting.home
      move(s,home?.area??'outdoor',home,56,88)
      delete s.painting.home
      break
    }
    case 'painting.find': {
      if(s.player.area!=='painting'||!discoveries.includes(a.spotId)) return 'NOT_FOUND'
      if(s.painting.found.includes(a.spotId)) return 'DONE'
      s.painting.found.push(a.spotId)
      count(s,'painting.find')
      count(s,'painting.find:'+a.spotId)
      const reward={wallet:100}
      grant(s,reward)
      events.push({type:'painting.found',spotId:a.spotId,reward})
      break
    }
    case 'rehearsal':
      if(s.story.chapter<10) return 'NOT_UNLOCKED'
      count(s,'rehearsal')
      break
    case 'festival.open':
      if(s.story.counts.festival) return 'DONE'
      if(s.story.chapter<11||!s.story.counts.rehearsal||!founders.every(id=>s.residents[id].met)||
        !s.exhibitions.some(e=>e.room==='museum'&&e.state==='open')) return 'NOT_UNLOCKED'
      count(s,'festival')
      break
    default: return 'UNKNOWN_ACTION'
  }
}
