// Statistik-Ansicht: Kennzahlen, Leistungsverlauf, Waffen-Tabelle.
import { escapeHtml, formatGermanDecimal, formatHitFactor, formatShortDate, plural } from '../core/format.js';
import { getWeaponLabel } from '../core/model.js';
import { getCompetitionName } from '../core/competition.js';
import { aggregateByWeapon, matchesEntryFilter, summarizeAnalysis } from '../core/analysis.js';
import { getSessionType, isShootingSession } from '../core/sessionType.js';
import {
  aggregateYearly, analyzeTrend, linearRegression, TREND_CHART_YEARLY_FROM, TREND_MIN_ENTRIES, TREND_STABLE_POINTS
} from '../core/trend.js';
import { chronological, getSessionSummary, summaryAvgPerShot } from '../core/session.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { populateFilterDropdowns } from './logbook.js';
import { openEntryView } from './entryView.js';
import { registerView } from './router.js';

export function renderStatsView() {
  populateFilterDropdowns();

  const fWeapon = byId('statsFilterWeapon').value;
  const fDist = byId('statsFilterDistance').value;
  const fMode = byId('statsFilterMode').value;
  const fType = byId('statsFilterType').value;

  document.querySelectorAll('.chart-metric-btn').forEach(btn => {
    const active = btn.dataset.metric === store.chartMetric;
    btn.className = [
      'chart-metric-btn px-2.5 py-1 rounded-lg text-xs font-semibold transition',
      active ? 'bg-gold-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
    ].join(' ');
  });

  // Nur Training & Bewerb – DryFire, Weiterbildung und Siegerehrung haben keine Treffer
  const filtered = store.sessions
    .filter(s => isShootingSession(s) && matchesEntryFilter(s, { weapon: fWeapon, distance: fDist, mode: fMode, type: fType }))
    .map(s => ({ session: s, stats: getSessionSummary(s) }))
    .sort((a, b) => chronological(a.session, b.session));

  const kpi = summarizeAnalysis(filtered, { modeFiltered: fMode !== '' });
  byId('kpiSessions').textContent = String(kpi.count);
  byId('kpiShots').textContent = String(kpi.totalShots);
  const best = kpi.best;
  byId('kpiBest').textContent = best ? `${best.stats.totalScore} / ${best.stats.maxTotal}` : '–';
  byId('kpiBestSub').textContent = best
    ? `${formatShortDate(best.session.date)} • ${getWeaponLabel(best.session)}`
    : (kpi.count > 0 ? 'Modus für Vergleich wählen' : '');
  byId('kpiAvgSeries').textContent = best ? formatGermanDecimal(kpi.avgSeries) : '–';
  byId('kpiAvgShot').textContent = best ? formatGermanDecimal(kpi.avgShot) : '–';
  byId('kpiXTotal').textContent = kpi.xCount > 0 ? `${kpi.xCount}× Innenzehner (X)` : '';

  renderTrendVerdict(filtered);
  renderTrendChart(filtered, kpi.sameMode);
  renderWeaponStatsTable();
}

// Wert eines Eintrags für die gewählte Kennzahl
function metricValue(item) {
  if (store.chartMetric === 'avgShot') return summaryAvgPerShot(item.stats);
  if (store.chartMetric === 'percent') return item.stats.performancePct;
  if (store.chartMetric === 'hitFactor') return item.stats.hitFactor;
  return item.stats.totalScore;
}

function formatMetric(v) {
  if (store.chartMetric === 'avgShot') return formatGermanDecimal(v);
  if (store.chartMetric === 'percent') return `${formatGermanDecimal(v)} %`;
  if (store.chartMetric === 'hitFactor') return formatHitFactor(v);
  return String(Math.round(v));
}

const formatSigned = (v) => `${v >= 0 ? '+' : '−'}${formatGermanDecimal(Math.abs(v))}`;

// Einschätzung "besser / gleich / schlechter" auf Basis von "Leistung %"
function renderTrendVerdict(items) {
  const withShots = items.filter(it => it.stats.totalShots > 0);
  const trend = analyzeTrend(withShots.map(it => ({ date: it.session.date, value: it.stats.performancePct })));
  const badge = byId('trendVerdictBadge');
  const text = byId('trendVerdictText');
  const V = {
    better: ['▲ Besser', 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'],
    stable: ['● Gleichbleibend', 'bg-sky-500/10 border-sky-500/35 text-sky-300'],
    worse: ['▼ Schlechter', 'bg-red-500/15 border-red-500/40 text-red-300'],
    insufficient: ['Zu wenig Daten', 'bg-tactical-950 border-white/10 text-slate-400']
  }[trend.verdict];
  badge.textContent = V[0];
  badge.className = `shrink-0 self-start px-3.5 py-2 rounded-xl border text-sm font-bold ${V[1]}`;

  const n = trend.blockSize;
  byId('trendRecent').textContent = trend.recentAvg !== null ? `${formatGermanDecimal(trend.recentAvg)} %` : '–';
  byId('trendPrevious').textContent = trend.previousAvg !== null ? `${formatGermanDecimal(trend.previousAvg)} %` : '–';
  byId('trendRecentLabel').textContent = n ? `Letzte ${n}` : 'Zuletzt';
  byId('trendPreviousLabel').textContent = n ? `${n} davor` : 'Davor';
  const slopeEl = byId('trendSlope');
  slopeEl.textContent = trend.slopePerMonth !== null ? `${formatSigned(trend.slopePerMonth)}` : '–';
  slopeEl.className = 'font-condensed text-2xl font-bold ' + (trend.slopePerMonth === null ? 'text-slate-300'
    : trend.slopePerMonth >= 0.5 ? 'text-emerald-400' : trend.slopePerMonth <= -0.5 ? 'text-red-400' : 'text-slate-300');

  if (trend.verdict === 'insufficient') {
    text.textContent = `Ab ${TREND_MIN_ENTRIES} Einträgen (aktuell ${trend.count}) gibt es eine Einschätzung. ` +
      'Grundlage ist „Leistung %“: Ø Wert je Schuss im Verhältnis zum Höchstwert – vergleichbar über alle Abläufe.';
    return trend;
  }
  const diff = `${formatSigned(trend.delta)} %-Punkte`;
  const base = `Die letzten ${n} Einträge liegen bei Ø ${formatGermanDecimal(trend.recentAvg)} %, die ${n} davor bei ${formatGermanDecimal(trend.previousAvg)} % (${diff}).`;
  const msg = {
    better: 'Du wirst besser – weiter so!',
    stable: `Deine Leistung ist stabil (Unterschied unter ${formatGermanDecimal(TREND_STABLE_POINTS)} %-Punkten).`,
    worse: 'Zuletzt etwas schwächer – ein Blick auf Waffe, Munition und Stand der letzten Einträge kann helfen.'
  }[trend.verdict];
  text.textContent = `${msg} ${base} Berücksichtigt die Filter oben.`;
  return trend;
}

function renderTrendChart(allItems, sameMode) {
  // Hit Factor gibt es nur bei IPSC-Einträgen mit Zeit
  const items = store.chartMetric === 'hitFactor' ? allItems.filter(it => it.stats.hitFactor !== null) : allItems;
  const container = byId('trendChartContainer');
  const comparableAcrossModes = store.chartMetric === 'percent' || store.chartMetric === 'hitFactor';
  const mixedFormats = new Set(items.map(it => it.stats.maxTotal)).size > 1;
  byId('chartMixedHint').classList.toggle('hidden', !(store.chartMetric === 'total' && mixedFormats));
  // Viele Einträge: Jahresmittel statt einzelner Punkte (schnell und lesbar; Klick öffnet dann keinen Eintrag)
  const yearly = items.length >= TREND_CHART_YEARLY_FROM;
  byId('chartMetricHint').textContent = yearly
    ? `Jahresmittel (ab ${TREND_CHART_YEARLY_FROM} Einträgen) – ${{
      percent: 'Leistung % = Ø Wert je Schuss im Verhältnis zum Höchstwert',
      total: 'Ø Gesamtergebnis je Jahr',
      avgShot: 'Ø Wert je Schuss je Jahr',
      hitFactor: 'Ø IPSC Hit Factor je Jahr (nur Einträge mit Zeit)'
    }[store.chartMetric] || ''} – in Klammern: Anzahl Einträge`
    : {
      percent: 'Leistung % = Ø Wert je Schuss im Verhältnis zum Höchstwert – Punkt anklicken zum Öffnen',
      total: 'Gesamtergebnis je Eintrag (chronologisch) – Punkt anklicken zum Öffnen',
      avgShot: 'Ø Wert je Schuss (chronologisch) – Punkt anklicken zum Öffnen',
      hitFactor: 'IPSC Hit Factor = Punkte nach Strafen ÷ Zeit – nur Einträge mit Zeit'
    }[store.chartMetric] || '';

  if (items.length === 0) {
    container.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">${store.chartMetric === 'hitFactor'
      ? 'Keine IPSC-Einträge mit Zeit für die aktuelle Filterauswahl.'
      : 'Keine Daten für die aktuelle Filterauswahl vorhanden.'}</div>`;
    return;
  }
  if (!sameMode && !comparableAcrossModes) {
    container.innerHTML = '<div class="py-10 text-center text-xs text-slate-400">Bitte wähle oben einen Wertungsmodus (Ringe, IPSC oder Fallscheiben) oder die Kennzahl „Leistung %“.</div>';
    return;
  }

  // Punkte des Diagramms: je Eintrag ({ value, item }) bzw. je Jahr ({ value, year, count })
  const series = yearly
    ? aggregateYearly(items.map(it => ({ date: it.session.date, value: metricValue(it) })))
    : items.map(it => ({ value: metricValue(it), item: it }));

  const W = Math.max(640, series.length * 76 + 90);
  const H = 260;
  const padL = 58, padR = 28, padT = 26, padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const values = series.map(p => p.value);
  const isPct = store.chartMetric === 'percent';
  const pad1 = store.chartMetric === 'avgShot' || store.chartMetric === 'hitFactor' ? 1 : (isPct ? 5 : 20);

  let minV = Math.min(...values);
  let maxV = Math.max(...values);
  if (minV === maxV) {
    minV = Math.max(0, minV - pad1);
    maxV = maxV + pad1;
  } else {
    const margin = (maxV - minV) * 0.18;
    minV = Math.max(0, minV - margin);
    maxV = maxV + margin;
  }
  if (isPct) maxV = Math.min(100, maxV);

  const xAt = (idx) => series.length === 1
    ? padL + plotW / 2
    : padL + (idx / (series.length - 1)) * plotW;
  const yAt = (v) => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

  const pts = series.map((p, idx) => ({ ...p, x: xAt(idx), y: yAt(values[idx]), val: values[idx] }));

  const gridLines = 4;
  let gridSvg = '';
  for (let g = 0; g <= gridLines; g++) {
    const frac = g / gridLines;
    const gv = minV + (maxV - minV) * (1 - frac);
    const gy = padT + plotH * frac;
    const label = store.chartMetric === 'total' ? Math.round(gv) : formatMetric(gv);
    gridSvg += `
      <line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 4"/>
      <text x="${padL - 10}" y="${gy + 4}" text-anchor="end" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">${label}</text>
    `;
  }

  const polyPoints = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = pts.length > 1
    ? `${pts[0].x.toFixed(1)},${padT + plotH} ${polyPoints} ${pts[pts.length - 1].x.toFixed(1)},${padT + plotH}`
    : '';

  // Trendlinie (lineare Regression über die angezeigten Werte)
  let trendSvg = '';
  const reg = pts.length >= 2 ? linearRegression(values.map((_, i) => i), values) : null;
  if (reg) {
    const clampY = (v) => Math.min(padT + plotH, Math.max(padT, yAt(v)));
    const y1 = clampY(reg.intercept);
    const y2 = clampY(reg.intercept + reg.slope * (values.length - 1));
    trendSvg = `<line x1="${xAt(0).toFixed(1)}" y1="${y1.toFixed(1)}" x2="${xAt(values.length - 1).toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#38BDF8" stroke-width="2" stroke-dasharray="7 6" opacity="0.85"/>`;
  }

  const yearNode = (p) => {
    const title = `${p.year}: Ø ${formatMetric(p.val)} aus ${plural(p.count, 'Eintrag', 'Einträgen')}`;
    const x = p.x.toFixed(1), y = p.y.toFixed(1);
    return `
      <g class="chart-year">
        <title>${escapeHtml(title)}</title>
        <circle cx="${x}" cy="${y}" r="5" fill="#D8B46E" stroke="#0D0F13" stroke-width="2"/>
        <text x="${x}" y="${(p.y - 11).toFixed(1)}" text-anchor="middle" fill="#F0CA7A" font-size="11" font-weight="700" font-family="Inter, sans-serif">${escapeHtml(formatMetric(p.val))}</text>
        <text x="${x}" y="${H - 14}" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">${p.year} (${p.count})</text>
      </g>
    `;
  };

  const nodesSvg = pts.map((p) => {
    if (!p.item) return yearNode(p);
    const s = p.item.session;
    const valLabel = formatMetric(p.val);
    const dateLabel = formatShortDate(s.date).slice(0, 6);
    const isComp = getSessionType(s) === 'competition';
    const compName = getCompetitionName(s);
    const title = `${formatShortDate(s.date)}${isComp ? ` • Bewerb${compName ? ': ' + compName : ''}` : ''} • ${getWeaponLabel(s)} (${s.distance}): ` +
      `${p.item.stats.totalScore}/${p.item.stats.maxTotal} • Ø ${formatGermanDecimal(summaryAvgPerShot(p.item.stats))} • ${formatGermanDecimal(p.item.stats.performancePct)} %`;
    const x = p.x.toFixed(1), y = p.y.toFixed(1);
    const marker = isComp
      ? `<rect x="${(p.x - 5.5).toFixed(1)}" y="${(p.y - 5.5).toFixed(1)}" width="11" height="11" fill="#F0CA7A" stroke="#FFFFFF" stroke-width="1.5" transform="rotate(45 ${x} ${y})"/>`
      : `<circle cx="${x}" cy="${y}" r="5" fill="#D8B46E" stroke="#0D0F13" stroke-width="2"/>`;
    return `
      <g class="chart-node cursor-pointer" data-session-id="${escapeHtml(String(s.id))}">
        <title>${escapeHtml(title)}</title>
        <circle cx="${x}" cy="${y}" r="12" fill="transparent"/>
        ${marker}
        <text x="${x}" y="${(p.y - 11).toFixed(1)}" text-anchor="middle" fill="#F0CA7A" font-size="11" font-weight="700" font-family="Inter, sans-serif">${escapeHtml(valLabel)}</text>
        <text x="${x}" y="${H - 14}" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">${dateLabel}</text>
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="w-full min-w-[540px] h-auto block select-none">
      <defs>
        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D8B46E" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#D8B46E" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      ${gridSvg}
      ${areaPoints ? `<polygon points="${areaPoints}" fill="url(#trendFill)"/>` : ''}
      ${pts.length > 1 ? `<polyline points="${polyPoints}" fill="none" stroke="#D8B46E" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${trendSvg}
      ${nodesSvg}
    </svg>
  `;

  // Ein Listener für alle Punkte (statt je Punkt einer)
  container.onclick = (event) => {
    const node = event.target.closest('.chart-node');
    if (node) openEntryView(node.dataset.sessionId, 'logbook');
  };
}

function renderWeaponStatsTable() {
  const tbody = byId('weaponStatsTableBody');
  tbody.innerHTML = '';

  const rows = aggregateByWeapon(store.sessions);
  if (rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">Noch keine Daten vorhanden.</td></tr>';
    return;
  }
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-white/[0.03] transition';
    tr.innerHTML = `
      <td class="py-2.5 pr-3 font-semibold text-white">${escapeHtml(r.weapon)}</td>
      <td class="py-2.5 px-2 text-right text-slate-300">${r.count}</td>
      <td class="py-2.5 px-2 text-right font-bold text-gold-400">${r.shots}</td>
      <td class="py-2.5 px-2 text-right text-slate-200">${r.avgShot === null ? '–' : formatGermanDecimal(r.avgShot)}</td>
      <td class="py-2.5 px-2 text-right text-emerald-400 font-semibold">${r.best ? `${r.best.totalScore} / ${r.best.maxTotal}` : 'Gemischt'}</td>
      <td class="py-2.5 pl-2 text-right text-slate-400">${formatShortDate(r.lastDate)}</td>
    `;
    tbody.appendChild(tr);
  });
}

// Analyse: Filter und Kennzahl des Verlaufs
export function bindStatsEvents() {
  registerView('stats', { render: renderStatsView });
  // Statistik-Filter & Chart-Metrik
  ['statsFilterWeapon', 'statsFilterDistance', 'statsFilterMode', 'statsFilterType'].forEach(id => {
    byId(id).addEventListener('change', renderStatsView);
  });
  document.querySelectorAll('.chart-metric-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      store.chartMetric = btn.dataset.metric;
      renderStatsView();
    });
  });
}
