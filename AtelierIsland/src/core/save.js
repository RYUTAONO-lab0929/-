const map=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&
  Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
const money=n=>Number.isSafeInteger(n)&&n>=0
const unique=list=>list.every(x=>typeof x?.id==='string'&&x.id)&&new Set(list.map(x=>x.id)).size===list.length

export function validateSave(s) {
  if(!map(s)||s.schemaVersion!==1||!Number.isSafeInteger(s.seed)||!money(s.wallet)||
    !Number.isSafeInteger(s.clock?.lastEpochMs)||!date(s.clock.lastDayKey)||
    typeof s.residents?.ryumi?.firstVisitDone!=='boolean') return false
  if(!['guesses','hintsUsed','appraisals','transactions','processedDays','settings','player'].every(k=>map(s[k]))||
    !['offers','instances','exhibitions','furniture','memories','mail','unlocks','records','terrainDiff'].every(k=>Array.isArray(s[k]))||
    ![s.offers,s.instances,s.exhibitions,s.furniture,s.mail].every(unique)) return false
  const p=s.player
  if(!['gallery','outdoor'].includes(p.area)||![p.x,p.z,p.heading].every(Number.isFinite)||
    typeof p.name!=='string'||typeof p.islandName!=='string') return false
  const items=new Map(s.instances.map(i=>[i.id,i]))
  if(s.offers.length!==3||items.size!==3||new Set(s.offers.map(o=>o.instanceId)).size!==3) return false
  for(const o of s.offers) {
    const i=items.get(o.instanceId)
    if(!i||!i.variantId||!i.artId||i.artId!==o.artId||o.price!==500||
      !['forSale','sold'].includes(o.status)||!['player','museum','sepio'].includes(i.owner)||
      !['bag','shop','returned','wall'].includes(i.location)||
      (o.status==='forSale')!==(i.location==='shop')||
      (i.location==='shop'&&i.owner!=='sepio')||
      (i.owner==='player')!==['bag','wall'].includes(i.location)) return false
    const g=s.guesses[o.id]
    if((o.status==='sold'||g!==undefined)&&(!['original','altered'].includes(g?.verdict)||
      !Array.isArray(g.points)||!g.points.every(t=>Number.isFinite(t?.x)&&Number.isFinite(t?.y)))) return false
  }
  return Object.values(s.transactions).every(t=>items.has(t?.instanceId)&&Number.isSafeInteger(t.amount)&&date(t.day))&&
    Object.entries(s.appraisals).every(([id,v])=>items.has(id)&&['original','altered'].includes(v?.truth)&&date(v.day))&&
    s.exhibitions.every(e=>['draft','preview','open','settled','closed'].includes(e.state)&&
      Array.isArray(e.placements)&&e.placements.length===1&&items.has(e.placements[0]?.instanceId)&&
      Array.isArray(e.visits)&&e.visits.every(v=>date(v?.day))&&money(e.earnings)&&money(e.fee)&&
      e.settled===(e.state==='settled'))&&
    s.memories.every(m=>date(m?.day))&&s.mail.every(m=>date(m.day))&&
    s.furniture.every(f=>[f.x,f.z,f.w,f.d,f.rot].every(Number.isFinite))&&
    Object.values(s.processedDays).every(v=>v===true)
}

function checked(state) {
  if(!validateSave(state)) throw new Error('INVALID_SAVE')
  return state
}
export const serialize=state=>JSON.stringify(checked(state))
export const parseSave=text=>checked(JSON.parse(text))

// localStorageと同じ同期API。空きと破損を区別し、復元は明示的な操作だけで行う。
export function createSaveStore(storage) {
  const main='atelier.save',backup=main+'.backup',temp=main+'.tmp'
  // 最後に読んだ・書いた内容。別の窓が先へ進めた記録を、古い内容で上書きしないために覚えておく。
  let known
  function write(key,text) {
    storage.setItem(key,text)
    if(storage.getItem(key)!==text) throw new Error('WRITE_FAILED')
  }
  function stage(text) {
    write(temp,text)
    return parseSave(storage.getItem(temp))
  }
  function read(key) {
    try {
      const text=storage.getItem(key)
      if(text==null) return {ok:false,error:{code:'EMPTY',message:'記録がありません。'}}
      return {ok:true,state:parseSave(text)}
    } catch {
      return {ok:false,error:{code:'INVALID_SAVE',message:'記録を読み取れません。'}}
    }
  }
  const failed=()=>({ok:false,error:{code:'WRITE_FAILED',message:'記録を書き込めませんでした。'}})
  return {
    load() { known=storage.getItem(main); return read(main) },
    // 新しく始める。前の記録は消さず、別の名前で残す。
    startOver(stamp) {
      try {
        const old=storage.getItem(main)
        if(old!=null) { write(main+(read(main).ok?'.previous':'.broken-'+stamp),old); storage.removeItem(main) }
        known=null
        return {ok:true}
      } catch { return failed() }
    },
    save(state) {
      if(known!==undefined&&storage.getItem(main)!==known)
        return {ok:false,error:{code:'STALE',message:'別の窓で、島の続きが進んでいます。'}}
      const current=read(main)
      if(!current.ok&&current.error.code!=='EMPTY') return current
      if(!validateSave(state)) return {ok:false,error:{code:'INVALID_SAVE',message:'記録の内容を確認してください。'}}
      try {
        const text=serialize(state)
        const old=current.ok?serialize(current.state):null
        if(old===text) return {ok:true}
        stage(text)
        if(old!=null) write(backup,old)
        write(main,text)
        known=text
        storage.removeItem?.(temp)
        return {ok:true}
      } catch { return failed() }
    },
    restoreBackup() {
      const previous=read(backup)
      if(!previous.ok) return previous
      try {
        const text=serialize(previous.state)
        stage(text)
        write(main,text)
        known=text
        storage.removeItem?.(temp)
        return previous
      } catch { return failed() }
    }
  }
}
