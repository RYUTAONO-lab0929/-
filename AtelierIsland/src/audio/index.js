import {recordings} from './stream.js'
import {selectCue} from './select.js'
import {score} from './score.js'
import {createSynth} from './synth.js'
export {selectCue}

const fade=1.8
// Keep each ID's phase through interrupted fades. All gains sum to one
// after startup because every ramp uses the same duration.
export function transport(synth,record) {
  const tracks=new Map()
  let current=null, pending=null, deadline=0
  function request(cue,t) {
    if(!cue || cue.id===current?.id) { pending=null; return }
    if(cue.id!==pending?.id) {
      pending=cue
      deadline=t+(current ? .28 : 0)
    }
  }
  function tick(t) {
    if(pending && t>=deadline) {
      current=pending
      pending=null
      if(!tracks.has(current.id)) {
        const channel=synth.channel(current.conditions.weather)
        const stream=record?.(current,channel)
        tracks.set(current.id,{...channel,stream,input:stream?.backup??channel.input,
          start:t+.015,notes:score(current),period:1920/current.synth.bpm,index:0,
          from:0,to:0,at:t})
      }
      for(const [id,tr] of tracks) {
        tr.from+=(tr.to-tr.from)*Math.min(1,(t-tr.at)/fade)
        tr.at=t
        tr.to=Number(id===current.id)
        const param=tr.level.gain
        param.cancelScheduledValues(t)
        param.setValueAtTime(tr.from,t)
        param.linearRampToValueAtTime(tr.to,t+fade)
      }
    }
    for(const [id,tr] of tracks) {
      if(!tr.to && t>=tr.at+fade) {
        tr.stream?.close()
        tr.close()
        tracks.delete(id)
        continue
      }
      if(tr.stream?.tick(t)) {
        tr.streaming=true
        continue
      }
      if(tr.streaming) {
        tr.streaming=false
        tr.start=t+.015
        tr.index=0
      }
      // Skip whole missed cycles, then discard stale notes in this cycle.
      if(t>=tr.start+tr.period) {
        tr.start+=Math.floor((t-tr.start)/tr.period)*tr.period
        tr.index=0
      }
      while(true) {
        const note=tr.notes[tr.index], time=tr.start+note.time
        if(time>t+.16) break
        if(time>=t) synth.play(tr.input,time,note)
        if(++tr.index===tr.notes.length) {
          tr.index=0
          tr.start+=tr.period
        }
      }
    }
  }
  return {request,tick,now:()=>current,close(){
    for(const tr of tracks.values()){tr.stream?.close();tr.close()}
    tracks.clear()
  }}
}

export function createAudio({cues,makeContext=()=>new AudioContext(),makeMedia=()=>new Audio(),
  makeSynth=createSynth,schedule=setInterval,cancel=clearInterval,
  day=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5)}) {
  let ctx,synth,player,timer,context,lower=false,closed=false
  const volumes={music:1,ambience:1,sfx:1}
  function setVolumes(values) {
    for(const k in volumes) {
      if(!Number.isFinite(values[k])) continue
      volumes[k]=Math.max(0,Math.min(1,values[k]))
      synth?.buses[k].gain.setTargetAtTime(volumes[k],ctx.currentTime,.045)
    }
  }
  function duck(on) {
    lower=on
    synth?.music.gain.setTargetAtTime(on ? 0.38 : 1,ctx.currentTime,on ? 0.09 : .32)
  }
  function setContext(next) {
    const changed=context?.area!==next.area || context?.weather!==next.weather
    context={...next}
    if(!player || closed) return
    if(changed) synth.ambience(context)
    player.request(selectCue(context,cues),ctx.currentTime)
  }
  async function resume() {
    if(closed) return
    if(!ctx) {
      ctx=makeContext()
      synth=makeSynth(ctx)
      player=transport(synth,recordings(ctx,cues.cues??cues,makeMedia,day))
      setVolumes(volumes)
      duck(lower)
      if(context) {
        synth.ambience(context)
        setContext(context)
      }
      timer=schedule(()=>player.tick(ctx.currentTime),35)
    }
    await ctx.resume()
    if(!closed) player.tick(ctx.currentTime)
  }
  function dispose() {
    if(closed) return
    closed=true
    cancel(timer)
    if(ctx) {
      for(const bus of Object.values(synth.buses)) bus.gain.setTargetAtTime(0,ctx.currentTime,.009)
      setTimeout(()=>{player.close();ctx.close()},90)
    }
  }
  return {resume,setContext,setVolumes,duck,now:()=>closed?null:player?.now()??null,
    sfx:name=>{if(!closed) synth?.sfx(name)},step:surface=>{if(!closed) synth?.step(surface)},dispose}
}
