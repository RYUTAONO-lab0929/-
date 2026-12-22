// 家具の中心座標と回転角（ラジアン）から、安全側の外接矩形を求める。
function bounds({x,z,w,d,rot}) {
  const c=Math.abs(Math.cos(rot)), s=Math.abs(Math.sin(rot))
  const dx=(w*c+d*s)/2, dz=(w*s+d*c)/2
  return {left:x-dx,right:x+dx,top:z-dz,bottom:z+dz}
}
export function accessible(list) {
  const boxes=list.map(bounds)
  if(boxes.some(b=>b.left<0||b.right>10||b.top<0||b.bottom>8||
    (b.right>4&&b.left<6&&b.bottom>6.5))) return false
  // 20cmごとに歩ける位置を調べる。壁や家具から32cm空ける。
  const queue=[[25,37]], seen=new Set()
  for(let i=0;i<queue.length;i++) {
    const [x,z]=queue[i], key=z*51+x
    if(x<2||x>48||z<2||z>38||seen.has(key)) continue
    seen.add(key)
    if(boxes.some(b=>x/5>b.left-.32&&x/5<b.right+.32&&z/5>b.top-.32&&z/5<b.bottom+.32)) continue
    if(x===25&&z===6) return true
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
  }
  return false
}

export function plan(s,item) {
  const study=s.appraisals[item.id].truth==='altered'
  return {
    id:'e'+(1+Math.max(0,...s.exhibitions.map(e=>+e.id.slice(1)))),kind:study?'study':'authentic',theme:'',
    title:study?'模写研究展':'小さな一枚展',period:1,
    placements:[{instanceId:item.id,wall:'north',x:5,y:1.6,frame:'gold'}],
    labels:[study?'模写研究':'真作'],wallColor:'#eee6d6',floor:'wood',
    light:{angle:30,temperature:4000,intensity:1},music:null,fee:0,
    state:'draft',settled:false,visits:[],earnings:0
  }
}
export function revise(ex,patch) {
  if(!patch||typeof patch!=='object') return false
  for(const key of ['theme','title','period','wallColor','floor','music','fee','labels','placements']) {
    if(Object.hasOwn(patch,key)) ex[key]=structuredClone(patch[key])
  }
  if(patch.light) ex.light={...ex.light,...structuredClone(patch.light)}
  const p=ex.placements?.[0]
  if(!Array.isArray(ex.placements)||ex.placements.length!==1||p?.wall!=='north'||
    !Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>10||p.y<0||p.y>3.6||
    !Number.isSafeInteger(ex.fee)||ex.fee<0||!Array.isArray(ex.labels)||
    !['angle','temperature','intensity'].every(k=>Number.isFinite(ex.light[k]))) return false
  if(ex.kind==='study'&&!ex.labels.includes('模写研究')) ex.labels.unshift('模写研究')
  return true
}

function features(art) {
  return [art.hue,art.tags?.[0],art.highlights?.[0]?.title]
    .filter(v=>v&&v!=='不明').map(v=>'「'+v+'」').join('、')||'この絵'
}
export function visit(s,ex,art,resident,day,events,voice) {
  const comment=resident==='ryumi'
    ? voice?.comment??'きらりん。'+features(art)+'。もう少し、ここで眺めていたいな。'
    : 'ゆっくり見られました。'
  ex.visits.push({resident,day,comment})
  ex.earnings+=ex.fee
  if(resident==='ryumi'&&!s.residents.ryumi.firstVisitDone) {
    s.residents.ryumi.firstVisitDone=true
    s.memories.push({resident,event:'firstVisit',target:art.id,day})
  }
  events.push({type:'visited',resident,exhibitionId:ex.id,comment})
}

export function deliver(s,data,day,events) {
  const first=s.memories.find(m=>m.resident==='ryumi'&&m.event==='firstVisit')
  const id='ryumi-postcard'
  if(!first||day<=first.day||s.mail.some(m=>m.id===id)) return
  const art=data.artworks.find(a=>a.id===first.target)
  if(!art) return
  const next=new Date(first.day+'T00:00:00Z')
  next.setUTCDate(next.getUTCDate()+1)
  const sent=next.toISOString().slice(0,10)
  const key=sent+':'+id
  if(s.processedDays[key]) return
  s.processedDays[key]=true
  s.mail.push({id,kind:'postcard',from:'ryumi',artId:art.id,hue:art.hue,day:sent,read:false,
    text:data.voices?.ryumi?.[art.id]?.postcard??'きらりん。'+features(art)+'。あの一枚を思い出しながら、絵葉書を描いたよ。見せてくれてありがとう。'})
  events.push({type:'mail.arrived',id})
}
