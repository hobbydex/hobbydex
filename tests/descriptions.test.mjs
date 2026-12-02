import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clip, sentences, nameList, joinNames, describe, count, DESC_MAX } from '../src/lib/descriptions.ts';

test('clip cuts at a word boundary within the limit and marks the cut', () => {
  const long = 'word '.repeat(60).trim();
  const out = clip(long, 160);
  assert.ok(out.length <= 160);
  assert.match(out, /word\.\.\.$/);
  assert.equal(clip('short text', 160), 'short text');
  assert.equal(clip('alpha beta, gamma delta', 16), 'alpha beta...');
});

test('sentences adds each sentence that still fits, in order, and never goes over the limit', () => {
  const out = sentences(['First one.', 'x'.repeat(200), 'Second.', false, undefined, 'Third.'], 40);
  assert.equal(out, 'First one. Second. Third.');
  assert.ok(sentences(['y'.repeat(300)]).length <= DESC_MAX);
});

test('alternatives: the longest one that fits is used', () => {
  const alts = nameList('Fits the ', ['TT-02', 'TT-01', 'TA08'], 10);
  assert.deepEqual(alts, ['Fits the TT-02, TT-01, TA08 and 7 more.', 'Fits the TT-02, TT-01 and 8 more.', 'Fits the TT-02 and 9 more.']);
  assert.equal(sentences(['A'.repeat(20) + '.', alts], 55), `${'A'.repeat(20)}. Fits the TT-02, TT-01 and 8 more.`);
});

test('names are joined with a final "and"', () => {
  assert.equal(joinNames(['a']), 'a');
  assert.equal(joinNames(['a', 'b', 'c']), 'a, b and c');
  assert.deepEqual(nameList('Most parts from ', ['A', 'B']), ['Most parts from A and B.', 'Most parts from A.']);
});

test('describe keeps the head, drops lead clauses that do not fit, then adds what fits', () => {
  assert.equal(describe('Tamiya 51000 Part', ['body', 'pack of 2'], ['Discontinued.']), 'Tamiya 51000 Part: body, pack of 2. Discontinued.');
  assert.equal(describe('H'.repeat(150), ['one clause', 'two clause'], ['Tail.']), `${'H'.repeat(150)}. Tail.`);
  assert.equal(describe('H'.repeat(155), ['one clause'], ['Tail.']), `${'H'.repeat(155)}.`);
  assert.equal(count(1200, 'part'), '1,200 parts');
  assert.equal(count(1, 'part'), '1 part');
});
