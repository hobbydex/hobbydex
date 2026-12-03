// What the site prints of the notes the linkers write in a part's fits, spec and link rows (lib/notes.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shownNote } from '../src/lib/notes.ts';

test('tool names, record ids and owner decisions are not shown', () => {
  assert.equal(shownNote('Listed for the CRX V1 (link_car_kits.py); Listed for the CRX V2 (link_car_kits.py --verify)'), 'Listed for the CRX V1; Listed for the CRX V2');
  assert.equal(shownNote('Also listed by doc/mugen/mtx7-part-list'), undefined);
  assert.equal(shownNote('Optional part; Also listed as replaces by doc/mugen/mtc1-part-list'), 'Optional part');
  assert.equal(shownNote('Size of the bearing code MR106RS (tools/data/hardware_size_codes.toml)'), 'Size of the bearing code MR106RS');
  assert.equal(shownNote('spline from its specifications (23T spline: Sanwa standard, owner report); check the mounting holes'), 'spline from its specifications (23T spline: Sanwa standard); check the mounting holes');
});

test('how a size was read is not shown; what to check is', () => {
  assert.equal(shownNote("Size parsed from the manufacturer's description"), undefined);
  assert.equal(shownNote("Pitch and teeth parsed from the manufacturer's description; check the bore"), 'check the bore');
});

test('a part id leaves the part number', () => {
  assert.equal(shownNote('Same part in another material as part/traxxas/3639 (link_upgrades.py)'), 'Same part in another material as 3639');
});

test('a plain note is unchanged', () => {
  assert.equal(shownNote("Yokomo's store lists it for BD10"), "Yokomo's store lists it for BD10");
  assert.equal(shownNote(undefined), undefined);
});
