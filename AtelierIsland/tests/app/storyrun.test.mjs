import test from 'node:test'; import assert from 'node:assert/strict'; import {runStory} from './storyrun.mjs'; import * as core from '../../src/core/index.js';
for (const seed of [3, 4, 77]) test(`本物の規則と台帳で、第1章から大芸術祭の終わりまで進む seed=${seed}`, () => {
  const seen = []; const {state} = runStory({seed, onChapter: (n, s) => { seen.push(n); assert.deepEqual(core.parseSave(core.serialize(s)), s); }});
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); assert.equal(state.story.finished, true); assert.equal(state.unlocks.length, 15);
});
