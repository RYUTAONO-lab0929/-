import {gain} from './synth.js'

const incoming=Float32Array.from({length:65},(_,i)=>Math.sin(i*Math.PI/128))
const outgoing=incoming.slice().reverse()

// Two preloaded decks. Media time locates the seam, AudioContext time drives gains.
// 同じ場面に複数の録音(alternates)があれば day で日替わりに選ぶ。読めなかった録音は飛ばす。
export function pickTake(file,day,failed=new Set()) {
  const pool=[file,...(file?.alternates??[])].filter(f=>typeof f?.path==='string'&&f.path&&!failed.has(f.path))
  return pool[((day%pool.length)+pool.length)%pool.length]
}
export function recordings(ctx,cues,makeMedia,day=()=>0) {
  const failed=new Set()
  return (cue,channel)=>{
    const file=pickTake(cue.path ? cue : cues.find(c=>c.id===cue.sourceCueId),day(),failed)
    if(!file) return
    const {path,loopStart:start,loopEnd:end}=file
    const width=Math.min(.14,(end-start)/4)
    const decks=[]
    const backup=gain(ctx,channel.input)
    const output=gain(ctx,channel.input,10**((cue.gain??file.gain??0)/20))
    let current,previous,until,closed=false,playing=false
    const grace=ctx.currentTime+.08
    let position,lastProgress
    let deadline=ctx.currentTime+6
    function close(){
      if(closed) return
      closed=true
      for(const {media,source,level} of decks){
        media.onerror=media.onwaiting=media.onended=null
        media.pause()
        media.removeAttribute('src')
        media.load()
        source.disconnect()
        level.disconnect()
      }
      output.disconnect()
    }
    function fail(){
      if(closed) return
      failed.add(path)
      close()
      backup.gain.setTargetAtTime(1,ctx.currentTime,.008)
    }
    function play(deck){
      deck.media.play().then(()=>{
        if(closed || current!==deck) return
        const t=ctx.currentTime
        if(previous){
          const duration=Math.min(width,end-previous.media.currentTime)
          if(duration<=0) return fail()
          previous.level.gain.setValueCurveAtTime(outgoing,t,duration)
          deck.level.gain.setValueCurveAtTime(incoming,t,duration)
          until=t+duration
        }else{
          backup.gain.setTargetAtTime(0,t,.025)
          deck.level.gain.setTargetAtTime(1,t,.025)
        }
        position=deck.media.currentTime
        lastProgress=t
        playing=true
      }).catch(fail)
    }
    try{
      for(let i=0;i<2;i++){
        const media=makeMedia()
        const source=ctx.createMediaElementSource(media)
        const level=gain(ctx,output,0)
        decks.push({media,source,level})
        source.connect(level)
        media.onerror=fail
        media.onwaiting=media.onended=()=>{
          if(current?.media===media && playing) fail()
        }
        media.preload='auto'
        media.src=new URL('../../'+path,import.meta.url).href
        if(i) media.currentTime=start
      }
      current=decks[0]
      play(current)
    }catch{fail()}
    function tick(t){
      if(closed) return false
      if(!playing){
        if(t>=deadline) fail()
        return (!!previous || t<grace) && !closed
      }
      try{
        if(previous && t>=until){
          previous.media.pause()
          previous.media.currentTime=start
          previous=null
        }
        if(current.media.currentTime!==position){
          position=current.media.currentTime
          lastProgress=t
        }else if(t-lastProgress>.5) return fail()
        const remaining=end-position
        if(!previous && remaining<=width){
          if(remaining<=0) return fail()
          previous=current
          current=decks.find(d=>d!==previous)
          playing=false
          deadline=t+remaining
          play(current)
        }
      }catch{fail()}
      return !closed
    }
    return {tick,close,backup}
  }
}
