// The schema.org Organization of a brand page (src/lib/brandJsonLd.ts), as golden JSON, and on the built site:
// the dates keep the precision of the data, a doubted date is left out. The built-site test is skipped when the site
// is not built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { brandJsonLd } from '../src/lib/brandJsonLd.ts';
import { findPage } from './built-pages.mjs';

const page = 'https://hobbydex.com/rc/brands/x/';
const org = (extra) => ({ '@context': 'https://schema.org', '@type': 'Organization', '@id': `${page}#organization`, ...extra });

test('a gone brand: founding year and dissolution month as stated', () => {
  const b = { name: 'Team Durango', status: 'gone', launched: '2008', ended: '2024-08' };
  assert.deepEqual(brandJsonLd(b, page), org({ name: 'Team Durango', foundingDate: '2008', dissolutionDate: '2024-08' }));
});

test('a full day stays a full day', () => {
  const b = { name: 'Novak', status: 'gone', ended: '2016-06-13' };
  assert.deepEqual(brandJsonLd(b, page), org({ name: 'Novak', dissolutionDate: '2016-06-13' }));
});

test('a date with a doubt note is left out', () => {
  const b = { name: 'Novarossi', status: 'gone', launched: '1970', launched_doubt: 'circa', ended: '2019-11', ended_doubt: 'circa November 2019' };
  assert.deepEqual(brandJsonLd(b, page), org({ name: 'Novarossi' }));
});

test('ended counts only for a gone brand; a live website is the url, Wikipedia a sameAs', () => {
  const b = { name: 'FMS', status: 'dormant', launched: '2007', ended: '2020', website: 'https://www.fmshobby.com/' };
  assert.deepEqual(brandJsonLd(b, page, ['https://en.wikipedia.org/wiki/FMS']),
    org({ name: 'FMS', url: 'https://www.fmshobby.com/', sameAs: ['https://en.wikipedia.org/wiki/FMS'], foundingDate: '2007' }));
});

test('a website that is no longer the maker\'s is not the url', () => {
  const b = { name: 'Old', status: 'gone', website: 'https://old.example/', website_archive: 'https://web.archive.org/web/2010/https://old.example/' };
  assert.deepEqual(brandJsonLd(b, page), org({ name: 'Old' }));
});

test('a date that is not ISO 8601 fails the build', () => {
  assert.throws(() => brandJsonLd({ name: 'Bad', status: 'gone', ended: 'Aug 2024' }, page), /not an ISO 8601 date/);
  assert.throws(() => brandJsonLd({ name: 'Bad', status: 'active', launched: '2024-13' }, page), /not an ISO 8601 date/);
});

const built = existsSync(fileURLToPath(new URL('../dist/rc/index.html', import.meta.url)));
const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));

test('built: a brand page with a founding date carries one Organization', { skip: !built }, () => {
  const page = findPage('rc/brands/', (h) => h.includes('"foundingDate"'));
  assert.ok(page, 'no brand page with a foundingDate');
  const orgs = ldBlocks(page.html).filter((b) => b['@type'] === 'Organization');
  assert.equal(orgs.length, 1);
  assert.match(orgs[0].foundingDate, /^\d{4}(-\d{2}(-\d{2})?)?$/);
  assert.equal(orgs[0]['@id'], `https://hobbydex.com${page.path}#organization`);
});
