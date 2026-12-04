// Country grid page + individual country profile page — Direction B design

// ── Countries grid ────────────────────────────────────────────────────────────
function renderCountries() {
  const inG20 = !window.Scope || Scope.isG20();
  if (typeof _coShowAll !== 'undefined') _coShowAll = false;
  const regions = [...new Set(G20.map(c => c.region).filter(Boolean))].sort();
  const incomes = [...new Set(G20.map(c => c.incomeLevel).filter(Boolean))].sort();
  return `
    <div class="page-body">
      <div class="sec-head">
        <div class="sec-head__title">All economies <span class="count">/ ${G20.length}</span><span class="sec-head__sub">click to open profile</span></div>
      </div>
      ${inG20 ? '' : `<div class="filter-bar">
        <input id="co-search" type="search" placeholder="Search ${G20.length} economies…" oninput="countriesFilter()" aria-label="Search economies">
        ${regions.length > 1 ? `<select id="co-region" onchange="countriesFilter()" aria-label="Region"><option value="">All regions</option>${regions.map(r => `<option>${A.escapeText(r)}</option>`).join('')}</select>` : ''}
        ${incomes.length > 1 ? `<select id="co-income" onchange="countriesFilter()" aria-label="Income group"><option value="">All income groups</option>${incomes.map(r => `<option>${A.escapeText(r)}</option>`).join('')}</select>` : ''}
        <select id="co-sort" onchange="countriesFilter()" aria-label="Sort economies"><option value="gdp">Largest GDP first</option><option value="name">Name A–Z</option><option value="growth">Fastest growth</option><option value="cpi">Highest inflation</option></select>
        <span class="filter-bar__count" id="co-count">${G20.length} shown</span>
      </div>`}
      <div class="country-grid" id="country-grid">
        ${G20.map(c => {
          const gdp  = window.G20Data.getLatest(c.iso3, 'GDP');
          const gr   = window.G20Data.getLatest(c.iso3, 'GDP_GROWTH');
          const inf  = window.G20Data.getLatest(c.iso3, 'INFLATION');
          const une  = window.G20Data.getLatest(c.iso3, 'UNEMPLOYMENT');
          const gv   = gr?.value;
          const growthClass = gv === undefined ? '' : gv >= 2 ? 'good' : gv < 0 ? 'bad' : '';
          const infClass    = inf?.value > 8 ? 'bad' : inf?.value > 4 ? 'warn' : '';
          return `
            <div class="co-card" ${A.navRowAttrs(c.iso3, c.name)} data-name="${A.escapeAttr(c.name.toLowerCase())} ${c.iso3.toLowerCase()}" data-region="${A.escapeAttr(c.region || '')}" data-income="${A.escapeAttr(c.incomeLevel || '')}" data-gdp="${gdp?.value ?? ''}" data-growth="${gv ?? ''}" data-cpi="${inf?.value ?? ''}">
              <div class="co-card__head">
                <div class="co-flag" style="background-image:url('https://flagcdn.com/${c.code.toLowerCase()}.svg');background-size:cover;background-position:center;"></div>
                <div>
                  <div class="co-name">${A.escapeText(c.name)}${inG20 ? '' : tierPill(c.iso3)}</div>
                  <div class="co-region">${A.escapeText(c.region)}</div>
                </div>
              </div>
              <div class="co-card__stats">
                <div>
                  <div class="co-stat-label">GDP</div>
                  <div class="co-stat-value">${gdp?.value ? A.fmtGDPScaled(gdp.value) : '—'}</div>
                </div>
                <div>
                  <div class="co-stat-label">Growth</div>
                  <div class="co-stat-value ${growthClass}">${gv !== undefined ? A.fmtSignedPct(gv) : '—'}</div>
                </div>
                <div>
                  <div class="co-stat-label">CPI</div>
                  <div class="co-stat-value ${infClass}">${inf?.value !== undefined ? inf.value.toFixed(1) + '%' : '—'}</div>
                </div>
                <div>
                  <div class="co-stat-label">Unemp.</div>
                  <div class="co-stat-value ${une?.value > 10 ? 'bad' : ''}">${une?.value !== undefined ? une.value.toFixed(1) + '%' : '—'}</div>
                </div>
              </div>
            </div>`;
        }).join('')}
      </div>
      ${inG20 ? '' : `<div class="co-more" id="co-more" hidden><button class="pill-btn" onclick="countriesShowAll()">Show all</button></div>`}
    </div>`;
}

// Coverage tier badge (from data/latest.json): 1 = high-frequency data, 2 = broad
// annual coverage, 3 = sparse annual coverage. Missing data is skipped, never filled.
function tierPill(iso3) {
  const t = window.G20Data.getTier ? window.G20Data.getTier(iso3) : null;
  if (!t) return '';
  const tip = { 1: 'Tier 1: quarterly or daily data alongside annual series', 2: 'Tier 2: broad annual coverage', 3: 'Tier 3: sparse annual coverage; some indicators missing' }[t];
  return `<span class="risk-pill tier-pill tier-${t}" title="${tip}">T${t}</span>`;
}
window.tierPill = tierPill;

// Wider scopes: sorted (largest GDP first by default) and paged, 48 cards then "Show all".
const CO_PAGE = 48;
let _coShowAll = false;
window.countriesShowAll = function () { _coShowAll = true; window.countriesFilter(); };
window.countriesFilter = function () {
  const grid = document.getElementById('country-grid');
  if (!grid) return;
  const q = (document.getElementById('co-search')?.value || '').trim().toLowerCase();
  const reg = document.getElementById('co-region')?.value || '';
  const inc = document.getElementById('co-income')?.value || '';
  const sort = document.getElementById('co-sort')?.value;
  const cards = [...grid.querySelectorAll('.co-card')];
  if (sort) {
    const num = (el, k) => { const v = el.dataset[k]; return v === '' || v == null ? -Infinity : +v; };
    const cmp = { gdp: (a, b) => num(b, 'gdp') - num(a, 'gdp'), growth: (a, b) => num(b, 'growth') - num(a, 'growth'),
      cpi: (a, b) => num(b, 'cpi') - num(a, 'cpi'), name: (a, b) => a.dataset.name.localeCompare(b.dataset.name) }[sort];
    if (cmp) cards.sort(cmp).forEach(c => grid.appendChild(c));
  }
  const filtering = !!(q || reg || inc);
  let match = 0, shown = 0;
  for (const card of cards) {
    const ok = (!q || card.dataset.name.includes(q)) && (!reg || card.dataset.region === reg) && (!inc || card.dataset.income === inc);
    if (ok) match++;
    const visible = ok && (_coShowAll || filtering || !sort || match <= CO_PAGE);
    card.style.display = visible ? '' : 'none';
    if (visible) shown++;
  }
  const count = document.getElementById('co-count');
  if (count) count.textContent = shown < match ? `${shown} of ${match} shown` : `${match} shown`;
  const more = document.getElementById('co-more');
  if (more) { more.hidden = shown >= match; const b = more.querySelector('button'); if (b) b.textContent = `Show all ${match} economies`; }
};

// ── Country profile ───────────────────────────────────────────────────────────
function renderCountryProfile(iso3) {
  const country = G20.find(c => c.iso3 === iso3) || (window.findEconomy && window.findEconomy(iso3));
  if (!country) return `<div class="page-body"><div class="loading-spinner"><span>Country not found: ${A.escapeText(iso3)}</span></div></div>`;

  // Headline figures use one annual basis so they agree with the outlook,
  // rankings and G20 comparisons further down; the latest quarter is shown
  // separately and labeled as such.
  const ANNUAL = { annualOnly: true };
  const gdp    = window.G20Data.getLatest(iso3, 'GDP', ANNUAL);
  const gr     = window.G20Data.getLatest(iso3, 'GDP_GROWTH', ANNUAL);
  const inf    = window.G20Data.getLatest(iso3, 'INFLATION', ANNUAL);
  const une    = window.G20Data.getLatest(iso3, 'UNEMPLOYMENT', ANNUAL);
  const debt   = window.G20Data.getLatest(iso3, 'DEBT_GDP', ANNUAL);
  const qGr    = window.G20Data.getLatest(iso3, 'GDP_GROWTH');
  const cap    = window.G20Data.getLatest(iso3, 'GDP_CAPITA');
  const ca     = window.G20Data.getLatest(iso3, 'CURRENT_ACC');
  const health = window.G20Data.getLatest(iso3, 'HEALTH_EXP');
  const rd     = window.G20Data.getLatest(iso3, 'RD_EXP');
  const pop    = window.G20Data.getLatest(iso3, 'POPULATION');
  const youth  = window.G20Data.getLatest(iso3, 'YOUTH_UNEMP');
  const capfrm = window.G20Data.getLatest(iso3, 'CAPITAL_FORM');
  const fdi    = window.G20Data.getLatest(iso3, 'FDI_INFLOWS');
  const educ   = window.G20Data.getLatest(iso3, 'EDUC_EXP');
  const fiscal = window.G20Data.getLatest(iso3, 'FISCAL_BAL');
  const tax    = window.G20Data.getLatest(iso3, 'TAX_REVENUE');
  const exports_gdp = window.G20Data.getLatest(iso3, 'EXPORTS_GDP');
  const mfg    = window.G20Data.getLatest(iso3, 'MANUFACTURING');

  const gv = gr?.value;
  const iv = inf?.value;
  const dv = debt?.value;

  const growthCls = gv !== undefined ? (gv < 0 ? 'var(--neg-on-ink)' : gv >= 4 ? 'var(--pos-on-ink)' : 'var(--text-on-ink)') : 'var(--text-on-ink)';

  const vintage = Math.max(
    gdp?.year || 0, gr?.year || 0, inf?.year || 0, une?.year || 0, debt?.year || 0
  );
  // The brief is written from the live data at render time; no separate analysis date.
  const commentaryDate = null;

  // AI draft context for this country
  const contextSnippet = [
    gdp   ? `GDP: ${A.fmtGDPScaled(gdp.value)}` : null,
    gv !== undefined ? `Growth: ${A.fmtSignedPct(gv)}` : null,
    iv !== undefined ? `Inflation: ${iv.toFixed(1)}%` : null,
    une?.value !== undefined ? `Unemployment: ${une.value.toFixed(1)}%` : null,
    dv !== undefined ? `Debt/GDP: ${dv.toFixed(0)}%` : null,
    youth?.value !== undefined ? `Youth Unemp: ${youth.value.toFixed(1)}%` : null,
    educ?.value  !== undefined ? `Education: ${educ.value.toFixed(1)}% GDP` : null,
    capfrm?.value !== undefined ? `Capital Formation: ${capfrm.value.toFixed(1)}% GDP` : null,
    fdi?.value   !== undefined ? `FDI Inflows: ${fdi.value.toFixed(1)}% GDP` : null,
    fiscal?.value !== undefined ? `Fiscal Balance: ${fiscal.value.toFixed(1)}% GDP` : null,
    tax?.value   !== undefined ? `Tax Revenue: ${tax.value.toFixed(1)}% GDP` : null,
    exports_gdp?.value !== undefined ? `Exports: ${exports_gdp.value.toFixed(1)}% GDP` : null,
    mfg?.value   !== undefined ? `Manufacturing: ${mfg.value.toFixed(1)}% GDP` : null,
  ].filter(Boolean).join(', ');

  return `
<section class="profile-hero">
  <div class="profile-hero__inner">
    <div class="profile-hero__flag" style="background-image:url('https://flagcdn.com/${country.code.toLowerCase()}.svg');"></div>
    <div class="profile-hero__meta">
      <div class="profile-hero__name">${A.escapeText(country.name)}</div>
      <div class="profile-hero__region">${A.escapeText(country.region)}${tierPill(iso3)}${window.Scope ? ` <button class="pill-btn watch-btn" aria-pressed="${Scope.isWatched(iso3)}" onclick="profileToggleWatch('${iso3}', this)" title="Add to or remove from your watchlist scope">${Scope.isWatched(iso3) ? '★ Watching' : '☆ Watch'}</button>` : ''}</div>
      <div class="profile-hero__stats">
        ${gdp ? `<div><div class="profile-hero__stat-lbl">GDP</div><div class="profile-hero__stat-val">${A.fmtGDPScaled(gdp.value)}</div></div>` : ''}
        ${gv !== undefined ? `<div><div class="profile-hero__stat-lbl">Growth</div><div class="profile-hero__stat-val" style="color:${growthCls}">${A.fmtSignedPct(gv)}</div></div>` : ''}
        ${iv !== undefined ? `<div><div class="profile-hero__stat-lbl">CPI</div><div class="profile-hero__stat-val">${iv.toFixed(1)}%</div></div>` : ''}
        ${une?.value !== undefined ? `<div><div class="profile-hero__stat-lbl">Unemp.</div><div class="profile-hero__stat-val">${une.value.toFixed(1)}%</div></div>` : ''}
        ${dv !== undefined ? `<div><div class="profile-hero__stat-lbl">Debt/GDP</div><div class="profile-hero__stat-val" style="${dv > 100 ? 'color:var(--warn-on-ink)' : ''}">${dv.toFixed(0)}%</div></div>` : ''}
      </div>
      ${window.renderCountryMarkets ? window.renderCountryMarkets(iso3) : ''}
      ${vintage || commentaryDate ? `<div style="font-family:var(--font-mono);font-size:10px;color:rgba(245,245,242,0.55);margin-top:10px">${vintage ? `Annual data ${vintage}` : ''}${qGr?.isQuarterly ? ` · Latest quarter ${qGr.period.replace(/(\d{4})Q(\d)/, 'Q$2 $1')}: ${A.fmtSignedPct(qGr.value)} y/y growth` : ''}${commentaryDate ? ` · Analysis ${commentaryDate}` : ''}</div>` : ''}
    </div>
  </div>
</section>

<div class="page-body">

  ${renderCountryBrief(iso3, country, vintage, commentaryDate)}

  ${window.renderForecastStrip ? window.renderForecastStrip(iso3) : ''}

  <div id="country-projection-outlook" class="projection-mini panel mb-20"><span>Loading 2026 to 2028 outlook…</span></div>

  <div class="sec-head" style="margin-top:4px">
    <div class="sec-head__title">Where ${A.escapeText(country.name)} sits in the ${PEER()}<span class="sec-head__sub">latest annual value · each bar runs from the ${PEER()} lowest to highest · tick = ${PEER()} median</span></div>
  </div>
  <div class="panel mb-20">
    ${renderStanding(iso3)}
  </div>

  ${renderAIOutlookCard(country.name)}

  <button class="back-btn" onclick="navTo('countries')" style="margin-bottom:24px">
    ← Back to all countries
  </button>

</div>`;
}

// ── Mini KPI card ─────────────────────────────────────────────────────────────
function renderMiniKPI(label, value, year, cls, source) {
  const srcHtml = source ? ` <span class="src-tag">${source}</span>` : '';
  return `
    <div class="panel">
      <div class="panel__body" style="padding:12px 14px">
        <div class="kpi-tile__lbl">${label}</div>
        <div class="kpi-tile__val ${cls || ''}" style="font-size:18px;margin-top:6px">${value}</div>
        <div class="kpi-tile__delta">${year || '—'}${srcHtml}</div>
      </div>
    </div>`;
}

// ── Standing chart (vs G20 median) ───────────────────────────────────────────
function renderStanding(iso3) {
  const GROUPS = [
    { title: 'Growth and prices', keys: [
      { key: 'GDP_GROWTH',     label: 'Real GDP growth',     fmt: v => A.fmtSignedPct(v), good: 'high' },
      { key: 'INFLATION',      label: 'Inflation (CPI)',     fmt: v => v.toFixed(1) + '%', good: 'low' },
      { key: 'GDP_CAPITA_PPP', label: 'GDP per capita, PPP', fmt: v => '$' + Math.round(v / 1000) + 'K', good: 'high' },
    ] },
    { title: 'Labor market', keys: [
      { key: 'UNEMPLOYMENT',   label: 'Unemployment',        fmt: v => v.toFixed(1) + '%', good: 'low' },
      { key: 'YOUTH_UNEMP',    label: 'Youth unemployment',  fmt: v => v.toFixed(1) + '%', good: 'low' },
      { key: 'FEMALE_LFP',     label: 'Female participation', fmt: v => v.toFixed(1) + '%', good: 'high' },
    ] },
    { title: 'Public finances', keys: [
      { key: 'DEBT_GDP',       label: 'Government debt',     fmt: v => v.toFixed(0) + '% GDP', good: 'low' },
      { key: 'FISCAL_BAL',     label: 'Fiscal balance',      fmt: v => A.fmtSignedPct(v) + ' GDP', good: 'high' },
      { key: 'TAX_REVENUE',    label: 'Tax revenue',         fmt: v => v.toFixed(1) + '% GDP' },
    ] },
    { title: 'Trade and investment', keys: [
      { key: 'CURRENT_ACC',    label: 'Current account',     fmt: v => A.fmtSignedPct(v) + ' GDP' },
      { key: 'EXPORTS_GDP',    label: 'Exports',             fmt: v => v.toFixed(1) + '% GDP' },
      { key: 'CAPITAL_FORM',   label: 'Investment',          fmt: v => v.toFixed(1) + '% GDP' },
    ] },
    { title: 'People and innovation', keys: [
      { key: 'HEALTH_EXP',     label: 'Health spending',     fmt: v => v.toFixed(1) + '% GDP' },
      { key: 'EDUC_EXP',       label: 'Education spending',  fmt: v => v.toFixed(1) + '% GDP' },
      { key: 'RD_EXP',         label: 'R&D spending',        fmt: v => v.toFixed(2) + '% GDP', good: 'high' },
    ] },
  ];
  const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');

  const row = ({ key, label, fmt, good }) => {
    const rank = window.G20Data.getRanking(key).filter(c => c.iso3 !== 'EUU');
    const me = rank.findIndex(c => c.iso3 === iso3);
    if (rank.length < 3 || me < 0) return '';
    const vals = rank.map(c => c.value);
    const med = median(vals);
    const v = rank[me].value, yr = rank[me].year;
    const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
    const pos = (x) => (((x - lo) / span) * 100).toFixed(1);
    const better = good ? (good === 'high' ? v > med : v < med) : null;
    const dotCls = better === null ? '' : better ? ' is-good' : ' is-bad';
    const n = rank.length, r = me + 1;
    const rankTxt = r === 1 ? `highest in ${PEER_IN()}` : r === n ? `lowest in ${PEER_IN()}` : `${ordinal(r)} highest of ${n}`;
    const tip = `${label}: ${fmt(v)} (${yr}). ${PEER_CAP()} median ${fmt(med)}; range ${fmt(lo)} to ${fmt(hi)}.`;
    return `
      <div class="pos-row" title="${A.escapeAttr(tip)}">
        <div class="pos-lbl">${label}</div>
        <div class="pos-track" role="img" aria-label="${A.escapeAttr(tip + ' ' + rankTxt + '.')}">
          <span class="pos-end pos-end--lo">${fmt(lo)}</span>
          <span class="pos-line"></span>
          <span class="pos-med" style="left:${pos(med)}%"></span>
          <span class="pos-dot${dotCls}" style="left:${pos(v)}%"></span>
          <span class="pos-end pos-end--hi">${fmt(hi)}</span>
        </div>
        <div class="pos-val"><b>${fmt(v)}</b><span>${rankTxt} · ${yr}</span></div>
      </div>`;
  };

  const body = GROUPS.map(g => {
    const rows = g.keys.map(row).join('');
    return rows ? `<div class="pos-group"><div class="pos-group__title">${g.title}</div>${rows}</div>` : '';
  }).join('');
  if (!body) return '<div class="panel__body"><span style="color:var(--text-3);font-size:12px">Insufficient data</span></div>';
  return `<div class="pos-grid">${body}</div>
    <div class="standing-legend">
      <span class="pos-legend-dot is-good"></span> better than ${PEER()} median
      <span class="pos-legend-dot is-bad"></span> worse than median
      <span class="pos-legend-dot"></span> no better or worse direction
      <span class="pos-legend-med"></span> ${PEER()} median
    </div>`;
}

// ── Key facts strip (shown above analysis sections) ───────────────────────────
function renderKeyFacts(iso3) {
  const get = key => window.G20Data.getLatest(iso3, key, { annualOnly: true });
  const gdp    = get('GDP');
  const gr     = get('GDP_GROWTH');
  const inf    = get('INFLATION');
  const une    = get('UNEMPLOYMENT');
  const debt   = get('DEBT_GDP');
  const fiscal = get('FISCAL_BAL');
  const cap    = get('GDP_CAPITA');
  const life   = get('LIFE_EXPECT');

  const items = [
    gdp    ? { label: 'GDP',          val: A.fmtGDPScaled(gdp.value),   yr: gdp.year }    : null,
    gr     ? { label: 'GDP Growth',   val: A.fmtSignedPct(gr.value), yr: gr.year,
               cls: gr.value < 0 ? 'color:var(--neg)' : gr.value >= 4 ? 'color:var(--pos)' : '' } : null,
    inf    ? { label: 'Inflation',    val: inf.value.toFixed(1) + '%',    yr: inf.year,
               cls: inf.value > 8 ? 'color:var(--neg)' : inf.value > 4 ? 'color:var(--warn)' : '' } : null,
    une    ? { label: 'Unemployment', val: une.value.toFixed(1) + '%',    yr: une.year }    : null,
    debt   ? { label: 'Debt / GDP',   val: debt.value.toFixed(0) + '%',   yr: debt.year,
               cls: debt.value > 100 ? 'color:var(--warn)' : '' } : null,
    fiscal ? { label: 'Fiscal Bal.',  val: A.fmtSignedPct(fiscal.value), yr: fiscal.year,
               cls: fiscal.value < -6 ? 'color:var(--neg)' : fiscal.value < 0 ? 'color:var(--warn)' : 'color:var(--pos)' } : null,
    cap    ? { label: 'GDP / Capita', val: '$' + Math.round(cap.value/1000) + 'K',     yr: cap.year }    : null,
    life   ? { label: 'Life Expect.', val: life.value.toFixed(1) + ' yrs',              yr: life.year }   : null,
  ].filter(Boolean);

  if (!items.length) return '';
  return `<div class="brief-kf">${items.map(it => `
    <div class="brief-kf__row">
      <span class="brief-kf__lbl">${it.label}</span>
      <span class="brief-kf__val" style="${it.cls || ''}">${it.val}</span>
      <span class="brief-kf__yr">${it.yr}</span>
    </div>`).join('')}</div>`;
}

// ── OECD-style country brief panel ───────────────────────────────────────────
function renderCountryBrief(iso3, country, vintage, commentaryDate) {
  const vintageStr = [
    vintage ? `Data ${vintage}` : '',
    commentaryDate ? `Analysis ${commentaryDate}` : '',
  ].filter(Boolean).join(' · ');

  const sections = [
    { id: 0, heading: 'Economic Performance',        chartTitle: 'GDP (USD)',            chartSub: '2015–latest · WB',   canvasId: 'profile-gdp-chart',        dual: false },
    { id: 1, heading: 'Labor Market & Prices',      chartTitle: 'Unemployment %',       chartSub: 'WB',                 canvasId: 'profile-unemp-chart',       dual: true,
      chart2Title: 'CPI Inflation %',  chart2Sub: 'WB', canvas2Id: 'profile-inflation-chart' },
    { id: 2, heading: 'Fiscal Position',             chartTitle: 'Govt Debt / GDP %',   chartSub: 'IMF',                canvasId: 'profile-debt-chart',        dual: false },
    { id: 3, heading: 'External Sector & Investment',chartTitle: 'Current Account % GDP',chartSub: 'WB',                canvasId: 'profile-ca-chart',          dual: false },
    { id: 4, heading: 'Outlook & Key Risks',         chartTitle: 'GDP Growth %',         chartSub: 'Annual · WB',        canvasId: 'profile-growth-chart',      dual: false },
  ];

  const sectionRows = sections.map(s => {
    const chartPanel = s.dual ? `
      <div class="chart-panel chart-panel--mini">
        <div class="chart-panel__head">
          <span class="chart-panel__title">${s.chartTitle}</span>
          <span class="chart-panel__sub">${s.chartSub}</span>
        </div>
        <div class="chart-panel__body"><canvas id="${s.canvasId}"></canvas></div>
      </div>
      <div class="chart-panel chart-panel--mini" style="margin-top:8px">
        <div class="chart-panel__head">
          <span class="chart-panel__title">${s.chart2Title}</span>
          <span class="chart-panel__sub">${s.chart2Sub}</span>
        </div>
        <div class="chart-panel__body"><canvas id="${s.canvas2Id}"></canvas></div>
      </div>` : `
      <div class="chart-panel">
        <div class="chart-panel__head">
          <span class="chart-panel__title">${s.chartTitle}</span>
          <span class="chart-panel__sub">${s.chartSub}</span>
        </div>
        <div class="chart-panel__body"><canvas id="${s.canvasId}"></canvas></div>
      </div>`;

    return `
    <div class="country-section-row" id="csrow-${s.id}">
      <div class="country-section__text">
        <div class="brief-section__hd">${s.heading}</div>
        <div class="brief-section__claim" id="brief-claim-${s.id}"></div>
        <p class="brief-section__body" id="brief-body-${s.id}">Loading…</p>
      </div>
      <div class="country-section__chart">${chartPanel}</div>
    </div>`;
  }).join('');

  return `
  <div class="country-brief" id="country-brief">
    <div class="country-brief__head">
      <div>
        <div class="country-brief__headline" id="brief-headline">—</div>
        <div class="country-brief__vintage">${A.escapeText(vintageStr)}</div>
      </div>
      <div class="country-brief__actions">
        <button class="analyst-btn" onclick="saveBrief('${iso3}')">Save edits</button>
      </div>
    </div>

    ${renderKeyFacts(iso3)}

    ${sectionRows}

    <div class="country-brief__foot">
      <div class="brief-methodology">
        <div class="brief-method__title">Data vintage: latest available reads, ${(() => {
          const yrs = ['GDP','GDP_GROWTH','INFLATION','UNEMPLOYMENT','DEBT_GDP','FISCAL_BAL','CURRENT_ACC']
            .map(k => window.G20Data.getLatest(iso3, k)?.year).filter(Boolean);
          return yrs.length ? Math.max(...yrs) : new Date().getFullYear() - 1;
        })()}</div>
        <div class="brief-method__grid">
          ${[
            ['GDP',         'World Bank'],
            ['GDP_GROWTH',  'OECD/IMF WEO'],
            ['INFLATION',   'IMF WEO'],
            ['UNEMPLOYMENT','IMF WEO'],
            ['DEBT_GDP',    'IMF'],
            ['FISCAL_BAL',  'IMF WEO'],
            ['CURRENT_ACC', 'IMF WEO'],
            ['HEALTH_EXP',  'WB/WHO'],
            ['RD_EXP',      'OECD MSTI'],
            ['TRADE_GDP',   'World Bank'],
          ].map(([key, src]) => {
            const d = window.G20Data.getLatest(iso3, key);
            if (!d) return '';
            const label = d.period && d.period.length > 4
              ? `<span class="period-badge">${d.period.substring(4)} ${d.period.substring(0,4)}</span>`
              : d.year;
            return `<span class="m-ind">${key.replace('_',' ')}</span><span class="m-src">${src}</span><span class="m-yr">${label}</span>`;
          }).filter(Boolean).join('')}
        </div>
        <div class="brief-method__note">Sources: IMF World Economic Outlook · World Bank Open Data CC BY 4.0 · OECD MSTI · ${window.OECD_EO?.source || 'OECD Economic Outlook'} · Refreshed monthly via automated pipeline.</div>
      </div>
    </div>
  </div>`;
}

// ── Analyst commentary block ──────────────────────────────────────────────────
function renderAnalystBlock(iso3, countryName, contextSnippet, title, blockId) {
  blockId = blockId || 'main';
  const storageKey = `country:${iso3}:narrative:${blockId}`;
  const saved = '';

  return `
    <div class="analyst-block" id="analyst-block-${blockId}">
      <div class="analyst-block__head">
        <span class="analyst-block__title">${title || 'Analyst note'}</span>
        <div class="analyst-block__actions">
          <button class="analyst-btn" onclick="draftAnalysis('${iso3}', '${blockId}', '${A.escapeAttr(contextSnippet)}')">Draft with AI</button>
          <button class="analyst-btn" onclick="editAnalysis('${blockId}')">Edit</button>
          <button class="analyst-btn primary" onclick="saveAnalysis('${blockId}', '${iso3}')">Save</button>
        </div>
      </div>
      <div class="analyst-body" id="analyst-body-${blockId}">
        <div class="analyst-empty">No note yet. Click <b>Draft with AI</b> for a starting point, or <b>Edit</b> to write your own.</div>
      </div>
      <div class="analyst-foot">
        <span id="analyst-status-${blockId}">Not saved</span>
        <span>${countryName}</span>
      </div>
    </div>`;
}

// ── Analyst actions ───────────────────────────────────────────────────────────
window.editAnalysis = function(blockId) {
  const body = document.getElementById(`analyst-body-${blockId}`);
  if (!body) return;
  const current = body.querySelector('.analyst-saved, .analyst-draft, .analyst-empty');
  const text = current ? (current.textContent || '') : '';
  body.innerHTML = `<textarea class="analyst-textarea" id="analyst-textarea-${blockId}" placeholder="Write your analysis here…">${A.escapeText(text.trim())}</textarea>`;
  document.getElementById(`analyst-textarea-${blockId}`)?.focus();
};

window.saveAnalysis = function(blockId, iso3) {
  const textarea = document.getElementById(`analyst-textarea-${blockId}`);
  const body = document.getElementById(`analyst-body-${blockId}`);
  const status = document.getElementById(`analyst-status-${blockId}`);
  if (!body) return;

  const text = textarea ? textarea.value.trim() : (body.querySelector('.analyst-saved, .analyst-draft')?.textContent?.trim() || '');
  if (!text) return;

  const storageKey = `country:${iso3}:narrative:${blockId}`;
  try { localStorage.setItem(storageKey, text); } catch(e) {}

  body.innerHTML = `<div class="analyst-saved">${A.escapeText(text)}</div>`;
  if (status) status.textContent = 'Saved · ' + new Date().toLocaleTimeString();
};

window.draftAnalysis = async function(iso3, blockId, context) {
  const body = document.getElementById(`analyst-body-${blockId}`);
  const status = document.getElementById(`analyst-status-${blockId}`);
  if (!body) return;

  body.innerHTML = `<div class="analyst-draft">Drafting analysis…</div>`;

  const country = G20.find(c => c.iso3 === iso3) || (window.findEconomy && window.findEconomy(iso3));
  // The server supplies the indicators for this country; the prompt carries no numbers.
  const prompt = `Write a concise 3-4 sentence analyst note for ${country?.name || iso3} based on its latest indicators. Focus on key trends, risks, and outlook, in a professional, neutral tone suitable for an OECD-style economic brief.`;

  try {
    const r = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: prompt,
        country: iso3,
      }),
    });
    const { text, error } = await r.json();
    const draft = text || error || fallbackDraft(iso3, context);
    body.innerHTML = `<div class="analyst-draft">${A.escapeText(draft)}</div>`;
    if (status) status.textContent = 'AI draft · click Save to keep';
  } catch (e) {
    const draft = fallbackDraft(iso3, context);
    body.innerHTML = `<div class="analyst-draft">${A.escapeText(draft)}</div>`;
    if (status) status.textContent = 'Offline draft';
  }
};

function fallbackDraft(iso3, context) {
  const country = G20.find(c => c.iso3 === iso3) || (window.findEconomy && window.findEconomy(iso3));
  return `${country?.name || iso3}: ${context}. The economy shows mixed signals consistent with broader ${PEER()} trends. Further monitoring of fiscal trajectory and external balance is warranted.`;
}

// ── Data-driven commentary generator ─────────────────────────────────────────
function generateBriefContent(iso3) {
  // EUU is a 27-member aggregate, not a single sovereign — provide bloc-level framing
  if (iso3 === 'EUU') {
    return {
      headline: 'European Union: aggregate economic profile of 27 member states',
      sections: [
        'The European Union represents the combined economic output of 27 member states, functioning as a single-market aggregate within G20 frameworks. GDP and growth figures reflect euro area-wide averages and should be interpreted as bloc-level indicators rather than a single sovereign\'s performance.',
        'Inflation and labor market conditions in the EU aggregate mask substantial divergence across member states, from near-full employment in Germany and the Netherlands to structurally elevated unemployment across southern member economies. The ECB\'s single monetary policy must navigate this heterogeneity.',
        'EU fiscal data aggregates 27 sovereign governments operating under the Stability and Growth Pact framework, which targets deficits below 3% of GDP and debt below 60%, thresholds that multiple member states have exceeded and that are subject to ongoing reform.',
        'As the world\'s largest trading bloc, the EU\'s external position is shaped by Germany\'s manufacturing export surplus, the energy import dependency of southern and eastern member states, and the ongoing reorientation of supply chains away from Russia following the 2022 energy crisis.',
        (window.oecdOutlookSentence ? window.oecdOutlookSentence(window.OECD_EO, 'EA17', { html: true, subject: 'euro area' }) + ' ' : '').trimStart() + 'The EU\'s medium-term outlook centers on the twin transitions, digital and green, under the European Green Deal and industrial competitiveness agenda. Structural headwinds include demographic aging, energy security costs, and competitive pressure from US and Chinese industrial policy in strategic technology sectors.',
      ],
    };
  }

  // The text is built by country-text.js (shared with the generated fallback briefs) to the
  // house style in github.com/ankitmishra01/economic-writing-style.
  const country = G20.find(c => c.iso3 === iso3) || (window.findEconomy && window.findEconomy(iso3));
  const D = window.G20Data;
  const text = window.buildCountryText({
    iso3,
    name: country?.name || iso3,
    peer: PEER(),
    html: true,
    latest: (key) => D.getLatest(iso3, key),
    series: (key) => D.getSeries(iso3, key, 2000),
    projections: (key) => D.getSeriesWithProjections(iso3, key, 2000).filter(d => d.isProjection),
    ranking: (key) => D.getRanking(key).filter(c => c.iso3 !== 'EUU'),
    outlook: window.OECD_EO || null,
    model: window.computeGrowthForecast ? window.computeGrowthForecast(iso3) : null,
    curve: window.computeYieldCurve ? window.computeYieldCurve(iso3) : null,
    fragility: window.computeRiskScore ? window.computeRiskScore(iso3) : null,
  });
  return { headline: text.headline, sections: text.bodies, claims: text.leads };
}

// ── Load saved notes on mount ─────────────────────────────────────────────────
function loadSavedNotes(iso3) {
  const headline = document.getElementById('brief-headline');
  if (!headline) return;

  // 1. User-saved edits always win
  try {
    const savedJson = localStorage.getItem(`country:${iso3}:brief`);
    if (savedJson) {
      const saved = JSON.parse(savedJson);
      if (saved.headline) headline.textContent = saved.headline;
      (saved.sections || []).forEach((text, i) => {
        const p = document.getElementById(`brief-body-${i}`);
        if (p) p.textContent = text;
      });
      return;
    }
  } catch(e) {}

  // 2. Live data-driven prose (PRIMARY — always fires when data is available)
  const brief = generateBriefContent(iso3);
  if (brief && brief.sections.some(s => s && s !== '—')) {
    headline.innerHTML = brief.headline;
    brief.sections.forEach((html, i) => {
      const p = document.getElementById(`brief-body-${i}`);
      if (p) p.innerHTML = html;
      // The section's finding sits above the body as its heading (writing guide: headings are claims).
      const c = document.getElementById(`brief-claim-${i}`);
      if (c) c.textContent = (brief.claims && brief.claims[i]) || '';
    });
    return;
  }

  // 3. Fallback when live data is unavailable: the brief generated from the published
  //    data at the last refresh (sync/briefs.js → data/briefs/{ISO3}.json).
  fetch(`data/briefs/${iso3}.json`, { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : null))
    .then(b => {
      if (!b || !Array.isArray(b.sections)) return;
      headline.textContent = `${b.headline}${b.asOf ? ` (data to ${b.asOf}, refreshed ${String(b.generatedAt || '').slice(0, 10)})` : ''}`;
      b.sections.forEach((text, i) => {
        const p = document.getElementById(`brief-body-${i}`);
        if (p) p.textContent = text;
      });
    })
    .catch(() => {});
}

// ── Brief panel save ─────────────────────────────────────────────────────────
window.saveBrief = function(iso3) {
  const headline = document.getElementById('brief-headline');
  const sections = [];
  for (let i = 0; i < 5; i++) {
    const p = document.getElementById(`brief-body-${i}`);
    if (p) sections.push(p.textContent);
  }
  try {
    localStorage.setItem(`country:${iso3}:brief`, JSON.stringify({
      headline: headline?.textContent || '',
      sections,
      savedAt: new Date().toISOString(),
    }));
    const btn = document.querySelector('.country-brief__actions .analyst-btn');
    if (btn) { btn.textContent = 'Saved ✓'; setTimeout(() => { btn.textContent = 'Save edits'; }, 2000); }
  } catch(e) {}
};

// ── Chart.js trend charts ─────────────────────────────────────────────────────
window.mountCountryProfileCharts = function(iso3) {
  function tryMount() {
    if (!window.Chart) { setTimeout(tryMount, 200); return; }

    loadSavedNotes(iso3);

    const theme = A.chartTheme();
    const MONO = { family: "'Geist Mono', monospace" };
    const TICK_OPTS = { font: { ...MONO, size: 10 }, color: theme.tick };
    const TOOLTIP_BASE = {
      backgroundColor: theme.tooltipBg,
      titleColor: theme.tooltipTitle,
      bodyColor: theme.tooltipBody,
      titleFont: { ...MONO, size: 10 },
      bodyFont:  { ...MONO, size: 11 },
      padding: 8,
      cornerRadius: 4,
    };

    const OPTS = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { ...TOOLTIP_BASE },
        datalabels: { display: false },
      },
      scales: {
        x: { grid: { color: theme.grid }, ticks: { ...TICK_OPTS, maxTicksLimit: 6 } },
        y: { grid: { color: theme.grid }, ticks: { ...TICK_OPTS, maxTicksLimit: 5 } },
      },
      elements: { point: { radius: 2, hoverRadius: 4 }, line: { tension: 0.3, borderWidth: 1.5 } },
    };

    // Indicators that have IMF forward projections in the DB
    const PROJECTED_KEYS = new Set(['GDP_GROWTH', 'INFLATION', 'DEBT_GDP', 'UNEMPLOYMENT', 'FISCAL_BAL']);

    function lineChart(canvasId, key, color, fmtFn) {
      const canvas = document.getElementById(canvasId);
      if (!canvas) return;

      const hasProjections = PROJECTED_KEYS.has(key);
      const fullSeries = hasProjections
        ? window.G20Data.getSeriesWithProjections(iso3, key, 2015)
        : window.G20Data.getSeries(iso3, key, 2015);

      if (!fullSeries.length) {
        canvas.parentNode.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-4);font-family:var(--font-mono);font-size:11px">No data</div>';
        return;
      }

      // GDP: one unit for the whole axis, chosen from the largest value plotted.
      if (key === 'GDP') fmtFn = A.gdpAxisFormatter(fullSeries.map(d => d.value));

      const labels = fullSeries.map(d => d.year);
      const histData = fullSeries.map(d => d.isProjection ? null : d.value);
      const projData = fullSeries.map((d, i) => {
        if (!d.isProjection) return null;
        // Include the last historical point as the join so the dashed line connects
        if (i > 0 && !fullSeries[i - 1].isProjection) return fullSeries[i - 1].value;
        return d.value;
      });
      // Fill projection values forward
      const projFull = fullSeries.map((d, i) => {
        if (d.isProjection) return d.value;
        if (i < fullSeries.length - 1 && fullSeries[i + 1]?.isProjection) return d.value;
        return null;
      });

      const datasets = [{
        label: 'Historical',
        data: histData,
        borderColor: color,
        backgroundColor: color.replace(/[\d.]+\)$/, '0.06)'),
        fill: true,
        borderWidth: 1.5,
      }];

      if (hasProjections && fullSeries.some(d => d.isProjection)) {
        datasets.push({
          label: 'IMF Forecast',
          data: projFull,
          borderColor: color.replace(/[\d.]+\)$/, '0.5)'),
          backgroundColor: 'transparent',
          fill: false,
          borderWidth: 1.5,
          borderDash: [5, 4],
          pointRadius: 2,
          pointStyle: 'circle',
        });
      }

      const existing = Chart.getChart(canvas);
      if (existing) existing.destroy();

      new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: { labels, datasets },
        options: {
          ...OPTS,
          plugins: {
            ...OPTS.plugins,
            tooltip: {
              ...TOOLTIP_BASE,
              callbacks: {
                title: ctx => {
                  const yr = ctx[0]?.label;
                  const isProj = fullSeries.find(d => d.year === parseInt(yr))?.isProjection;
                  return `${yr}${isProj ? ' (IMF forecast)' : ''}`;
                },
                label: ctx => `  ${fmtFn ? fmtFn(ctx.parsed.y) : ctx.parsed.y.toFixed(2)}`,
              },
            },
            legend: {
              display: hasProjections && fullSeries.some(d => d.isProjection),
              labels: { color: theme.tick, font: { size: 10 }, boxWidth: 20, padding: 8 },
            },
          },
          scales: {
            ...OPTS.scales,
            y: { ...OPTS.scales.y, ticks: { ...OPTS.scales.y.ticks, callback: fmtFn } },
          },
        },
      });
    }

    // Neutral GDP line: near-black in light mode, near-white in dark mode (it vanished on the dark background).
    const neutralLine = document.documentElement.getAttribute('data-theme') === 'dark' ? 'rgba(242,240,236,0.85)' : 'rgba(10,10,10,0.8)';
    lineChart('profile-gdp-chart',        'GDP',          neutralLine,  v => A.fmtGDPScaled(v));
    lineChart('profile-unemp-chart',      'UNEMPLOYMENT', 'rgba(161,98,7,1)',    v => v.toFixed(1) + '%');
    lineChart('profile-inflation-chart',  'INFLATION',    'rgba(185,28,28,1)',   v => v.toFixed(1) + '%');
    lineChart('profile-debt-chart',       'DEBT_GDP',     'rgba(91,33,182,1)',   v => v.toFixed(0) + '%');
    lineChart('profile-ca-chart',         'CURRENT_ACC',  'rgba(30,64,175,1)',   v => A.fmtSignedPct(v));
    lineChart('profile-growth-chart',     'GDP_GROWTH',   'rgba(4,120,87,1)',    v => A.fmtSignedPct(v));
  }
  tryMount();
};

// ── AI Outlook card (powered by AI Trajectory Index) ─────────────────────────
// Emits placeholder shell; content injected async by mountAIOutlookCard()
function renderAIOutlookCard(countryName) {
  const iso3 = window.G20?.find(c => c.name === countryName)?.iso3 || 'XX';
  return `
  <div class="sec-head" style="margin-top:4px">
    <div class="sec-head__title">AI Outlook
      <span class="sec-head__sub">AI Trajectory Index · 5 dimensions</span>
    </div>
    <div class="sec-head__actions">
      <a href="https://ai-trajectory-index.vercel.app" target="_blank" rel="noopener"
         class="sec-head__tab" style="text-decoration:none;font-size:11px" id="ai-outlook-link-${iso3}">Full Index ↗</a>
    </div>
  </div>
  <div id="ai-outlook-${iso3}" class="panel mb-20">
    <div class="panel__body" style="padding:16px 20px;display:flex;align-items:center;gap:8px;font-family:var(--font-mono);font-size:11px;color:var(--text-4)">
      <div class="spinner" style="width:14px;height:14px;flex-shrink:0"></div>
      Loading AI Outlook…
    </div>
  </div>`;
}

// ── Async AI Outlook content ──────────────────────────────────────────────────
function buildAIOutlookHTML(ai) {
  const dims = ['infrastructure','talent','governance','investment','economic_readiness'];
  const dimLabels = { infrastructure:'Infra', talent:'Talent', governance:'Gov', investment:'Invest', economic_readiness:'Econ' };
  const dimFull   = { infrastructure:'Infrastructure', talent:'Talent', governance:'Governance', investment:'Investment', economic_readiness:'Economic Readiness' };
  const scores    = dims.map(d => ai.scores[d]?.score ?? 0);
  const maxIdx    = scores.indexOf(Math.max(...scores));
  const minIdx    = scores.indexOf(Math.min(...scores));
  const maxDim    = dims[maxIdx];
  const minDim    = dims[minIdx];
  const gain      = ai.projected_score_2028 - ai.total_score;
  const trajArrow = gain > 3 ? '↑' : gain < -1 ? '↓' : '→';
  const trajCls   = gain > 3 ? 'v-pos' : gain < -1 ? 'v-neg' : '';

  const barsHTML = dims.map((d, i) => `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:7px">
      <div style="width:80px;font-family:var(--font-mono);font-size:10px;color:var(--text-3);flex-shrink:0">${dimLabels[d]}</div>
      <div style="flex:1;height:6px;background:var(--bg-2);border-radius:3px;overflow:hidden">
        <div style="height:100%;width:${(scores[i]/20*100).toFixed(0)}%;background:var(--ink);border-radius:3px;opacity:.8"></div>
      </div>
      <div style="font-family:var(--font-mono);font-size:10px;color:var(--text-2);width:28px;text-align:right">${scores[i]}/20</div>
    </div>`).join('');

  const maxReasons = (ai.scores[maxDim]?.reasons || []).map(r => `<li>${A.escapeText(r)}</li>`).join('');
  const minReasons = (ai.scores[minDim]?.reasons || []).map(r => `<li>${A.escapeText(r)}</li>`).join('');

  return `<div class="panel__body" style="padding:16px 20px">
    <!-- Scoreboard -->
    <div style="display:grid;grid-template-columns:auto 1fr;gap:24px;align-items:start;margin-bottom:16px">
      <div style="min-width:140px">
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--text-3);margin-bottom:6px">TOTAL SCORE</div>
        <div style="font-size:2.4rem;font-weight:700;line-height:1;color:var(--ink)">${ai.total_score}</div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--text-4)">/100</div>
        <div style="margin-top:10px;font-size:11px;color:var(--text-2)">
          <span class="${trajCls}" style="font-size:1.1em">${trajArrow}</span>
          <span style="font-family:var(--font-mono)">${ai.projected_score_2028}</span>
          <span style="color:var(--text-4)"> by 2028</span>
        </div>
        <div style="margin-top:8px;font-size:11px;color:var(--text-3)">
          Strength: <span style="color:var(--text-2)">${dimLabels[maxDim]}</span>
        </div>
        <div style="font-size:11px;color:var(--text-3)">
          Gap: <span style="color:var(--text-2)">${dimLabels[minDim]}</span>
        </div>
      </div>
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--text-3);margin-bottom:10px">DIMENSION BREAKDOWN</div>
        ${barsHTML}
      </div>
    </div>

    <!-- Narrative section -->
    <div style="border-top:1px solid var(--rule);padding-top:16px;display:flex;flex-direction:column;gap:12px">

      <div class="ai-driver-block">
        <div class="ai-driver-block__label">&#x2B06; Key driver</div>
        <div class="ai-driver-block__text">${A.escapeText(ai.top_accelerator || '—')}</div>
      </div>

      <div class="ai-risk-block">
        <div class="ai-risk-block__label">&#x26A0; Key risk</div>
        <div class="ai-risk-block__text">${A.escapeText(ai.top_risk || '—')}</div>
      </div>

      ${maxReasons ? `
      <div>
        <div class="ai-reasons-label">Why ${A.escapeText(dimFull[maxDim])} leads</div>
        <ul class="ai-reasons-list ai-reasons-list--pos">${maxReasons}</ul>
      </div>` : ''}

      ${minReasons ? `
      <div>
        <div class="ai-reasons-label">Why ${A.escapeText(dimFull[minDim])} is the gap</div>
        <ul class="ai-reasons-list">${minReasons}</ul>
      </div>` : ''}

    </div>
  </div>`;
}

async function mountAIOutlookCard(iso3) {
  const el = document.getElementById('ai-outlook-' + iso3);
  if (!el) return;
  try {
    // Matched by ISO3 against the AI Trajectory Index (data/ai-index.json), so any economy works in any scope.
    const idx = await loadAIIndex();
    let ai = idx.countries[iso3];
    if (ai) {
      // Pillar reasons live in a small per-economy file; the card still renders without them.
      try {
        const r = await fetch(`data/ai-index/${iso3}.json`, { signal: AbortSignal.timeout(6000) });
        if (r.ok) {
          const d = await r.json();
          const scores = {};
          for (const [k, v] of Object.entries(ai.scores || {})) scores[k] = { ...v, reasons: d.reasons?.[k] || v.reasons };
          ai = { ...ai, scores };
        }
      } catch (_) { /* reasons are optional */ }
    }
    if (!ai) {
      el.innerHTML = '<div class="panel__body" style="padding:16px 20px;font-size:12px;color:var(--text-4)">The AI Trajectory Index does not cover this economy yet.</div>';
      return;
    }
    // Upgrade the header link to the per-country page
    const linkEl = document.getElementById('ai-outlook-link-' + iso3);
    if (linkEl && ai.slug) linkEl.href = `https://ai-trajectory-index.vercel.app/country/${encodeURIComponent(ai.slug)}`;
    const basis = ai.data_source === 'live' ? 'live score' : 'baseline score';
    const asOf = idx.asOf ? ` · as of ${new Date(idx.asOf).toISOString().slice(0, 10)}` : '';
    el.innerHTML = buildAIOutlookHTML(ai) +
      `<div class="panel__body" style="padding:0 20px 14px;font-family:var(--font-mono);font-size:10px;color:var(--text-4)">AI Trajectory Index ${basis}${asOf}${ai.coverage_label ? ` · data coverage ${A.escapeText(ai.coverage_label)}` : ''}</div>`;
  } catch (e) {
    el.innerHTML = '<div class="panel__body" style="padding:16px 20px;font-size:12px;color:var(--text-4)">Could not load AI Trajectory data.</div>';
  }
}
window.mountAIOutlookCard = mountAIOutlookCard;

// ── Utility ───────────────────────────────────────────────────────────────────
function median(arr) {
  if (!arr || !arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Watchlist toggle on the profile hero; the Watchlist scope updates immediately.
window.profileToggleWatch = function (iso3, btn) {
  const on = Scope.toggleWatch(iso3);
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? '★ Watching' : '☆ Watch';
  if (window.renderScopeSelect) window.renderScopeSelect();
};
