// 章の扉。一枚の絵と題字、はじまりと結びのことば。押すと進む。
import {h, icon, button, emblem, sprig} from './dom.js';
import {findChapter, chapterNo, rewardLines, residentName} from './book.js';
import {paintScene} from './scenes.js';

export function openChapterCard(ctx, ref, phase = 'intro', {lines: withLines = true} = {}) {
  const {shell, data, sfx, guide} = ctx, c = findChapter(data.story, ref); if (!c) return Promise.resolve(null);
  const end = phase === 'outro', part = c[end ? 'outro' : 'intro'] ?? {}, lines = withLines ? [part.lines ?? []].flat().filter(Boolean) : [], gifts = end ? rewardLines(c.reward, data) : [], last = end && c.n === (data.story?.chapters?.length ?? 11);
  return new Promise(resolve => {
    const pic = h('canvas.card-art', {role: 'img', 'aria-label': `${c.title}の扉絵`}); pic.width = 1440; pic.height = Math.round(1440 * Math.min(1, Math.max(.5, innerHeight / innerWidth)));
    const go = button(end ? (last ? '島の暮らしへ' : 'つぎの章へ') : 'はじめる', () => close(), {kind: 'primary'});
    const el = h('div.screen.chapter' + (end ? '.chapter-end' : ''), {}, pic, h('div.chapter-paper', {}, sprig('chapter-l'), sprig('chapter-r'), h('div.chapter-in', {},
      h('p.chapter-no', {}, h('span', {text: chapterNo(c.n)}), end && h('em', {}, icon('check'), h('span', {text: 'おわり'}))), h('h1', {text: c.title}),
      lines.length > 0 && h('div.chapter-say', {}, part.speaker && h('b', {}, emblem(part.speaker), h('span', {text: residentName(part.speaker, data)})), h('div', {}, lines.map(t => h('p', {text: t})))),
      gifts.length > 0 && h('ul.gifts', {'aria-label': '受けとったもの'}, gifts.map(t => h('li', {text: t}))), h('div.row', {}, go))), guide([[['interact'], end ? 'つぎへ' : 'はじめる'], [['back'], 'とじる']]));
    const close = () => { sfx('ui.page'); layer.close(); }, ready = performance.now() + 350;
    // 会話の続きで押したボタンが、そのまま扉を閉じてしまわないように少し待つ
    const layer = shell.open(el, {label: `${chapterNo(c.n)}、${c.title}`, back: () => { if (performance.now() > ready) close(); }, initial: () => go, onClose: () => { job.stop(); resolve(c.id); }, onAction: a => (a === 'interact' && performance.now() < ready) || ['notebook', 'compare', 'tabPrev', 'tabNext', 'menu'].includes(a)});
    const job = paintScene(pic, c.id, {animate: !ctx.still()}); sfx(end ? 'bell' : 'brush');
  });
}
