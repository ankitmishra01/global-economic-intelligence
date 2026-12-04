const test = require('node:test');
const assert = require('node:assert');
const { buildCompareText } = require('../public/legacy/compare-text.js');

const pct = (v) => `${v.toFixed(1)}%`;
const outlook = {
  edition: 120, editionLabel: 'December 2026', fiscalYearAreas: ['IND'],
  areas: { USA: { growth: { 2027: 2.43 } }, IND: { growth: { 2027: 6.8505 } }, DEU: { growth: { 2027: 1.03 } } },
};
const rows = [
  { iso3: 'USA', name: 'United States', value: 2.3, year: 2025, series: [{ year: 2020, value: -2.1 }, { year: 2025, value: 2.3 }] },
  { iso3: 'IND', name: 'India', value: 7.8, year: 2025, series: [{ year: 2020, value: -5.8 }] },
  { iso3: 'DEU', name: 'Germany', value: 0.3, year: 2025, series: [] },
  { iso3: 'NGA', name: 'Nigeria', value: null, year: null, series: [] },
];

test('compare text ranks, compares with the peer average and quotes OECD projections', () => {
  const s = buildCompareText({ label: 'GDP Growth', format: 'percent', fmt: pct, peer: { word: 'G20', average: 2.9 }, rows, indicator: 'GDP_GROWTH', outlook });
  assert.strictEqual(s[0], 'Among the three selected economies, India has the highest GDP Growth at 7.8% (2025) and Germany the lowest at 0.3% (2025), a gap of 7.5 percentage points.');
  assert.strictEqual(s[1], 'In between: United States at 2.3% (2025).');
  assert.strictEqual(s[2], 'India is above the G20 average of 2.9%.');
  assert.strictEqual(s[3], 'Change over five years: United States +4.4 points (2020 to 2025) and India +13.6 points (2020 to 2025).');
  assert.strictEqual(s[4], 'OECD Economic Outlook No 120 (December 2026) projections for real GDP growth in 2027: United States +2.4%, India +6.9% (FY2027-28) and Germany +1.0%.');
  assert.strictEqual(s.length, 5);
});

test('compare text handles levels, mixed years and no OECD coverage', () => {
  const s = buildCompareText({
    label: 'GDP', format: 'trillions', fmt: (v) => `$${(v / 1e12).toFixed(1)}T`, peer: { word: 'world', average: null },
    rows: [
      { iso3: 'USA', name: 'United States', value: 30e12, year: 2025, series: [{ year: 2020, value: 20e12 }] },
      { iso3: 'NGA', name: 'Nigeria', value: 0.3e12, year: 2024, series: [] },
    ], indicator: 'GDP', outlook,
  });
  assert.strictEqual(s[0], 'Among the two selected economies, United States has the highest GDP at $30.0T (2025) and Nigeria the lowest at $0.3T (2024), about 100 times as much.');
  assert.strictEqual(s[1], 'Change over five years: United States +50% (2020 to 2025).');
  assert.match(s[2], /latest year differs by economy \(2024 to 2025\)/);
  assert.strictEqual(s.length, 3);
  assert.deepStrictEqual(buildCompareText({ label: 'GDP', format: 'trillions', fmt: String, peer: null, rows: [], indicator: 'GDP', outlook: null }), []);
});
