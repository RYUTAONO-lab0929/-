// 枠文に差し込む値の表。条件(when)は値そのものに付ける。items.json があれば名前はそちらを優先する。
import {readFileSync,existsSync,readdirSync} from 'node:fs'; import path from 'node:path'
const read=(root,p)=>existsSync(path.join(root,p))?JSON.parse(readFileSync(path.join(root,p),'utf8')):null
const T=(keys,rows)=>rows.map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]]).filter(([,v])=>v!==undefined&&v!==null)))

const flower=T(['id','n','col','pet','air'],[
 ['flower-sunflower','ひまわり','黄色','大きな花','元気'],
 ['flower-iris','アイリス','紫','ひらひらの花びら','しずけさ'],
 ['flower-poppy','ひなげし','赤','うすい花びら','かろやかさ'],
 ['flower-cornflower','矢車菊','青','細かい花びら','すずしさ'],
 ['flower-rose','ばら','桃色','重なった花びら','はなやかさ']])
const pigment=T(['id','n','col','like'],[
 ['pigment-yellow','黄の顔料','黄色','朝の窓'],['pigment-violet','紫の顔料','紫','夕暮れの影'],
 ['pigment-red','赤の顔料','赤','熟した実'],['pigment-blue','青の顔料','青','沖の海'],
 ['pigment-pink','桃の顔料','桃色','花の裏側'],['pigment-indigo','藍の顔料','藍色','日が落ちたあとの空'],
 ['pigment-green','緑の顔料','緑','若い葉'],['pigment-white','白の顔料','白','波の先']])
const find=T(['id','n','where','feel','cnt'],[
 ['shell-scallop','ほたて貝','砂浜','すべすべ','一枚'],['shell-whelk','つぶ貝','砂浜','ごつごつ','ひとつ'],
 ['stone-lapis','ラピス','岩場','ひんやり','ひとつ'],['stone-marble','大理石','岩場','ひんやり','ひとつ'],
 ['stone-ochre','黄土','岩場','さらさら','ひとつ'],['fruit-orange','オレンジ','果樹の下','つやつや','ひとつ']])
const decor=T(['id','n','use','spot'],[
 ['decor-bench','木のベンチ','腰をおろす','海の見える所'],['decor-lamp','小さな街灯','足もとを照らす','曲がり角'],
 ['decor-planter','木の植木箱','緑をそえる','戸口のわき'],['decor-flowerbed','花だん','季節を知らせる','道のわき'],
 ['decor-arch','花のアーチ','くぐって楽しむ','庭の入り口'],['decor-statue','白い鳥の像','目印になる','広い場所'],
 ['decor-easel','外のイーゼル','絵を立てかける','ながめのいい所'],['decor-flag','祭りの旗','風を見せる','港のそば']])
const gift=T(['id','n','cnt','when'],[['gift-postcard','島の絵葉書','一枚'],['gift-frame','木の額','ひとつ'],['gift-tea','オレンジのお茶','ひと包み'],['gift-catalogue','芸術祭の図録','一冊',{unlocks:['festival']}]])
const fishT=T(['id','n','tr','see'],[
 ['fish-sardine','いわし','ならんだ点々','小さい'],['fish-horsemackerel','あじ','しっぽの近くのかたいうろこ','すばやい'],['fish-goby','はぜ','底でじっとしている姿','のんびりした'],
 ['fish-whiting','きす','砂によくなじむ色','すらりとした'],['fish-flounder','かれい','片側にならんだ二つの目','ひらたい'],['fish-seabass','すずき','大きな口','力の強い'],
 ['fish-seabream','まだい','青く光る小さな点','赤い'],['fish-cutlassfish','たちうお','刀のように長い体','長い']])
// 描く題材。色や形は、だれが見てもそうなる範囲だけ。
const subject=T(['n','trait','hard'],[
 ['灯台','まっすぐ立つ姿','てっぺんの丸み'],['帆船','風をうける帆','なわの細さ'],['石の橋','弓なりの形','石の継ぎ目'],
 ['古い鍵','すり減った先っぽ','金物の光'],['麦わら帽子','編み目の影','つばの丸み'],['ティーカップ','口の丸さ','取っ手の曲がり'],
 ['雲','ほどけていく端','境目のやわらかさ'],['波','くずれる前の形','動いている水'],['小鳥','ふくらんだ胸','羽の重なり'],
 ['猫','丸めた背中','ひげの細さ'],['窓','光の四角','ガラスのすきとおり'],['果物かご','ならんだ丸み','かごの編み目'],
 ['階段','くりかえす段','奥へ行くほどの縮み'],['傘','ひらいた骨','布のたるみ'],['手','指の曲がり','親指の付け根'],
 ['木の葉','葉脈の道','裏がえった所'],['魚','すっとした背','うろこの光'],['月','欠けた所の影','まわりの明るさ'],
 ['古い靴','歩いた人の癖','ひものゆるみ'],['水差し','首の細さ','おなかの丸み'],['本','めくれた角','紙の厚み'],
 ['ランプ','ほのかな明かり','光の広がり'],['風車','四つの羽根','羽根のかたむき'],['貝がら','うずの線','内がわのつや']])
const food=T(['n','look','v','cnt'],[
 ['焼きたてのパン','こんがりした色','食べ','ひとつ'],['野菜のスープ','立ちのぼる湯気','飲み','一杯'],['りんご','赤い丸み','食べ','ひとつ'],['チーズ','小さな穴','食べ','ひと切れ'],
 ['クッキー','きつね色のふち','食べ','一枚'],['いちごのジャム','すきとおった赤','食べ','ひとさじ'],['はちみつ','とろりとした金色','食べ','ひとさじ'],['ゆで卵','つるりとした白','食べ','ひとつ'],
 ['おにぎり','三角の形','食べ','ひとつ'],['焼きいも','皮の紫','食べ','一本'],['プリン','ゆれるてっぺん','食べ','ひとつ'],['ココア','こっくりした茶色','飲み','一杯'],
 ['サンドイッチ','重なった断面','食べ','ひと切れ'],['ビスケット','ならんだ小さな穴','食べ','一枚'],['ホットケーキ','まんまるの形','食べ','一枚'],['ミルクティー','やさしい茶色','飲み','一杯']])
const WARM={season:['春','夏','秋']}
const critter=T(['n','trait','where','when'],[
 ['カモメ','白い翼','港'],['かに','横歩き','砂浜'],['やどかり','借りものの家','砂浜'],['小鳥','首のかしげ方','木の枝'],
 ['ちょうちょ','ひらひらの羽','草むら',{season:['春','夏']}],['てんとう虫','背中の点々','葉っぱの上',WARM],['かたつむり','のんびりした歩み','石垣',WARM],['とんぼ','すきとおった羽','水辺',{season:['夏','秋']}],
 ['みつばち','せわしない羽音','花のそば',{season:['春','夏']}],['かえる','まるい目','水辺',{season:['春','夏']}],['ありの列','まっすぐな行進','道のはし',WARM],['くも','糸のつくろい方','軒下',WARM]])
const tool=T(['n','use','sign'],[
 ['筆','色を置く','開きかけた毛先'],['鉛筆','線を引く','短くなった背たけ'],['消しゴム','線を消す','丸くなった角'],['定規','長さを測る','うすれた目盛り'],['はさみ','紙を切る','柄のつや'],
 ['画板','紙をとめる','重なった絵の具のあと'],['パレット','色を混ぜる','しみこんだ色'],['木づち','軽くたたく','へこんだ頭'],['虫めがね','細かい所を見る','柄の手あか'],['古い布','よごれをふく','いくつもの染み'],
 ['巻き尺','寸法をとる','ゆるんだばね'],['水入れ','筆を洗う','ふちの色のあと']])
const color=T(['n','a','b'],[
 ['水色','朝の空','洗ったシャツ'],['群青','深い海','夜の入り口'],['藍色','日暮れの海','古い布'],['若草色','春の土手','新しい芽'],
 ['深緑','森の奥','松の枝'],['レモン色','朝の光','とりたての実'],['山吹色','夕方の壁','秋の日ざし'],['朱色','夕焼けの端','鳥居'],
 ['えんじ色','古い本の表紙','秋の実'],['桃色','貝の内がわ','春の頬'],['すみれ色','夕方の影','小さな野の花'],['灰色','雨の石畳','ねずみの背中'],
 ['乳白色','朝もや','ミルクの泡'],['こげ茶','ぬれた土','焼いたパンの耳'],['うす紫','日の出前の雲','遠い山'],['琥珀色','紅茶','木のやに']])
const month=T(['n','ev','thing','when'],[
 ['一月','氷の彫刻','白い息',{months:[1]}],['二月','肖像画','まだ冷たい風',{months:[2]}],['三月','桜','ゆるんだ土',{months:[3]}],
 ['四月','印象派','やわらかい光',{months:[4]}],['五月','ばらの花','みどりの匂い',{months:[5]}],['六月','水彩画','しめった紙',{months:[6]}],
 ['七月','星空と音楽','長い夕方',{months:[7]}],['八月','海辺','こい影',{months:[8]}],['九月','月と浮世絵','高くなった空',{months:[9]}],
 ['十月','幻想の絵','早くなった日暮れ',{months:[10]}],['十一月','写生','かわいた葉っぱ',{months:[11]}],['十二月','光','窓の明かり',{months:[12]}]])
const season=T(['n','air','sound','col','when'],[
 ['春','やわらかい風','小鳥の声','若草色',{season:['春']}],['夏','潮のまじった風','波の音','青',{season:['夏']}],
 ['秋','かわいた風','虫の声','茜色',{season:['秋']}],['冬','つめたい風','まきのはぜる音','白',{season:['冬']}]])
const weather=T(['n','sound','look','when'],[
 ['晴れ','波の音','くっきりした影',{weather:['clear']}],['雨','雨だれの音','ぬれた石畳',{weather:['rain']}],['雪','雪をふむ音','白い屋根',{weather:['snow']}]])
const time=T(['n','light','when'],[
 ['夜明け','うす紫の光',{hours:[4,6]}],['朝','ななめの光',{hours:[6,9]}],['昼前','まっすぐな光',{hours:[9,12]}],['昼下がり','白っぽい光',{hours:[13,15]}],
 ['夕方','金色の光',{hours:[16,18]}],['宵','青い光',{hours:[18,20]}],['夜','ランプの光',{hours:[20,23]}],['真夜中','星の光',{hours:[23,3]}]])
const INN=['小さな美術館','工房','大美術館','音楽堂','資料庫']
const place=T(['n','see','sound','when'],[
 ['港','行き来する船','ロープのきしむ音'],['砂浜','波のあと','引いていく波の音'],['小さな美術館','白い壁','くつ音'],
 ['花畑','花の列','葉っぱのこすれる音',{unlocks:['flowerfield']}],['工房','ならんだ道具','やすりの音',{unlocks:['workshop']}],
 ['大美術館','高い天井','遠くのくつ音',{unlocks:['museum']}],['商店街','店先の灯り','戸をあける音',{unlocks:['market']}],
 ['石橋','流れる水','足の下の水音',{unlocks:['bridge']}],['音楽堂','ならんだ椅子','音合わせのひびき',{unlocks:['musichall']}],
 ['庭園','刈りこんだ緑','枝をわたる風',{unlocks:['garden']}],['彫刻の森','木の間の石像','木の葉のざわめき',{unlocks:['sculpture']}],
 ['資料庫','背表紙の列','紙をめくる音',{unlocks:['archive']}]])
for(const v of place) if(INN.includes(v.n)) v.inn='1'
// 住民どうし。呼び名は話し手ごとに違う。
const CALL={perne:{sepio:'セピオ',ryumi:'リュミ',mimosa:'ミモザ',grano:'グラノ',nocta:'ノクタ'},
 sepio:{perne:'ペルネ館長',ryumi:'リュミさん',mimosa:'ミモザさん',grano:'グラノさん',nocta:'ノクタさん'},
 ryumi:{perne:'ペルネ',sepio:'セピオ',mimosa:'ミモザ',grano:'グラノ',nocta:'ノクタ'},
 mimosa:{perne:'ペルネさん',sepio:'セピオさん',ryumi:'リュミさん',grano:'グラノさん',nocta:'ノクタさん'},
 grano:{perne:'ペルネ',sepio:'セピオ',ryumi:'リュミ',mimosa:'ミモザ',nocta:'ノクタ'},
 nocta:{perne:'ペルネ',sepio:'セピオ',ryumi:'リュミ',mimosa:'ミモザ',grano:'グラノ'}}
const WHO={perne:{job:'図録づくり',tool:'片眼鏡',mark:'深緑のベスト',good:'気長に待つこと',talk:'長い話',present:'貝がら'},
 sepio:{job:'額の商い',tool:'金の額',mark:'葡萄色のコート',good:'人をその気にさせること',talk:'旅の話',present:'めずらしい布'},
 ryumi:{job:'お絵かき',tool:'絵筆',mark:'紫の耳',good:'色を見つけること',talk:'色の話',present:'小さな絵'},
 mimosa:{job:'花の世話',tool:'花かご',mark:'緑のショール',good:'待ちながら育てること',talk:'花の話',present:'花束',when:{unlocks:['mimosa']}},
 grano:{job:'石の仕事',tool:'のみ',mark:'革の前掛け',good:'手を抜かないこと',talk:'石の話',present:'ガラスの小物',when:{unlocks:['grano']}},
 nocta:{job:'演奏会の支度',tool:'指揮棒',mark:'星もようの翼',good:'耳をすますこと',talk:'夜の話',present:'古い音盤',when:{unlocks:['nocta']}}}
const people=Object.fromEntries(Object.keys(CALL).map(r=>[r,Object.entries(CALL[r]).map(([id,n])=>({id,n,...WHO[id]}))]))

const kanjiNum=n=>String(n)
const MED=[[/木版|woodblock/i,'木版画','版画'],[/銅版|エッチング|etching|engraving|drypoint/i,'銅版画','版画'],[/リトグラフ|石版|lithograph/i,'石版画','版画'],
 [/油彩|\boil\b/i,'油彩','絵'],[/水彩|watercolou?r/i,'水彩','絵'],[/パステル|pastel/i,'パステル','絵'],[/テンペラ|tempera/i,'テンペラ','絵'],
 [/大理石|marble/i,'大理石','彫刻'],[/ブロンズ|青銅|bronze/i,'ブロンズ','作品'],[/磁器|porcelain/i,'磁器','やきもの'],[/陶器|earthenware|stoneware|terracotta|faience/i,'陶器','やきもの']]
const FLAT=/絵画|油彩|素描|版画|水彩|浮世絵|paint|print|drawing|パステル|テンペラ/i
// 題に実際に書いてある言葉だけを題材として扱う（タグも一致したときだけ）。
const THEMES=['花','鳥','犬','猫','馬','船','橋','月','雪','滝','羊','牛','海','川','山','湖','庭','果物','肖像','静物','子ども']
const KINDS=['掛軸','屏風','写真','刺繍','染織','レース','素描','版画']
const DULL=['茶色','灰色','白','黒']   // 画像の平均から出た地味な色は、作品の特徴として語らせない
export function artValue(w) {
  const o={id:w.id,ref:w.id,when:{artId:[w.id]}}
  const ja=w.titles?.ja; if(!ja||!/[ぁ-んァ-ヶ一-龠]/.test(ja)) return null
  if(w.src==='catalog'&&/[（）：]|第.+図|図版|その[一二三四]/.test(ja)) return null
  o.t='『'+ja.replace(/[『』「」《》]/g,'').replace(/（[^）]*）/g,'').trim()+'』'
  o.th=THEMES.find(t=>ja.includes(t)&&w.tags?.some(g=>g===t)&&!/[かカヶ]月|正月|山水/.test(ja))
  o.ty=KINDS.find(k=>w.type===k||w.tags?.includes(k)); if(!o.th) delete o.th; if(!o.ty) delete o.ty
  if([...o.t].length>24) return null
  const a=w.artist?.ja; if(a&&/[ぁ-んァ-ヶ一-龠]/.test(a)&&!/不明|作者|工房|周辺|派|未詳|帰属|伝/.test(a)&&[...a].length<=18) o.a=a
  const {from,to,text}=w.date??{}
  if(Number.isFinite(from)&&Number.isFinite(to)&&from>0) {
    if(from===to&&String(text??'').includes(String(from))&&!/ごろ|頃|約|ca|以前|以後|\?/.test(text)) o.y=kanjiNum(from)+'年'
    const c=v=>Math.ceil(v/100); if(c(from)===c(to)) o.c=c(from)+'世紀'
  }
  const med=[w.medium,w.technique].filter(Boolean).join(' '), m=MED.find(([re])=>re.test(med))
  if(m){o.m=m[1]; o.k=m[2]}
  if(FLAT.test([w.type,med].join(' '))&&!/彫刻|sculpt/i.test(w.type??'')){o.flat=true; if(!o.k)o.k='絵'} else if(!o.k) o.k='作品'
  if(['大理石','ブロンズ','磁器','陶器'].includes(o.m)&&o.flat){delete o.flat; o.k='作品'}
  if(w.hue&&/[ぁ-んァ-ヶ一-龠]/.test(w.hue)) o.hue=({黄:'黄色',茶:'茶色',桃:'桃色',灰:'灰色',橙:'だいだい色',藍:'藍色'})[w.hue]??w.hue
  if(w.src==='catalog'&&DULL.includes(o.hue)) delete o.hue
  const {h,w:wd}=w.dimensions??{}
  if(h>0&&wd>0&&o.flat){o.h=Math.round(h);o.w=Math.round(wd);o.size=Math.max(h,wd)<40?'small':Math.max(h,wd)>=100?'large':'mid';o.dir=h>wd*1.05?'tall':wd>h*1.05?'wide':'square'}
  return o
}
// 時刻ごとの曲は cues.json から。題の「06時のアコースティック（晴れ）」だけを読む。
const HOUR=h=>h===0?'真夜中':h===12?'正午':h<4?`夜中の${h}時`:h<11?`朝の${h}時`:h===11?'午前11時':h<18?`午後${h-12}時`:`夜の${h-12}時`
function songs(root) {
  const seen=new Set()
  return (read(root,'data/cues.json')?.cues??[]).flatMap(c=>{ const m=c.title?.match(/^(\d\d)時の(.+)（晴れ）$/), i=c.style?.instruments?.replace('Rhodes','エレピ').replaceAll('・','と')
    if(!m||!i||seen.has(m[1])||c.conditions?.hour!==+m[1]) return []; seen.add(m[1])
    return [{id:'h'+m[1],n:HOUR(+m[1]),g:m[2].replace(/^朝の/,''),i,when:{hours:[+m[1],(+m[1]+1)%24]}}] })
}
export function loadSlots(root) {
  const items=read(root,'data/items.json')
  const rename=list=>list.map(v=>{const it=items?.items?.find(i=>i.id===v.id);return {...v,...(it?{n:it.name}:{}),when:{...(v.when??{})},ref:v.id}})
  const works=[]; const add=(list,src)=>{for(const w of list??[]) if(!works.some(x=>x.id===w.id)) works.push({...w,src})}
  add(read(root,'data/artworks.json')?.artworks,'main')
  const parts=path.join(root,'data/parts'); if(existsSync(parts)) for(const p of readdirSync(parts).sort()) add(read(root,`data/parts/${p}/artworks.json`)?.artworks,'main')
  const cat=read(root,'data/catalog/index.json'), seen=new Set(works.map(w=>w.id))
  for(const s of cat?.shards??[]) { const p=existsSync(path.join(root,s.path))?s.path:'data/catalog/'+s.path
    for(const w of read(root,p)?.works??[]) if(!seen.has(w.id)){seen.add(w.id);works.push({...w,src:'catalog'})} }
  return {tables:{flower:rename(flower),pigment:rename(pigment),find:rename(find),decor:rename(decor),gift:rename(gift),fish:rename(fishT),subject,food,critter,tool,song:songs(root),color,month,season,weather,time,place,
    art:works.map(w=>({...artValue(w),src:w.src})).filter(v=>v.t)},people,artCount:works.length}
}
