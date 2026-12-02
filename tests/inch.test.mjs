// Inch sizes shown inch first (src/lib/inch.ts): which specs are inch, fractions with the data's tolerance, the
// millimetre line and the fact and table texts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inchFraction, inchValue, bearingInch, threadInches, isInchSpec, metricLine, inchFieldText, screwLength } from '../src/lib/inch.ts';
import { specFacts } from '../src/lib/specFacts.ts';

const r1810 = { id: 'spec/bearing/5-16x1-2x5-32-in', category: 'bearing', name: '5/16 x 1/2 x 5/32 in ball bearing (R1810)', type: 'radial-ball', bore_mm: 7.938, outer_mm: 12.7, width_mm: 3.969, designation: 'R1810' };
const screw = { id: 'spec/screw/unc-4-40x1-4in-button-hex', category: 'screw', name: '4-40 UNC x 1/4 in button head screw, hex socket', thread: '4-40', thread_standard: 'UNC', length_in: '1/4', head: 'button', drive: 'hex' };

test('a 64th of an inch within the three-decimal rounding of the data', () => {
  assert.equal(inchFraction(7.938), '5/16');
  assert.equal(inchFraction(7.9375), '5/16');
  assert.equal(inchFraction(3.969), '5/32');
  assert.equal(inchFraction(2.778), '7/64');
  assert.equal(inchFraction(12.7), '1/2');
  assert.equal(inchFraction(31.75), '1 1/4');
  assert.equal(inchFraction(25.4), '1');
  for (const mm of [3, 5, 7.93, 7.95, 3.96, 13, 0]) assert.equal(inchFraction(mm), undefined, String(mm));
});

test('inch sizes as written read back', () => {
  assert.equal(inchValue('1 1/2'), 1.5);
  assert.equal(inchValue('3/8'), 0.375);
  assert.equal(inchValue('8'), 8);
  assert.equal(inchValue('M3'), undefined);
});

test('a bearing is inch when all three sizes are or it has an R designation; part metric stays metric', () => {
  assert.deepEqual(bearingInch(r1810), ['5/16', '1/2', '5/32']);
  assert.deepEqual(bearingInch({ category: 'bearing', bore_mm: 4.762, outer_mm: 12.7, width_mm: 4.978, designation: 'R3' }), ['3/16', '1/2', '0.196']);
  assert.equal(bearingInch({ category: 'bearing', bore_mm: 6.35, outer_mm: 9.525, width_mm: 3 }), undefined);
  assert.equal(bearingInch({ category: 'bearing', bore_mm: 5, outer_mm: 10, width_mm: 4, designation: 'MR105' }), undefined);
  assert.equal(isInchSpec({ category: 'screw', thread: 'M3', length_mm: 10 }), false);
  assert.equal(isInchSpec(screw), true);
});

test('the mm line under the heading: two decimals', () => {
  assert.equal(metricLine(r1810), '7.94 x 12.70 x 3.97 mm');
  assert.equal(metricLine(screw), '2.84 mm thread, 6.35 mm long');
  assert.equal(metricLine({ category: 'bearing', bore_mm: 5, outer_mm: 10, width_mm: 4 }), undefined);
});

test('unified thread diameters', () => {
  assert.equal(threadInches('4-40'), 0.112);
  assert.equal(threadInches('10-32'), 0.19);
  assert.equal(threadInches('1/4-20'), 0.25);
  assert.equal(threadInches('M3'), undefined);
});

test('fact rows: an inch bearing in rounded mm, an inch length with its mm; metric unchanged', () => {
  const rows = specFacts(r1810);
  assert.deepEqual(rows.filter((f) => f.key.endsWith('_mm')).map((f) => f.text), ['7.94', '12.70', '3.97']);
  assert.equal(specFacts(screw).find((f) => f.key === 'length_in').text, '1/4 (6.35 mm)');
  assert.equal(specFacts(screw).find((f) => f.key === 'length_in').label, 'Length (in)');
  assert.equal(inchFieldText({ category: 'bearing', bore_mm: 5, outer_mm: 10, width_mm: 4 }, 'bore_mm', 5), undefined);
});

test('a screw length for the table, with its unit', () => {
  assert.deepEqual(screwLength(screw), { text: '1/4 in', mm: 6.35 });
  assert.deepEqual(screwLength({ length_mm: 10 }), { text: '10 mm', mm: 10 });
});
