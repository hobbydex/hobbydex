// Built pages (dist/): every page kind gets a meta description of useful length. A sample of each kind is read;
// the typical (median) description must reach MIN characters, and none may pass 160 (search engines cut there).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const MIN = 70, MAX = 160, SAMPLE = 300;
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const head = (html) => ({
  title: unescape(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''),
  description: unescape(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''),
});

// up to SAMPLE pages at the given depth below root (spread over the subfolders), skipping redirect pages
function sample(root, depth) {
  const out = [];
  const dirs = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(d, e.name)) : []);
  let level = [join(dist, root)];
  for (let i = 0; i < depth; i++) level = level.flatMap(dirs);
  const step = Math.max(1, Math.floor(level.length / SAMPLE));
  for (let i = 0; i < level.length && out.length < SAMPLE; i += step) {
    const f = join(level[i], 'index.html');
    if (!existsSync(f)) continue;
    const html = readFileSync(f, 'utf8');
    if (/http-equiv="refresh"/.test(html)) continue;
    out.push({ path: level[i].slice(dist.length), ...head(html) });
  }
  return out;
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const kinds = [
  ['release', 'rc/releases', 2], ['platform', 'rc/platforms', 2], ['part', 'rc/parts', 2], ['brand', 'rc/brands', 1],
  ['category', 'rc/categories', 1], ['brand category', 'rc/categories', 2],
];

for (const [kind, root, depth] of kinds) {
  test(`${kind} pages: descriptions of useful length, none past ${MAX}`, (t) => {
    const pages = sample(root, depth).filter((p) => p.description);
    if (pages.length < 5) return t.skip(`only ${pages.length} ${kind} pages built`);
    const lengths = pages.map((p) => p.description.length);
    const shortest = pages.reduce((a, b) => (b.description.length < a.description.length ? b : a));
    assert.ok(median(lengths) >= MIN, `${kind}: median description ${median(lengths)} chars < ${MIN}; shortest ${shortest.path}: "${shortest.description}"`);
    const long = pages.find((p) => p.description.length > MAX);
    assert.equal(long, undefined, long && `${long.path}: ${long.description.length} chars`);
  });
}

test('the home page and brand category pages have titles of 30 characters or more', (t) => {
  const home = join(dist, 'index.html');
  if (!existsSync(home)) return t.skip('no build');
  assert.ok(head(readFileSync(home, 'utf8')).title.length >= 30);
  const pages = sample('rc/categories', 2);
  if (!pages.length) return t.skip('no brand category pages built');
  const short = pages.filter((p) => p.title.length < 30);
  // a very short brand and category name can still fall under; the typical one does not
  assert.ok(short.length < pages.length / 10, `${short.length} of ${pages.length} short, e.g. ${short[0]?.path}: "${short[0]?.title}"`);
});
