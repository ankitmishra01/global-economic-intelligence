'use strict';
// Deterministic country briefs built from data/latest.json + data/country/{ISO3}.json.
// Five sections (growth, prices and labour, public finances, external, outlook), every
// figure carries its year, and nothing is stated without a value behind it. Used as the
// fallback when the live in-browser brief cannot run (and as a stable artifact).

const fmt = {
  pct: (v, d = 1) => `${v >= 0 ? '' : '−'}${Math.abs(v).toFixed(d)}%`,
  spct: (v, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}%`,
  usd: (v) => (v >= 1e12 ? `$${(v / 1e12).toFixed(2)} trillion` : v >= 1e9 ? `$${(v / 1e9).toFixed(v >= 1e11 ? 0 : 1)} billion` : `$${(v / 1e6).toFixed(0)} million`),
  money: (v) => (v >= 10000 ? `$${Math.round(v / 1000)}K` : `$${Math.round(v).toLocaleString('en-US')}`),
};

function median(arr) {
  const s = arr.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function worldMedians(values) {
  const out = {};
  const keys = new Set();
  for (const v of Object.values(values)) for (const k of Object.keys(v)) keys.add(k);
  for (const k of keys) out[k] = median(Object.values(values).map((v) => v[k]?.[0]));
  return out;
}

function rankOf(values, key, iso3, { desc = true } = {}) {
  const list = Object.entries(values).filter(([, v]) => Number.isFinite(v[key]?.[0]))
    .sort((a, b) => (desc ? b[1][key][0] - a[1][key][0] : a[1][key][0] - b[1][key][0]));
  const i = list.findIndex(([k]) => k === iso3);
  return i < 0 ? null : { rank: i + 1, of: list.length };
}

function trend(series, key, n = 4) {
  const s = series?.[key];
  if (!s) return null;
  const ys = Object.keys(s).map(Number).sort((a, b) => a - b).slice(-n);
  if (ys.length < 2) return null;
  const first = s[ys[0]], last = s[ys[ys.length - 1]];
  return { from: first, to: last, fromYear: ys[0], toYear: ys[ys.length - 1], delta: last - first };
}

function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

// Values older than this many years before the latest actual year are left out of the prose.
const MAX_AGE_YEARS = 6;

const { buildCountryText } = require('../public/legacy/country-text.js');

// Aggregates are left out of rankings and averages.
const AGGREGATES = new Set(['EUU', 'WLD']);

// The text itself comes from public/legacy/country-text.js, the same generator the live
// country page uses, so the saved briefs and the page read the same way.
function buildBrief({ iso3, name, values, shard, medians, generatedAt, latestActualYear, oecdOutlook = null }) {
  const v = values[iso3] || {};
  const lastYear = Number.isFinite(latestActualYear) ? latestActualYear : Infinity;
  const minYear = Number.isFinite(latestActualYear) ? latestActualYear - MAX_AGE_YEARS : -Infinity;
  const toSeries = (obj) => Object.entries(obj || {}).map(([y, val]) => ({ year: Number(y), value: val }))
    .filter((d) => Number.isFinite(d.value)).sort((x, y) => x.year - y.year);
  const text = buildCountryText({
    iso3, name, peer: 'world', html: false,
    latest: (k) => (v[k] && Number.isFinite(v[k][0]) && v[k][1] >= minYear ? { value: v[k][0], year: v[k][1] } : null),
    series: (k) => toSeries(shard?.series?.[k]).filter((d) => d.year <= lastYear),
    projections: (k) => toSeries(shard?.projections?.[k]),
    ranking: (k) => Object.entries(values).filter(([code, x]) => !AGGREGATES.has(code) && x[k] && Number.isFinite(x[k][0]) && x[k][1] >= minYear)
      .map(([code, x]) => ({ iso3: code, value: x[k][0] })),
    outlook: oecdOutlook, model: null, curve: null, fragility: null,
  });
  return {
    iso3, name, headline: text.headline,
    sections: text.sections,
    asOf: text.asOf,
    generatedAt,
    source: 'deterministic',
    note: text.usesOecd
      ? 'Built from official World Bank, IMF and OECD data; IMF and OECD projections are labelled as projections.'
      : 'Built from official World Bank and IMF data; IMF projections are labelled as projections.',
  };
}

module.exports = { buildBrief, worldMedians, median, rankOf, fmt, MAX_AGE_YEARS };
