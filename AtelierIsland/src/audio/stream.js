import {gain} from './synth.js'

const incoming=Float32Array.from({length:65},(_,i)=>Math.sin(i*Math.PI/128))
const outgoing=incoming.slice().reverse()
const LOAD=20, STALL=8, REST=30 // 秒。読みこみを待つ長さ、止まったとみなす長さ、読めなかった録音を休ませる長さ

// 同じ場面に複数の録音(alternates)があれば day で日替わりに選ぶ。読めなかった録音は飛ばす。
export function pickTake(file,day,failed=new Set()) {
  const pool=[file,...(file?.alternates??[])].filter(f=>typeof f?.path==='string'&&f.path&&!failed.has(f.path))
  return pool[((day%pool.length)+pool.length)%pool.length]
}
// 曲は Suno の録音だけ。読めない時は題名の録音を借り、それも読めなければ静かに待つ。曲を合成して代わりにはしない。
// Two preloaded decks. Media time locates the seam, AudioContext time drives gains.
export function recordings(ctx,cues,makeMedia,day=()=>0) {
  const failed=new Map()
  return (cue,channel)=>{
    for(const [path,until] of failed) if(ctx.currentTime>=until) failed.delete(path)
    const file=pickTake(cue.path ? cue : cues.find(c=>c.id===cue.sourceCueId),day(),failed)
      ??pickTake(cues.find(c=>c.id==='title'),day(),failed)
    if(!file) return
    const {path,loopStart:start,loopEnd:end}=file
    const width=Math.min(.14,(end-start)/4)
    const decks=[]
    const output=gain(ctx,channel.input,10**((file.gain??0)/20))
    let current,previous,until,closed=false,playing=false
    let position,lastProgress
    let deadline=ctx.currentTime+LOAD
    function close(){
      if(closed) return
      closed=true
      for(const {media,source,level} of decks){
        media.onerror=media.onended=null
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
      failed.set(path,ctx.currentTime+REST)
      close()
    }
    // 別のタブを見ている間などに、つなぎ目を通りすぎた時は、くり返しの頭へ戻る
    function rewind(){
      const media=current.media
      media.currentTime=start
      position=start
      lastProgress=ctx.currentTime
      media.play().catch(fail)
    }
    function play(deck){
      deck.media.play().then(()=>{
        if(closed || current!==deck) return
        const t=ctx.currentTime
        const duration=previous?Math.min(width,end-previous.media.currentTime):0
        if(previous && duration>0){
          previous.level.gain.setValueCurveAtTime(outgoing,t,duration)
          deck.level.gain.setValueCurveAtTime(incoming,t,duration)
          until=t+duration
        }else{
          previous?.level.gain.setTargetAtTime(0,t,.025)
          deck.level.gain.setTargetAtTime(1,t,.025)
          until=t+width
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
        media.onended=()=>{if(current?.media===media && playing) rewind()}
        media.preload='auto'
        media.src=new URL('../../'+path,import.meta.url).href
        if(i) media.currentTime=start
      }
      current=decks[0]
      play(current)
    }catch{fail()}
    /** 鳴っているか、読みこみを待っている間は true */
    function tick(t){
      if(closed) return false
      if(!playing){
        if(t>=deadline) fail()
        return !closed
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
        }else if(t-lastProgress>STALL) fail()
        if(closed) return false
        const remaining=end-position
        if(!previous && remaining<=0) rewind()
        else if(!previous && remaining<=width){
          previous=current
          current=decks.find(d=>d!==previous)
          playing=false
          deadline=t+LOAD
          play(current)
        }
      }catch{fail()}
      return !closed
    }
    return {tick,close}
  }
}
