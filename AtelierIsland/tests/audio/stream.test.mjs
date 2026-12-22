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
  const media=[],curves=[],notes=[],levels=[],channels=[]
  const node=()=>({connect(){},disconnect(){},gain:{cancelScheduledValues(){},setTargetAtTime(){},
    setValueAtTime(){},linearRampToValueAtTime(){},setValueCurveAtTime(...args){curves.push(args)}}})
  const ctx={currentTime:0,resume(){},close(){},createMediaElementSource:node,
    createGain(){const n=node();levels.push(n);return n}}
  let tick
  const audio=createAudio({cues,makeContext:()=>ctx,schedule:fn=>{tick=fn},cancel(){},
    makeSynth:()=>({music:node(),buses:{music:node(),ambience:node(),sfx:node()},ambience(){},
      channel(w){channels.push(w);return {input:node(),level:node(),close(){}}},
      play(_,time){notes.push(time)}}),
    makeMedia(){
      const m={currentTime:0,plays:0,pause(){this.paused=true},load(){},removeAttribute(){},
        play(){this.plays++;this.paused=false
          if(mode==='hang') return new Promise(()=>{})
          return mode==='error'?Promise.reject(Error('offline')):Promise.resolve()}}
      media.push(m)
      return m
    }})
  t.after(audio.dispose)
  const set=hour=>audio.setContext({hour,weather})
  set(7)
  await audio.resume()
  return {media,curves,notes,levels,channels,set,audio,step:async time=>{ctx.currentTime=time;tick();await Promise.resolve()}}
}
test('rain borrows clear recording, equal power over three seams, then synth',async t=>{
  const {media,curves,notes,levels,channels,set,step,audio}=await setup(t)
  assert.equal(audio.now().id,'hour.07.rain')
  assert.deepEqual(channels,['rain'])
  assert.equal(levels[1].gain.value,10**(-6/20))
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
  assert.equal(notes.length,0)
  set(8)
  await step(14)
  assert.ok(notes.length>0)
  await step(16)
  assert.ok(media.every(m=>m.paused))
})
for(const mode of ['error','hang','ok']) test('same cue synth fallback and no retry '+mode,async t=>{
  const {media,notes,channels,set,step,audio}=await setup(t,mode,'snow')
  assert.deepEqual(channels,['snow'])
  if(mode==='ok') media[0].onerror()
  await step(1)
  assert.ok(notes.length>0)
  await step(7)
  assert.ok(media.every(m=>m.paused))
  assert.equal(audio.now().id,'hour.07.snow')
  set(8)
  await step(8)
  await step(10)
  set(7)
  await step(11)
  assert.equal(media.length,2)
})
test('dedicated rain file takes priority and a silent stall restores synthesis',async t=>{
  const {media,notes,step}=await setup(t,'own')
  assert.match(media[0].src,/assets\/music\/rain\.wav$/)
  assert.equal(media[1].currentTime,2)
  await step(.1)
  assert.equal(notes.length,0)
  await step(.65)
  assert.ok(notes.length>0)
  assert.ok(media.every(m=>m.paused))
})
