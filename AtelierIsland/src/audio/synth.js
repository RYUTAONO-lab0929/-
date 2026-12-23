// Attack, decay time constant, upper partials. Inharmonic overtones for bells.
const tones = {
  rhodes:[.023,.41,.24,.09], bell:[.014,.54,.17,.055], pad:[.23,1,.25,.12],
  felt:[.017,.34,.32,.06], piano:[.012,.38,.38,.18,.06], bassoon:[.055,.52,.12,.45,.08],
  pizz:[.012,.14,.46,.18], clean:[.021,.4,.42,.13,.09], harp:[.012,.47,.28,.13],
  flute:[.072,.65,.09,.035], guitar:[.016,.3,.42,.21], uke:[.011,.18,.53,.24,.13],
  clarinet:[.045,.56,.04,.41], nylon:[.022,.32,.32,.15], bass:[.033,.46,.26,.09],
  banjo:[.009,.16,.46,.32,.17,.11], marimba:[.012,.21,.09,.21], pan:[.016,.3,.52,.13],
  clav:[.01,.13,.24,.42,.22], sax:[.061,.56,.52,.29,.11], strings:[.16,.95,.44,.26,.12],
  accordion:[.04,.67,.35,.36,.19], cello:[.12,.84,.57,.36,.18,.1],
  shamisen:[.009,.17,.63,.42,.26,.14], drum:[.009,.061,.14], brush:[.025,.045],
  tick:[.007,.038,.24], paper:[.035,.054]
}
export function gain(ctx,output,value=1) {
  const node=ctx.createGain()
  node.gain.value=value
  node.connect(output)
  return node
}
function noise(ctx,seconds,decay=false) {
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)
    data[i]=(Math.random()*2-1)*(decay?(1-i/data.length)**3:1)
  return buffer
}
export function createSynth(ctx) {
  const hiss=noise(ctx,4)
  const master=ctx.createWaveShaper()
  master.curve=Float32Array.from({length:4097},(_,i)=>.78*Math.tanh((i-2048)/1600))
  master.connect(ctx.destination)
  const buses={music:gain(ctx,master),ambience:gain(ctx,master),sfx:gain(ctx,master)}
  const music=gain(ctx,buses.music)
  const room=ctx.createConvolver()
  room.buffer=noise(ctx,1.65,true)
  room.connect(music)
  function channel(weather) {
    const input=ctx.createBiquadFilter()
    input.frequency.value=weather==='rain'?1450:weather==='snow'?2300:6200
    const level=gain(ctx,music,0)
    input.connect(level)
    const send=gain(ctx,room,weather==='snow' ? 0.045 : .21)
    level.connect(send)
    return {input,level,close(){input.disconnect();level.disconnect();send.disconnect()}}
  }
  function play(target,time,{voice,midi,duration,gain:volume}) {
    const [attack,decay,...partials]=tones[voice]
    const env=gain(ctx,target,0)
    const peak=time+Math.min(attack,duration*.42)
    const end=time+duration+Math.min(.6,decay*1.8)
    env.gain.setValueAtTime(0,time)
    env.gain.linearRampToValueAtTime(volume,peak)
    env.gain.exponentialRampToValueAtTime(volume*Math.exp(-(time+duration-peak)/decay),time+duration)
    env.gain.linearRampToValueAtTime(0,end)
    const frequency=440*2**((midi-69)/12)
    if (voice==='brush'||voice==='paper') {
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
      source.buffer=hiss
      filter.type='bandpass'
      filter.frequency.value=frequency*3
      source.connect(filter).connect(env)
      source.start(time,Math.random()*2)
      source.stop(end)
      return
    }
    const ratios={bell:[1,2.71,4.12],marimba:[1,3,4],pan:[1,2.01,3]}
    ;[1,...partials].forEach((weight,i)=>{
      const osc=ctx.createOscillator()
      const hz=frequency*(ratios[voice]?.[i]??i+1)
      osc.frequency.value=hz
      if(voice==='drum') osc.frequency.setTargetAtTime(hz*.61,time,.022)
      const level=gain(ctx,env,weight)
      if(i) level.gain.setTargetAtTime(0,peak,decay*.65)
      osc.connect(level)
      osc.start(time)
      osc.stop(end+.01)
    })
  }
  const air={}
  for(const [name,hz] of Object.entries({wave:430,rain:2200,inside:280})) {
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    source.buffer=hiss
    source.loop=true
    filter.frequency.value=hz
    air[name]=gain(ctx,buses.ambience,0)
    source.connect(filter).connect(air[name])
    source.start(0,Math.random()*3)
    if(name==='wave'){
      const tide=ctx.createOscillator()
      tide.frequency.value=.138
      tide.connect(gain(ctx,filter.frequency,190))
      tide.start()
    }
  }
  function ambience({area,weather}) {
    const indoor=area==='gallery'
    const values={wave:indoor?0:.068,rain:!indoor&&weather==='rain' ? 0.042 : 0,inside:indoor ? 0.024 : 0}
    for(const k in air) air[k].gain.setTargetAtTime(values[k],ctx.currentTime,.38)
  }
  const effects={
    'step.wood':['tick',48], 'step.stone':['tick',58], 'step.marble':['tick',64],
    'step.grass':['paper',52], 'step.sand':['brush',59], 'frame.latch':['tick',69,57],
    'frame.open':['pizz',50,57], brush:['brush',72], 'ui.tap':['tick',75],
    'ui.page':['paper',74,66], coin:['bell',83,88], stamp:['drum',54],
    paper:['paper',63], bell:['bell',76]
  }
  function sfx(name) {
    if(!Object.hasOwn(effects,name)) return
    const [voice,...keys]=effects[name]
    keys.forEach((midi,i)=>play(buses.sfx,ctx.currentTime+.005+i*.084,
      {voice,midi,duration:voice==='bell' ? 0.72 : .12,gain:.066}))
  }
  // 足音。小さな木の玉がはねるような「ぽこ、ぽこ」。右足と左足で高さを変え、地面でひびきを変える
  // [高さHz, のび秒, 音の強さ, さらさらの高さHz, さらさらの強さ, 鈴のひびき]
  const walks={wood:[392,.085,.075,900,.012,0],stone:[523,.06,.06,1800,.01,0],marble:[659,.1,.05,2600,.006,.22],
    grass:[349,.055,.042,3000,.03,0],sand:[294,.05,.036,2100,.036,0]}
  let foot=0
  function step(surface,at=ctx.currentTime+.004) {
    const [hz,long,loud,airHz,airy,ring]=walks[surface]??walks.stone
    const turn=[1,1.189,1.06,1.26][foot++%4],end=at+long*3.2
    const env=gain(ctx,buses.sfx,0)
    env.gain.setValueAtTime(0,at)
    env.gain.linearRampToValueAtTime(loud,at+.006)
    env.gain.exponentialRampToValueAtTime(loud*.02,end-.01)
    env.gain.linearRampToValueAtTime(0,end)
    for(const [ratio,level] of [[1,1],[2,.16],...(ring?[[3.01,ring]]:[])]) {
      const osc=ctx.createOscillator()
      osc.frequency.setValueAtTime(hz*turn*ratio*.72,at)
      osc.frequency.exponentialRampToValueAtTime(hz*turn*ratio,at+.028)
      osc.connect(gain(ctx,env,level))
      osc.start(at)
      osc.stop(end+.01)
    }
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),puff=gain(ctx,buses.sfx,0)
    source.buffer=hiss
    filter.type='bandpass'
    filter.frequency.value=airHz
    filter.Q.value=.8
    puff.gain.setValueAtTime(0,at)
    puff.gain.linearRampToValueAtTime(airy,at+.009)
    puff.gain.exponentialRampToValueAtTime(airy*.02,at+.075)
    puff.gain.linearRampToValueAtTime(0,at+.085)
    source.connect(filter).connect(puff)
    source.start(at,(foot*.37)%3)
    source.stop(at+.09)
  }
  return {buses,music,channel,play,ambience,sfx,step}
}
