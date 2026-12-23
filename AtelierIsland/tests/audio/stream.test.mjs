import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createAudio} from '../../src/audio/index.js'

async function setup(t,mode='ok',weather='rain'){
  const {cues}=JSON.parse(readFileSync(new URL('../../data/cues.json',import.meta.url)))
  for(const c of cues){c.path=null;delete c.gain;delete c.alternates;if(c.weather!=='clear'&&/^hour\.17/.test(c.id)) delete c.sourceCueId}
  const file=cues.find(c=>c.id==='hour.07.clear')
  Object.assign(file,{path:'assets/music/test.wav',loopStart:1,loopEnd:5,gain:-6})
  if(mode==='own') Object.assign(cues.find(c=>c.id==='hour.07.rain'),{
    path:'assets/music/rain.wav',loopStart:2,loopEnd:6})
  if(mode!=='alone') Object.assign(cues.find(c=>c.id==='title'),{path:'assets/music/title.wav',loopStart:1,loopEnd:9})
  const media=[],curves=[],levels=[]
  const node=()=>({connect(){},disconnect(){},gain:{cancelScheduledValues(){},setTargetAtTime(){},
    setValueAtTime(){},linearRampToValueAtTime(){},setValueCurveAtTime(...args){curves.push(args)}}})
  const ctx={currentTime:0,resume(){},close(){},createMediaElementSource:node,
    createGain(){const n=node();levels.push(n);return n}}
  let tick
  const state={mode}
  const audio=createAudio({cues,makeContext:()=>ctx,schedule:fn=>{tick=fn},cancel(){},
    makeSynth:()=>({music:node(),buses:{music:node(),ambience:node(),sfx:node()},ambience(){},
      channel:()=>({input:node(),level:node(),close(){}})}),
    makeMedia(){
      const m={currentTime:0,plays:0,pause(){this.paused=true},load(){},removeAttribute(){},
        play(){this.plays++;this.paused=false
          if(state.mode==='hang') return new Promise(()=>{})
          return state.mode==='error'?Promise.reject(Error('offline')):Promise.resolve()}}
      media.push(m)
      return m
    }})
  t.after(audio.dispose)
  const set=hour=>audio.setContext({hour,weather})
  set(7)
  await audio.resume()
  return {media,curves,levels,state,set,audio,step:async time=>{ctx.currentTime=time;tick();await Promise.resolve()}}
}
const flush=()=>new Promise(r=>setImmediate(r))
const live=media=>media.filter(m=>m.plays&&!m.paused)
test('rain borrows clear recording, equal power over three seams',async t=>{
  const {media,curves,levels,set,step,audio}=await setup(t)
  assert.equal(audio.now().id,'hour.07.rain')
  assert.equal(levels[0].gain.value,10**(-6/20))
  assert.equal(media[1].currentTime,1)
  for(let i=0;i<3;i++){
    set(7)
    const m=media[i%2]
    m.currentTime=4.9
    await step(4.9+i*4)
    await step(5.02+i*4)
    assert.ok(m.paused)
    assert.equal(m.currentTime,1)
  }
  assert.equal(media.length,2)
  assert.equal(curves.length,6)
  assert.ok(Math.abs(curves[0][2]-.1)<1e-6)
  curves[0][0].forEach((x,i)=>assert.ok(Math.abs(x*x+curves[1][0][i]**2-1)<1e-6))
})
test('dedicated rain file takes priority',async t=>{
  const {media}=await setup(t,'own')
  assert.match(media[0].src,/assets\/music\/rain\.wav$/)
  assert.equal(media[1].currentTime,2)
})
test('つなぎ目を通りすぎても、同じ録音の頭へ戻って続く',async t=>{
  const {media,step}=await setup(t)
  media[0].currentTime=6
  await step(6)
  assert.equal(media[0].currentTime,1)
  media[0].onended()
  assert.equal(media[0].currentTime,1)
  assert.equal(media.length,2)
  assert.equal(live(media).length,1)
})
test('少し止まっても同じ録音を待つ。長く止まれば題名の録音にかえる',async t=>{
  const {media,step}=await setup(t)
  await step(.1);await step(7)
  assert.equal(media.length,2)
  await step(8.2);await step(8.3)
  assert.ok(media[0].paused)
  assert.match(media[2].src,/title\.wav$/)
})
test('読めない録音は題名の録音にかえ、三十秒たてばまた元の録音を試す',async t=>{
  const {media,step,set}=await setup(t)
  media[0].onerror()
  await step(1)
  assert.match(media[2].src,/title\.wav$/)
  assert.deepEqual(live(media),[media[2]])
  for(const [hour,from] of [[8,31],[7,34]]){set(hour);for(let i=0;i<3;i++){for(const m of media)m.currentTime+=.01;await step(from+i*.9)}}
  assert.match(media.at(-1).src,/test\.wav$/)
})
test('どの録音も読めない間は静かに待ち、試しすぎない。つながれば鳴りだす',async t=>{
  const {media,state,step}=await setup(t,'error')
  for(let i=1;i<200;i++){await step(i*.1);await flush()}
  assert.ok(media.length<=4)
  assert.ok(media.every(m=>m.paused))
  state.mode='ok'
  for(let i=1;i<200;i++){for(const m of media)m.currentTime+=.01;await step(20+i*.1);await flush()}
  assert.equal(live(media).length,1)
})
