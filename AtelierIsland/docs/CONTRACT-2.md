# M2〜M3 共通契約 v2

`CONTRACT.md` の全員のルール・座標・検証はそのまま有効。ここは追加分だけ。境界の変更は統合担当だけが行う。
目標: 主要6人、30作品、絵画世界1つ、全11章を最初から最後まで通せること。章は粗通し（1章あたり実操作5〜15分）でよいが、行き止まりは作らない。

## 担当と触ってよい場所
|ID|範囲|
|---|---|
|M2-core|`src/core/**`, `tests/core/**`, `tests/contracts/**`|
|M2-story|`data/story.json`, `data/items.json`, `data/talk.json`, `tests/story/**`|
|M2-art-a/b/c|`data/parts/{a,b,c}/**`, `assets/art/**`（新規追加だけ）, `tests/art-parts/{a,b,c}.test.mjs`, `tools/art/parts/{a,b,c}/**`|
|M2-island|`src/world/`の既存ファイルと新規 `src/world/districts/**`, `data/island.json`, `tests/world/**`|
|M2-rooms|`src/world/rooms/**`, `tests/rooms/**`|
|M2-painting|`src/world/painting/**`, `tests/painting/**`|
|M2-cast|`src/cast/**`, `tests/cast/**`|
|M2-make|`src/ui/make/**`, `tests/ui-make/**`|
|M2-book|`src/ui/` の既存ファイル（make以外）, `data/voices.json` は不可, `tests/ui/**`|
|統合|`src/main.js`, `src/input.js`, `index.html`, `src/audio/**`, `data/cues.json`, `data/artworks.json`, `data/variants.json`, `data/voices.json`, `docs/`, `STATUS.md`|

git操作は統合担当だけ。確認用のブラウザは一人一つまで、使ったらすぐ閉じる（同じ機械を11人で使う）。一時ファイルは渡された作業場所だけ。リポジトリに途中画像を残さない。

## area
`outdoor`、`gallery`（10×8、既存）、`museum`（20×12、大展示室）、`painting`（神奈川沖浪裏の岸、48×40）、`abroad`（海外の工房、12×9）。どれも x,z≥0 の自分の座標、出口の既定は南側中央。

## state v2（schemaVersion:2。v1の保存は parseSave が自動で移行し、元の値を失わない）
v1に加える:
```
shipment:{n:1, day, today:1}                     // セピオの船荷。offers は最新の3点＋売約済みの履歴
items:{[itemId]:n}  tools:[id]                    // 0個は消す
gathered:{['YYYY-MM-DD:spotId']:true}
creations:[{id,title,size:16,palette:['#rrggbb'],cells:'16進1文字×256',day,location:'bag'|'given'|'sold'|'wall',to:null}]
residents:{[id]:{met:false,friendship:0,lastTalk:null,lastGift:null,firstVisitDone?}}    // perne sepio ryumi mimosa grano nocta
story:{chapter:1, done:{[chapterId]:day}, seen:{[stepId]:day}, counts:{[key]:n}, finished:false}
projects:{[projectId]:{day}}                      // 出資済みの復旧・建設
decor:[{id,kind,x,z,rot}]                         // 屋外の飾り
painting:{found:[spotId], visits:n}
requests:[{id,day,state:'open'|'done'}]
```
instances は 3件固定をやめ、`owner:'loan'`（借用作品。loan:{from,exhibitionId}）を許す。exhibitions.placements は 1〜5件、ひとつの展示に同じ作品は一度だけ。`room:'gallery'|'museum'` を加える（省略時 gallery、1点だけ）。museum は 2〜5点。

### 数えるもの（counts のキー。core がアクション成功時に加算。物語はこれだけで判定する）
`buy` `appraise` `appraise.right` `return` `donate` `sell.art` `exhibit.open` `exhibit.open:museum` `exhibit.close` `exhibit.works`（最大の点数。加算でなく最大値） `visit:<resident>` `gather` `gather:<itemId>` `fish` `craft` `craft:<recipeId>` `creation` `creation.gift` `creation.gift:<resident>` `gift` `gift:<resident>` `talk` `talk:<resident>` `shop.buy` `shop.buy:<wareId>` `sell.item` `fund:<projectId>` `decor` `painting.enter` `painting.find` `painting.find:<spotId>` `travel` `borrow` `rehearsal` `festival` `mail.read` `request` `seen:<stepId>`

### 追加アクション（お金か所有が動くものは txId 必須、同じ txId は二度効かない）
```
exhibit.create {instanceIds:[..]} | {instanceId}, room?      // 旧形式も可
shipment.next {}                       // 売り物が残っていない（全部売約）とき、または前の船荷から3日以上たったとき。1日3回まで。errors: STILL_FOR_SALE, COME_TOMORROW
                                       // 未所有・未寄贈の作品から3点、1点以上は original。候補が3未満なら既出も可。値段500固定
gather {spotId}                        // island の gather 点。1日1回。errors: GATHERED, WRONG_TIME
fish.land {spotId, hit:boolean}        // hit なら seed+日+回数で魚が決まる
craft {recipeId, n?}                   // errors: NO_ITEMS
item.sell {itemId, n, txId}  shop.buy {wareId, txId}   // errors: NO_FUNDS, NOT_UNLOCKED
creation.save {id?, title, palette, cells}  creation.gift {id, to}  creation.sell {id, txId}  // 売れるのは1日1枚。errors: SOLD_TODAY
exhibit.discard {id}                    // 下書きを捨てる。借りた作品は手もとに残る
resident.talk {resident}               // 1日1回だけ friendship+1。met を true に
resident.gift {resident, itemId}       // 1日1回。friendship+2（好物は+4）
request.done {id, txId}                // その日の依頼（story.json の requests から seed+日で最大2件。tick で作る）
project.fund {projectId, txId}         // errors: NO_FUNDS, NO_ITEMS, NOT_UNLOCKED, DONE
decor.place {kind,x,z,rot} / decor.remove {id}    // items を1つ使う／戻す。範囲外や通路ふさぎは BLOCKED（island.json の keepClear）
travel.go {to:'abroad'|'home'}         // project 'ferry' が必要
loan.borrow {artId, exhibitionId?}     // abroad で最大2点。未所有の作品の original を owner:'loan' で借りる。会期終了で返る
painting.enter {} / painting.find {spotId} / painting.leave {}    // 'painting' の発見点。初回だけ報酬
rehearsal {}  festival.open {}         // 第10・11章。festival は museum 展が open で、住民6人に会い、rehearsal 済みのとき
story.seen {stepId}                    // 会話や場面を見終えた印。story.json にある stepId だけ
```
どのアクションの後でも、今の章の step がすべて満たされたら自動で次章へ進み、events に `{type:'chapter.done', chapter, reward}` を出し、報酬（wallet/items/tools/unlocks）を一度だけ渡す。先の章の行動を先にしていても counts は残り、行き止まりにならない。
```
storyView(state, data) -> {chapter:{n,id,title}, steps:[{id,text,hint,done,progress:[now,need],spot}], next:step|null, finished}
shopView(state,data,shopId) -> [{wareId,itemId,name,price,available,reason}]
giftLikes(data,resident) -> [itemId]   visitsDue(state,clock) -> [{exhibitionId,resident,first}]   // visitDue も残す
```
`data` は `{artworks, variants, voices, story, items, talk, island}`。story/items/talk/island が無い v1 の data でも、v1 の契約テストは同じ結果で通ること。

## data/story.json
```
{schemaVersion:1,
 chapters:[{n,id,title,intro:{speaker,lines[]},outro:{speaker,lines[]},reward:{wallet?,items?,tools?,unlocks?},
   steps:[{id,text,hint,need:[{count:key,gte:n}],spot:{area,id}|null, scene?:{speaker,lines[],choices?}}]}],   // scene を持つ step は seen:<id> で達成
 projects:[{id,name,chapter,cost,items:{},unlock,text}],
 shops:[{id,name,keeper,wares:[{id,itemId,price,unlock?}]}], requests:[{id,resident,text,itemId,n,reward,thanks}]}
```
章ID（順番固定）: `move-in first-atelier old-museum market settlers lost-picture into-picture voyage landscape festival-prep festival`
unlock ID（固定。world と story の共通語）: `flowerfield workshop museum archive market bridge mimosa grano nocta musichall portal ferry garden sculpture festival`。初期は空。
project ID: `museum market bridge musichall ferry garden sculpture`（unlock と同名）。mimosa/grano/nocta/workshop/flowerfield/archive/portal/festival は章の報酬で開く。

## data/items.json
`{schemaVersion:1, items:[{id,name,kind:'flower'|'pigment'|'shell'|'fish'|'stone'|'fruit'|'furniture'|'plant'|'gift'|'decor',color,sell,text,decor?:{w,d}}], recipes:[{id,out,n,needs:{itemId:n},tool?:id}], fish:[{itemId,weight,hours?,months?}]}`
必ず含む id: flower-{sunflower,iris,poppy,cornflower,rose} pigment-{yellow,violet,red,blue,pink,indigo,green,white} shell-{scallop,whelk} stone-{lapis,marble,ochre} fruit-orange fish×8 decor-{bench,lamp,planter,flowerbed,arch,statue,easel,flag} gift-{postcard,frame,tea}

## data/talk.json
`{schemaVersion:1, residents:{[id]:{name,role,catchphrase,meet:[..],daily:[{lines:[..],when?:{weather?,hours?:[from,to],chapter?:[from,to],unlock?}}]（各12件以上）,gift:{like:[..],ok:[..]},art:{default:[..],byHue:{青:..}},festival:[..]}}, abroad:{..}}`
口癖: ペルネ「じっくりねぇ」 セピオ「お目が高い」 リュミ「きらりん」 ミモザ「ふわっとね」 グラノ「削ってみるか」 ノクタ「夜はこれからさ」。口癖は毎回は言わない。

## data/island.json 追加（M2-island）
`gather:[{id,area:'outdoor',x,z,r,itemId|table,label,months?,hours?,unlock?}]`（30点以上。花畑、浜の貝、石、果樹）、`fishing:[{id,x,z,heading,label}]`（3点以上）、`places:{[unlockまたは住民id]:{x,z,heading,area}}`、`keepClear:[..]`、interactables に `kind:'museum-door'|'shop'|'workshop'|'portal'|'ferry'|'musichall'|'easel'|'sign'`。`unlock` を持つものは解放後だけ出す。
gather の id: `flower-<n> shell-<n> stone-<n> fruit-<n>`。

## src/world 追加
```
createWorld(...) に加える: setUnlocks(ids[]), setDecor(list), setGathered(spotIds[]), setMuseumLevel(n), setFestival(bool)
rooms/index.js:    createRooms({renderer, textures?, env?}) -> {museum:Room, abroad:Room}
painting/index.js: createPaintingWorld({renderer}) -> Room
Room = {group, size:{w,d}, spots:{entry,...}, interactables:[{id,kind,x,z,r,label}], solids, collide(x,z,r)->{x,z}, heightAt(x,z), surfaceAt(x,z),
        setExhibit?(ex,resolve), setTime({hour,minute}), update(dt,{focus,camera,reducedMotion}), camera:{offset:[x,y,z], look:[x,y,z], fov?}, background, fog, dispose()}
```
Room は自分の光を group の中に持つ。使うまで重い生成をしない（createRooms は遅延生成の `get` でもよい）。M2-island が world/index.js から rooms と painting を取り込み、`setArea` で切り替える（相手のファイルがまだ無い間は動的 import の失敗を許す。最後は統合が確認）。
painting の発見点 id: `viewpoint`（原画と同じ構図の立ち位置） `boat` `foam` `fuji` `shell-cave` の5つ。kind は `find`。出口 kind `exit` は常に使える。解釈による再構成と画面に出す。
性能: M2 Air 1440×810 で 60fps。屋外の全体で 2.2M 三角形・220 draw calls 以内。部屋は各 400k・120 以内。

## src/cast 追加
id `mimosa` `grano` `nocta`。同じAPI。加えて `createCharacter('player',{color})` は従来どおり。

## src/ui 追加
make/index.js（各関数は ctx = {shell, data, getState, act, sfx, badge, guide, toast, money, settings, still, onDevice} を受ける。shell の使い方は既存画面と同じ。画面はすべてXboxコントローラーだけで完結）:
```
openPixelStudio(ctx, creationId?) -> Promise<{saved:id|null}>    // 16×16、手持ちの顔料の色だけ使える。元に戻す、ぬりつぶし、左右対称
openFishing(ctx, {spotId}) -> Promise<{hit}>                       // 影→予兆→引く。A だけで遊べ、待ち時間の補助設定あり
openWorkshop(ctx) -> Promise          // 調合・制作
openShop(ctx, shopId) -> Promise      // 買う・売る
openDecor(ctx, {onPreview, position}) -> Promise   // 屋外の飾り
creationCanvas(creation, scale) -> HTMLCanvasElement
```
既存UI（M2-book）: `createUI` に `openStudio openFishing openWorkshop openShop openDecor openProjects(area?) openArchive() openChapterCard(chapter,'intro'|'outro') openRequests openBorrow()` を足す（make の分は取り込んで公開するだけ。動的 import で相手の未完成を許す）。手帳に「物語」「図録（30点）」「住民」「持ちもの」「記録」。HUDに今の目的を1行。`openExhibitPlanner` は 1〜5点（並び順、間隔、点ごとの額と札）。

## 量産分（M5）
|ID|範囲|
|---|---|
|M5-catalog|`data/catalog/**`, `assets/catalog/**`, `tools/art/catalog/**`, `tests/catalog/**`|
|M5-lines|`data/lines/**`, `tools/lines/**`, `src/core/lines.js`, `tests/lines/**`|
|M5-music|`data/music-plan.json`, `tools/music/plan500.mjs`, `tests/music-plan/**`（送信も課金もしない。`data/music-orders.json` は触らない）|

- 収蔵品（catalog）は鑑定問題のない閲覧・収集・展示用。鑑定できる30点（artworks.json）とは別に数え、混ぜて「3000点の鑑定」とは言わない。
- `data/catalog/index.json`: `{schemaVersion:1, count, shards:[{path,from,count}]}`。shard は200件ずつ `{works:[{id,museum,accession,titles:{ja,original},artist:{ja,original,born,died},date:{text,from,to},medium,type,culture,dimensions:{h,w,unit:'cm'},tags,hue,palette,url,rights:{status:'CC0',url,checkedOn},image:{path,width,height,sha256,sourceUrl},note}]}`。必要なshardだけ読む。
- 会話は、人が読んで書いた文と、事実を差し込んで組み立てた文を `kind:'written'|'composed'` で分けて数える。件数を水増しと誤解されないよう、報告も二つに分ける。
- `src/core/lines.js`: `pickLine(shards, {resident, topic, context, recent, seed}) -> {id, lines}`。純粋関数。直近に使った文を避け、事実と矛盾する条件の文を選ばない。
