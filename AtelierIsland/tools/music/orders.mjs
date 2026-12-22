import {parseArgs} from 'node:util'
import {readFileSync,writeFileSync,renameSync,unlinkSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {importFile} from './import.mjs'

const rootDir=fileURLToPath(new URL('../../',import.meta.url))
const read=file=>JSON.parse(readFileSync(file,'utf8'))
function save(file,data){
  const temp=file+'.'+randomUUID()
  try{
    writeFileSync(temp,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
    renameSync(temp,file)
  }finally{rmSync(temp,{force:true})}
}
function requireThat(ok,message='Invalid arguments'){
  if(!ok) throw Error(message)
}
function estimate(orders,options){
  function unit(key,integer=true){
    if(options[key]===undefined) return null
    const n=Number(options[key])
    requireThat(integer?Number.isSafeInteger(n)&&n>0:Number.isFinite(n)&&n>=0)
    return n
  }
  const cost=unit('credits-per-request',false),songs=unit('songs-per-request'),limit=unit('downloads-per-month')
  function count(list){
    const requests=list.filter(x=>['planned','approved'].includes(x.status)).length
    const candidates=songs===null?'不明':requests*songs
    return {orders:list.length,requests,candidates,credits:cost===null?'不明':requests*cost,
      downloadMonths:limit===null||songs===null?'不明':Math.ceil(candidates/limit)}
  }
  return {generated:0,basis:'未送信の各枠に1回依頼し、全候補をダウンロード',
    total:count(orders),pilot:count(orders.filter(x=>x.stage==='pilot')),m1:count(orders.filter(x=>x.stage==='m1')),
    m2:count(orders.filter(x=>x.stage==='m2'))}
}

export function run([cmd,...args],root=rootDir){
  const keys={plan:'credits-per-request songs-per-request downloads-per-month',
    approve:'',reserve:'model',mark:'job model',next:'',
    alternate:'bpm key loop-start loop-end rights-plan rights-url downloaded-on',
    import:'bpm key loop-start loop-end rights-plan rights-url downloaded-on'}
  requireThat(Object.hasOwn(keys,cmd))
  const options=Object.fromEntries(keys[cmd].split(' ').filter(Boolean).map(k=>[k,{type:'string'}]))
  const {positionals:ids,values}=parseArgs({args,options,allowPositionals:true})
  requireThat(Object.values(values).every(v=>v.trim()===v && v.length))
  const file=join(root,'data/music-orders.json'),lock=file+'.lock'
  // Serialize read/check/replace. Never silently break a stale lock after a crash.
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  try{
    const book=read(file),orders=book.orders
    const pending=orders.find(o=>o.status==='submitted'&&!o.providerJobId)
    const checkPending=()=>requireThat(!pending,pending?.orderId+' の既存ジョブを照会してください。再送禁止')
    if(cmd==='plan'||cmd==='next'){
      requireThat(!ids.length)
      if(cmd==='plan') return estimate(orders,values)
      checkPending()
      return orders.find(o=>o.status==='approved')??null
    }
    requireThat(ids.length>0 && (['approve','reserve'].includes(cmd)||ids.length===2))
    // 同時送信: 件ごとに固有の合言葉(requestKey)を先に保存する。結果不明でも同じ合言葉で照会できる。
    if(cmd==='reserve') checkPending()
    const changed=[]
    for(const id of ['approve','reserve'].includes(cmd)?ids:[ids[0]]){
      const o=orders.find(x=>x.orderId===id)
      requireThat(o,'Unknown order '+id)
      const status=o.status
      const valid=ok=>requireThat(ok,'Invalid transition from '+status)
      if(cmd==='approve'){
        valid(status==='planned')
        o.status='approved'
      }else if(cmd==='reserve'){
        valid(status==='approved' && values.model)
        o.status='submitted'
        o.model=values.model
        o.requestKey='atelier-'+id+'-'+randomUUID()
      }else if(cmd==='import'||cmd==='alternate'){
        valid(status===(cmd==='import'?'downloaded':'imported'))
        const cuesFile=join(root,'data/cues.json'),data=read(cuesFile)
        importFile(root,o,data.cues.find(c=>c.id===o.cueId),ids[1],values,cmd==='alternate')
        // Save cue first. A retry with the same hash is safe after interruption.
        save(cuesFile,data)
      }else{
        const next=ids[1],{job,model}=values
        if(next==='submitted' && status==='approved') checkPending()
        // Reserve before sending. Only attach a missing ID after provider lookup.
        const resolving=status==='submitted'&&!o.providerJobId
        if(resolving) valid(next==='submitted' && job)
        else valid(({approved:'submitted',submitted:'generated',generated:'downloaded'})[status]===next ||
          (next==='rejected' && ['approved','submitted','generated','downloaded'].includes(status)))
        if(job){
          requireThat((!o.providerJobId||o.providerJobId===job) &&
            !orders.some(x=>x!==o&&x.providerJobId===job),'Job ID conflict')
          o.providerJobId=job
        }
        if(model){
          requireThat(!o.model||o.model===model,'Model conflict')
          o.model=model
        }
        o.status=next
      }
      o.updatedAt=new Date().toISOString()
      changed.push(id)
    }
    save(file,book)
    return changed
  }finally{unlinkSync(lock)}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(JSON.stringify(run(process.argv.slice(2)),null,2))}
  catch(error){console.error(error.message);process.exitCode=1}
}
