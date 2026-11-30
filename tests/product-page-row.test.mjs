// Release pages (built output): a release whose record links the maker's own page shows it as the "Product page" row
// of its facts table (hobbydex#564 once left it only as a small "Source:" line under the search box). `npm test` after
// `npm run build`; skipped without a build or the data export (HOBBYDEX_DATA).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { makerOwnLinks } from '../src/lib/docFacts.ts';

const dataFile = process.env.HOBBYDEX_DATA ?? 'data/hobbydex-rc.json';
const ready = existsSync('dist/rc/releases') && existsSync(dataFile);
const page = (id) => `dist/rc/releases/${id.split('/').slice(1).join('/')}/index.html`;
const facts = (html) => html.match(/<dl class="facts"[\s\S]*?<\/dl>/)?.[0] ?? '';

test('a release with a maker link of its own has a Product page row in its facts', { skip: !ready }, () => {
  const releases = JSON.parse(readFileSync(dataFile, 'utf8')).releases;
  const own = releases.filter((r) => makerOwnLinks(r.links).length > 0 && existsSync(page(r.id)));
  assert.ok(own.length > 100, `${own.length} built releases with a maker link of their own`);
  const step = Math.max(1, Math.floor(own.length / 300));   // a spread of about 300 pages over every brand
  const missing = [];
  for (let i = 0; i < own.length; i += step) {
    const r = own[i];
    const row = facts(readFileSync(page(r.id), 'utf8')).match(/<dt[^>]*>Product page<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/);
    if (!row || !makerOwnLinks(r.links).some((l) => row[1].includes(`href="${l.url.replaceAll('&', '&amp;')}"`))) missing.push(r.id);
  }
  assert.deepEqual(missing, [], 'releases whose facts lack a Product page row linking their own maker page');
});
