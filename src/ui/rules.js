// 画面の言葉と判断のうち、DOMに触らないもの。
const REASONS = {
  altered: ['形や姿がちがう', '背景の物がちがう', '視線や手がちがう', '署名や構図がちがう', '筆づかいがちがう'],
  original: ['形も物も図録と合う', '構図と余白が合う', '署名が合う', '筆づかいが合う'],
};
export const reasonsFor = v => REASONS[v] ?? [];
export const joinReason = (picked, memo = '') => [...picked, memo.trim()].filter(Boolean).join('、');
export function splitReason(reason, verdict) {
  const parts = String(reason ?? '').split('、').filter(Boolean), list = reasonsFor(verdict);
  return {picked: parts.filter(p => list.includes(p)), memo: parts.filter(p => !list.includes(p)).join('、')};
}
export const normalVerdict = v => ({original: 'original', '真作': 'original', altered: 'altered', '模写': 'altered'})[v] ?? null;
export const verdictLabel = v => v === 'original' ? 'ほんものと思う' : '模写と思う';

export function buyState(offer, wallet) {
  if (offer.status === 'sold') return {can: false, code: 'SOLD', text: 'この額は、もう旅立ちました。ほかの額を見てみましょう。'};
  if (wallet < offer.price) return {can: false, code: 'NO_FUNDS', text: `パレットが、あと${(offer.price - wallet).toLocaleString('ja-JP')} P足りません。模写は、ペルネ館長に見せたあと返せます。`};
  return {can: true, code: null, text: ''};
}
export const errorText = e => ({
  SOLD: 'この額は、もう旅立ちました。', NO_FUNDS: 'パレットが足りません。推理の記録は残っています。', NO_GUESS: '先に、ほんものか模写かをえらんでください。',
  IN_USE: 'いま飾っているか、貸し出し中の作品です。', NOT_OWNED: '手元にない作品です。', NO_ITEMS: '持ちものが足りません。', NOT_UNLOCKED: 'いまは、まだできません。物語を進めてみましょう。', DONE: 'もう済んでいます。',
  STILL_FOR_SALE: 'まだ、旅立っていない額があります。', COME_TOMORROW: '次の船荷は、またあした。', SOLD_TODAY: '自分の絵の買い手は、一日にひとり。また、あした。',
}[e?.code] ?? e?.message ?? 'うまくいきませんでした。もう一度ためしてください。');

export function verdictWords({truth, correct, regionHit}) {
  if (truth === 'original') return correct
    ? {head: '図録どおりの一枚', line: 'うん、すみずみまで図録と合っている。よく見て、信じてあげたねぇ。', own: '見立ても同じでした'}
    : {head: '図録どおりの一枚', line: '疑ってみる目は、とても大事だよ。じっくりねぇ。見くらべると、図録とぴたり合っているんだ。', own: '見立てとは、ちがう答えでした'};
  if (correct) return regionHit
    ? {head: '描きかえのある模写', line: 'よく見つけたねぇ。しるしも、ちょうどその場所に付いているよ。', own: '見立ても、しるしも合っていました'}
    : {head: '描きかえのある模写', line: '見立ては、そのとおり。変わっていたのは、この場所だったねぇ。', own: '見立てが合っていました'};
  return {head: '描きかえのある模写', line: 'うーん、これは偽物をつかまされたねぇ。うわさは、もう島に広まっているよ。どこがちがうのか、いっしょに、じっくりねぇ。', own: '見立てとは、ちがう答えでした'};
}

export const NAME_IDEAS = ['ソラ', 'ミナモ', 'アカネ', 'コハル', 'ツムギ', 'ナギ', 'ルリ', 'カナタ'];
export const ISLAND_IDEAS = ['いろは島', 'こもれび島', 'しおさい島', 'あさやけ島', 'ひだまり島', 'なないろ島', 'かもめ島', 'つきあかり島'];
export const nextIdea = (list, now) => list[(list.indexOf(now) + 1) % list.length];

export const THEMES = ['はじめての一枚', '光のうつろい', '水のある風景', '人のまなざし', '静かな時間'];
export const WALLS = [['#eee6d6', '漆喰'], ['#c9d8cf', 'うすみどり'], ['#b9cfdc', '空'], ['#e8c3b4', '珊瑚'], ['#2f4f42', '深みどり'], ['#5b2438', '葡萄']];
export const FLOORS = [['wood', '木の床'], ['marble', '大理石']];
export const FRAMES = [['gold', '金の額'], ['walnut', 'くるみの額'], ['white', '白の額']];
export const FEES = [0, 50, 100, 200, 300];
export const kindLabel = ex => ex.kind === 'study' ? '模写研究' : '真作';
export const noteOf = ex => (ex.labels ?? []).filter(l => l !== '模写研究' && l !== '真作')[0] ?? '';
export const withNote = (ex, note) => [kindLabel(ex), ...(note.trim() ? [note.trim()] : [])];

// 内覧の気づき。止めるものは block、すすめるだけのものは tip。
export function planWarnings(ex, artwork) {
  const out = [], p = ex.placements?.[0], add = (level, text) => out.push({level, text});
  if (!ex.title?.trim()) add('block', '展示の題名を入れてください');
  if (!p) { add('block', '飾る作品がありません'); return out; }
  const half = (artwork?.dimensions?.h ?? 60) / 200;
  if (p.y - half < .5) add('tip', '絵が低く、床に近すぎます');
  else if (p.y + half > 3.3) add('tip', '絵が高く、天井に近すぎます');
  else if (p.y < 1.25) add('tip', '目の高さより低めです');
  else if (p.y > 2.05) add('tip', '見上げる高さです');
  const {angle = 30, intensity = 1} = ex.light ?? {};
  if (intensity < .5) add('tip', '光が弱く、札が読みにくそうです');
  if (intensity > 1.5) add('tip', '光が強く、絵が白っぽく見えそうです');
  if (angle < 18) add('tip', '光が真上に近く、額の影が絵にかかりそうです');
  if (noteOf(ex).length > 60) add('tip', '札の文は、60字までが読みやすいです');
  return out;
}

// つぎの楽しみ。急がせず、いま本当にできることだけを一つ出す。
export function nextGoal(s) {
  if (!s) return '船着場を歩いてみましょう。';
  const bag = s.instances.filter(i => i.owner === 'player' && i.location === 'bag');
  const open = s.exhibitions.find(e => e.state === 'open'), done = s.exhibitions.some(e => e.state === 'settled' || e.state === 'closed');
  if (s.mail.some(m => !m.read)) return '郵便受けに、絵葉書が届いています。';
  if (bag.some(i => !s.appraisals[i.id])) return '買った額を、ペルネ館長に見せてみましょう。';
  if (open && !open.visits.length) return '展示室で、だれかが来るのを待ってみましょう。';
  if (open) return s.mail.length ? 'ペルネ館長と、つぎの展示の話をしてみましょう。' : 'リュミが、見た色で何か描いているようです。あした、郵便受けをのぞいてみましょう。';
  if (bag.length) return '展示室の壁に、手元の一枚を飾ってみましょう。';
  if (s.offers.some(o => o.status === 'forSale')) return done ? '港のセピオの額を、もう一度のぞいてみましょう。' : '港にいるセピオの額を、じっくり見てみましょう。';
  return '展示室のベンチで、ひとやすみしてみましょう。';
}
// 手元にある作品の、いまの居場所。判定前は、答えにつながることを言わない。
export function ownership(s, artId) {
  const rank = i => i.owner === 'museum' ? 0 : i.owner === 'loan' ? 2 : s.appraisals[i.id]?.truth === 'original' ? 1 : !s.appraisals[i.id] ? 3 : 4;
  const i = (s?.instances ?? []).filter(i => i.artId === artId && i.owner !== 'sepio' && !(i.owner === 'loan' && i.location === 'returned')).sort((a, b) => rank(a) - rank(b))[0]; if (!i) return null;
  const study = s.appraisals[i.id]?.truth === 'altered'; if (i.owner === 'loan') return i.location === 'wall' ? '借りて展示中' : '借用中';
  return i.owner === 'museum' ? '館に寄贈' : i.location === 'wall' ? (study ? '模写研究を展示中' : '展示中') : !s.appraisals[i.id] ? '判定はこれから' : study ? '模写研究' : '真作';
}
