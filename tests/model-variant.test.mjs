// Model families and variants of a make page (src/lib/model-family.ts): a sub-heading per real variant of a family.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelFamily, modelVariant, familyAnchor } from '../src/lib/model-family.ts';

test('a variant is the designation after the family; trims group under it', () => {
  const cases = [
    ['Defender 90', 'Defender', '90'], ['Defender 90 Adventure', 'Defender', '90'], ['Defender 130 High Capacity Pickup', 'Defender', '130'],
    ['Defender', 'Defender', ''], ['Series IIA', 'Series', 'IIA'], ['Series II 109 Hardtop', 'Series', 'II'],
    ['Skyline GT-R R34', 'Skyline', 'R34'], ['Skyline GT-R R32 Pandem', 'Skyline', 'R32'], ['Skyline 2000GT-R', 'Skyline', ''],
    ['Silvia S13 Pandem V3', 'Silvia', 'S13'], ['Land Cruiser 80', 'Land Cruiser', '80'], ['Sprinter Trueno AE86', 'Sprinter Trueno', 'AE86'],
    ['GT-R GT500', 'GT-R', ''], ['GT-R R35', 'GT-R', 'R35'], ['911 GT3 RS', '911', ''], ['Silverado 1500', 'Silverado', '1500'],
  ];
  for (const [model, family, variant] of cases) {
    assert.equal(modelFamily(model), family, model);
    assert.equal(modelVariant(model), variant, model);
  }
  assert.equal(familyAnchor('Defender 90'), 'model-defender-90');
});
