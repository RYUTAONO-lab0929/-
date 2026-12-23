import {test} from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs'
import {pickTune,turnOf,outdoorScene,createRotation} from '../../src/audio/soundtrack.js'; import {selectCue} from '../../src/audio/select.js'; import {musicFor,PEOPLE} from '../../src/play.js'
const j=n=>JSON.parse(readFileSync(new URL('../../data/'+n+'.json',import.meta.url))),T=j('soundtrack'),cues=j('cues').cues,has=new Set(cues.filter(c=>c.path).map(c=>c.id))
const FIXED=['opening','title','piece.story-01','piece.story-06','piece.story-11','piece.story-14','piece.story-21','piece.story-22','piece.story-24','piece.special-01','piece.special-05']
test('候補は全部、録音のある曲。二曲以上で、同じ場面に重複がない',()=>{for(const [k,l] of Object.entries(T.pools)){assert.ok(l.length>=2&&new Set(l).size===l.length,k);for(const id of l)assert.ok(has.has(id),k+' '+id)}})
test('全部の時刻と天気、部屋、住民に候補がある。録音は一つ残らず使う',()=>{
  for(let h=0;h<24;h++)for(const w of ['clear','rain','snow'])assert.ok(T.pools[outdoorScene(h,w)]?.length>=3)
  for(const id of PEOPLE)assert.ok(T.pools['resident.'+id]); const used=new Set([...Object.values(T.pools).flat(),...FIXED]); assert.deepEqual([...has].filter(id=>!used.has(id)),[])
  for(const id of FIXED)assert.ok(!Object.values(T.pools).flat().includes(id),id+' は大事な場面だけ')
})
test('外の曲は二十分で入れかわり、次の日は同じ時刻でもちがう曲',()=>{
  const at=(dayKey,minute)=>selectCue({hour:10,weather:'clear',...musicFor('outdoor',null,T,{dayKey,hour:10,minute},'clear')},cues).id
  assert.equal(new Set([0,20,40].map(m=>at('2026-12-23',m))).size,3); assert.equal(at('2026-12-23',0),at('2026-12-23',19)); assert.notEqual(at('2026-12-23',0),at('2026-12-24',0))
})
test('展示に選んだ曲は守る。鑑賞中は鑑賞の曲',()=>{
  const c={dayKey:'2026-12-23',hour:10,minute:0}; assert.equal(selectCue({hour:10,weather:'clear',...musicFor('museum','romantic',T,c,'clear')},cues).id,'romantic')
  assert.ok(T.pools.viewing.includes(selectCue({hour:10,weather:'clear',viewing:true,...musicFor('gallery',null,T,c,'clear',true)},cues).id)); assert.ok(T.pools['piece.gallery-02'].includes(musicFor('museum',null,T,c,'clear').exhibitCueId))
})
test('店は入るたびに次の曲。決まった場面は、いつも同じ曲',()=>{const n=createRotation(T),k='piece.shop-02';const a=[0,1,2,3].map(()=>n(k,5));assert.equal(new Set(a.slice(0,3)).size,3);assert.equal(a[3],a[0]);assert.equal(n('piece.story-22',1),n('piece.story-22',1));assert.equal(pickTune(T,'opening',9),'opening')})
test('題名の曲は、題名の画面だけ',()=>{const file=id=>cues.find(c=>c.id===id).path;assert.equal(file('opening'),file('title'));for(const [k,l] of Object.entries(T.pools))for(const id of l)assert.notEqual(file(id),file('opening'),k)})
