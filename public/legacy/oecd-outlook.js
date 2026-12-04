// One sentence on the OECD Economic Outlook projections for an economy.
// Shared by the in-browser country brief and lib/briefs-build.cjs (sync/briefs.js),
// so both read the same figures from oecd-outlook.json (written by sync/oecd-outlook.js).
(function (root) {
  'use strict';
  const sp = (v) => `${v >= 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(1)}%`;
  const p = (v) => `${v >= 0 ? '' : '\u2212'}${Math.abs(v).toFixed(1)}%`;
  const list = (parts) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]);

  // outlook: parsed oecd-outlook.json. area: OECD area code (ISO3, or EA17 for the euro area).
  // Returns '' when the OECD does not publish projections for the economy.
  function oecdOutlookSentence(outlook, area, { html = false, subject = '' } = {}) {
    const a = outlook && outlook.areas && outlook.areas[area];
    const base = Number(/(\d{4})/.exec((outlook && outlook.editionLabel) || '')?.[1]);
    if (!a || !a.growth || !Number.isFinite(base)) return '';
    const b = (s) => (html ? `<strong>${s}</strong>` : s);
    const years = [base, base + 1, base + 2].filter((y) => Number.isFinite(a.growth[y]));
    if (!years.length) return '';
    const edition = `OECD Economic Outlook No ${outlook.edition} (${outlook.editionLabel})`;
    // The OECD reports some economies (India) by fiscal year: 2026 means FY2026-27.
    const fy = Array.isArray(outlook.fiscalYearAreas) && outlook.fiscalYearAreas.includes(area);
    const yr = (y) => (fy ? `FY${y}-${String(y + 1).slice(2)}` : String(y));
    let s = `The ${edition} puts ${subject ? `${subject} ` : ''}real GDP growth at ${list(years.map((y) => `${b(sp(a.growth[y]))} in ${yr(y)}`))}.`;
    const next = base + 1;
    const extra = [];
    if (a.inflation && Number.isFinite(a.inflation[next])) extra.push(`consumer price inflation at ${b(p(a.inflation[next]))}`);
    if (a.unemployment && Number.isFinite(a.unemployment[next])) extra.push(`unemployment at ${b(p(a.unemployment[next]))}`);
    if (extra.length) s += ` It sees ${extra.join(' and ')} in ${yr(next)}.`;
    return s;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { oecdOutlookSentence };
  else root.oecdOutlookSentence = oecdOutlookSentence;
})(typeof window !== 'undefined' ? window : globalThis);
