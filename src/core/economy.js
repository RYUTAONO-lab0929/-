import {add,count,find,positive,roll,spend,unlocked,validPixels} from './rules.js'
import {bounds} from './gallery.js'

export function shopView(s,data,shopId) {
  const shop=find(data.story?.shops,shopId)
  return (shop?.wares??[]).map(({id:wareId,itemId,price,unlock})=>{
    const name=find(data.items?.items,itemId)?.name??itemId
    const reason=!unlocked(s,unlock)?'NOT_UNLOCKED':s.wallet<price?'NO_FUNDS':null
    return {wareId,itemId,name,price,available:!reason,reason}
  })
}

function inSeason({months,hours},clock) {
  if(months&&!months.includes(clock.month)) return false
  if(!hours) return true
  if(hours.length!==2) return hours.includes(clock.hour)
  const [from,to]=hours
  return from<to?clock.hour>=from&&clock.hour<to:clock.hour>=from||clock.hour<to
}
function pick(table,hash) {
  const entries=Array.isArray(table)?table.map(v=>typeof v==='string'?{itemId:v,weight:1}:v):
    Object.entries(table??{}).map(([itemId,weight])=>({itemId,weight}))
  let n=hash/4294967296*entries.reduce((t,v)=>t+(v.weight??1),0)
  return entries.find(v=>(n-=v.weight??1)<0)?.itemId
}

function obstacle(b) {
  if(Array.isArray(b)) {
    const [x,z,w,d]=b
    return {left:x,top:z,right:x+w,bottom:z+d}
  }
  if('r' in b) return bounds({...b,w:b.r*2,d:b.r*2,rot:0})
  if('x2' in b) return {left:b.x1,top:b.z1,right:b.x2,bottom:b.z2}
  if('w' in b) return bounds({...b,rot:0,d:b.d??b.h})
  return {left:b.left??b.x0??b.minX,right:b.right??b.x1??b.maxX,top:b.top??b.z0??b.minZ,bottom:b.bottom??b.z1??b.maxZ}
}

function place(s,{kind,x,z,rot=0},data) {
  const size=id=>find(data.items?.items,id)?.decor
  if(!size(kind)||![x,z,rot].every(Number.isFinite)) return 'INVALID'
  const box=d=>bounds({...d,...size(d.kind)})
  const b=box({x,z,rot,kind})
  const overlaps=r=>b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top
  if(b.left<0||b.top<0||b.right>(data.island?.size?.width??112)||b.bottom>(data.island?.size?.height??96)||
    data.island?.keepClear?.some(r=>overlaps(obstacle(r)))||s.decor.some(d=>overlaps(box(d)))) return 'BLOCKED'
  if(!spend(s,{[kind]:1})) return 'NO_ITEMS'
  count(s,'decor')
  s.decor.push({id:'d'+s.story.counts.decor,kind,x,z,rot})
}

export function economyAction(s,a,data,events,clock) {
  const {items,island,story}=data,day=s.clock.lastDayKey
  const n=a.n===undefined?1:a.n
  switch(a.type) {
    case 'gather': {
      const spot=find(island?.gather,a.spotId)
      if(!spot) return 'NOT_FOUND'
      if(!unlocked(s,spot.unlock)) return 'NOT_UNLOCKED'
      const key=day+':'+spot.id
      if(s.gathered[key]) return 'GATHERED'
      if(!inSeason(spot,clock)) return 'WRONG_TIME'
      const id=spot.itemId??pick(spot.table,roll(s.seed+':'+key))
      if(!find(items?.items,id)) return 'NOT_FOUND'
      add(s,id,1)
      s.gathered[key]=true
      count(s,'gather')
      count(s,'gather:'+id)
      events.push({type:'gathered',itemId:id})
      break
    }
    case 'fish.land': {
      const spot=find(island?.fishing,a.spotId)
      if(!spot||typeof a.hit!=='boolean') return 'INVALID'
      if(!unlocked(s,spot.unlock)) return 'NOT_UNLOCKED'
      if(!a.hit) break
      const id=pick((items?.fish??[]).filter(f=>inSeason(f,clock)),roll(s.seed+':'+day+':'+(s.story.counts.fish??0)))
      if(!id) return 'WRONG_TIME'
      add(s,id,1)
      count(s,'fish')
      events.push({type:'fish.landed',itemId:id})
      break
    }
    case 'craft': {
      const recipe=find(items?.recipes,a.recipeId)
      if(!recipe||!positive(n)) return 'INVALID'
      if(recipe.tool&&!s.tools.includes(recipe.tool)) return 'NOT_UNLOCKED'
      if(!spend(s,recipe.needs,n)) return 'NO_ITEMS'
      add(s,recipe.out,recipe.n*n)
      count(s,'craft',n)
      count(s,'craft:'+recipe.id,n)
      break
    }
    case 'item.sell': {
      const item=find(items?.items,a.itemId)
      if(!item||!positive(a.n)) return 'INVALID'
      if(!spend(s,{[item.id]:n})) return 'NO_ITEMS'
      s.wallet+=item.sell*n
      count(s,'sell.item',n)
      break
    }
    case 'shop.buy': {
      const shop=story?.shops.find(sh=>find(sh.wares,a.wareId))
      const ware=shopView(s,data,shop?.id).find(w=>w.wareId===a.wareId)
      if(!ware) return 'NOT_FOUND'
      if(!ware.available) return ware.reason
      s.wallet-=ware.price
      add(s,ware.itemId,1)
      count(s,'shop.buy')
      count(s,'shop.buy:'+ware.wareId)
      break
    }
    case 'creation.save': {
      const old=find(s.creations,a.id)
      if(a.id!=null&&old?.location!=='bag') return 'NOT_OWNED'
      if(!validPixels(a)) return 'INVALID'
      const colors=items?.items.filter(i=>i.kind==='pigment'&&s.items[i.id]).map(i=>i.color.toLowerCase())??[]
      // 紙と墨は常備。手放した顔料は元の絵に残るマスだけ維持できる。
      colors.push('#fbf6ea','#2b2433')
      for(const [i,c] of [...a.cells].entries()) {
        const color=a.palette[parseInt(c,16)].toLowerCase()
        if(!colors.includes(color)&&old?.palette[parseInt(old.cells[i],16)].toLowerCase()!==color) return 'NO_ITEMS'
      }
      const id=old?.id??'c'+(s.creations.length+1)
      const picture={id,title:a.title,size:16,palette:a.palette.slice(),cells:a.cells,day,location:'bag',to:null}
      if(old) Object.assign(old,picture)
      else { s.creations.push(picture); count(s,'creation') }
      events.push({type:'creation.saved',id})
      break
    }
    case 'creation.sell': {
      const pic=find(s.creations,a.id)
      if(pic?.location!=='bag') return 'NOT_OWNED'
      // 描いて売るだけで、いくらでも増えないように、買い手がつくのは一日に一枚
      if(Object.values(s.transactions).some(t=>t.type==='creation.sell'&&t.day===day)) return 'SOLD_TODAY'
      pic.location='sold'
      s.wallet+=1000
      break
    }
    case 'decor.place': return place(s,a,data)
    case 'decor.remove': {
      const d=find(s.decor,a.id)
      if(!d) return 'NOT_FOUND'
      add(s,d.kind,1)
      s.decor.splice(s.decor.indexOf(d),1)
      break
    }
    default: return 'UNKNOWN_ACTION'
  }
}
