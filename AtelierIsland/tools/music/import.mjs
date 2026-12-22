import {execFileSync,spawnSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {copyFileSync,mkdirSync,readFileSync,renameSync,rmSync} from 'node:fs'
import {join,extname} from 'node:path'

function probe(file){
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-protocol_whitelist','file',
    '-select_streams','a:0','-show_entries','stream=sample_rate,duration:format=duration','-of','json',file]))
  const stream=info.streams[0]
  const duration=Number(stream.duration??info.format.duration)
  const sampleRate=Number(stream.sample_rate)
  // loudnorm emits the input measurements on stderr.
  const result=spawnSync('ffmpeg',['-nostdin','-hide_banner','-nostats','-xerror',
    '-protocol_whitelist','file','-i',file,'-map','0:a:0','-af','loudnorm=print_format=json',
    '-f','null','-'],{encoding:'utf8',stdio:['ignore','pipe','pipe']})
  if(result.status!==0) throw Error('ffmpeg failed')
  const stats=JSON.parse(result.stderr.slice(result.stderr.lastIndexOf('{'),result.stderr.lastIndexOf('}')+1))
  const loudnessLUFS=Number(stats.input_i),peakDbTP=Number(stats.input_tp)
  if(![duration,sampleRate,loudnessLUFS,peakDbTP].every(Number.isFinite))
    throw Error('Invalid or silent audio')
  // どの曲も -22 LUFS に聞こえるようにする。上げても音が割れない範囲で
  const gain=Math.min(Math.round((-22-loudnessLUFS)*10)/10,Math.floor(-peakDbTP*10)/10)
  return {duration,sampleRate,loudnessLUFS,peakDbTP,gain}
}

const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
export function importFile(root,order,cue,file,options,alternate=false){
  const bpm=Number(options.bpm),key=options.key
  const loopStart=Number(options['loop-start']),loopEnd=Number(options['loop-end'])
  const plan=options['rights-plan'],url=options['rights-url'],downloadedOn=options['downloaded-on']
  const ext=extname(file).toLowerCase()
  if(!cue || !/^\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/.test(ext) ||
    !Number.isFinite(bpm)||bpm<=0||!key||!plan||!/^https?:$/.test(new URL(url).protocol)||
    !/^\d{4}-\d\d-\d\d$/.test(downloadedOn)||new Date(downloadedOn).toISOString().slice(0,10)!==downloadedOn)
    throw Error('Invalid import metadata')
  const dir=join(root,'assets/music')
  mkdirSync(dir,{recursive:true})
  const temp=join(dir,randomUUID()+ext)
  try{
    copyFileSync(file,temp)
    const measurements=probe(temp)
    if(!(loopStart>=0 && loopEnd>loopStart && loopEnd<=measurements.duration))
      throw Error('Invalid loop bounds')
    const sha256=hash(temp)
    const path='assets/music/'+sha256.slice(0,12)+ext
    const dest=join(root,path)
    if(alternate ? !cue.path||cue.path===path : cue.path && cue.path!==path) throw Error('Cue already has a recording')
    try{
      if(hash(dest)!==sha256) throw Error('Hash prefix collision')
    }catch(error){
      if(error.code!=='ENOENT') throw error
      renameSync(temp,dest)
    }
    const rights={plan,url,downloadedOn}
    const metadata={sha256,rights,bpm,key,loopStart,loopEnd,...measurements,
      loopStartSample:Math.round(loopStart*measurements.sampleRate),
      loopEndSample:Math.round(loopEnd*measurements.sampleRate)}
    if(alternate) cue.alternates=[...(cue.alternates??[]).filter(a=>a.path!==path),{path,...metadata}]
    else{
      Object.assign(cue,metadata,{path,placeholder:false})
      Object.assign(order,metadata,{plan,selected:path,status:'imported'})
    }
    if(!order.candidates.includes(path)) order.candidates.push(path)
  }finally{rmSync(temp,{force:true})}
}
