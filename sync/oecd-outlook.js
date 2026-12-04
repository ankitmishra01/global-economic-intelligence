#!/usr/bin/env node
// Writes public/legacy/oecd-outlook.json and refreshes public/legacy/oecd-aggregate.json
// from the current OECD Economic Outlook dataflow (OECD.ECO.MAD, DSD_EO@DF_EO).
// One request for all areas, because the OECD gateway rate-limits (see sync/seed.js).
// The edition number is read from the dataflow name, so the text always names the
// edition the figures came from. Keyless.
'use strict';
const fs = require('fs');
const path = require('path');

const LEGACY = path.join(__dirname, '..', 'public', 'legacy');
const BASE = 'https://sdmx.oecd.org/public/rest';
const FLOW = 'OECD.ECO.MAD,DSD_EO@DF_EO,';
const MEASURES = { GDPV_ANNPCT: 'growth', CPI_YTYPCT: 'inflation', UNR: 'unemployment' };
const START = 2019;

// Minimal CSV line parser (handles quoted fields).
function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const out = []; let cur = ''; let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur); rows.push(out);
  }
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// "Economic Outlook No 120" -> { number: 120, label: 'December 2026' }.
// Two editions a year: even numbers in December, odd in June; No 120 = December 2026.
function editionFromName(name) {
  const m = /No\.?\s*(\d+)/i.exec(name || '');
  if (!m) return { number: null, label: null };
  const number = Number(m[1]);
  const year = 2026 + Math.floor((number - 119) / 2);
  return { number, label: `${number % 2 === 0 ? 'December' : 'June'} ${year}` };
}

function buildOutlook(rows, { edition, retrieved }) {
  const areas = {};
  for (const r of rows) {
    const field = MEASURES[r.MEASURE];
    const v = Number(r.OBS_VALUE);
    if (!field || r.OBS_VALUE === '' || !Number.isFinite(v)) continue;
    ((areas[r.REF_AREA] ||= {})[field] ||= {})[r.TIME_PERIOD] = Math.round(v * 1e4) / 1e4; // 4 dp, so one-decimal text rounds as the OECD prints it
  }
  return {
    source: `OECD Economic Outlook No ${edition.number}${edition.label ? ` (${edition.label})` : ''}`,
    edition: edition.number,
    editionLabel: edition.label,
    dataflow: 'OECD.ECO.MAD DSD_EO@DF_EO',
    url: 'https://www.oecd.org/en/publications/2026/12/oecd-economic-outlook-volume-2026-issue-2_a0662bef.html',
    retrieved,
    note: 'Annual %: real GDP growth (GDPV_ANNPCT), headline consumer price inflation (CPI_YTYPCT), unemployment rate (UNR). Years after the last published outturn are OECD projections. India is on a fiscal-year basis (2026 = FY2026-27). W = world, EA17 = euro area.',
    fiscalYearAreas: ['IND'],
    areas,
  };
}

async function main() {
  const meta = await fetch(`${BASE}/dataflow/OECD.ECO.MAD/DSD_EO@DF_EO?references=none`, { signal: AbortSignal.timeout(60000) });
  if (!meta.ok) throw new Error(`OECD dataflow ${meta.status}`);
  const name = /<common:Name xml:lang="en">([^<]*)/.exec(await meta.text())?.[1];
  const edition = editionFromName(name);
  if (!edition.number) throw new Error(`OECD dataflow name not recognised: ${name}`);

  // The gateway intermittently answers 5xx; retry a few times before giving up.
  const url = `${BASE}/data/${FLOW}/.${Object.keys(MEASURES).join('+')}.A?startPeriod=${START}&endPeriod=${new Date().getFullYear() + 3}`;
  let r;
  for (let attempt = 1; attempt <= 4; attempt++) {
    r = await fetch(url, { headers: { Accept: 'application/vnd.sdmx.data+csv; charset=utf-8' }, signal: AbortSignal.timeout(120000) });
    if (r.ok || r.status === 429) break;
    await new Promise((res) => setTimeout(res, attempt * 5000));
  }
  if (!r.ok) throw new Error(`OECD Economic Outlook ${r.status}`);
  const retrieved = new Date().toISOString().slice(0, 10);
  const outlook = buildOutlook(parseCsv(await r.text()), { edition, retrieved });
  const n = Object.keys(outlook.areas).length;
  if (n < 30 || !outlook.areas.OECD?.growth) throw new Error(`OECD Economic Outlook: only ${n} areas parsed`);
  // Stated assumptions are entered by hand per edition (from the report); keep them while the edition is unchanged.
  try {
    const prev = JSON.parse(fs.readFileSync(path.join(LEGACY, 'oecd-outlook.json'), 'utf8'));
    if (prev.edition === outlook.edition && prev.assumptions) outlook.assumptions = prev.assumptions;
  } catch (_) { /* first run */ }
  fs.writeFileSync(path.join(LEGACY, 'oecd-outlook.json'), JSON.stringify(outlook) + '\n');

  const aggPath = path.join(LEGACY, 'oecd-aggregate.json');
  const agg = JSON.parse(fs.readFileSync(aggPath, 'utf8'));
  agg.source = `${outlook.source}, series OECD.ECO.MAD DSD_EO GDPV_ANNPCT, area OECD`;
  agg.retrieved = retrieved;
  agg.note = 'Years after the last published outturn are OECD projections.';
  agg.series = outlook.areas.OECD.growth;
  fs.writeFileSync(aggPath, JSON.stringify(agg, null, 2) + '\n');
  console.log(`Wrote ${outlook.source}: ${n} areas`);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { buildOutlook, editionFromName, parseCsv };
