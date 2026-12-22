import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatch,giftLikes,makeClock,parseSave,serialize,shopView,storyView,validateSave,visitsDue} from '../../src/core/index.js'
import {at,data,game,people,picture} from './island-fixture.mjs'

function play(seed) {
  const g=game(seed),chapters=[]
  const go=(type,fields)=>{
    const events=g.go(type,fields)
    chapters.push(...events.filter(e=>e.type==='chapter.done').map(e=>e.chapter))
    return events
  }
  const ids=[]
  for(let i=0;i<60;i++) {
    const view=storyView(g.s,data)
    if(view.finished) break
    const goal=view.next.id
    const [kind,arg]=goal.split(':')
    switch(kind) {
      case 'talk': go('resident.talk',{resident:arg}); break
      case 'buy':
        for(const o of g.s.offers) {
          go('guess.record',{offerId:o.id,verdict:'original'})
          go('offer.buy',{offerId:o.id})
          go('appraise',{instanceId:o.instanceId})
          ids.push(o.instanceId)
        }
        assert.equal(g.s.wallet,0)
        break
      case 'exhibit.open': {
        const [{id}]=go('exhibit.create',{room:arg,instanceIds:arg?ids.slice(1):ids.slice(0,1)})
        go('exhibit.preview',{id})
        go('exhibit.open',{id})
        break
      }
      case 'visit': go('visit.complete',visitsDue(g.s,g.clock)[0]); break
      case 'gather': go('gather',{spotId:'field'}); break
      case 'craft': go('craft',{recipeId:arg}); break
      case 'creation.gift': {
        const [{id}]=go('creation.save',{...picture,palette:['#fbf6ea','#0011aa']})
        go('creation.gift',{id,to:arg})
        break
      }
      case 'fund': go('project.fund',{projectId:arg}); break
      case 'shop.buy':
        if(!shopView(g.s,data,'store')[0].available) go('item.sell',{itemId:'blue',n:1})
        go('shop.buy',{wareId:arg}); break
      case 'request': go('tick'); go('request.done',{id:g.s.requests[0].id}); break
      case 'fish': go('fish.land',{hit:true,spotId:'sea'}); break
      case 'scene': go('story.seen',{stepId:goal}); break
      case 'painting.enter': go('painting.enter'); break
      case 'painting.find': go('painting.find',{spotId:arg}); go('painting.leave'); break
      case 'travel': go('travel.go',{to:'abroad'}); break
      case 'borrow': go('loan.borrow',{artId:'d'}); go('travel.go',{to:'home'}); break
      case 'decor': go('decor.place',{x:12,z:6,kind:'lamp'}); break
      case 'rehearsal': go('rehearsal'); break
      case 'festival': go('resident.talk',{resident:'sepio'}); go('festival.open'); break
      default: assert.fail(goal)
    }
  }
  assert.deepEqual(chapters,Array.from({length:11},(_,i)=>i+1))
  assert.equal(g.s.story.finished,true)
  assert.equal(storyView(g.s,data).next,null)
  return g
}

test('固定 seed の自動プレイヤーが手帳を見て全11章を完了し、再開後の報酬は一度だけ',()=>{
  for(const seed of [0,17,95]) {
    const g=play(seed),wallet=g.s.wallet
    g.go('tick')
    g.go('festival.open',{},'DONE')
    g.go('story.seen',{stepId:'scene'})
    assert.equal(g.s.wallet,wallet)
    assert.deepEqual(g.s.tools,['brush'])
    assert.equal(g.s.story.counts['seen:scene'],1)
  }
})

test('所持金0から採取・制作・売却・依頼で回復し、再送と翌日、夏時間、巻き戻しを越えて二重付与なし',()=>{
  const ny=iso=>makeClock(Date.parse(iso),'America/New_York')
  for(const [before,after] of [['2026-03-08T06:59Z','2026-03-08T07:00Z'],['2026-11-01T05:30Z','2026-11-01T06:30Z']]) {
    const g=game(42,ny(before))
    g.s.wallet=0
    assert.deepEqual(giftLikes(data,'perne'),['flower'])
    assert.equal(shopView(g.s,data,'store')[0].reason,'NOT_UNLOCKED')
    const retry=(type,fields)=>{
      const txId='retry-'+type
      g.go(type,{...fields,txId})
      const prev=g.s
      assert.deepEqual(g.go(type,{...fields,txId}),[])
      assert.deepEqual(g.s,prev)
    }
    retry('gather',{spotId:'field'})
    retry('craft',{recipeId:'mix'})
    retry('item.sell',{itemId:'blue',n:1})
    assert.equal(g.s.wallet,300)
    g.go('gather',{spotId:'garden'})
    g.go('tick')
    const id=g.s.requests[0].id
    retry('request.done',{id})
    assert.equal(g.s.wallet,800)
    g.clock=ny(after)
    g.go('tick')
    g.go('request.done',{id},'DONE')
    g.go('gather',{spotId:'field'},'GATHERED')
    g.clock=ny(after.slice(0,10)+'T12:00Z')
    g.clock=makeClock(g.clock.epochMs+86400000,'America/New_York')
    g.go('gather',{spotId:'field'})
    retry('resident.gift',{resident:'perne',itemId:'flower'})
    g.go('resident.talk',{resident:'perne'})
    g.clock=ny(before)
    g.go('resident.talk',{resident:'perne'})
    g.go('resident.gift',{resident:'perne',itemId:'flower'},'GIFTED')
    g.go('gather',{spotId:'field'},'GATHERED')
    g.go('request.done',{id,txId:'retry-request.done'})
    assert.equal(g.s.wallet,800)
    assert.equal(g.s.residents.perne.friendship,5)
  }
})

test('3暦日・売り切れ・船荷上限・再送を判定し、真作と履歴を保持',()=>{
  const g=game(0)
  g.s.wallet=10000
  g.go('shipment.next',{},'STILL_FOR_SALE')
  g.clock=at(3)
  g.go('shipment.next',{txId:'ship'})
  for(let j=0;j<3;j++) {
    const latest=g.s.offers.slice(0,3)
    assert.ok(latest.some(o=>data.variants.find(v=>v.id===g.s.instances.find(i=>i.id===o.instanceId).variantId).truth==='original'))
    for(const o of latest) g.buy(o)
    g.go('shipment.next',{txId:'ship'})
    assert.equal(g.s.shipment.today,j+1)
    if(j<2) g.go('shipment.next')
  }
  assert.equal(g.s.offers.length,9)
  g.clock=at()
  g.go('shipment.next',{},'COME_TOMORROW')
  g.clock=at(4)
  g.go('shipment.next')
  assert.equal(g.s.shipment.today,1)
})

test('複数室で入場料は住民ごとに一日一回。全員の感想を確認し、借用2点を含む5点展を精算',()=>{
  const g=play(0)
  g.go('travel.go',{to:'abroad'})
  g.go('loan.borrow',{artId:'e'})
  g.go('loan.borrow',{artId:'f'},'UNAVAILABLE')
  g.go('travel.go',{to:'home'})
  g.s.unlocks.push(...['bridge','archive','flowerfield','garden'].filter(u=>!g.s.unlocks.includes(u)))
  const seen=new Set()
  for(let d=1;d<=60;d++) {
    g.clock=at(d)
    const due=visitsDue(g.s,g.clock)
    for(const v of due) {
      const [{comment}]=g.go('visit.complete',v)
      seen.add(v.resident)
      assert.match(comment,/青が好き。|額の前で。/)
      assert.ok(data.artworks.some(a=>comment.includes('「'+a.highlights[0].title+'」')))
      g.go('visit.complete',v,'VISITED')
    }
    assert.ok(due.length<=3)
    assert.deepEqual(visitsDue(g.s,g.clock),[])
  }
  assert.deepEqual(seen,new Set(people))
  for(const e of g.s.exhibitions) g.go('exhibit.close',{id:e.id})
  const instanceIds=g.s.instances.map(i=>i.id)
  g.go('exhibit.create',{room:'museum',instanceIds:['i1','i1']},'UNAVAILABLE')
  const [{id}]=g.go('exhibit.create',{room:'museum',instanceIds})
  const placements=g.s.exhibitions.at(-1).placements.slice().reverse()
  g.go('exhibit.update',{id,patch:{placements,fee:20,labels:[]}})
  g.go('exhibit.preview',{id})
  g.go('exhibit.open',{id})
  assert.equal(g.s.story.counts['exhibit.works'],5)
  g.clock=at(61)
  const due=visitsDue(g.s,g.clock)
  for(const v of due) g.go('visit.complete',v)
  const wallet=g.s.wallet
  g.go('exhibit.close',{id})
  g.go('exhibit.close',{id},'NOT_OPEN')
  assert.equal(g.s.wallet,wallet+20*due.length)
  assert.equal(g.s.instances.filter(i=>i.loan).length,0)
  assert.equal(g.s.instances.filter(i=>i.location==='bag').length,3)
})

test('場所・時刻・色・入力数を検査し、初回発見のみ報酬',()=>{
  const g=play(3)
  g.go('decor.remove',{id:'d1'})
  for(const x of [-1,4,112]) g.go('decor.place',{kind:'lamp',x,z:5},'BLOCKED')
  g.go('gather',{spotId:'night'},'WRONG_TIME')
  g.go('creation.save',{...picture,palette:['#eeeeee','#000000']},'NO_ITEMS')
  g.go('creation.save',{...picture,cells:'2'.repeat(256)},'INVALID')
  for(const n of [0,-1,.5,null,1e50]) g.go('item.sell',{itemId:'flower',n},'INVALID')
  g.go('story.seen',{stepId:'fake'},'NOT_FOUND')
  g.go('painting.enter')
  const wallet=g.s.wallet
  g.go('painting.find',{spotId:'foam'},'DONE')
  g.go('painting.find',{spotId:'boat'})
  g.go('painting.find',{spotId:'boat'},'DONE')
  assert.equal(g.s.wallet,wallet+100)
})

test('壊れたv2を検出し、読み直しで補完しない',()=>{
  const g=play(50)
  for(const corrupt of [
    s=>s.items.flower=0,s=>s.story.chapter=12,s=>s.story.counts.buy=-1,s=>s.requests.push(s.requests[0]),
    s=>s.projects.ferry.day='2026-02-30',s=>s.residents.ryumi.friendship=-2,s=>s.creations[0].cells='ff',
    s=>s.painting.found.push('foo'),s=>s.decor[0].z=123,s=>s.shipment.today=4,s=>s.transactions.t2.amount=.5,
    s=>s.exhibitions[1].placements[1]=s.exhibitions[1].placements[0],s=>s.instances[0].location='bag',
    s=>s.exhibitions[0].earnings++,s=>s.guesses.o1.verdict='fake',s=>s.gathered.bad=true,
    s=>s.exhibitions[1].room='gallery',s=>s.instances.at(-1).loan=null,s=>s.story.done={}
  ]) {
    const bad=structuredClone(g.s)
    corrupt(bad)
    assert.equal(validateSave(bad),false,String(corrupt))
    assert.throws(()=>parseSave(JSON.stringify(bad)))
  }
})

test('固定乱数で全操作を混ぜて5400手。毎回入力不変、非負、検査、保存往復、失敗の原子性を確認',()=>{
  let seed=1917
  const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>5)%n
  const pick=list=>list[random(list.length)]
  const complete=play(12).s
  const tried=new Set()
  let successes=0
  for(let run=0;run<30;run++) {
    let s=run%2?complete:game(run).s
    for(let i=0;i<180;i++) {
      const clock=at(Math.floor(i/10)-random(4)), old=JSON.stringify(s)
      const offer=pick(s.offers.filter(o=>o.status==='forSale'))??s.offers[0]
      const offerId=offer.id,resident=pick(people),spotId=pick(['field','night','garden'])
      const bag=s.instances.filter(v=>v.location==='bag'),instanceId=pick(bag)?.id??offer.instanceId
      const pic=s.creations.find(c=>c.location==='bag')?.id??'missing'
      const ex=state=>pick(s.exhibitions.filter(e=>e.state===state))?.id??'missing'
      const options=[
        ['tick'],['guess.record',{offerId,verdict:pick(['original','altered'])}],['offer.buy',{offerId}],
        ['hint.reveal',{offerId}],['appraise',{instanceId}],['instance.return',{instanceId}],['instance.sell',{instanceId}],
        ['instance.donate',{instanceId}],['shipment.next'],['exhibit.create',{instanceId}],
        ['exhibit.create',{room:'museum',instanceIds:bag.slice(0,3).map(i=>i.id)}],
        ['exhibit.update',{id:ex('draft'),patch:{labels:[],fee:random(300)}}],['exhibit.preview',{id:ex('draft')}],
        ['exhibit.back',{id:ex('preview')}],['exhibit.open',{id:ex('preview')}],['exhibit.close',{id:ex('open')}],
        ['visit.complete',pick(visitsDue(s,clock))??{exhibitionId:ex('open'),resident}],
        ['furniture.place',{kind:'chair',x:random(9),z:random(8),w:1,d:1}],['furniture.remove',{id:'f1'}],
        ['settings.set',{patch:{captions:!!random(2)}}],['profile.set',{name:'月'}],['mail.read',{id:'ryumi-postcard'}],
        ['player.move',{area:pick(['outdoor','gallery','museum','abroad','painting']),x:3,z:4,heading:1}],
        ['gather',{spotId}],['fish.land',{spotId:'sea',hit:!!random(2)}],['craft',{recipeId:'mix',n:random(3)}],
        ['item.sell',{itemId:pick(['flower','fish','blue']),n:random(3)}],['shop.buy',{wareId:'lamp'}],
        ['creation.save',{...picture}],['creation.gift',{id:pic,to:resident}],['creation.sell',{id:pic}],
        ['resident.talk',{resident}],['resident.gift',{resident,itemId:'flower'}],['request.done',{id:s.requests[0]?.id}],
        ['project.fund',{projectId:pick(['museum','market','ferry'])}],['decor.place',{kind:'lamp',x:random(12),z:5}],
        ['decor.remove',{id:s.decor[0]?.id}],['travel.go',{to:pick(['home','abroad'])}],['loan.borrow',{artId:pick(data.artworks).id}],
        ['painting.enter'],['painting.find',{spotId:pick(['fuji','foam','boat','viewpoint','shell-cave'])}],['painting.leave'],
        ['rehearsal'],['festival.open'],['story.seen',{stepId:pick(['scene','unknown'])}]
      ]
      const [type,fields]=pick(options)
      tried.add(type)
      const a={type,...fields,txId:random(10)?'r'+i:'r0'}
      const r=dispatch(s,a,{clock,data})
      assert.equal(JSON.stringify(s),old,type)
      if(!r.ok) assert.equal(s,r.state)
      else successes++
      s=r.state
      assert.ok(s.wallet>=0,type)
      assert.ok(validateSave(s),JSON.stringify(a))
      assert.deepEqual(parseSave(serialize(s)),s,type)
    }
  }
  assert.equal(tried.size,44)
  assert.ok(successes>1500)
})

test('初回の章を終える前の行動も次章に反映して、再送では二章分とも増えない',()=>{
  const g=game(0)
  g.go('gather',{spotId:'field'})
  g.go('craft',{recipeId:'mix'})
  const [{id}]=g.go('creation.save',picture)
  g.go('creation.gift',{id,to:'ryumi'})
  g.go('resident.talk',{resident:'perne'})
  g.open([g.buy(g.s.offers[0])])
  const v={...visitsDue(g.s,g.clock)[0],txId:'last'}
  const before=g.s.wallet
  const events=g.go('visit.complete',v)
  assert.deepEqual(events.filter(e=>e.type==='chapter.done').map(e=>e.chapter),[1,2])
  assert.equal(g.s.wallet,before+100)
  const saved=g.s
  g.clock=at(3)
  assert.deepEqual(g.go('visit.complete',v),[])
  assert.deepEqual(g.s,saved)
})

test('船荷を替えた後の模写返却も一度だけ。過去の展示と新しい3点を保存できる',()=>{
  const g=game(0)
  const instanceId=g.buy(g.s.offers[2])
  const id=g.open([instanceId])
  g.go('exhibit.close',{id})
  g.clock=at(3)
  g.go('shipment.next')
  const trio=g.s.offers.slice(0,3)
  g.go('instance.return',{instanceId,txId:'old'})
  g.go('instance.return',{instanceId,txId:'old'})
  assert.deepEqual(g.s.offers,trio)
  assert.equal(g.s.wallet,1500)
  g.clock=at(6)
  g.go('shipment.next')
  assert.equal(g.s.exhibitions[0].placements[0].instanceId,instanceId)
})

test('取引番号なしの資産移動を断り、同じ番号は別の操作でも再利用しない',()=>{
  const g=game()
  for(const type of ['gather','fish.land','craft','creation.save','creation.sell','creation.gift','decor.place','decor.remove',
    'item.sell','shop.buy','loan.borrow','resident.gift','project.fund','painting.find','request.done']) {
    g.go(type,{hit:true,txId:undefined},'INVALID_TX')
  }
  g.go('gather',{spotId:'field',txId:'__proto__'})
  g.go('item.sell',{itemId:'flower',n:1,txId:'__proto__'})
  assert.equal(g.s.items.flower,1)
  assert.equal(g.s.wallet,1500)
})

test('同じ室に二つ開けず、別室と並行する間は内覧を取り消せる',()=>{
  const g=game(0)
  const [first,second]=g.s.offers.slice(0,2).map(o=>g.buy(o))
  const opened=g.open([first])
  const [{id}]=g.go('exhibit.create',{instanceId:second})
  g.go('exhibit.preview',{id})
  g.go('exhibit.open',{id},'INVALID')
  g.go('exhibit.back',{id})
  g.go('exhibit.close',{id:opened})
  g.go('exhibit.preview',{id})
  g.go('exhibit.open',{id})
})
