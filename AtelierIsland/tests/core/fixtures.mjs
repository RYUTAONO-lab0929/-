// 仮の作品。判定と来訪で使う項目だけを固定する。
const artworks = [
  ['a','浜辺','海','青','波の重なり'],
  ['b','庭','花','赤','花びらの輪郭'],
  ['c','森','木','緑','枝の曲線']
].map(([id,ja,tag,hue,title]) => ({
  id, titles:{ja}, tags:[tag], hue, highlights:[{title,text:title}],
  image:{path:'ref/'+id+'.jpg'}
}))
const variants = artworks.flatMap(({id:artId},i) =>
  ['original','altered'].map((truth,j) => ({
    id:artId+j, artId, truth, asset:'art/'+[31,74,82,15,49,53][2*i+j]+'.jpg',
    regions:j ? [{id:'r',x:.2+i*.1,y:.3,w:.1,h:.2}] : [],
    hints:['時代','背景','輪郭']
  })))
export const data = {artworks,variants}
