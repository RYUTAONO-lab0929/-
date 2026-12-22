export const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&
  Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
export const people=['ryumi','perne','sepio','mimosa','grano','nocta','polka','fuki','loupe','marino','coco','oribe']
// 物語に出てくる最初の6人。大芸術祭は、この6人に会っていれば始められる。
export const founders=people.slice(0,6)
// 島に来るきっかけ。書いていない3人は初めからいる。
export const arrivals={mimosa:'mimosa',grano:'grano',nocta:'nocta',polka:'market',fuki:'bridge',loupe:'archive',marino:'ferry',coco:'flowerfield',oribe:'garden'}
export const discoveries=['viewpoint','boat','foam','fuji','shell-cave']
export const areas={outdoor:[112,96],gallery:[10,8],museum:[20,12],painting:[48,40],abroad:[12,9]}
export const inside=({area,x,z,heading})=>Object.hasOwn(areas,area)&&[x,z,heading].every(Number.isFinite)&&
  x>=0&&z>=0&&x<=areas[area][0]&&z<=areas[area][1]
export const find=(list,id)=>list?.find(x=>x.id===id)
export const positive=n=>Number.isSafeInteger(n)&&n>0
export const unlocked=(s,id)=>!id||s.unlocks.includes(id)
export const present=(s,id)=>people.includes(id)&&unlocked(s,arrivals[id])
export function roll(text) {
  let h=2166136261
  for(const c of text) h=Math.imul(h^c.charCodeAt(0),16777619)
  h=Math.imul(h^h>>>15,2246822507)
  return (h^h>>>13)>>>0
}
export function count(s,key,n=1) {
  const c=s.story.counts
  c[key]=(c[key]??0)+n
}
export function add(s,id,n) {
  const total=(s.items[id]??0)+n
  if(total===0) delete s.items[id]
  else s.items[id]=total
}
export function spend(s,items={},n=1) {
  const entries=Object.entries(items)
  if(!entries.every(([id,q])=>positive(q)&&s.items[id]>=q*n)) return false
  for(const [id,q] of entries) add(s,id,-q*n)
  return true
}
export function grant(s,reward={}) {
  if(typeof reward==='number') { s.wallet+=reward; return }
  s.wallet+=reward.wallet??0
  for(const [id,n] of Object.entries(reward.items??{})) add(s,id,n)
  for(const key of ['tools','unlocks']) for(const id of reward[key]??[]) if(!s[key].includes(id)) s[key].push(id)
}
export function validPixels({palette,cells,title}) {
  return typeof title==='string'&&Array.isArray(palette)&&palette.length>=1&&palette.length<=16&&
    palette.every(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c))&&
    typeof cells==='string'&&/^[a-f0-9]{256}$/i.test(cells)&&[...cells].every(c=>parseInt(c,16)<palette.length)
}
