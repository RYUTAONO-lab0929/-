// 検証用の仮データ。実際の物語や島の完成に依存しない。
import {data as base} from './fixtures.mjs'
import {createGame,dispatch,makeClock,parseSave,serialize} from '../../src/core/index.js'
import assert from 'node:assert/strict'

const artworks='abcdefg'.split('').map((id,i)=>({...base.artworks[i%3],id}))
const variants=artworks.flatMap(({id:artId})=>base.variants.slice(0,2).map((v,j)=>({...v,artId,id:artId+j})))
const ids='move-in first-atelier old-museum market settlers lost-picture into-picture voyage landscape festival-prep festival'.split(' ')
const goals=[
  ['talk:perne','buy','appraise','exhibit.open','visit:ryumi'],
  ['gather:flower','craft:mix','creation.gift:ryumi'],
  ['fund:museum','exhibit.open:museum','exhibit.works'],
  ['fund:market','shop.buy:lamp','request'],
  ['talk:mimosa','talk:grano','talk:nocta'],
  ['seen:scene','fish'],['painting.enter','painting.find:foam'],
  ['fund:ferry','travel','borrow'],['decor'],['rehearsal'],['festival']
]
const unlocks=[['workshop'],[],[],['mimosa','grano','nocta'],[],['portal'],[],[],[],[],['festival']]
const story={
  chapters:ids.map((id,i)=>({n:i+1,id,title:id,reward:{wallet:50,tools:['brush'],items:{flower:1},unlocks:unlocks[i]},
    steps:goals[i].map(k=>({id:k==='seen:scene'?'scene':k,text:k,hint:k,spot:null,
      ...(k==='seen:scene'?{scene:{speaker:'perne',lines:['海へ']},need:[]}:{need:[{count:k,gte:k==='exhibit.works'?2:1}]})}))})),
  projects:['museum','market','ferry'].map((id,i)=>({id,chapter:[3,4,8][i],cost:50,items:{flower:1},unlock:id})),
  requests:['q1','q2','q3'].map(id=>({id,itemId:'flower',n:1,resident:'perne',reward:500})),
  shops:[{id:'store',wares:[{id:'lamp',price:100,itemId:'lamp',unlock:'market'}]}]
}
const items={items:[
  {id:'flower',kind:'flower',sell:100},{id:'blue',kind:'pigment',color:'#0011aa',sell:300},
  {id:'fish',kind:'fish',sell:100},{id:'lamp',name:'明かり',kind:'decor',sell:50,decor:{w:1,d:1}}
],recipes:[{id:'mix',out:'blue',needs:{flower:1},n:1}],fish:[{itemId:'fish',weight:1}]}
const island={gather:[{id:'field',itemId:'flower'},{id:'garden',table:[{itemId:'flower',weight:2}]},
  {id:'night',itemId:'flower',hours:[20,5],months:[12]}],fishing:[{id:'sea'}],keepClear:[{x:4,z:5,w:2,d:1}]}
export const people=['ryumi','perne','sepio','mimosa','grano','nocta','polka','fuki','loupe','marino','coco','oribe']
const talk={residents:Object.fromEntries(people.map(id=>[id,{likes:['flower'],art:{default:['額の前で。'],byHue:{青:['青が好き。']}}}]))}
export const data={artworks,variants,story,items,island,talk}
export const at=(d=0)=>makeClock(Date.UTC(2026,11,1+d,1),'Asia/Tokyo')
export const picture={title:'海',palette:['#fbf6ea','#2b2433'],cells:'10'.repeat(128)}
export function game(seed=17,clock=at()) {
  let serial=0
  const g={s:createGame({seed,clock,data}),clock,
    go(type,fields={},error) {
      const action={type,txId:'t'+ ++serial,...fields}
      const r=dispatch(g.s,action,{clock:g.clock,data})
      assert.equal(r.error?.code,error,JSON.stringify({action,error:r.error,chapter:g.s.story.chapter}))
      if(error) assert.equal(r.state,g.s)
      g.s=parseSave(serialize(r.state))
      return r.events
    },
    buy(o) {
      g.go('guess.record',{offerId:o.id,verdict:'original'})
      g.go('offer.buy',{offerId:o.id})
      g.go('appraise',{instanceId:o.instanceId})
      return o.instanceId
    },
    open(instanceIds,room='gallery') {
      const [{id}]=g.go('exhibit.create',{instanceIds,room})
      g.go('exhibit.preview',{id})
      g.go('exhibit.open',{id})
      return id
    }
  }
  return g
}
