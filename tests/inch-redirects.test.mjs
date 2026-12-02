// The built site (after `npm run build`, skipped without one): every inch spec moved to its inch address keeps its
// old millimetre address as a 301 (a redirect stub, so an entry in redirects.caddy) to the new page, and the old
// address is not in the sitemap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const DATA = process.env.HOBBYDEX_DATA ?? 'data/hobbydex-rc.json';
const STUBS = '.astro/redirect-stubs.json';
const built = existsSync('dist/index.html') && existsSync(STUBS) && existsSync(DATA);
const page = (id) => `/rc/specs/${id.split('/').slice(1).join('/')}/`;

test('every old address of an inch spec redirects to its inch page and is out of the sitemap', { skip: !built }, () => {
  const specs = JSON.parse(readFileSync(DATA, 'utf8')).specs ?? [];
  const stubs = JSON.parse(readFileSync(STUBS, 'utf8'));
  const caddy = readFileSync('dist/redirects.caddy', 'utf8');
  const sitemap = readdirSync('dist').filter((f) => /^sitemap-\d+\.xml$/.test(f)).map((f) => readFileSync(`dist/${f}`, 'utf8')).join('\n');
  let checked = 0;
  for (const s of specs.filter((x) => x.id.endsWith('-in'))) {
    for (const old of s.former_ids ?? []) {
      if (old.endsWith('-in')) continue;
      const from = page(old), to = page(s.id);
      assert.equal(stubs[from], to, `${from} redirects to ${to}`);
      assert.ok(caddy.includes(`"${from}" "${to}"`), `${from} has its 301 in redirects.caddy`);
      assert.ok(!sitemap.includes(`${from}</loc>`), `${from} is out of the sitemap`);
      checked++;
    }
  }
  // the data holds inch bearings under inch ids (hobbydex-rc invariant bearing-inch-id) once the rename is on main
  if (specs.some((x) => x.id.startsWith('spec/bearing/') && x.id.endsWith('-in'))) assert.ok(checked > 0);
});
