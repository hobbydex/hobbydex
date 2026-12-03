// The public data file (lib/publicData.ts): every fact, its source and its warnings; never how a fact was found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publicNote } from '../src/lib/notes.ts';
import { writePublicData } from '../src/lib/publicData.ts';

test('a note keeps the fact, its source and a warning', () => {
  for (const n of ["The name may differ from the maker's.", 'Release year unknown', 'Name read by OCR from a scanned Tamiya manual; verify before relying on exact wording',
    'Spur gear for the rock crawler; 2 pieces ,', 'Shop SKU TK22 (M2D Kit/EU)']) assert.equal(publicNote(n), n);
  assert.equal(publicNote('Release year unknown; on sale in the Absima shop when read (2026-10-10)'), 'Release year unknown; on sale in the Absima shop');
  assert.equal(publicNote("Data from a retailer's listing (Toucan Hobby, read 2026-11-19); year not stated."), "Data from a retailer's listing (Toucan Hobby); year not stated.");
  assert.equal(publicNote('Known from spare parts only (no car release yet): named by 2 parts, first part/t2m/T4905-7R (source doc/t2m/t2m-shop).'), 'Known from spare parts only');
});

test('a note that only says how a fact was found is gone', () => {
  for (const n of ['Listed in the sitemap of absima.shop; the name is read from the page address.', 'the PDF is not cached yet', 'link_part_refs', 'Also listed by doc/mugen/mtx7-part-list']) assert.equal(publicNote(n), undefined);
});

test('the file keeps its structure and every other field', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'public-data-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const data = {
    schema_version: 0, dataset: 'rc',
    parts: [
      { id: 'part/a/1', name: 'Nut "M3" {x} \\', ocr_names: ['Nul'], fits: [{ kit: 'kit/a/b', type: 'direct', notes: 'Listed for the B (link_car_kits.py)' }] },
      { id: 'part/a/2', name: 'スパー', notes: 'Black', includes: [{ qty: 2, notes: 'Teeth parsed from the manufacturer\'s description' }] },
    ],
    documents: [{ id: 'doc/a/m', printed: '2016', printed_source: 'text layer: copyright: (c) 2016', title_source: 'none: no maker page names the item' }],
    shops: [],
    retired: [{ id: 'part/a/3', reason: 'OCR misread', replaced_by: 'part/a/1' }],
  };
  writeFileSync(join(dir, 'in.json'), JSON.stringify(data));
  writePublicData(join(dir, 'in.json'), join(dir, 'out.json'));
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'out.json'), 'utf8')), {
    schema_version: 0, dataset: 'rc',
    parts: [
      { id: 'part/a/1', name: 'Nut "M3" {x} \\', fits: [{ kit: 'kit/a/b', type: 'direct', notes: 'Listed for the B' }] },
      { id: 'part/a/2', name: 'スパー', notes: 'Black', includes: [{ qty: 2 }] },
    ],
    documents: [{ id: 'doc/a/m', printed: '2016', printed_source: '(c) 2016' }],
    shops: [],
    retired: [{ id: 'part/a/3', replaced_by: 'part/a/1' }],
  });
});
