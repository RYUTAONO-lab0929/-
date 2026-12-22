// 場面ごとの曲の候補から一つ選ぶ。候補のない場面は、その場面の曲をそのまま返す。
export function pickTune(track,scene,turn) {
  const list=track?.pools?.[scene]
  return list?.length?list[((turn%list.length)+list.length)%list.length]:scene
}
/** 外や部屋で流れつづける曲の番。決まった分ごとに進み、日が変わると順番もずれる */
export function turnOf(track,{dayKey,hour,minute}) {
  const day=Math.floor(Date.parse(dayKey+'T00:00:00Z')/864e5)
  return day*(1+Math.floor(1440/track.minutes))+Math.floor((hour*60+minute)/track.minutes)
}
/** 外の時間の曲。雨と雪には、しっとりした曲の組がある */
export const outdoorScene=(hour,weather)=>`hour.${String(hour).padStart(2,'0')}.${weather==='clear'?'clear':weather}`
/** 店や会話のように、始まるたびに次の曲へ進む場面。最初の番は日で決める */
export function createRotation(track) {
  const turns=new Map()
  return (scene,day)=>{ const n=turns.get(scene)??day; turns.set(scene,n+1); return pickTune(track,scene,n) }
}
