const test = require('node:test');
const assert = require('node:assert');
const { buildCountryText } = require('../public/legacy/country-text.js');

const data = {
  GDP_GROWTH: { 2015: 1, 2016: 1, 2017: 3, 2018: 3, 2019: 2, 2020: -5, 2021: 6, 2022: 4, 2023: 2, 2024: 2, 2025: 2 },
  INFLATION: { 2020: 1, 2021: 3, 2022: 7, 2023: 4, 2024: 2.5, 2025: 2 },
  UNEMPLOYMENT: { 2024: 6.4, 2025: 6.9 },
  DEBT_GDP: { 2015: 92, 2020: 118, 2025: 114 },
  FISCAL_BAL: { 2024: -2.0, 2025: -1.7 },
  GDP: { 2020: 1.6e12, 2025: 2.3e12 },
  CURRENT_ACC: { 2025: -0.9 }, CAPITAL_FORM: { 2025: 23.2 },
};
const series = (k) => Object.entries(data[k] || {}).map(([y, v]) => ({ year: Number(y), value: v }));
const latest = (k) => { const s = series(k); return s.length ? s[s.length - 1] : null; };
const peers = { GDP_GROWTH: [2, 4, 6], INFLATION: [2, 3, 8], UNEMPLOYMENT: [6.9, 5, 9], DEBT_GDP: [114, 40, 60], GDP: [2.3e12, 1e12, 5e11], CURRENT_ACC: [-0.9, 2, -3] };
const ranking = (k) => (peers[k] || []).map((v, i) => ({ iso3: i === 0 ? 'AAA' : `P${i}`, value: v }));
const ctx = (over = {}) => ({ iso3: 'AAA', name: 'Alpha', peer: 'world', html: false, latest, series, ranking, projections: (k) => (k === 'DEBT_GDP' ? [{ year: 2026, value: 116 }, { year: 2031, value: 107 }] : []), outlook: null, model: null, curve: null, fragility: null, ...over });

test('country text: outturns in the past tense with year and comparison, and correct direction of change', () => {
  const t = buildCountryText(ctx());
  assert.match(t.sections[0], /^Alpha's economy grew by 2\.0% in 2025, below the world average/);
  assert.match(t.sections[0], /Growth averaged \+2\.0% a year in 2015 to 2019 and \+2\.5% in 2022 to 2025/);
  // (0.95 * 1.06 * 1.04 * 1.02 * 1.02 * 1.02) - 1 = 11.1%
  assert.match(t.sections[0], /real output in 2025 was 11\.1% above its 2019 level/);
  // Debt fell from 118 to 114: the text must say fallen, never risen.
  assert.match(t.sections[2], /the ratio has fallen by 4 percentage points since 2020/);
  assert.doesNotMatch(t.sections[2], /risen/);
  assert.match(t.sections[2], /IMF projections put the ratio at 107% by 2031/);
  // Debt arithmetic: nominal growth 4%, 114 * 0.04 / 1.04 = 4.4
  assert.match(t.sections[2], /a deficit of up to about 4\.4% of GDP would hold the debt ratio steady/);
  assert.match(t.sections[3], /national saving was about 22\.3% of GDP/);
  assert.match(t.headline, /^Alpha: growth of 2\.0% in 2025, below the world average of 4\.0%/);
});

test('country text: projections name the institution and edition, and the house model stays separate', () => {
  const outlook = { edition: 120, editionLabel: 'December 2026', areas: { AAA: { growth: { 2026: 0.9, 2027: 1.5, 2028: 1.9 }, inflation: { 2027: 2.6 } }, OECD: { growth: { 2027: 1.9 } }, W: { growth: { 2027: 3.3 } } } };
  const t = buildCountryText(ctx({ outlook, model: { modelForecast: 1.0, targetYear: 2026, latestActual: 2.0, baseYear: 2025 } }));
  assert.match(t.sections[4], /^The OECD projects growth of 1\.5% in 2027, slower than the 2\.0% recorded in 2025\./);
  assert.match(t.sections[4], /OECD Economic Outlook No 120 \(December 2026\) puts real GDP growth at \+0\.9% in 2026, \+1\.5% in 2027 and \+1\.9% in 2028, against 1\.9% for the OECD area and 3\.3% for the world in 2027/);
  assert.match(t.sections[4], /Our model projects real GDP growth of \+1\.0% in 2026, against \+2\.0% in 2025\. That is close to the OECD figure for the same year\./);
  assert.match(t.sections[4], /What to watch: whether growth reaches the 1\.5% the OECD projects for 2027/);
  const none = buildCountryText(ctx());
  assert.match(none.sections[4], /^No OECD projection is published for Alpha/);
  assert.strictEqual(none.usesOecd, false);
});

test('country text: a section with no data says so and nothing is invented', () => {
  const t = buildCountryText(ctx({ latest: () => null, series: () => [], ranking: () => [], projections: () => [] }));
  assert.deepStrictEqual(t.sections, Array(5).fill('No recent data is available for this section.'));
  assert.strictEqual(t.headline, 'Alpha');
});

test('country text: risks state a direction, are numbered and carry a mechanism; findings are returned as headings', () => {
  const risky = buildCountryText(ctx({ latest: (k) => (k === 'INFLATION' ? { value: 9, year: 2025 } : k === 'FISCAL_BAL' ? { value: -6, year: 2025 } : latest(k)) }));
  assert.match(risky.sections[4], /risks are tilted to the downside\. The first is inflation of 9\.0%, which cuts real incomes[^.]*\. The second is government debt of 114% of GDP, which leaves less room[^.]*\. The third is a fiscal deficit of 6\.0% of GDP, which adds to debt/);
  const calm = buildCountryText(ctx({ latest: (k) => (k === 'DEBT_GDP' ? { value: 50, year: 2025 } : latest(k)) }));
  assert.match(calm.sections[4], /risks are broadly balanced\. None crosses the thresholds/);
  // The page shows each finding as the heading and the rest as the body; together they equal the saved section.
  const t = buildCountryText(ctx());
  assert.strictEqual(t.leads.length, 5);
  t.leads.forEach((lead, i) => { assert.ok(lead && lead.endsWith('.')); assert.strictEqual(`${lead} ${t.bodies[i]}`.trim(), t.sections[i]); });
  const outlook = { edition: 120, editionLabel: 'December 2026', assumptions: 'exchange rates unchanged from their levels on 9 November 2026', areas: { AAA: { growth: { 2026: 0.9, 2027: 1.5, 2028: 1.9 } } } };
  assert.match(buildCountryText(ctx({ outlook })).sections[4], /These projections are the OECD's baseline, published in December 2026\. They assume exchange rates unchanged from their levels on 9 November 2026\./);
});
