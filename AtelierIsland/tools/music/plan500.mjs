// 500曲の制作計画を数えて見積もる。送信・ダウンロード・課金は一切しない。
import {parseArgs} from 'node:util'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const rootDir=fileURLToPath(new URL('../../',import.meta.url))
const read=(root,name)=>JSON.parse(readFileSync(resolve(root,'data',name),'utf8'))

// 録音の有無は cues.json、送信の状態は music-orders.json が正本。
export function sync(plan,cues,orders=[]){
  return {...plan,slots:plan.slots.map(slot=>{
    const id=slot.cueId??slot.slotId
    const cue=cues.find(c=>c.id===id),order=orders.find(o=>o.cueId===id)
    const {recording,orderStatus,...rest}=slot
    if(cue?.path) return {...rest,status:'done',recording:cue.path}
    return {...rest,status:'planned',...(order&&order.status!=='planned'?{orderStatus:order.status}:{})}
  })}
}

const waiting=s=>['submitted','generated','downloaded'].includes(s.orderStatus)
export function summarize(plan,options={}){
  const number=(key,integer)=>{
    if(options[key]===undefined) return null
    const n=Number(options[key])
    if(options[key]===''||!(integer?Number.isSafeInteger(n):Number.isFinite(n))||n<0) throw Error(`--${key} は0以上の${integer?'整数':'数'}で指定してください`)
    return n
  }
  const credits=number('credits-per-request'),left=number('downloads-left',true),songs=number('songs-per-request',true)??2
  if(songs<1) throw Error('--songs-per-request は1以上で指定してください')
  const done=plan.slots.filter(s=>s.status==='done').length
  const pending=plan.slots.filter(waiting).length
  const estimate=requests=>({requests,candidates:requests*songs,credits:credits===null?'不明':requests*credits})
  const requests=plan.slots.length-done-pending
  return {total:plan.slots.length,done,remaining:plan.slots.length-done,waiting:pending,
    categories:plan.categories.map(({id,name,target})=>{
      const own=plan.slots.filter(s=>s.category===id),d=own.filter(s=>s.status==='done').length
      return {id,name,target,done:d,remaining:own.length-d}
    }),
    next28:estimate(plan.next28.filter(x=>{const s=plan.slots.find(s=>s.slotId===x.slotId);return s.status!=='done'&&!waiting(s)}).length),
    all:estimate(requests),
    downloads:left===null?'不明':{left,
      slotsIfOneTake:Math.min(left,requests+pending),
      slotsIfAllTakes:Math.min(Math.floor(left/songs),requests+pending),
      shortageIfOneTake:Math.max(0,requests+pending-left)}}
}

export function run(args,root=rootDir){
  const {values}=parseArgs({args,options:{'credits-per-request':{type:'string'},'songs-per-request':{type:'string'},
    'downloads-left':{type:'string'},next:{type:'boolean'},sync:{type:'boolean'},json:{type:'boolean'}}})
  const plan=sync(read(root,'music-plan.json'),read(root,'cues.json').cues,read(root,'music-orders.json').orders)
  const result=summarize(plan,values)
  if(values.sync){
    const file=resolve(root,'data/music-plan.json')
    const list=a=>'[\n'+a.map(x=>'    '+JSON.stringify(x)).join(',\n')+'\n  ]'
    writeFileSync(file+'.tmp','{\n'+Object.entries(plan).map(([k,v])=>`  ${JSON.stringify(k)}: ${Array.isArray(v)?list(v):JSON.stringify(v)}`).join(',\n')+'\n}\n')
    renameSync(file+'.tmp',file)
  }
  if(values.json) return JSON.stringify(result,null,2)
  const cost=e=>`依頼 ${e.requests}回 / 候補 ${e.candidates}曲 / クレジット ${e.credits}`
  const out=[`全${result.total}枠: 完了 ${result.done} / 残り ${result.remaining}（うち送信済みで受け取り待ち ${result.waiting}）`,'',
    ...result.categories.map(c=>`  ${c.name}: ${c.done}/${c.target}（残り ${c.remaining}）`),'',
    '見積もり（1枠1回で決まる場合。作り直しは含まない）',`  次の28曲: ${cost(result.next28)}`,`  残り全部: ${cost(result.all)}`]
  const d=result.downloads
  out.push(d==='不明'?'  ダウンロード: 不明（--downloads-left を指定）':
    `  ダウンロード残り ${d.left}: 1枠1曲なら ${d.slotsIfOneTake}枠、候補を全部落とすなら ${d.slotsIfAllTakes}枠まで（1枠1曲での不足 ${d.shortageIfOneTake}）`)
  if(values.next){
    out.push('','次の28曲')
    plan.next28.forEach((x,i)=>{
      const s=plan.slots.find(s=>s.slotId===x.slotId)
      out.push(`${String(i+1).padStart(2)}. [${s.status==='done'?'済':waiting(s)?'待':'　'}] ${x.title}（${x.slotId}）: ${x.reason}`)
    })
  }
  return out.join('\n')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{console.log(run(process.argv.slice(2)))}
  catch(error){console.error(error.message);process.exitCode=1}
}
