import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../../src/ui/rules.js';
const ex = (o = {}) => ({kind: 'authentic', title: '小さな一枚展', placements: [{instanceId: 'i1', y: 1.6}], labels: ['真作'], light: {angle: 30, intensity: 1}, ...o}), art = {dimensions: {h: 60, w: 40}};

test('買える・足りない・売切を分けて言う', () => {
  assert.equal(R.buyState({status: 'forSale', price: 500}, 500).can, true);
  const n = R.buyState({status: 'forSale', price: 500}, 300); assert.equal(n.code, 'NO_FUNDS'); assert.match(n.text, /200 P/);
  assert.equal(R.buyState({status: 'sold', price: 500}, 9999).code, 'SOLD');
});
test('推理の理由は、保存しても選択とメモに戻る', () => {
  const r = R.joinReason(['形や姿がちがう', '筆づかいがちがう'], ' 帽子が低い '); assert.deepEqual(R.splitReason(r, 'altered'), {picked: ['形や姿がちがう', '筆づかいがちがう'], memo: '帽子が低い'});
  assert.equal(R.normalVerdict('真作'), 'original'); assert.equal(R.normalVerdict('altered'), 'altered'); assert.equal(R.normalVerdict(undefined), null);
});
test('判定の言葉は責めない。偽物という言葉は、つかまされた時だけ使う', () => {
  for (const truth of ['original', 'altered']) for (const correct of [true, false]) for (const regionHit of [true, false]) { const w = R.verdictWords({truth, correct, regionHit}); assert.ok(w.head && w.line && w.own); assert.doesNotMatch(w.line, truth === 'altered' && !correct ? /不正解|残念|失敗/ : /不正解|残念|失敗|偽物/); assert.equal(/模写/.test(w.head), truth === 'altered'); }
});
test('模写の札には必ず模写研究と出る', () => {
  assert.deepEqual(R.withNote({kind: 'study'}, ' くらべてみて '), ['模写研究', 'くらべてみて']); assert.equal(R.noteOf({labels: ['模写研究', 'くらべてみて']}), 'くらべてみて'); assert.deepEqual(R.withNote({kind: 'study'}, ''), ['模写研究']);
});
test('内覧の気づき', () => {
  assert.deepEqual(R.planWarnings(ex(), art), []);
  assert.equal(R.planWarnings(ex({title: ' '}), art)[0].level, 'block');
  for (const o of [{placements: [{y: .7}]}, {placements: [{y: 3.1}]}, {light: {angle: 12, intensity: 1}}, {light: {angle: 30, intensity: 1.8}}, {labels: ['真作', 'あ'.repeat(61)]}]) assert.deepEqual(R.planWarnings(ex(o), art).map(w => w.level), ['tip']);
});
test('つぎの楽しみは、いまの状態に合う', () => {
  const s = {offers: [{status: 'forSale'}], instances: [], exhibitions: [], mail: [], appraisals: {}};
  assert.match(R.nextGoal(s), /セピオ/); const bag = {id: 'i1', artId: 'a', owner: 'player', location: 'bag'};
  assert.match(R.nextGoal({...s, instances: [bag]}), /ペルネ/); assert.match(R.nextGoal({...s, instances: [bag], appraisals: {i1: {}}}), /飾って/);
  assert.match(R.nextGoal({...s, exhibitions: [{state: 'open', visits: [{}]}]}), /リュミ/); assert.match(R.nextGoal({...s, mail: [{read: false}]}), /絵葉書/); assert.ok(R.nextGoal(null));
});
test('手帳は、判定前に真偽を言わない', () => {
  const s = {instances: [{id: 'i1', artId: 'a', owner: 'player', location: 'bag'}], appraisals: {}}; assert.equal(R.ownership(s, 'a'), '判定はこれから'); assert.equal(R.ownership(s, 'b'), null);
  assert.equal(R.ownership({...s, appraisals: {i1: {truth: 'altered'}}}, 'a'), '模写研究');
});
test('名前の提案は一巡する', () => { let n = R.NAME_IDEAS[0]; const seen = new Set(); do { seen.add(n); n = R.nextIdea(R.NAME_IDEAS, n); } while (!seen.has(n)); assert.equal(seen.size, R.NAME_IDEAS.length); assert.equal(R.nextIdea(R.NAME_IDEAS, '自分の名前'), R.NAME_IDEAS[0]); });
