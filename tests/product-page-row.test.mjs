// Record pages (built output): a release, part or platform whose record links the maker's own page shows it as the
// "Product page" row of its facts table (hobbydex#564 once left it only as a small "Source:" line under the search box,
// which no page shows any more). `npm test` after `npm run build`; skipped without a build or the data export
// (HOBBYDEX_DATA).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { makerOwnLinks } from '../src/lib/docFacts.ts';

const dataFile = process.env.HOBBYDEX_DATA ?? 'data/hobbydex-rc.json';
const ready = existsSync('dist/rc/releases') && existsSync(dataFile);
const data = ready ? JSON.parse(readFileSync(dataFile, 'utf8')) : {};
const page = (dir, id) => `dist/rc/${dir}/${id.split('/').slice(1).join('/')}/index.html`;
// a spec table names its own sources (<p class="muted specsrc">Source: ...): not the maker link this test looks for
const outsideSpecs = (html) => html.replace(/<p class="[^"]*\bspecsrc\b[^"]*">[\s\S]*?<\/p>/g, '');
const facts = (html) => html.match(/<dl class="facts"[\s\S]*?<\/dl>/)?.[0] ?? '';

// the records with a maker link of their own and a built page, every one checked for the row and the link in it
const check = (dir, records, min) => {
  const own = records.filter((r) => makerOwnLinks(r.links).length > 0 && existsSync(page(dir, r.id)));
  assert.ok(own.length > min, `${own.length} built ${dir} pages with a maker link of their own`);
  const step = Math.max(1, Math.floor(own.length / 300));   // a spread of about 300 pages over every brand
  const missing = [], sourceLine = [];
  for (let i = 0; i < own.length; i += step) {
    const r = own[i];
    const html = readFileSync(page(dir, r.id), 'utf8');
    const row = facts(html).match(/<dt[^>]*>Product page<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/);
    if (!row || !makerOwnLinks(r.links).some((l) => row[1].includes(`href="${l.url.replaceAll('&', '&amp;')}"`))) missing.push(r.id);
    if (/>Source: <a /.test(outsideSpecs(html))) sourceLine.push(r.id);
  }
  assert.deepEqual(missing, [], `${dir} pages whose facts lack a Product page row linking their own maker page`);
  assert.deepEqual(sourceLine, [], `${dir} pages that still repeat the maker link as a Source line under the search box`);
};

test('a release with a maker link of its own has a Product page row in its facts', { skip: !ready }, () => check('releases', data.releases, 100));
test('a part with a maker link of its own has a Product page row in its facts', { skip: !ready }, () => check('parts', data.parts, 100));
test('a platform with a maker link of its own has a Product page row in its facts', { skip: !ready }, () => check('platforms', data.kits, 10));
