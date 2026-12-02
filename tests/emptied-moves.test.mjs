// Emptied and renamed page addresses (src/lib/emptied-moves.ts, src/lib/vehicle-moves.ts): each target is a page of the
// build (a model address: its make page's section). Runs after `npm run build` (dist/); skipped without a build, like tests/redirects.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { categoryBrandMoves, platformCategoryMoves } from '../src/lib/emptied-moves.ts';
import { vehicleMoves } from '../src/lib/vehicle-moves.ts';

const built = (path) => existsSync(`dist${path}index.html`) && !readFileSync(`dist${path}index.html`, 'utf8').startsWith('<!doctype html><title>Redirecting to');
const skip = !existsSync('dist/index.html');

test('every emptied category x brand address names a built page', { skip }, () => {
  for (const [from, to] of Object.entries(categoryBrandMoves)) assert.ok(built(to), `${from} -> ${to} is not a built page`);
});

test('every emptied platform x category address names a built page', { skip }, () => {
  for (const [from, to] of Object.entries(platformCategoryMoves)) assert.ok(built(to), `${from} -> ${to} is not a built page`);
});

// a model page is gone: its address and every folded or renamed one is a redirect to the make page (#its section)
const stubTo = (path) => { const f = `dist${path}index.html`; if (!existsSync(f)) return null; const m = readFileSync(f, 'utf8').match(/^<!doctype html><title>Redirecting to[^]*?content="0;url=([^"]+)"/); return m ? m[1] : null; };

test('every folded or renamed make address redirects to its make page', { skip }, () => {
  for (const [make, slugs] of Object.entries(vehicleMoves)) for (const from of Object.keys(slugs)) {
    const to = stubTo(`/rc/makes/${make}/${from}/`);
    assert.ok(to && to.startsWith(`/rc/makes/${make}/`) && built(to.split('#')[0]), `${make}/${from} -> ${to} is not a redirect to the make page`);
  }
});

test('no model page is built under a make: each model address is a redirect', { skip }, () => {
  for (const make of readdirSync('dist/rc/makes', { withFileTypes: true }).filter((e) => e.isDirectory())) {
    for (const m of readdirSync(`dist/rc/makes/${make.name}`, { withFileTypes: true }).filter((e) => e.isDirectory())) {
      assert.ok(stubTo(`/rc/makes/${make.name}/${m.name}/`), `/rc/makes/${make.name}/${m.name}/ is a page, not a redirect`);
    }
  }
});
