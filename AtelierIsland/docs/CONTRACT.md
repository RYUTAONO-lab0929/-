# M1 共通契約 v1

正本は `atelier-brief/SPEC.md`。ここは担当間の境界だけを決める。変更は統合担当だけが行う。足りない時は実装を曲げず、報告に「契約への要望」として書く。

## 全員のルール
- 素のESモジュール。ビルド工程・npm依存・外部通信なし。実行時に使える外部部品は `vendor/three`（0.188.0）だけ。import名は `three` と `three/addons/...`（index.html の importmap で解決）。
- 自分の担当フォルダ以外を編集しない。git操作（commit, push, checkout, stash）は統合担当だけ。
- 仮素材は仮と明示。既存ゲームの固有表現・素材・旋律を複製しない。画面の文は標準的でやさしい日本語（キャラごとの口調あり）、絵文字なし。
- `src/core` は DOM・three・現在時刻・Math.random に触らない純粋関数。値はすべてJSONで表せること（Unity移植の契約テストに使う）。
- 公開リポジトリ。個人名、メール、端末の絶対パスをファイルに書かない。

## 座標
- 1マス = 1ワールド単位 = 1m。世界x = マスx（東+）、世界z = マスy（南+）、yは高さ。原点は北西の角。島は112×96。
- 室内は別座標 0..10 × 0..8、壁の高さ3.6。北壁 z=0 が主展示壁。出口は南壁の中央 (5, 8)、幅2。
- area は `'outdoor'` または `'gallery'`。

## data/（JSON）
`artworks.json`: `{schemaVersion:1, artworks:[Artwork]}`
```
Artwork {id, museum, accession, titles:{ja,original}, artist:{ja,original,aliases,born,died,country}, date:{text,from,to,certainty},
  medium, technique, support, movement, dimensions:{h,w,d,unit:'cm'}, signature, place,
  hitokoto, highlights:[{title,text,region?:{x,y,w,h}}]x3, detail:{composition,color,iconography,history,provenance,exhibitions,conservation,comparisons,bibliography},
  sources:[{label,url,checkedOn}], rights:{status:'CC0'|'PD'|..., url, credit, modifiable, shippable, checkedOn},
  image:{path, width, height, sha256, sourceUrl, sourceSha256?}, tags:[...], palette:['#..'], hue:'青' など, updatedOn}
```
不明は文字列 `"不明"`。ゲーム内価格はここに入れない。

`variants.json`: `{schemaVersion:1, variants:[Variant]}`
```
Variant {id, artId, asset, sha256, width, height, truth:'original'|'altered', difficulty:1..5,
  regions:[{id,x,y,w,h}],          // 0..1 正規化、左上原点。originalは空
  evidence:{visual, source, sourceUrl, altClue, explanation}, hints:[時代, 領域, 該当点]}
```
各作品に original 1件と altered 1件以上。`asset` は `assets/art/<sha先頭12桁>.jpg` のように答えを漏らさない名前。同じ寸法・同じ圧縮設定。

`cues.json`: `{schemaVersion:1, cues:[{id, title, placeholder:true, conditions, priority, path:null, synth:{...}, loopStart, loopEnd, rights}]}`
`island.json`: 島の区画、初期位置、相互作用点、経路点（world担当）。

## src/core/index.js（Codex-A）
```
makeClock(epochMs, timeZone) -> {epochMs, dayKey:'YYYY-MM-DD', hour, minute, month}
createGame({seed, clock, data}) -> state          // data = {artworks, variants, voices?}  voices.json は住民の絵ごとの台詞
dispatch(state, action, {clock, data}) -> {ok, state, events:[{type,...}], error?:{code, message}}   // 入力stateを変更しない。失敗時は同じstate
publicOffers(state, data) -> [{offerId, artId, asset, referenceAsset, price, status:'forSale'|'sold', guess|null}]   // 真偽を絶対に含めない
hintsFor(state, data, offerId) -> 開示済みヒント文字列[]   // 真作にも改変版のヒントを使い、文面から答えを漏らさない
visitDue(state, clock) -> {exhibitionId, resident, first}|null   // 初回は必ず、以降は一日一度まで・日付で決まる確率
validateSave / serialize / parseSave ; createSaveStore(storage) -> {save(state), load(), restoreBackup(), startOver(stamp)}   // すべて {ok, state?, error?}。別の窓が先へ進めていたら save は STALE
```
state（必須の形）
```
{schemaVersion:1, seed, clock:{lastEpochMs,lastDayKey}, wallet:1500, player:{area,x,z,heading,name,islandName},
 offers:[{id,instanceId,artId,price:500,status}], guesses:{[offerId]:{verdict,points:[{x,y}],reason,at}},
 hintsUsed:{[offerId]:0..3},
 instances:[{id,variantId,artId,owner:'sepio'|'player'|'museum',location:'shop'|'bag'|'wall'|'returned',loan:null,transactionId}],
 appraisals:{[instanceId]:{truth,correct,regionHit,day}}, transactions:{[txId]:{type,instanceId,amount,day}},
 exhibitions:[{id,kind:'authentic'|'study',theme,title,period,placements:[{instanceId,wall:'north',x,y,frame}],labels,
   wallColor,floor,light:{angle(12..60 上から正面へ),temperature,intensity},music,fee,state:'draft'|'preview'|'open'|'closed'|'settled',settled,visits:[{resident,day,comment}],earnings}],
 furniture:[{id,kind,x,z,w,d,rot}], memories:[{resident,event,target,day}],
 mail:[{id,kind:'postcard',from,artId,hue,day,read,text}], processedDays:{['YYYY-MM-DD:対象ID']:true},
 unlocks:[], records:[], residents:{ryumi:{firstVisitDone:false}}, terrainDiff:[], settings:{}}
```
action（txIdは呼び出し側が作る。同じtxIdの再送は二重に効かない）
```
guess.record {offerId, verdict:'original'|'altered', points, reason}   // 購入前だけ
hint.reveal {offerId}
offer.buy {offerId, txId}                 // guess必須。errors: NO_GUESS, NO_FUNDS, SOLD
appraise {instanceId}                     // events: appraised {truth, correct, regionHit}
instance.return {instanceId, txId}        // 鑑定済みalteredだけ全額返金一度。そのofferは再びforSaleになり、guessを消して再挑戦可
instance.sell / instance.donate {instanceId, txId}   // 展示中・貸出中・寄贈済みは不可
exhibit.create {instanceId}  exhibit.update {id, patch}  exhibit.preview {id}  exhibit.back {id}
exhibit.open {id}  exhibit.close {id}     // closeは閉幕・貸出返却・精算まで一度だけ
visit.complete {exhibitionId, resident}   // リュミの初回来訪は開幕で必ず予定され、作品の特徴に触れるcomment
furniture.place {kind,x,z,w,d,rot} / furniture.remove {id}   // 室内。出口(4..6, 6.5..8)と、出口から主展示壁前(5,1.2)への経路を塞ぐとBLOCKED_EXIT
player.move {area,x,z,heading}   tick {}  // tickで日替わり処理。前日以前に初回来訪済みなら絵葉書を一度だけ
mail.read {id}   settings.set {patch}   profile.set {name, islandName}
```
3点のうち必ず1点以上が original。どれがalteredかはseedで固定し再ロードで変わらない。時計の巻き戻しで資産を失わず、日替わり報酬も二度出ない。alteredの展示は kind:'study' で、札に模写研究と明記。

## src/world/index.js（world担当）
```
createWorld({renderer, scene, camera, island, seed}) -> {
  setArea(area), setTime({hour,minute}), setWeather('clear'|'rain'|'snow'),
  setExhibit(exhibition|null, resolveAsset:(instanceId)->{url,widthCm,heightCm}),   // 壁の額・題名札・壁色・照明
  setFurniture(list), collide(area, x, z, radius) -> {x,z}, heightAt(area,x,z),
  interactables(area) -> [{id, kind:'sepio'|'perne'|'door'|'exit'|'bench'|'artwallslot'|'mailbox', x, z, r, label}],
  spots -> {spawn, sepio, perne, galleryDoor, galleryInside, ryumiPath:[...], ryumiView, bench, mailbox}  // 各 {area,x,z,heading}
  surfaceAt(area,x,z)->'wood'|'stone'|'grass'|'sand'|'marble', update(dt, {focus:{x,y,z}, reducedMotion}), dispose()}
generateTerrain(seed) -> {width:112,height:96,tiles,...}, validateTerrain(t) -> {ok, errors}   // DOM/three不使用の src/world/terrain.js
```
カメラと移動は統合担当。world は光、空、海、雨、建物、室内、影、遮蔽物の透過（focusとcameraの間）を持つ。

## src/cast/index.js（cast担当）
```
createCharacter(id, opts) -> {group, height, setMotion('idle'|'walk'|'sit'|'talk'|'work'), setMood('neutral'|'joy'|'anger'|'sad'|'happy'|'surprise'|'think'),
  setSpeed(mps), lookAt(vec3|null), setSeatHeight(m|null), onFootstep(cb), update(dt), dispose()}
```
id は `perne`, `sepio`, `ryumi`, `player`。+z が正面、足元が y=0、身長 1.1〜1.5。playerはベレー帽の小さな人間の移住者（opts.color）。

## src/audio/index.js（Codex-B）
```
selectCue(context, cues, isAvailable?) -> cue     // 純粋関数 src/audio/select.js
createAudio({cues}) -> {resume(), setContext(context), sfx(name), setVolumes({music,ambience,sfx}), duck(on), now(), dispose()}
context {hour, weather:'clear'|'rain'|'snow', area:'outdoor'|'gallery', viewing:boolean, exhibitCueId|null, special|null, live|null, holiday|null}
sfx名: step.wood step.stone step.grass step.sand step.marble frame.latch frame.open brush ui.tap ui.page coin stamp paper bell
```
環境音（波・雨・室内）は setContext から自動。

## src/ui/index.js（ui担当）
```
createUI({root, data, getState, act, sfx, getClock}) -> {
  dialogue({speaker, name, lines:[..], choices?:[{id,label}]}) -> Promise<choiceId|null>,
  openAppraisal(offerId?) -> Promise, showVerdict(instanceId) -> Promise,
  openExhibitPlanner(exhibitionId, {onPreview(ex)}) -> Promise<'open'|'cancel'>,
  openNotebook(tab?), openSettings(), openMail(id) -> Promise, titleScreen({hasSave}) -> Promise<{mode:'continue'|'new', name, islandName}>,
  hud({wallet, clock, weather, area}), prompt(text|null), toast(text), caption(text), isModal() -> boolean, setImmersive(bool), handleInput(action)}
```
`act(action)` は統合側の dispatch（ctxとtxIdを補い、保存まで行う）で `{ok, events, error}` を返す。UIは `publicOffers` を `data.publicOffers()`、`data.hints(offerId)` で受け取る。真偽は `appraised` のあとだけ `getState().appraisals` から読む。操作名: `up down left right interact back notebook compare zoomIn zoomOut`。設定: `keys, textScale, captions, reducedMotion, volumes, uiHiddenInViewing`。

### Xboxコントローラー（主な操作。Mac mini）
標準配置。左スティック=移動/照準、A=interact、B=back、X=compare、Y=notebook、LT/RT=縮小・拡大、右スティック=絵の移動、LB/RB=tabPrev/tabNext、メニュー=menu（設定）。
UIは `setInputDevice('pad'|'keys')` と、画面が開いている間の毎フレーム `handleAxis({lx,ly,rx,ry,lt,rt}, dt)` も持つ。handleInput には `tabPrev tabNext menu` を加え、方向の自動反復は統合側が行う。

## 検証
- `node tools/check.mjs` が `tests/**/*.test.mjs` を node:test で全部走らせ、失敗を終了値に反映。
- `tests/contracts/*.json` は `{name, seed, clock, steps:[{action, clock?, expect:{ok, error?, wallet?, ...}}]}`。Unity側でも同じJSONを再生する。
- 見た目は `ATELIER_PW=<playwright-core/index.mjs> node tools/shot.mjs <url> <out.png>` で実画面を撮り、必ず目で見る。各担当は自分のフォルダに `demo.html` を置いて単独で確認できるようにする（importmapは `../../vendor/three/...`）。
