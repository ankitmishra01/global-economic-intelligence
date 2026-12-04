const test = require('node:test');
const assert = require('node:assert');
const { oecdOutlookSentence } = require('../public/legacy/oecd-outlook.js');
const { buildOutlook, editionFromName, parseCsv } = require('../sync/oecd-outlook.js');
const { buildBrief, worldMedians } = require('../lib/briefs-build.cjs');

const csv = [
  'DATAFLOW,REF_AREA,MEASURE,FREQ,TIME_PERIOD,OBS_VALUE',
  'X,CAN,GDPV_ANNPCT,A,2026,0.912',
  'X,CAN,GDPV_ANNPCT,A,2027,1.46',
  'X,CAN,GDPV_ANNPCT,A,2028,1.94',
  'X,CAN,CPI_YTYPCT,A,2027,2.61',
  'X,CAN,UNR,A,2027,6.44',
  'X,DEU,GDPV_ANNPCT,A,2026,-0.2',
  'X,DEU,GDPV_ANNPCT,A,2027,',
  'X,IND,GDPV_ANNPCT,A,2026,7.5496',
  'X,IND,GDPV_ANNPCT,A,2027,6.85047671393087',
].join('\n');

test('OECD edition number maps to its publication month', () => {
  assert.deepStrictEqual(editionFromName('Economic Outlook No 120'), { number: 120, label: 'December 2026' });
  assert.deepStrictEqual(editionFromName('Economic Outlook No 121'), { number: 121, label: 'June 2027' });
  assert.deepStrictEqual(editionFromName('Economic Outlook No 119'), { number: 119, label: 'June 2026' });
});

test('OECD outlook sentence quotes only published figures and names the edition', () => {
  const outlook = buildOutlook(parseCsv(csv), { edition: editionFromName('Economic Outlook No 120'), retrieved: '2026-12-04' });
  assert.strictEqual(
    oecdOutlookSentence(outlook, 'CAN'),
    'The OECD Economic Outlook No 120 (December 2026) puts real GDP growth at +0.9% in 2026, +1.5% in 2027 and +1.9% in 2028. It sees consumer price inflation at 2.6% and unemployment at 6.4% in 2027.',
  );
  // Missing values are skipped, never shown as zero; negatives use a true minus sign.
  assert.strictEqual(oecdOutlookSentence(outlook, 'DEU'), 'The OECD Economic Outlook No 120 (December 2026) puts real GDP growth at \u22120.2% in 2026.');
  // 6.8505 must print as 6.9 (as the OECD does), and India is labelled by fiscal year.
  assert.strictEqual(oecdOutlookSentence(outlook, 'IND'), 'The OECD Economic Outlook No 120 (December 2026) puts real GDP growth at +7.5% in FY2026-27 and +6.9% in FY2027-28.');
  assert.strictEqual(oecdOutlookSentence(outlook, 'NGA'), '');
  assert.strictEqual(oecdOutlookSentence(null, 'CAN'), '');
  assert.match(oecdOutlookSentence(outlook, 'CAN', { html: true }), /<strong>\+0\.9%<\/strong> in 2026/);
});

test('country brief carries the OECD line only where the OECD covers the economy', () => {
  const outlook = buildOutlook(parseCsv(csv), { edition: editionFromName('Economic Outlook No 120'), retrieved: '2026-12-04' });
  const values = { CAN: { GDP_GROWTH: [1.9, 2025] }, NGA: { GDP_GROWTH: [3.1, 2025] } };
  const args = { values, shard: null, medians: worldMedians(values), generatedAt: '2026-12-04', latestActualYear: 2025, oecdOutlook: outlook };
  const can = buildBrief({ iso3: 'CAN', name: 'Canada', ...args });
  const nga = buildBrief({ iso3: 'NGA', name: 'Nigeria', ...args });
  assert.match(can.sections[4], /^The OECD projects growth of 1\.5% in 2027/);
  assert.match(can.sections[4], /The OECD Economic Outlook No 120 \(December 2026\) puts real GDP growth at \+0\.9% in 2026, \+1\.5% in 2027 and \+1\.9% in 2028/);
  assert.match(can.note, /OECD/);
  assert.match(nga.sections[4], /^No OECD projection is published for Nigeria/);
  assert.doesNotMatch(nga.sections[4], /Economic Outlook No/);
  assert.doesNotMatch(nga.note, /OECD/);
});
