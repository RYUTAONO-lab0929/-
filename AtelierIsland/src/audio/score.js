const scales = {
  major:[0,2,4,5,7,9,11], jazz:[0,2,4,5,7,9,11], minor:[0,2,3,5,7,8,10],
  dorian:[0,2,3,5,7,9,10], lydian:[0,2,4,6,7,9,11],
  pent:[0,2,5,7,9], whole:[0,2,4,6,8,10]
}
const drums = {
  soft:[0,10], skip:[4,11], pop:[0,4,8,12], latin:[0,3,6,10,12],
  swing:[4,10.67,12], conga:[0,3,7,10,14], funk:[0,3,4,9,12,15], brush:[4,12]
}

// 8 bars. Times and lengths in seconds, pitch in MIDI semitones.
export function score(cue, seed=1) {
  const {lead,back,key,mode,chords,pattern,beat,bpm} = cue.synth
  const scale = scales[mode], n = scale.length
  const pitch = d => key + scale[d%n] + 12*Math.floor(d/n)
  const unit = 15/bpm, notes = []
  const rain = cue.conditions.weather === 'rain', snow = cue.conditions.weather === 'snow'
  let state = 2166136261
  for (const ch of String(seed)) state = Math.imul(state ^ ch.charCodeAt(0),16777619)
  function add(t, voice, midi, length, gain, part) {
    state = (Math.imul(state,1664525)+1013904223) >>> 0
    notes.push({time:t*unit,voice,midi,duration:length*unit,
      gain:gain*(.88+.12*state/4294967296),part})
  }
  for (let bar=0; bar<8; bar++) {
    const start = bar*16, root = Number(chords[bar%4])-1
    const bass = pitch(root) - (pitch(root)>64 ? 24 : 12)
    // 島の動機。二度上がり、五度へ跳び、三度へ戻る。後半は応答句。
    const rhythm = beat==='swing' ? [0,2.67,6,11] : bpm>=100 ? [0,3,6,10] : [0,4,7,12]
    const phrase = bar%2 ? (bar===7 ? [2,0] : [4,2,1]) : [0,1,4,2]
    phrase.forEach((d,i)=>{
      const p = pitch(root+d)
      add(start+rhythm[i],lead,p+(lead==='bass'||lead==='cello'?-12:0),
        i===phrase.length-1?5:Math.min(3.8,rhythm[i+1]-rhythm[i]),.077,'theme')
    })
    // b = bass, c = two-note shell, a/d/e = broken chord.
    let count=0
    for (let i=0;i<16;i++) {
      const symbol=pattern[i]
      if (symbol==='.' || (snow && count++%2)) continue
      const t=start+(beat==='swing' && i%4===2?i+.67:i)
      if (symbol==='b') add(t,'bass',bass,6,.052,'bass')
      else {
        const degrees = {c:[2,mode==='jazz'?6:4],a:[0],d:[4],e:[n]}[symbol]
        for (const d of degrees) {
          const p=pitch(root+d)
          add(t,back,p-(p>71||back==='bass'?12:0),back==='pad'||back==='strings'?10:4,.035,'back')
        }
      }
    }
    for (const i of drums[beat]??[]) {
      const hit = beat==='conga' || i%8===0
      if (!snow && (hit || !rain)) add(start+i,hit?'drum':'brush',hit?43+i%5:72,1.2,.026,'beat')
    }
  }
  return notes.sort((a,b)=>a.time-b.time)
}
