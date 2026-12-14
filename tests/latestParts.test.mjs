// The Latest view's part rule (lib/latestParts.ts): which parts are listed, and which dates count for a part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showPartInLatest, hasRealPartDate, isGenericPart, GENERIC_CATEGORIES, unstatedFirstSeenDay } from '../src/lib/latestParts.ts';

const brands = { 'kit/a/x': 'brand/a', 'kit/a/y': 'brand/a', 'kit/b/z': 'brand/b', 'kit/c/w': 'brand/c' };
const brandOf = (kit) => brands[kit];
const dated = { released: '2026-03-01' };
const newsSeen = { seen_by: '2026-04-02', seen_by_source: 'https://maker.example/news/new-esc-released' };
const shopSeen = { seen_by: '2026-10-23', seen_by_source: 'https://shop.example/products/esc-for-x' };
const fits = (...kits) => kits.map((kit) => ({ kit, type: 'direct' }));

test('a part with no date of its own is never listed, whatever its fits', () => {
  for (const category of [...GENERIC_CATEGORIES, 'body']) {
    assert.equal(showPartInLatest({ category, fits: [] }, brandOf), false, category);
    assert.equal(showPartInLatest({ category, ...shopSeen, fits: fits('kit/b/z', 'kit/c/w') }, brandOf), false, category);
  }
});

test('a shop or catalogue seen_by bound is not a date; a maker news page full day is', () => {
  assert.equal(hasRealPartDate(shopSeen), false);
  assert.equal(hasRealPartDate({ seen_by: '2026-10', seen_by_source: 'https://maker.example/news/x' }), false);
  assert.equal(hasRealPartDate(newsSeen), true);
  assert.equal(hasRealPartDate(dated), true);
  assert.equal(hasRealPartDate({ announced: '2026-02' }), true);
});

test('a part first seen on its maker site (first_seen) is dated, in Latest and the platform block', () => {
  const firstSeen = { seen_by: '2026-12-09', seen_by_source: 'https://maker.example/en/product/E-1', first_seen: '2026-12-09' };
  assert.equal(showPartInLatest({ category: 'esc', ...firstSeen, fits: [] }, brandOf), true);
  assert.equal(showPartInLatest({ category: 'body', ...firstSeen, fits: fits('kit/a/x') }, brandOf), true);
  assert.equal(showPartInLatest({ category: 'bearing', ...firstSeen, fits: [] }, brandOf), false);
  assert.equal(showPartInLatest({ category: 'esc', seen_by: '2026-12-09', seen_by_source: 'https://maker.example/en/product/E-1', fits: [] }, brandOf), false);
  assert.equal(showPartInLatest({ category: 'esc', ...firstSeen, fits: fits('kit/a/x') }, brandOf), false);   // one brand's cars
  assert.equal(hasRealPartDate(firstSeen), true);
  const parts = [{ name: 'Old', released: '2026-01-01' }, { name: 'New', ...firstSeen }, { name: 'Shop', ...shopSeen }];
  assert.deepEqual(newestDatedParts(parts, 5).map((p) => p.name), ['New', 'Old']);
});

test('a first-seen part is listed by its seen_by day on or before first_seen, else by first_seen', () => {
  const sitemap = 'https://maker.example/sitemap.xml';
  assert.equal(realPartDate({ seen_by: '2026-12-09', seen_by_source: sitemap, first_seen: '2026-12-14' }), '2026-12-09');
  assert.equal(realPartDate({ seen_by: '2026-12', seen_by_source: sitemap, first_seen: '2026-12-14' }), '2026-12-14');
  assert.equal(realPartDate({ seen_by: '2026-12-20', seen_by_source: sitemap, first_seen: '2026-12-14' }), '2026-12-14');
  assert.equal(realPartDate({ first_seen: '2026-12-14', released: '2026-11' }), '2026-11');
  assert.equal(unstatedFirstSeenDay({ seen_by: '2026-12', first_seen: '2026-12-14' }), '2026-12-14');
  assert.equal(unstatedFirstSeenDay({ year: 2026, seen_by: '2026-12', first_seen: '2026-12-14' }), undefined);
  assert.equal(unstatedFirstSeenDay({ seen_by: '2026-12-09' }), undefined);
});

test('a part fitting cars of one brand only is left off, even on several kits', () => {
  const p = { category: 'esc', ...dated, fits: fits('kit/a/x', 'kit/a/y') };
  assert.equal(isGenericPart(p, brandOf), false);
  assert.equal(showPartInLatest(p, brandOf), false);
});

test('a part whose fits span two brands, or that fits no kit, is generic', () => {
  assert.equal(showPartInLatest({ category: 'motor', ...dated, fits: fits('kit/a/x', 'kit/b/z') }, brandOf), true);
  assert.equal(showPartInLatest({ category: 'servo', ...dated, fits: [] }, brandOf), true);
});

test('a part whose fits name no known kit is not generic', () => {
  assert.equal(isGenericPart({ fits: fits('kit/unknown/q') }, brandOf), false);
  assert.equal(isGenericPart({ fits: fits('kit/unknown/q', 'kit/a/x') }, brandOf), false);
});

test('a body is listed once dated, whatever its fits', () => {
  assert.equal(showPartInLatest({ category: 'body', ...dated, fits: fits('kit/a/x') }, brandOf), true);
});

test('other categories are never listed', () => {
  for (const category of ['bearing', 'screw', 'drivetrain', 'chassis', undefined]) {
    assert.equal(showPartInLatest({ category, ...dated, fits: [] }, brandOf), false, String(category));
  }
});
import { realPartDate, newestDatedParts } from '../src/lib/latestParts.ts';

const pool = [
  { name: 'Old', released: '2019-01-05' },
  { name: 'Newest', announced: '2026-09-01' },
  { name: 'Undated', fits: [] },
  { name: 'Shop', seen_by: '2026-10-23', seen_by_source: 'https://shop.example/products/x' },
  { name: 'News', seen_by: '2026-06-02', seen_by_source: 'https://maker.example/news/y' },
  { name: 'Mid', released: '2024' },
  { name: 'Tie B', released: '2025-02-02' },
  { name: 'Tie A', released: '2025-02-02' },
];

test('a part dates by its release, then its announcement, then a news bound', () => {
  assert.equal(realPartDate({ released: '2020', announced: '2021' }), '2020');
  assert.equal(realPartDate({ announced: '2021-03' }), '2021-03');
  assert.equal(realPartDate({ seen_by: '2026-10-23', seen_by_source: 'https://shop.example/x' }), undefined);
  assert.equal(realPartDate({ seen_by: '2026-06-02', seen_by_source: 'https://maker.example/news/y' }), '2026-06-02');
  assert.equal(realPartDate({ fits: [] }), undefined);
});

test('the newest n dated parts, newest first, never an undated one', () => {
  const out = newestDatedParts(pool, 100).map((p) => p.name);
  assert.deepEqual(out, ['Newest', 'News', 'Tie A', 'Tie B', 'Mid', 'Old']);
  for (const n of [0, 1, 3]) {
    assert.deepEqual(newestDatedParts(pool, n).map((p) => p.name), out.slice(0, n));
  }
});

test('an empty or undated pool gives no parts, so the block is hidden', () => {
  assert.deepEqual(newestDatedParts([], 15), []);
  assert.deepEqual(newestDatedParts([{ name: 'x', fits: [] }, { name: 'y', seen_by: '2026-10-23', seen_by_source: 'https://shop.example/x' }], 15), []);
});

test('the list is sorted non-increasing by date for any input order', () => {
  const shuffled = [...pool].reverse();
  const out = newestDatedParts(shuffled, 100);
  for (let i = 1; i < out.length; i++) assert.ok((realPartDate(out[i - 1]) ?? '') >= (realPartDate(out[i]) ?? ''));
});
