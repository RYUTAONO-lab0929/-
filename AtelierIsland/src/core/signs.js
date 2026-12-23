// 道しるべの中身。向きと歩く時間は、立っている場所から計算する（札の書きまちがいが起きないように）。
const WAYS=['右','右てまえ','手前','左てまえ','左','左おく','おく','右おく']
/** 画面では、x が右、z が手前。angle は右向きの矢印を時計回りに回す角度 */
export function signView(signs,id,has=()=>true) {
  const p=signs.posts[id]
  if(!p) return null
  return {kind:p.kind,title:p.title,note:p.note,rows:(p.to??[]).map(k=>{
    const t=signs.places[k],dx=t.x-p.x,dz=t.z-p.z,deg=Math.atan2(dz,dx)*180/Math.PI,step=((Math.round(deg/45)%8)+8)%8
    return {id:k,name:t.name,text:t.text,angle:step*45,way:WAYS[step],seconds:Math.max(5,Math.round(Math.hypot(dx,dz)*1.25/3.6/5)*5),closed:t.unlock&&!has(t.unlock)?t.closed:null}
  })}
}
