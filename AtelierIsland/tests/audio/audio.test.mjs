import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {selectCue,transport} from '../../src/audio/index.js'
import {score} from '../../src/audio/score.js'

const {cues}=JSON.parse(readFileSync(new URL('../../data/cues.json',import.meta.url)))
const street={hour:17,weather:'rain',area:'outdoor'}
const lobby={...street,area:'gallery'}
const room={...lobby,exhibitCueId:'impressionism'}
const lilies={...room,viewing:true,artId:'water-lilies'}

test('24 × 3 unique selections and arrangements',()=>{
  const ids=new Set(),patterns=new Set()
  for(let hour=0;hour<24;hour++){
    const versions=['clear','rain','snow'].map(weather=>{
      const c=selectCue({hour,weather},cues)
      assert.deepEqual(c.conditions,{hour,weather})
      ids.add(c.id)
      patterns.add(c.synth.pattern)
      return score(c)
    })
    const theme=notes=>notes.filter(n=>n.part==='theme').map(n=>[n.time,n.midi])
    assert.deepEqual(theme(versions[0]),theme(versions[1]))
    assert.deepEqual(theme(versions[0]),theme(versions[2]))
    assert.ok(!versions[1].some(n=>n.voice==='brush'))
    assert.ok(versions[2].length<versions[0].length)
  }
  assert.equal(ids.size,72)
  assert.equal(patterns.size,24)
})

test('priority and unavailable IDs fall through',()=>{
  const ctx={...lilies,special:'title',live:'ukiyoe',record:'romantic',
    outdoorEvent:'hour.10.clear',holiday:'hour.12.clear'}
  const missing=new Set()
  for(const id of ['title','ukiyoe','water-lilies','viewing','impressionism',
      'romantic','gallery','hour.10.clear','hour.12.clear','hour.17.rain','hour.17.clear']){
    if(id==='hour.10.clear') ctx.area='outdoor'
    assert.equal(selectCue(ctx,cues,c=>!missing.has(c.id)).id,id)
    missing.add(id)
  }
  assert.equal(selectCue(ctx,cues,()=>false),null)
  assert.equal(selectCue({...room,exhibitCueId:'unknown'},cues).id,'gallery')
  assert.equal(selectCue({...street,holiday:'missing'},cues.filter(c=>c.id!=='hour.17.rain')).id,'hour.17.clear')
})

test('seed repeatability, timing, register and level bounds',()=>{
  assert.equal(new Set(cues.map(c=>c.id)).size,cues.length)
  for(const c of cues){
    assert.ok(c.rights)
    if(c.path===null) assert.ok(c.placeholder)
    else assert.ok(!c.placeholder && c.path.includes(c.sha256.slice(0,12)))
    const synthEnd=1920/c.synth.bpm
    const notes=score(c,42)
    assert.deepEqual(notes,score(c,42))
    assert.notDeepEqual(notes,score(c,43))
    for(const n of notes){
      assert.ok(n.time>=0 && n.time<synthEnd && n.duration>0)
      assert.ok(n.midi>=36 && n.midi<=84,c.id+' '+n.midi)
      assert.ok(n.gain>0 && n.gain<=.08)
    }
    const gaps=notes.map((n,i)=>(notes[i+1]?.time??synthEnd)-n.time)
    assert.ok(Math.max(...gaps)<4,c.id)
  }
})

function fixture(){
  const active=new Set(),events=[]
  const player=transport({
    channel(){
      const line={a:0,b:0,t:0,end:0}
      active.add(line)
      const gain={
        cancelScheduledValues(){},
        setValueAtTime(a,t){Object.assign(line,{a,t})},
        linearRampToValueAtTime(b,end){Object.assign(line,{b,end})}
      }
      return {input:line,level:{gain},close(){active.delete(line)}}
    },
    play(input,t,n){events.push({input,t,n})}
  })
  const sum=t=>[...active].reduce((v,l)=>v+l.a+(l.b-l.a)*Math.min(1,(t-l.t)/(l.end-l.t)),0)
  return {player,active,events,sum}
}

test('rain → lobby → impressionism → lilies → return, no restart or gain gap',()=>{
  const {player,active,sum,events}=fixture()
  let t=0
  for(const [ctx,id] of [[street,'hour.17.rain'],[lobby,'gallery'],[room,'impressionism'],
    [lilies,'water-lilies'],[room,'impressionism'],[lobby,'gallery'],[street,'hour.17.rain']]){
    for(let i=0;i<70;i++,t+=.04){
      player.request(selectCue(ctx,cues),t)
      player.tick(t)
      if(t>1.8) assert.ok(Math.abs(sum(t)-1)<1e-6)
      assert.ok(active.size<=2)
      if(i>8) assert.equal(player.now().id,id)
    }
    assert.equal(active.size,1)
  }
  assert.equal(events.filter(e=>e.n.part==='theme' && e.n.time===0).length,7)
  player.request(selectCue(lobby,cues),t)
  player.tick(t+.1)
  player.request(selectCue(street,cues),t+.15)
  player.tick(t+.5)
  assert.equal(active.size,1)
  assert.equal(player.now().id,'hour.17.rain')
})

test('reverse during fade reuses channel, wake skips expired notes',()=>{
  const {player,active,sum,events}=fixture()
  player.request(selectCue(street,cues),0)
  player.tick(0)
  const original=[...active][0]
  player.request(selectCue(room,cues),2)
  player.tick(2.3)
  player.request(selectCue(street,cues),2.5)
  player.tick(2.8)
  assert.equal(active.size,2)
  assert.ok(Math.abs(sum(3)-1)<1e-6)
  player.tick(5)
  assert.deepEqual([...active],[original])
  events.length=0
  const wake=1920/player.now().synth.bpm*1000+.01
  player.tick(wake)
  player.tick(wake+.02)
  assert.ok(events.length>0 && events.length<=4)
  assert.ok(events.every(e=>e.t>=wake && e.t<wake+.18))
})

test('all voices and effects schedule finite automation on separate buses',async()=>{
  const {createSynth}=await import('../../src/audio/synth.js')
  let curve,starts=0,stops=0
  function check(...values){assert.ok(values.every(Number.isFinite))}
  function param(){
    return {setValueAtTime:check,linearRampToValueAtTime:check,
      exponentialRampToValueAtTime(v,t){check(v,t);assert.ok(v>0)},setTargetAtTime:check}
  }
  function node(){
    return {gain:param(),frequency:param(),connect(dest){assert.ok(dest);return dest},
      disconnect(){},start(...args){check(...args);starts++},stop(t){check(t);stops++},
      set curve(v){curve=v}}
  }
  const synth=createSynth({currentTime:0,sampleRate:44100,destination:node(),
    createWaveShaper:node,createConvolver:node,createBufferSource:node,
    createGain:node,createOscillator:node,createBiquadFilter:node,
    createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)})})
  assert.equal(new Set(Object.values(synth.buses)).size,3)
  assert.ok(curve.every(x=>Math.abs(x)<=.78))
  const continuous=starts
  for(const cue of cues){
    const channel=synth.channel(cue.conditions.weather)
    synth.ambience(cue.conditions)
    for(const note of score(cue)) synth.play(channel.input,note.time,note)
    channel.close()
  }
  for(const name of 'step.wood step.stone step.grass step.sand step.marble frame.latch frame.open brush ui.tap ui.page coin stamp paper bell'.split(' ')){
    const before=starts
    synth.sfx(name)
    assert.ok(starts>before)
  }
  assert.equal(starts-stops,continuous)
})
