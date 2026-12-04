// The Years column of a brand's platforms (lib/yearSpan.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yearSpan, releasedYear } from '../src/lib/yearSpan.ts';

test('released, year and announced all count, and a release date beats the model year', () => {
  assert.equal(yearSpan([{ announced: '2016-02-12' }, { year: 2019 }, { released: '2026-10-12', model_year: 2027 }]), '2016-2026');
  assert.equal(yearSpan([{ released: '2012-02-06' }]), '2012');
});

test('a seen_by bound is worded as one and never extends the end', () => {
  assert.equal(yearSpan([{ seen_by: '2016-05' }, { seen_by: '2020' }]), 'by 2016');
  assert.equal(yearSpan([{ released: '2018' }, { released: '2019' }, { seen_by: '2016' }, { seen_by: '2022' }]), 'by 2016-2019');
  assert.equal(yearSpan([{ released: '2019' }, { seen_by: '2024' }]), '2019');
});

test('a model year counts only when no release has a date', () => {
  assert.equal(yearSpan([{ model_year: 2014 }]), '2014 model');
  assert.equal(yearSpan([{ model_year: 2014 }, { released: '2015' }]), '2015');
  assert.equal(yearSpan([{}]), '');
  assert.equal(yearSpan([]), '');
});

test('releasedYear reads the release date, not a bound', () => {
  assert.equal(releasedYear({ released: '2016-09-14', model_year: 2017 }), 2016);
  assert.equal(releasedYear({ seen_by: '2016' }), undefined);
});
