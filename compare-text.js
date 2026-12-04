// Written comparison for the Compare page: a few plain sentences built only from the
// values on the charts (latest read per economy, five-year change, peer average) plus
// the OECD Economic Outlook projections where the OECD publishes them. Deterministic,
// so the text always matches the data. Shared by the browser and the tests.
(function (root) {
  'use strict';
  const OECD_FIELD = { GDP_GROWTH: 'growth', INFLATION: 'inflation', UNEMPLOYMENT: 'unemployment' };
  const list = (parts) => (parts.length <= 1 ? (parts[0] || '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
  const signed = (v, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];

  // input: {
  //   label, format ('percent' | other), fmt(value) -> string, peer: { word, average },
  //   rows: [{ iso3, name, value, year, series: [{ year, value }] }]   (rows without a value are dropped)
  //   indicator, outlook (parsed oecd-outlook.json or null)
  // }
  // Returns an array of sentences (plain text).
  function buildCompareText({ label, format, fmt, peer, rows, indicator, outlook }) {
    const have = (rows || []).filter((r) => Number.isFinite(r.value));
    const out = [];
    if (!have.length) return out;
    const isPct = format === 'percent';
    const val = (r) => `${fmt(r.value)} (${r.year})`;

    if (have.length === 1) {
      out.push(`${have[0].name}'s latest ${label} reading is ${val(have[0])}.`);
    } else {
      const sorted = [...have].sort((a, b) => b.value - a.value);
      const top = sorted[0], bottom = sorted[sorted.length - 1];
      let s = `Among the ${NUM[have.length] || have.length} selected economies, ${top.name} has the highest ${label} at ${val(top)} and ${bottom.name} the lowest at ${val(bottom)}`;
      if (isPct) s += `, a gap of ${(top.value - bottom.value).toFixed(1)} percentage points`;
      else if (bottom.value > 0 && top.value / bottom.value >= 1.5) s += `, about ${(top.value / bottom.value).toFixed(top.value / bottom.value >= 10 ? 0 : 1)} times as much`;
      out.push(`${s}.`);
      if (sorted.length > 2) out.push(`In between: ${list(sorted.slice(1, -1).map((r) => `${r.name} at ${val(r)}`))}.`);
    }

    if (peer && Number.isFinite(peer.average)) {
      const above = have.filter((r) => r.value > peer.average).map((r) => r.name);
      const where = !above.length ? 'None of them is above' : above.length === have.length ? (have.length === 1 ? 'It is above' : 'All of them are above')
        : `${list(above)} ${above.length === 1 ? 'is' : 'are'} above`;
      out.push(`${where} the ${peer.word} average of ${fmt(peer.average)}.`);
    }

    // Change over five years, where both ends exist in the same economy's series.
    const moves = have.map((r) => {
      const past = (r.series || []).find((d) => d.year === r.year - 5 && Number.isFinite(d.value));
      return past ? { name: r.name, delta: r.value - past.value, pct: past.value ? (r.value / past.value - 1) * 100 : null, from: past.year, to: r.year } : null;
    }).filter(Boolean);
    if (moves.length) {
      const how = (m) => (isPct ? `${signed(m.delta)} points` : m.pct != null ? `${signed(m.pct, 0)}%` : null);
      const parts = moves.filter((m) => how(m)).map((m) => `${m.name} ${how(m)} (${m.from} to ${m.to})`);
      if (parts.length) out.push(`Change over five years: ${list(parts)}.`);
    }

    const years = [...new Set(have.map((r) => r.year))].sort();
    if (years.length > 1) out.push(`The latest year differs by economy (${years[0]} to ${years[years.length - 1]}), so the levels are not strictly like for like.`);

    // OECD Economic Outlook projections for the year after the edition year.
    const field = OECD_FIELD[indicator];
    const base = Number(/(\d{4})/.exec((outlook && outlook.editionLabel) || '')?.[1]);
    if (field && outlook && outlook.areas && Number.isFinite(base)) {
      const next = base + 1;
      const fy = (iso3) => Array.isArray(outlook.fiscalYearAreas) && outlook.fiscalYearAreas.includes(iso3);
      const proj = have.map((r) => {
        const v = outlook.areas[r.iso3] && outlook.areas[r.iso3][field] && outlook.areas[r.iso3][field][next];
        if (!Number.isFinite(v)) return null;
        const shown = field === 'growth' ? `${signed(v)}%` : `${v.toFixed(1)}%`;
        return `${r.name} ${shown}${fy(r.iso3) ? ` (FY${next}-${String(next + 1).slice(2)})` : ''}`;
      }).filter(Boolean);
      if (proj.length) {
        const what = field === 'growth' ? 'real GDP growth' : field === 'inflation' ? 'consumer price inflation' : 'unemployment';
        out.push(`OECD Economic Outlook No ${outlook.edition} (${outlook.editionLabel}) projections for ${what} in ${next}: ${list(proj)}.`);
      }
    }
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { buildCompareText };
  else root.buildCompareText = buildCompareText;
})(typeof window !== 'undefined' ? window : globalThis);
