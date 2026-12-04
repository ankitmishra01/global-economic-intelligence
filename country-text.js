// Country analysis text: five sections (growth, prices and labor, public finances, external,
// outlook and risks), written to the house style in github.com/ankitmishra01/economic-writing-style:
//   - each section opens with one sentence that states its finding;
//   - every figure carries its year and a comparison (peer average, the economy's own past, or a
//     benchmark);
//   - outturns are in the past tense, projections are labeled with the institution and edition,
//     and the house model is kept in its own sentence;
//   - recommendations use "should" and are tied to a stated threshold.
// Deterministic: built only from the values handed in, so the text always matches the data.
// Shared by the in-browser brief (components/country.js) and lib/briefs-build.cjs.
(function (root) {
  'use strict';

  const fin = Number.isFinite;
  const pct = (v, d = 1) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}%`;
  const spct = (v, d = 1) => (Number(Math.abs(v).toFixed(d)) === 0 ? `${(0).toFixed(d)}%` : `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(d)}%`);
  const pts = (v, d = 1) => `${Math.abs(v).toFixed(d)} percentage point${Math.abs(v).toFixed(d) === '1.0' ? '' : 's'}`;
  const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const list = (parts) => (parts.length <= 1 ? (parts[0] || '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
  const usd = (v) => (v >= 1e12 ? `$${(v / 1e12).toFixed(2)} trillion` : v >= 1e9 ? `$${(v / 1e9).toFixed(v >= 1e11 ? 0 : 1)} billion` : `$${(v / 1e6).toFixed(0)} million`);
  const money = (v) => (v >= 10000 ? `$${Math.round(v / 1000)}K` : `$${Math.round(v).toLocaleString('en-US')}`);
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
  const median = (a) => { const s = a.filter(fin).sort((x, y) => x - y); if (!s.length) return null; const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // Counts below 10 are spelled out; data values stay as numerals (economic-writing-style, MECHANICS.md).
  const count = (n) => (Number.isInteger(n) && n >= 0 && n < 10 ? ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] : String(n));

  // ctx: {
  //   iso3, name, peer ('world' | 'G20' ...),
  //   latest(key) -> { value, year, period? } | null     (annual unless period is set)
  //   series(key) -> [{ year, value }] ascending, outturns only
  //   projections(key) -> [{ year, value }] ascending, IMF projections (may be empty)
  //   ranking(key) -> [{ iso3, value }] for the peer group, aggregates excluded
  //   outlook -> parsed oecd-outlook.json | null
  //   model -> { modelForecast, targetYear, latestActual, baseYear } | null
  //   curve -> { covered, spread, label } | null,  fragility -> { score, label, signals } | null
  //   html -> wrap key figures in <strong>
  // }
  function buildCountryText(ctx) {
    const { iso3, name } = ctx;
    const peer = ctx.peer || 'world';
    const b = (s) => (ctx.html ? `<strong>${s}</strong>` : s);
    const L = (k) => { const l = ctx.latest(k); return l && fin(l.value) ? l : null; };
    const S = (k) => (ctx.series(k) || []).filter((d) => fin(d.value));
    const when = (l) => (l.period && String(l.period).length > 4 ? `${String(l.period).slice(4)} ${String(l.period).slice(0, 4)}` : String(l.year));
    const rank = (k) => { const r = (ctx.ranking(k) || []).filter((c) => fin(c.value)).sort((x, y) => y.value - x.value); const i = r.findIndex((c) => c.iso3 === iso3); return i < 0 ? null : { rank: i + 1, of: r.length }; };
    const avg = (k) => mean((ctx.ranking(k) || []).map((c) => c.value).filter(fin));
    const med = (k) => median((ctx.ranking(k) || []).map((c) => c.value));
    const at = (k, year) => { const d = S(k).find((x) => x.year === year); return d ? d.value : null; };
    // Mean of the n years ending at the latest outturn, and the value n years before it.
    const ownAvg = (k, n) => { const l = L(k); if (!l) return null; const s = S(k).filter((d) => d.year > l.year - n && d.year <= l.year); return s.length >= Math.min(n, 3) ? { value: mean(s.map((d) => d.value)), n: s.length } : null; };
    const ago = (k, n) => { const l = L(k); if (!l) return null; const v = at(k, l.year - n); return fin(v) ? { value: v, year: l.year - n, delta: l.value - v } : null; };
    const vs = (v, ref, tol, label) => (Math.abs(v - ref) < tol ? `in line with ${label}` : v > ref ? `above ${label}` : `below ${label}`);

    const gdp = L('GDP'), gr = L('GDP_GROWTH'), capPPP = L('GDP_CAPITA_PPP'), capN = L('GDP_CAPITA'), capfrm = L('CAPITAL_FORM'),
      mfg = L('MANUFACTURING'), pop = L('POPULATION'), inf = L('INFLATION'), une = L('UNEMPLOYMENT'), youth = L('YOUTH_UNEMP'),
      flf = L('FEMALE_LFP'), debt = L('DEBT_GDP'), fbal = L('FISCAL_BAL'), tax = L('TAX_REVENUE'), health = L('HEALTH_EXP'),
      educ = L('EDUC_EXP'), trade = L('TRADE_GDP'), exp = L('EXPORTS_GDP'), ca = L('CURRENT_ACC'), fdi = L('FDI_INFLOWS'),
      gini = L('GINI'), rd = L('RD_EXP'), life = L('LIFE_EXPECT');

    const eo = ctx.outlook && ctx.outlook.areas && ctx.outlook.areas[iso3];
    const eoBase = Number(/(\d{4})/.exec((ctx.outlook && ctx.outlook.editionLabel) || '')?.[1]);
    const eoName = ctx.outlook ? `OECD Economic Outlook No ${ctx.outlook.edition} (${ctx.outlook.editionLabel})` : '';
    const eoFY = !!(ctx.outlook && Array.isArray(ctx.outlook.fiscalYearAreas) && ctx.outlook.fiscalYearAreas.includes(iso3));
    const eoYr = (y) => (eoFY ? `FY${y}-${String(y + 1).slice(2)}` : String(y));
    const eoVal = (field, y) => (eo && eo[field] && fin(eo[field][y]) ? eo[field][y] : null);
    const eoRef = (field, y) => { const a = ctx.outlook && ctx.outlook.areas && ctx.outlook.areas.OECD; return a && a[field] && fin(a[field][y]) ? a[field][y] : null; };

    const grAvg = avg('GDP_GROWTH');
    const recs = []; // recommendations collected across sections, used in the close
    // Each section's finding. The page shows it as the section heading; the saved briefs keep it as the first sentence.
    const leads = [null, null, null, null, null];
    const setLead = (i, arr, text) => { leads[i] = text; arr.push(b(text)); };

    // ── 0. Growth ───────────────────────────────────────────────────────────────
    const s0 = [];
    if (gr) {
      const own10 = ownAvg('GDP_GROWTH', 10);
      const relPeer = grAvg != null ? vs(gr.value, grAvg, 0.4, `the ${peer} average`) : null;
      const relOwn = own10 ? vs(gr.value, own10.value, 0.4, 'its own 10-year average') : null;
      let lead = `${name}'s economy ${gr.value < 0 ? 'contracted' : 'grew'} by ${pct(Math.abs(gr.value))} in ${when(gr)}`;
      if (relPeer && relOwn) lead += `, ${relPeer} and ${relOwn}`;
      else if (relPeer) lead += `, ${relPeer}`;
      setLead(0, s0, (`${lead}.`));
    }
    if (gdp) {
      const r = rank('GDP');
      const total = (ctx.ranking('GDP') || []).map((c) => c.value).filter(fin).reduce((s, v) => s + v, 0);
      let s = `Output was ${b(usd(gdp.value))} in ${gdp.year}`;
      if (r) s += `, the ${r.rank === 1 ? 'largest' : `${ordinal(r.rank)}-largest`} of the ${count(r.of)} economies in the ${peer} comparison`;
      if (total > 0 && gdp.value / total >= 0.005) s += ` and ${pct(gdp.value / total * 100)} of their combined output`;
      s0.push(`${s}.`);
    }
    if (gr) {
      const r = rank('GDP_GROWTH');
      if (grAvg != null) s0.push(`Growth of ${b(spct(gr.value))} compares with a ${peer} average of ${b(spct(grAvg))}${r ? `, which places ${name} ${ordinal(r.rank)} of ${r.of} for growth` : ''}.`);
      const own5 = ownAvg('GDP_GROWTH', 5), own10 = ownAvg('GDP_GROWTH', 10);
      // Before and after the pandemic, leaving out the 2020 fall and the 2021 rebound.
      const pre = S('GDP_GROWTH').filter((d) => d.year >= 2015 && d.year <= 2019), post = S('GDP_GROWTH').filter((d) => d.year >= 2022 && d.year <= gr.year);
      if (pre.length === 5 && post.length >= 2 && !gr.period) {
        const a = mean(pre.map((d) => d.value)), c = mean(post.map((d) => d.value));
        s0.push(`Growth averaged ${b(spct(a))} a year in 2015 to 2019 and ${b(spct(c))} in 2022 to ${gr.year}, leaving out the 2020 fall and the 2021 rebound. The economy has therefore grown ${Math.abs(c - a) < 0.3 ? 'at about its pre-pandemic pace' : c > a ? `${pts(c - a)} a year faster than before the pandemic` : `${pts(c - a)} a year slower than before the pandemic`}.`);
      } else if (own5 && own10) {
        const d = own5.value - own10.value;
        s0.push(`Over the past five years growth has averaged ${b(spct(own5.value))} a year, against ${spct(own10.value)} over the past 10, so the recent pace is ${Math.abs(d) < 0.3 ? 'close to' : d > 0 ? 'faster than' : 'slower than'} the longer trend.`);
      }
      const prev = at('GDP_GROWTH', gr.year - 1);
      if (fin(prev) && !gr.period && Math.abs(gr.value - prev) >= 0.3) s0.push(`The ${gr.year} rate was ${pts(gr.value - prev)} ${gr.value > prev ? 'higher' : 'lower'} than the ${spct(prev)} recorded in ${gr.year - 1}.`);
      // Level of output against 2019, compounded from the annual growth rates.
      const span = S('GDP_GROWTH').filter((d) => d.year >= 2020 && d.year <= gr.year);
      if (!gr.period && gr.year >= 2021 && span.length === gr.year - 2019) {
        const lvl = (span.reduce((acc, d) => acc * (1 + d.value / 100), 1) - 1) * 100;
        s0.push(`Compounding the annual rates, real output in ${gr.year} was ${b(pct(Math.abs(lvl)))} ${lvl >= 0 ? 'above' : 'below'} its 2019 level, an average of ${spct((Math.pow(1 + lvl / 100, 1 / span.length) - 1) * 100)} a year across the pandemic and recovery.`);
      }
      const last10 = S('GDP_GROWTH').filter((d) => d.year > gr.year - 10 && d.year <= gr.year);
      if (last10.length >= 6) {
        const lo = last10.reduce((m, d) => (d.value < m.value ? d : m)), hi = last10.reduce((m, d) => (d.value > m.value ? d : m));
        if (hi.value - lo.value >= 3) s0.push(`The range over the past decade runs from ${spct(lo.value)} in ${lo.year} to ${spct(hi.value)} in ${hi.year}.`);
      }
      const popAgo = ago('POPULATION', 1);
      if (pop && popAgo && pop.year === gr.year && !gr.period && popAgo.value > 0) {
        const pg = (pop.value / popAgo.value - 1) * 100;
        const perHead = gr.value - pg;
        if (Math.abs(pg) >= 0.3) s0.push(`The population ${pg >= 0 ? 'grew' : 'fell'} by ${pct(Math.abs(pg))} in ${pop.year}, so output per person ${perHead >= 0 ? 'rose' : 'fell'} by about ${b(pct(Math.abs(perHead)))}.`);
      }
    }
    const capUse = capPPP || capN;
    if (capUse) {
      const m = med(capPPP ? 'GDP_CAPITA_PPP' : 'GDP_CAPITA');
      let s = `Income per person was ${b(money(capUse.value))}${capPPP ? ' at purchasing-power parity' : ''} in ${capUse.year}`;
      if (m) {
        const ratio = capUse.value / m;
        s += ratio >= 1.15 ? `, ${ratio >= 2 ? `${ratio.toFixed(1)} times` : `${pct((ratio - 1) * 100, 0)} above`} the ${peer} median of ${money(m)}`
          : ratio <= 0.85 ? `, ${pct((1 - ratio) * 100, 0)} below the ${peer} median of ${money(m)}` : `, close to the ${peer} median of ${money(m)}`;
      }
      const cr = rank(capPPP ? 'GDP_CAPITA_PPP' : 'GDP_CAPITA');
      if (cr) s += `, ${ordinal(cr.rank)} of ${cr.of}`;
      s0.push(`${s}.`);
      if (capPPP && capN && capN.year === capPPP.year) s0.push(`At market exchange rates the figure was ${money(capN.value)}; the purchasing-power measure adjusts for what money buys at home, so it is the better guide to living standards.`);
    }
    if (gdp && !gdp.period) {
      const back = ago('GDP', 5);
      if (back && back.value > 0) s0.push(`In current US dollars the economy was ${pct(Math.abs(gdp.value / back.value - 1) * 100, 0)} ${gdp.value >= back.value ? 'larger' : 'smaller'} in ${gdp.year} than in ${back.year}, a figure that reflects inflation and the exchange rate as well as real growth.`);
    }
    if (capfrm) {
      const a = avg('CAPITAL_FORM'), back = ago('CAPITAL_FORM', 5);
      let s = `Investment (gross capital formation) was ${b(pct(capfrm.value))} of GDP in ${capfrm.year}`;
      if (a != null) s += `, ${vs(capfrm.value, a, 1, `the ${peer} average of ${pct(a)}`)}`;
      if (back && Math.abs(back.delta) >= 1) s += `, and ${pts(back.delta)} ${back.delta > 0 ? 'higher' : 'lower'} than in ${back.year}`;
      s0.push(`${s}.`);
      const inv5 = ownAvg('CAPITAL_FORM', 5), g5 = ownAvg('GDP_GROWTH', 5);
      if (inv5 && g5 && g5.value >= 1) s0.push(`Over five years the economy has invested about ${(inv5.value / g5.value).toFixed(1)} points of GDP for each point of growth (${pct(inv5.value)} of GDP invested, ${pct(g5.value)} average growth); a lower figure means investment is turning into growth more efficiently.`);
      if (a != null && capfrm.value < a - 3) recs.push({ w: 2, text: `raise investment, which at ${pct(capfrm.value)} of GDP is ${pts(a - capfrm.value)} below the ${peer} average` });
    }
    if (mfg) {
      const back = ago('MANUFACTURING', 10);
      let s = `Manufacturing made up ${b(pct(mfg.value))} of GDP in ${mfg.year}`;
      if (back && Math.abs(back.delta) >= 1) s += `, ${back.delta > 0 ? 'up' : 'down'} from ${pct(back.value)} in ${back.year}`;
      s0.push(`${s}.`);
    }

    // ── 1. Prices and labor ────────────────────────────────────────────────────
    const s1 = [];
    if (inf || une) {
      const bits = [];
      if (inf) bits.push(`inflation was ${pct(inf.value)} in ${when(inf)}`);
      if (une) { const a = avg('UNEMPLOYMENT'); bits.push(`unemployment was ${pct(une.value)}${une.year !== (inf && inf.year) ? ` in ${when(une)}` : ''}${a != null ? `, ${vs(une.value, a, 0.5, `the ${peer} average`)}` : ''}`); }
      setLead(1, s1, (`${cap(bits.join(' and '))}.`));
      if (inf && inf.value > 4) s1.push(`That rate of inflation is above the 2% to 4% range that most inflation-targeting central banks aim for.`);
      else if (inf && inf.value < 1) s1.push(`That rate of inflation is below the 2% that many central banks target.`);
    }
    if (inf) {
      const m = med('INFLATION'), own5 = ownAvg('INFLATION', 5);
      let s = `Consumer prices rose by ${b(pct(inf.value))} in ${when(inf)}`;
      if (m != null) s += `, ${vs(inf.value, m, 0.5, `the ${peer} median of ${pct(m)}`)}`;
      if (own5) s += `, against an average of ${pct(own5.value)} over the past five years`;
      s1.push(`${s}.`);
      const last8 = S('INFLATION').filter((d) => d.year > inf.year - 8 && d.year <= inf.year);
      if (last8.length >= 4) {
        const pk = last8.reduce((mx, d) => (d.value > mx.value ? d : mx));
        if (pk.year !== inf.year && pk.value - inf.value >= 2) s1.push(`Inflation has fallen by ${pts(pk.value - inf.value)} from its recent peak of ${b(pct(pk.value))} in ${pk.year}.`);
        else if (pk.year === inf.year && last8.length >= 2 && inf.value - last8[last8.length - 2].value >= 1) s1.push(`That is the highest rate in ${count(last8.length)} years, up from ${pct(last8[last8.length - 2].value)} in ${last8[last8.length - 2].year}.`);
      }
      const ir = rank('INFLATION');
      if (ir && ir.of >= 8) s1.push(`That is the ${ir.of - ir.rank + 1 === 1 ? 'lowest' : `${ordinal(ir.of - ir.rank + 1)}-lowest`} inflation rate of ${ir.of} economies.`);
      const prevInf = at('INFLATION', inf.year - 1);
      if (fin(prevInf) && !inf.period && Math.abs(inf.value - prevInf) >= 0.3) s1.push(`The rate ${inf.value > prevInf ? 'rose' : 'fell'} by ${pts(inf.value - prevInf)} from ${pct(prevInf)} in ${inf.year - 1}.`);
      const since19 = S('INFLATION').filter((d) => d.year >= 2020 && d.year <= inf.year);
      if (!inf.period && inf.year >= 2021 && since19.length === inf.year - 2019) {
        const lvl = (since19.reduce((acc, d) => acc * (1 + d.value / 100), 1) - 1) * 100;
        if (lvl < 1000) s1.push(`Compounding the annual rates, consumer prices in ${inf.year} were about ${b(pct(lvl, 0))} higher than in 2019.`);
      }
      const p1 = eoVal('inflation', eoBase), p2 = eoVal('inflation', eoBase + 1), p3 = eoVal('inflation', eoBase + 2);
      if (p2 != null) {
        const path = [[eoBase, p1], [eoBase + 1, p2], [eoBase + 2, p3]].filter((x) => x[1] != null).map(([y, v]) => `${pct(v)} in ${eoYr(y)}`);
        s1.push(`The ${eoName} projects consumer price inflation of ${list(path)}.`);
        const back = [[eoBase, p1], [eoBase + 1, p2], [eoBase + 2, p3]].find((x) => x[1] != null && Math.abs(x[1] - 2) <= 0.5);
        if (p2 > 2.5 || (p1 != null && p1 > 2.5)) s1.push(back ? `On that path inflation is back within half a point of 2% in ${eoYr(back[0])}.` : `On that path inflation stays more than half a point away from 2% through ${eoYr(eoBase + 2)}.`);
      }
      if (inf.value > 6) recs.push({ w: 3, text: `bring inflation down from ${pct(inf.value)}, which is eroding real incomes` });
    }
    if (inf && gr && inf.year === gr.year && !gr.period && !inf.period) {
      s1.push(`Adding real growth and inflation gives nominal growth of about ${b(pct(gr.value + inf.value))} in ${gr.year}, the rate that matters for tax revenue and for the debt ratio.`);
    }
    if (une) {
      const a = avg('UNEMPLOYMENT'), own5 = ownAvg('UNEMPLOYMENT', 5);
      let s = `The unemployment rate was ${b(pct(une.value))} in ${when(une)}`;
      if (a != null) s += `, against a ${peer} average of ${pct(a)}`;
      if (own5 && Math.abs(une.value - own5.value) >= 0.3) s += ` and ${pts(une.value - own5.value)} ${une.value > own5.value ? 'above' : 'below'} its own five-year average of ${pct(own5.value)}`;
      s1.push(`${s}.`);
      const ur = rank('UNEMPLOYMENT');
      if (ur && ur.of >= 8) s1.push(`It is the ${ur.of - ur.rank + 1 === 1 ? 'lowest' : `${ordinal(ur.of - ur.rank + 1)}-lowest`} rate of ${ur.of} economies.`);
      const last10 = S('UNEMPLOYMENT').filter((d) => d.year > une.year - 10 && d.year <= une.year);
      if (last10.length >= 6) {
        const lo = last10.reduce((m, d) => (d.value < m.value ? d : m)), hi = last10.reduce((m, d) => (d.value > m.value ? d : m));
        const prevU = at('UNEMPLOYMENT', une.year - 1);
        if (fin(prevU) && !une.period && Math.abs(une.value - prevU) >= 0.2) s1.push(`It ${une.value > prevU ? 'rose' : 'fell'} by ${pts(une.value - prevU)} from ${pct(prevU)} in ${une.year - 1}${gr && gr.year === une.year && !gr.period ? `, in a year when output ${gr.value >= 0 ? 'grew' : 'fell'} by ${pct(Math.abs(gr.value))}` : ''}.`);
        // A range wider than threefold from a low base usually marks a change in the survey, so it is not quoted.
        if (hi.value - lo.value >= 1.5 && !(lo.value < 5 && hi.value > 3 * lo.value)) s1.push(`Over the past decade it has ranged from ${pct(lo.value)} in ${lo.year} to ${pct(hi.value)} in ${hi.year}.`);
      }
      const u2 = eoVal('unemployment', eoBase + 1), u3 = eoVal('unemployment', eoBase + 2);
      if (u2 != null) s1.push(`The OECD projects unemployment of ${pct(u2)} in ${eoYr(eoBase + 1)}${u3 != null ? ` and ${pct(u3)} in ${eoYr(eoBase + 2)}` : ''}${Math.abs(u2 - une.value) >= 0.2 ? `, the first of which is ${pts(u2 - une.value)} ${u2 > une.value ? 'above' : 'below'} the ${when(une)} rate` : ', close to the latest rate'}.`);
      if (une.value > 10) recs.push({ w: 3, text: `reduce unemployment, which at ${pct(une.value)} points to barriers that demand support alone will not remove` });
    }
    if (youth && une && une.value > 0) {
      const ratio = youth.value / une.value;
      s1.push(`Youth unemployment was ${b(pct(youth.value))} in ${youth.year}, ${ratio.toFixed(1)} times the overall rate and ${pts(youth.value - une.value)} above it.`);
      if (ratio >= 3 && youth.value > 15) recs.push({ w: 2, text: `ease the entry of young people into work, since youth unemployment is ${pct(youth.value)}` });
    }
    if (flf) {
      const a = avg('FEMALE_LFP'), back = ago('FEMALE_LFP', 10);
      let s = `Female labor force participation was ${b(pct(flf.value))} in ${flf.year}`;
      if (a != null) s += `, ${vs(flf.value, a, 2, `the ${peer} average of ${pct(a)}`)}`;
      if (back && Math.abs(back.delta) >= 2) s += `, ${back.delta > 0 ? 'up' : 'down'} from ${pct(back.value)} in ${back.year}`;
      s1.push(`${s}.`);
    }

    // ── 2. Public finances ──────────────────────────────────────────────────────
    const s2 = [];
    const proj = (ctx.projections('DEBT_GDP') || []).filter((d) => fin(d.value));
    const projLast = proj.length ? proj[proj.length - 1] : null;
    if (debt) {
      const back5 = ago('DEBT_GDP', 5);
      const level = debt.value > 100 ? 'above 100% of GDP' : debt.value > 60 ? 'above 60% of GDP' : 'below 60% of GDP';
      let lead = `Government debt was ${pct(debt.value, 0)} of GDP in ${when(debt)}, ${level}`;
      if (back5 && Math.abs(back5.delta) >= 3) lead += ` and ${back5.delta > 0 ? 'higher' : 'lower'} than five years earlier`;
      setLead(2, s2, (`${lead}.`));
      const a = avg('DEBT_GDP'), r = rank('DEBT_GDP');
      let s = `Gross government debt stood at ${b(`${pct(debt.value, 0)} of GDP`)} in ${when(debt)}`;
      if (a != null) s += `, against a ${peer} average of ${pct(a, 0)}`;
      if (r) s += `, the ${r.rank === 1 ? 'highest' : `${ordinal(r.rank)}-highest`} of ${r.of}`;
      s2.push(`${s}.`);
      if (gdp && Math.abs(gdp.year - debt.year) <= 1) {
        const stock = debt.value / 100 * gdp.value;
        let d = `In money terms that is about ${b(usd(stock))}`;
        if (pop && pop.value > 0 && Math.abs(pop.year - debt.year) <= 1) d += `, or ${money(stock / pop.value)} for each resident`;
        s2.push(`${d}.`);
      }
      const back10 = ago('DEBT_GDP', 10);
      const moves = [back5, back10].filter(Boolean).map((x) => `${pct(x.value, 0)} in ${x.year}`);
      if (moves.length) {
        const ref = back5 || back10;
        s2.push(`That compares with ${list(moves)}: the ratio has ${Math.abs(ref.delta) < 1 ? 'been broadly unchanged' : `${ref.delta > 0 ? 'risen' : 'fallen'} by ${pts(ref.delta, 0)}`} since ${ref.year}.`);
      }
      const d10 = S('DEBT_GDP').filter((x) => x.year > debt.year - 10 && x.year <= debt.year);
      if (d10.length >= 6) {
        const pk = d10.reduce((m, x) => (x.value > m.value ? x : m));
        if (pk.year !== debt.year && pk.value - debt.value >= 3 && !(back5 && pk.year === back5.year)) s2.push(`The ratio peaked at ${pct(pk.value, 0)} in ${pk.year} and has come down by ${pts(pk.value - debt.value, 0)} since.`);
        else if (pk.year === debt.year) s2.push(`That is the highest ratio in the past ${count(d10.length)} years.`);
      }
      if (projLast && projLast.year > debt.year) {
        const d = projLast.value - debt.value;
        const nxt = proj.find((x) => x.year === debt.year + 1);
        if (nxt) s2.push(`The IMF projects ${pct(nxt.value, 0)} for ${nxt.year}.`);
        s2.push(`IMF projections put the ratio at ${b(pct(projLast.value, 0))} by ${projLast.year}, ${Math.abs(d) < 3 ? 'broadly unchanged from' : d > 0 ? `${pts(d, 0)} above` : `${pts(d, 0)} below`} the ${debt.year} level${Math.abs(d) >= 3 ? `, an average ${d > 0 ? 'rise' : 'fall'} of ${pts(d / (projLast.year - debt.year))} a year` : ''}.`);
      }
    }
    if (fbal) {
      const own5 = ownAvg('FISCAL_BAL', 5);
      let s = `The general government balance was ${b(`${spct(fbal.value)} of GDP`)} in ${when(fbal)}`;
      s += fbal.value >= 0 ? ', a surplus' : fbal.value < -3 ? ', a deficit wider than the 3% of GDP benchmark used in the European Union\'s fiscal rules' : ', a deficit within the 3% of GDP benchmark used in the European Union\'s fiscal rules';
      if (own5) s += `; the five-year average is ${spct(own5.value)}`;
      s2.push(`${s}.`);
      if (gdp && Math.abs(gdp.year - fbal.year) <= 1 && Math.abs(fbal.value) >= 0.3) s2.push(`That ${fbal.value < 0 ? 'deficit' : 'surplus'} is about ${usd(Math.abs(fbal.value) / 100 * gdp.value)} a year.`);
      const prevB = at('FISCAL_BAL', fbal.year - 1);
      if (fin(prevB) && Math.abs(fbal.value - prevB) >= 0.5) s2.push(`The balance ${fbal.value > prevB ? 'improved' : 'weakened'} by ${pts(fbal.value - prevB)} from ${spct(prevB)} in ${fbal.year - 1}.`);
    }
    // Debt arithmetic: with nominal growth g, a deficit of d*g/(1+g) holds the debt ratio steady.
    if (debt && fbal && gr && inf && !gr.period && !inf.period && Math.abs(gr.year - debt.year) <= 1 && Math.abs(inf.year - debt.year) <= 1) {
      const g = (gr.value + inf.value) / 100;
      if (g > 0 && g < 0.25 && debt.value > 20) {
        const steady = debt.value * g / (1 + g);
        const deficit = -fbal.value;
        const gap = deficit - steady;
        s2.push(`A simple check on the path: with nominal growth near ${pct(g * 100)}, a deficit of up to about ${b(pct(steady))} of GDP would hold the debt ratio steady. The actual balance of ${spct(fbal.value)} is ${gap > 0.5 ? `${pts(gap)} wider than that, which pushes the ratio up` : gap < -0.5 ? `${pts(gap)} tighter than that, which pulls the ratio down` : 'close to that level'}. The check ignores one-off items and changes in asset holdings.`);
      }
    }
    if (tax) {
      const a = avg('TAX_REVENUE');
      s2.push(`Tax revenue was ${b(pct(tax.value))} of GDP in ${tax.year}${a != null ? `, ${vs(tax.value, a, 1.5, `the ${peer} average of ${pct(a)}`)}` : ''}. The World Bank measure covers central government only, so it understates the total in countries where states or provinces raise much of the revenue.`);
    }
    if (health || educ) {
      const parts = [];
      if (health) { const a = avg('HEALTH_EXP'); parts.push(`health spending was ${pct(health.value)} of GDP in ${health.year}${a != null ? ` (${peer} average ${pct(a)})` : ''}`); }
      if (educ) { const a = avg('EDUC_EXP'); parts.push(`public education spending was ${pct(educ.value)} in ${educ.year}${a != null ? ` (${peer} average ${pct(a)})` : ''}`); }
      s2.push(`${cap(parts.join(' and '))}.`);
    }
    if (debt && fbal && debt.value > 90 && fbal.value < -3) {
      s2.push(`For an economy with debt above 90% of GDP and a deficit beyond 3%, the priority is the debt path: the government should set out a dated plan to narrow the deficit, so that the ratio stops rising before interest costs take a larger share of the budget.`);
      recs.push({ w: 3, text: `narrow a deficit of ${pct(Math.abs(fbal.value))} of GDP while debt is ${pct(debt.value, 0)} of GDP` });
    } else if (fbal && fbal.value < -5) {
      s2.push(`For an economy with a deficit above 5% of GDP, debt builds quickly. The government should narrow the deficit over the next few years while growth allows.`);
      recs.push({ w: 3, text: `narrow a deficit of ${pct(Math.abs(fbal.value))} of GDP` });
    } else if (debt && debt.value < 60 && (!fbal || fbal.value > -3)) {
      s2.push(`For an economy with debt below 60% of GDP${fbal ? ' and a deficit within 3%' : ''}, the government has room to support the economy in a downturn without putting the debt path at risk.`);
    }

    // ── 3. External ─────────────────────────────────────────────────────────────
    const s3 = [];
    if (ca) {
      const own5 = ownAvg('CURRENT_ACC', 5);
      let lead = `${name} ran a current account ${ca.value >= 0 ? 'surplus' : 'deficit'} of ${pct(Math.abs(ca.value))} of GDP in ${when(ca)}`;
      if (own5) lead += `, ${Math.abs(ca.value - own5.value) < 0.5 ? 'in line with' : ca.value > own5.value ? 'a stronger position than' : 'a weaker position than'} its five-year average of ${spct(own5.value)}`;
      setLead(3, s3, (`${lead}.`));
      if (gdp && Math.abs(gdp.year - ca.year) <= 1 && Math.abs(ca.value) >= 0.3) s3.push(`In money terms the ${ca.value >= 0 ? 'surplus' : 'deficit'} was about ${b(usd(Math.abs(ca.value) / 100 * gdp.value))}.`);
      const last10 = S('CURRENT_ACC').filter((d) => d.year > ca.year - 10 && d.year <= ca.year);
      if (last10.length >= 6) {
        const lo = last10.reduce((m, d) => (d.value < m.value ? d : m)), hi = last10.reduce((m, d) => (d.value > m.value ? d : m));
        if (hi.value - lo.value >= 2) s3.push(`Over the past decade the balance has ranged from ${spct(lo.value)} of GDP in ${lo.year} to ${spct(hi.value)} in ${hi.year}.`);
        const deficits = last10.filter((d) => d.value < 0).length;
        s3.push(`The current account has been in ${deficits * 2 >= last10.length ? 'deficit' : 'surplus'} in ${count(deficits * 2 >= last10.length ? deficits : last10.length - deficits)} of the past ${count(last10.length)} years${ca.value < 0 ? ', which means the economy has relied on foreign financing for the difference' : ', which means the economy has been a net lender to the rest of the world'}.`);
      }
    }
    if (trade) {
      const a = med('TRADE_GDP'), back = ago('TRADE_GDP', 10); // median: trade hubs distort the mean
      let s = `Trade in goods and services equaled ${b(pct(trade.value, 0))} of GDP in ${trade.year}`;
      if (a != null) s += `, ${vs(trade.value, a, 5, `the ${peer} median of ${pct(a, 0)}`)}`;
      if (back && Math.abs(back.delta) >= 4) s += `, ${back.delta > 0 ? 'up' : 'down'} from ${pct(back.value, 0)} in ${back.year}`;
      s3.push(`${s}.`);
      const tr = rank('TRADE_GDP');
      if (tr) s3.push(`On this measure ${name} is the ${tr.rank === 1 ? 'most open' : `${ordinal(tr.rank)} most open`} of ${tr.of} economies; large economies usually trade less relative to their size because more of what they buy is made at home.`);
      if (exp && exp.year === trade.year) {
        const imp = trade.value - exp.value;
        const net = exp.value - imp;
        s3.push(`Exports were ${b(pct(exp.value))} of GDP and imports ${pct(imp)}, a trade ${net >= 0 ? 'surplus' : 'deficit'} of ${pct(Math.abs(net))} of GDP.`);
        const eb = ago('EXPORTS_GDP', 10);
        if (eb && Math.abs(eb.delta) >= 2) s3.push(`The export share has ${eb.delta > 0 ? 'risen' : 'fallen'} by ${pts(eb.delta)} since ${eb.year}.`);
        if (ca && ca.year === trade.year && Math.abs(ca.value - net) >= 1) s3.push(`The current account differs from the trade balance by ${pts(ca.value - net)} of GDP, the net effect of income on foreign investments and transfers such as remittances.`);
      }
      if (trade.value > 100) s3.push(`With trade larger than GDP, a change in foreign demand or in tariffs passes through to output quickly.`);
    }
    if (fdi) {
      const a = med('FDI_INFLOWS'), own5 = ownAvg('FDI_INFLOWS', 5); // median: financial centers distort the mean
      let s = `Net inflows of foreign direct investment were ${b(pct(fdi.value))} of GDP in ${fdi.year}`;
      if (a != null) s += `, ${vs(fdi.value, a, 0.5, `the ${peer} median of ${pct(a)}`)}`;
      if (own5) s += `, with a five-year average of ${pct(own5.value)}`;
      s3.push(`${s}.`);
      if (gdp && Math.abs(gdp.year - fdi.year) <= 1 && fdi.value > 0) s3.push(`That is about ${usd(fdi.value / 100 * gdp.value)} of long-term foreign capital in the year.`);
      if (ca && ca.value < -1 && fdi.value > 0 && Math.abs(ca.year - fdi.year) <= 1) {
        const cover = fdi.value / Math.abs(ca.value);
        s3.push(`Direct investment covered ${cover >= 1 ? 'the whole' : `about ${pct(cover * 100, 0)}`} of the current account deficit. ${cover >= 1 ? 'That is a stable source of financing, because direct investment is slow to leave.' : 'The rest was financed by borrowing and portfolio flows, which can reverse faster.'}`);
      }
    }
    if (ca && capfrm && Math.abs(ca.year - capfrm.year) <= 1) {
      s3.push(`The current account is also the gap between what a country saves and what it invests. With investment at ${pct(capfrm.value)} of GDP, national saving was about ${b(pct(capfrm.value + ca.value))} of GDP${ca.value < 0 ? ', and foreign saving made up the difference' : ', and the surplus was lent abroad'}.`);
    }
    if (ca && ca.value >= -4 && ca.value < 0 && (!trade || trade.value <= 100)) s3.push(`A deficit of this size is within the range that economies commonly finance without strain.`);
    if (ca && ca.value > 4) s3.push(`A surplus above 4% of GDP means the economy saves well more than it invests at home; it adds to foreign assets and gives a buffer against a fall in export earnings.`);
    if (ca && ca.value < -4) {
      s3.push(`A deficit above 4% of GDP leaves the economy exposed if foreign financing becomes scarce or more costly. The government and central bank should keep reserves and financing terms under review.`);
      recs.push({ w: 2, text: `reduce reliance on foreign financing, given a current account deficit of ${pct(Math.abs(ca.value))} of GDP` });
    }

    // ── 4. Outlook and risks ────────────────────────────────────────────────────
    const s4 = [];
    const g1 = eoVal('growth', eoBase), g2 = eoVal('growth', eoBase + 1), g3 = eoVal('growth', eoBase + 2);
    if (g2 != null) {
      const ref2 = eoRef('growth', eoBase + 1);
      const dir = gr && !gr.period ? (g2 > gr.value + 0.3 ? 'faster than' : g2 < gr.value - 0.3 ? 'slower than' : 'close to') : null;
      setLead(4, s4, (`The OECD projects growth of ${pct(g2)} in ${eoYr(eoBase + 1)}${dir ? `, ${dir} the ${pct(gr.value)} recorded in ${gr.year}` : ''}.`));
      const path = [[eoBase, g1], [eoBase + 1, g2], [eoBase + 2, g3]].filter((x) => x[1] != null).map(([y, v]) => `${b(spct(v))} in ${eoYr(y)}`);
      let s = `The ${eoName} puts real GDP growth at ${list(path)}`;
      const w2 = ctx.outlook.areas.W && ctx.outlook.areas.W.growth && ctx.outlook.areas.W.growth[eoBase + 1];
      if (ref2 != null && iso3 !== 'OECD') s += `, against ${pct(ref2)} for the OECD area${fin(w2) ? ` and ${pct(w2)} for the world` : ''} in ${eoBase + 1}`;
      s4.push(`${s}.`);
      const own10g = ownAvg('GDP_GROWTH', 10);
      if (own10g && Math.abs(g2 - own10g.value) >= 0.3) s4.push(`The ${eoYr(eoBase + 1)} projection is ${pts(g2 - own10g.value)} ${g2 > own10g.value ? 'above' : 'below'} ${name}'s 10-year average growth of ${spct(own10g.value)}.`);
      if (g1 != null && g3 != null && gr && !gr.period && gr.year === eoBase - 1) {
        const cum = ((1 + g1 / 100) * (1 + g2 / 100) * (1 + g3 / 100) - 1) * 100;
        s4.push(`On the OECD baseline, output in ${eoYr(eoBase + 2)} would be about ${b(pct(Math.abs(cum)))} ${cum >= 0 ? 'above' : 'below'} its ${gr.year} level.`);
      }
      if (g1 != null && g3 != null && Math.abs(g3 - g1) >= 0.4) s4.push(`On these projections growth ${g3 > g1 ? 'strengthens' : 'slows'} by ${pts(g3 - g1)} between ${eoYr(eoBase)} and ${eoYr(eoBase + 2)}.`);
      const i2 = eoVal('inflation', eoBase + 1), u2 = eoVal('unemployment', eoBase + 1);
      const extra = [];
      if (i2 != null) extra.push(`consumer price inflation at ${pct(i2)}`);
      if (u2 != null) extra.push(`unemployment at ${pct(u2)}`);
      if (extra.length) s4.push(`For ${eoYr(eoBase + 1)} the OECD sees ${extra.join(' and ')}.`);
      s4.push(`These projections are the OECD's baseline, published in ${ctx.outlook.editionLabel}${ctx.outlook.assumptions ? `. They assume ${ctx.outlook.assumptions}` : ''}. The OECD revises them twice a year, so they are the central case at that date and not a fixed path.`);
    } else if (gr) {
      const own5 = ownAvg('GDP_GROWTH', 5);
      setLead(4, s4, (`No OECD projection is published for ${name}, so the outlook here rests on the latest outturns${ctx.model ? ' and the house model' : ''}.`));
      if (own5) s4.push(`Growth was ${spct(gr.value)} in ${when(gr)}, against a five-year average of ${spct(own5.value)}.`);
    }
    if (projLast && debt && projLast.year > debt.year) {
      const d = projLast.value - debt.value;
      s4.push(`The IMF projects government debt of ${pct(projLast.value, 0)} of GDP by ${projLast.year}, ${Math.abs(d) < 3 ? 'broadly stable' : d > 0 ? 'still rising' : 'on a declining path'} from ${pct(debt.value, 0)} in ${debt.year}.`);
    }
    const fc = ctx.model;
    if (fc && fin(fc.modelForecast)) {
      let s = `Our model projects real GDP growth of ${b(spct(fc.modelForecast))} in ${fc.targetYear}`;
      if (fin(fc.latestActual)) s += `, against ${spct(fc.latestActual)} in ${fc.baseYear}`;
      const og = eoVal('growth', fc.targetYear);
      if (og != null) s += `. That is ${Math.abs(fc.modelForecast - og) < 0.3 ? 'close to' : fc.modelForecast > og ? `${pts(fc.modelForecast - og)} above` : `${pts(fc.modelForecast - og)} below`} the OECD figure for the same year`;
      s4.push(`${s}. The model has beaten a simple no-change rule in out-of-sample tests, so its direction carries more weight than its exact level.`);
    }
    const yc = ctx.curve, frag = ctx.fragility;
    if (yc && yc.covered && fin(yc.spread)) {
      const inv = yc.spread <= -0.25;
      s4.push(`The yield curve (10-year minus three-month rates) is ${yc.label} at ${b(`${yc.spread >= 0 ? '+' : '−'}${Math.abs(yc.spread).toFixed(2)} percentage points`)}. ${inv ? 'An inverted curve has come before past downturns, so it deserves attention.' : 'A positive slope is the usual state when markets expect growth to continue.'} We make no recession-probability claim from annual data.`);
    }
    if (frag && fin(frag.score)) {
      s4.push(`Our fragility score is ${b(`${frag.score} out of 100`)} (${frag.label})${frag.signals && frag.signals.length ? `, driven by ${list(frag.signals.slice(0, 2).map((x) => { const s = String(x); return s.charAt(0).toLowerCase() + s.slice(1); }))}` : ''}.`);
    }
    // Risks: direction first, then each risk with its mechanism (OECD and IMF practice).
    const risks = [];
    if (inf && inf.value > 15) risks.push(`inflation of ${pct(inf.value)}, which erodes real incomes and makes long-term contracts hard to price`);
    else if (inf && inf.value > 5) risks.push(`inflation of ${pct(inf.value)}, which cuts real incomes and may call for tighter monetary policy`);
    if (gr && gr.value < 0) risks.push(`the contraction of ${pct(Math.abs(gr.value))} in ${when(gr)}, which lowers tax revenue and tends to raise unemployment with a lag`);
    if (debt && debt.value > 100) risks.push(`government debt of ${pct(debt.value, 0)} of GDP, which leaves less room to respond to the next shock and raises exposure to higher interest rates`);
    if (fbal && fbal.value < -5) risks.push(`a fiscal deficit of ${pct(Math.abs(fbal.value))} of GDP, which adds to debt in every year it persists`);
    if (ca && ca.value < -4) risks.push(`a current account deficit of ${pct(Math.abs(ca.value))} of GDP, which depends on foreign financing staying available`);
    if (une && une.value > 8) risks.push(`unemployment of ${pct(une.value)}, which holds back household spending`);
    const riskLine = (() => {
      if (!risks.length) return (gr || inf || debt) ? `On the indicators on this page, risks are broadly balanced. None crosses the thresholds used here to flag risk: inflation above 5%, debt above 100% of GDP, a fiscal deficit above 5%, a current account deficit above 4% or unemployment above 8%.` : '';
      const top = risks.slice(0, 3), nth = ['The first', 'The second', 'The third'];
      return `On the indicators on this page, risks are tilted to the downside. ${top.length === 1 ? `The main one is ${top[0]}.` : top.map((r, i) => `${nth[i]} is ${r}.`).join(' ')}`;
    })();
    // Where the economy sits among its peers on five headline measures.
    const standing = [['GDP_GROWTH', 'growth', true], ['INFLATION', 'inflation', false], ['UNEMPLOYMENT', 'unemployment', false], ['DEBT_GDP', 'government debt', false], ['CURRENT_ACC', 'the current account balance', true]]
      .map(([k, label, highIsGood]) => { const r = rank(k); if (!r || r.of < 8) return null; const share = (r.rank - 0.5) / r.of; const good = highIsGood ? share <= 0.25 : share >= 0.75; const bad = highIsGood ? share >= 0.75 : share <= 0.25; return { label, good, bad, of: r.of }; })
      .filter(Boolean);
    const strong = standing.filter((x) => x.good).map((x) => x.label), weak = standing.filter((x) => x.bad).map((x) => x.label);
    if (strong.length || weak.length) {
      const parts = [];
      if (strong.length) parts.push(`in the better-placed quarter for ${list(strong)}`);
      if (weak.length) parts.push(`in the worse-placed quarter for ${list(weak)}`);
      s4.push(`Against the ${standing[0].of} economies in the ${peer} comparison, ${name} sits ${parts.join(' and ')}.`);
    } else if (standing.length >= 3) s4.push(`Against the ${standing[0].of} economies in the ${peer} comparison, ${name} sits in the middle half on growth, inflation, unemployment, debt and the current account.`);
    const upside = fc && fin(fc.modelForecast) && eoVal('growth', fc.targetYear) != null && fc.modelForecast - eoVal('growth', fc.targetYear) >= 0.3
      ? ` On the upside, our model points to faster growth in ${fc.targetYear} than the OECD baseline.` : '';
    if (riskLine) s4.push(riskLine + upside);
    if (rd) {
      const a = avg('RD_EXP');
      s4.push(`For longer-term growth, research and development spending was ${b(pct(rd.value, 2))} of GDP in ${rd.year}${a != null ? `, ${vs(rd.value, a, 0.2, `the ${peer} average of ${pct(a, 2)}`)}` : ''}.`);
      if (a != null && rd.value < a - 0.5 && rd.value < 1.5) recs.push({ w: 1, text: `lift research and development spending from ${pct(rd.value, 2)} of GDP` });
    }
    if (gini) {
      const a = avg('GINI');
      s4.push(`The Gini index of income inequality was ${b(gini.value.toFixed(1))} in ${gini.year}${a != null ? `, ${vs(gini.value, a, 2, `the ${peer} average of ${a.toFixed(1)}`)}` : ''}; a higher number means income is less evenly shared.`);
    }
    if (life) {
      const r = rank('LIFE_EXPECT');
      s4.push(`Life expectancy was ${b(`${life.value.toFixed(1)} years`)} in ${life.year}${r ? `, ${ordinal(r.rank)} of ${r.of}` : ''}.`);
    }
    if (recs.length) {
      const top = recs.sort((x, y) => y.w - x.w).slice(0, 2).map((r) => r.text);
      s4.push(`On this evidence the government should ${top.join(', and ')}.`);
    }
    // What to watch: the published projections the next data will be judged against.
    const watch = [];
    if (g2 != null) watch.push(`whether growth reaches the ${pct(g2)} the OECD projects for ${eoYr(eoBase + 1)}`);
    const iw = eoVal('inflation', eoBase + 1);
    if (iw != null && inf) watch.push(`whether inflation ${iw < inf.value ? 'falls' : iw > inf.value ? 'rises' : 'holds'} to ${pct(iw)}`);
    if (projLast && debt && projLast.year > debt.year && watch.length < 3) watch.push(`whether debt follows the IMF path to ${pct(projLast.value, 0)} of GDP by ${projLast.year}`);
    if (watch.length) s4.push(`What to watch: ${list(watch)}.`);

    // ── Headline ────────────────────────────────────────────────────────────────
    let headline = name;
    if (gr) {
      headline = `${name}: ${gr.value < 0 ? 'output fell' : 'growth of'} ${pct(Math.abs(gr.value))} in ${when(gr)}`;
      if (grAvg != null) headline += `, ${vs(gr.value, grAvg, 0.4, `the ${peer} average of ${pct(grAvg)}`)}`;
      if (g2 != null) headline += `; the OECD projects ${pct(g2)} in ${eoYr(eoBase + 1)}`;
      else if (inf) headline += `; inflation ${pct(inf.value)}`;
    } else if (gdp) headline = `${name}: a ${usd(gdp.value)} economy (${gdp.year})`;

    const none = 'No recent data is available for this section.';
    const years = [gdp, gr, inf, debt].filter(Boolean).map((x) => x.year);
    return {
      headline,
      sections: [s0, s1, s2, s3, s4].map((s) => s.join(' ') || none),
      // For the page: the finding as a heading, and the rest of the section as the body.
      leads,
      bodies: [s0, s1, s2, s3, s4].map((s, i) => (leads[i] ? s.slice(1) : s).join(' ') || (leads[i] ? '' : none)),
      asOf: years.length ? Math.max(...years) : null,
      usesOecd: !!eo,
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { buildCountryText };
  else root.buildCountryText = buildCountryText;
})(typeof window !== 'undefined' ? window : globalThis);
