import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,dispatch,parseSave,serialize,storyView,visitsDue} from '../../src/core/index.js'
import {at,data as fixture,picture} from '../core/island-fixture.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../../data/'+name+'.json',import.meta.url),'utf8'))
test('配布用の章条件・品物・台詞で、入島から芸術祭の終幕までを通す',()=>{
  const data={story:read('story'),talk:read('talk'),items:read('items'),island:read('island'),
    artworks:read('artworks').artworks,variants:read('variants').variants}
  // 島・作品の統合前だけ不足分に仮素材を使う。
  if(data.artworks.length<4) {
    data.artworks.push(fixture.artworks.at(-1))
    data.variants.push(...fixture.variants.slice(-2))
  }
  const clock=at(),ctx={clock,data}
  const field=data.island.gather?.filter(g=>!g.hours&&!g.months&&(!g.unlock||g.unlock==='flowerfield'))
  if(!field?.length) data.island.gather=[1,2,3].map(n=>({id:'flower-'+n,itemId:'flower-sunflower'}))
  let s=createGame({...ctx,seed:13}),serial=0
  const chapters=[]
  function go(type,fields={}) {
    const action={type,...fields,txId:'test-'+ ++serial}
    const r=dispatch(s,action,ctx)
    assert.ok(r.ok,JSON.stringify([s.story.chapter,storyView(s,data).next,action,r.error,s.wallet]))
    s=parseSave(serialize(r.state))
    for(const e of r.events) if(e.type==='chapter.done') chapters.push(e.chapter)
    return r.events[0]
  }
  const talk=resident=>go('resident.talk',{resident})
  const scene=stepId=>go('story.seen',{stepId})
  const shop=wareId=>go('shop.buy',{wareId})
  const fund=projectId=>go('project.fund',{projectId})
  const craft=recipeId=>go('craft',{recipeId})
  const paint=()=>go('creation.save',picture).id
  const buy=({id:offerId,instanceId})=>{
    go('guess.record',{offerId,verdict:'original'})
    go('offer.buy',{offerId})
    go('appraise',{instanceId})
    return instanceId
  }
  const open=instanceIds=>{
    const {id}=go('exhibit.create',{instanceIds,room:instanceIds.length===1?'gallery':'museum'})
    go('exhibit.preview',{id})
    go('exhibit.open',{id})
    return id
  }
  talk('sepio')
  const first=buy(s.offers[0]),small=open([first])
  go('visit.complete',visitsDue(s,clock)[0])
  go('exhibit.close',{id:small})
  for(const spot of (field?.length?field:data.island.gather).slice(0,3)) go('gather',{spotId:spot.id})
  craft('make-yellow')
  talk('ryumi')
  go('creation.gift',{id:paint(),to:'ryumi'})
  scene('after-present')
  talk('perne')
  fund('museum')
  scene('old-label')
  const second=buy(s.offers[1])
  go('exhibit.close',{id:open([first,second])})
  fund('market')
  shop('market-board')
  shop('market-board')
  craft('make-frame')
  go('resident.gift',{resident:'perne',itemId:'gift-frame'})
  fund('bridge')
  for(const id of ['mimosa','grano','nocta']) talk(id)
  fund('musichall')
  const poster=paint()
  for(const id of ['first-sound','empty-frame','three-boards','evening-light']) scene(id)
  shop('market-board')
  shop('market-board')
  craft('make-easel')
  scene('honest-record')
  go('painting.enter')
  for(const spotId of ['viewpoint','boat','foam','fuji']) go('painting.find',{spotId})
  go('painting.leave')
  const wave=paint()
  scene('show-ryumi')
  fund('ferry')
  go('travel.go',{to:'abroad'})
  scene('foreign-table')
  for(const a of data.artworks.slice(2,4)) go('loan.borrow',{artId:a.id})
  go('travel.go',{to:'home'})
  open([first,second,...s.instances.filter(i=>i.loan).map(i=>i.id)])
  scene('plan-path')
  fund('garden')
  shop('market-marble')
  shop('market-marble')
  fund('sculpture')
  for(const [index,kind] of ['decor-lamp','decor-bench','decor-flag'].entries()) {
    let placed=false
    for(let x=10;x<100&&!placed;x+=4) {
      const a={kind,x,z:10+index*5}
      if(dispatch(s,{type:'decor.place',...a,txId:'preview'},ctx).ok) { go('decor.place',a); placed=true }
    }
    assert.ok(placed)
  }
  scene('walk-around')
  scene('choose-theme')
  craft('make-flag')
  paint()
  go('rehearsal')
  craft('make-catalogue')
  go('creation.gift',{id:poster,to:'nocta'})
  go('creation.gift',{id:wave,to:'mimosa'})
  scene('festival-eve')
  go('festival.open')
  scene('festival-end')
  assert.deepEqual(chapters,[1,2,3,4,5,6,7,8,9,10,11])
  assert.ok(storyView(s,data).finished)
})
