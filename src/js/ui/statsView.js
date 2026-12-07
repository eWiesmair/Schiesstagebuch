// Statistik-Ansicht: Kennzahlen, Leistungsverlauf, Waffen-Tabelle.
import { escapeHtml, formatGermanDecimal, formatShortDate } from '../core/format.js';
import { cloneSessionToEditor } from '../core/model.js';
import { computeStatistics } from '../core/stats.js';
import { getSessionType } from '../core/scoring.js';
import { store } from '../store.js';
import { populateFilterDropdowns } from './logbook.js';
import { loadSessionIntoEditor } from './sessions.js';

// Anteil am Maximum – macht Ergebnisse mit unterschiedlichem Ablauf vergleichbar
function scoreRatio(stats) {
  return stats.maxTotal > 0 ? stats.totalScore / stats.maxTotal : 0;
}

export function renderStatsView() {
  populateFilterDropdowns();

  const fWeapon = document.getElementById('statsFilterWeapon').value;
  const fDist = document.getElementById('statsFilterDistance').value;
  const fMode = document.getElementById('statsFilterMode').value;
  const fType = document.getElementById('statsFilterType').value;

  document.querySelectorAll('.chart-metric-btn').forEach(btn => {
    const active = btn.dataset.metric === store.chartMetric;
    btn.className = [
      'chart-metric-btn px-2.5 py-1 rounded-lg text-xs font-semibold transition',
      active ? 'bg-gold-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
    ].join(' ');
  });

  const filtered = store.sessions
    .filter(s => {
      if (fWeapon && s.weaponName !== fWeapon) return false;
      if (fDist && s.distance !== fDist) return false;
      if (fMode && s.scoringMode !== fMode) return false;
      if (fType && getSessionType(s) !== fType) return false;
      return true;
    })
    .map(s => ({ session: s, stats: computeStatistics(cloneSessionToEditor(s)) }))
    .sort((a, b) => (a.session.date || '').localeCompare(b.session.date || ''));

  const count = filtered.length;
  const totalShots = filtered.reduce((acc, item) => acc + item.stats.totalShots, 0);
  const totalScoreSum = filtered.reduce((acc, item) => acc + item.stats.totalScore, 0);
  const totalRoundsSum = filtered.reduce((acc, item) => acc + item.stats.activeRoundsCount, 0);
  const totalX = filtered.reduce((acc, item) => acc + item.stats.xCount, 0);

  document.getElementById('kpiSessions').textContent = String(count);
  document.getElementById('kpiShots').textContent = String(totalShots);

  const sameMode = fMode !== '' || (count > 0 && new Set(filtered.map(i => i.session.scoringMode)).size === 1);

  if (count > 0 && sameMode) {
    let bestItem = filtered[0];
    filtered.forEach(item => {
      if (scoreRatio(item.stats) > scoreRatio(bestItem.stats)) bestItem = item;
    });
    document.getElementById('kpiBest').textContent = `${bestItem.stats.totalScore} / ${bestItem.stats.maxTotal}`;
    document.getElementById('kpiBestSub').textContent = `${formatShortDate(bestItem.session.date)} • ${bestItem.session.weaponName}`;

    const avgSer = totalRoundsSum > 0 ? totalScoreSum / totalRoundsSum : 0;
    const avgShot = totalShots > 0 ? totalScoreSum / totalShots : 0;
    document.getElementById('kpiAvgSeries').textContent = formatGermanDecimal(avgSer);
    document.getElementById('kpiAvgShot').textContent = formatGermanDecimal(avgShot);
    document.getElementById('kpiXTotal').textContent = (filtered[0].session.scoringMode === 'rings' && totalX > 0) ? `${totalX}× Innenzehner (X)` : '';
  } else {
    document.getElementById('kpiBest').textContent = '–';
    document.getElementById('kpiBestSub').textContent = count > 0 ? 'Modus für Vergleich wählen' : '';
    document.getElementById('kpiAvgSeries').textContent = '–';
    document.getElementById('kpiAvgShot').textContent = '–';
    document.getElementById('kpiXTotal').textContent = '';
  }

  renderTrendChart(filtered, sameMode);
  renderWeaponStatsTable();
}

export function renderTrendChart(items, sameMode) {
  const container = document.getElementById('trendChartContainer');
  if (items.length === 0) {
    container.innerHTML = '<div class="py-10 text-center text-xs text-slate-400">Keine Trainingsdaten für die aktuelle Filterauswahl vorhanden.</div>';
    return;
  }
  if (!sameMode) {
    container.innerHTML = '<div class="py-10 text-center text-xs text-slate-400">Bitte wähle oben einen Wertungsmodus (Ringe oder IPSC), um den Leistungsverlauf darzustellen.</div>';
    return;
  }

  const W = Math.max(640, items.length * 76 + 90);
  const H = 260;
  const padL = 52, padR = 28, padT = 26, padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const values = items.map(it =>
    store.chartMetric === 'avgShot' ? it.stats.avgPerShotExact : it.stats.totalScore
  );

  let minV = Math.min(...values);
  let maxV = Math.max(...values);
  if (minV === maxV) {
    minV = Math.max(0, minV - (store.chartMetric === 'avgShot' ? 1 : 20));
    maxV = maxV + (store.chartMetric === 'avgShot' ? 1 : 20);
  } else {
    const margin = (maxV - minV) * 0.18;
    minV = Math.max(0, minV - margin);
    maxV = maxV + margin;
  }

  const xAt = (idx) => items.length === 1
    ? padL + plotW / 2
    : padL + (idx / (items.length - 1)) * plotW;
  const yAt = (v) => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

  const pts = items.map((it, idx) => ({
    x: xAt(idx),
    y: yAt(values[idx]),
    val: values[idx],
    item: it
  }));

  const gridLines = 4;
  let gridSvg = '';
  for (let g = 0; g <= gridLines; g++) {
    const frac = g / gridLines;
    const gv = minV + (maxV - minV) * (1 - frac);
    const gy = padT + plotH * frac;
    const label = store.chartMetric === 'avgShot' ? formatGermanDecimal(gv) : Math.round(gv);
    gridSvg += `
      <line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 4"/>
      <text x="${padL - 10}" y="${gy + 4}" text-anchor="end" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">${label}</text>
    `;
  }

  const polyPoints = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = pts.length > 1
    ? `${pts[0].x.toFixed(1)},${padT + plotH} ${polyPoints} ${pts[pts.length - 1].x.toFixed(1)},${padT + plotH}`
    : '';

  const nodesSvg = pts.map((p) => {
    const valLabel = store.chartMetric === 'avgShot' ? formatGermanDecimal(p.val) : String(Math.round(p.val));
    const dateLabel = formatShortDate(p.item.session.date).slice(0, 6);
    const title = `${formatShortDate(p.item.session.date)} • ${p.item.session.weaponName} (${p.item.session.distance}): ${p.item.stats.totalScore}/${p.item.stats.maxTotal} (Ø ${formatGermanDecimal(p.item.stats.avgPerShotExact)})`;
    return `
      <g class="chart-node cursor-pointer" data-session-id="${p.item.session.id}">
        <title>${escapeHtml(title)}</title>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="12" fill="transparent"/>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="#D8B46E" stroke="#0D0F13" stroke-width="2"/>
        <text x="${p.x.toFixed(1)}" y="${(p.y - 11).toFixed(1)}" text-anchor="middle" fill="#F0CA7A" font-size="11" font-weight="700" font-family="Inter, sans-serif">${valLabel}</text>
        <text x="${p.x.toFixed(1)}" y="${H - 14}" text-anchor="middle" fill="#94A3B8" font-size="11" font-family="Inter, sans-serif">${dateLabel}</text>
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
      ${nodesSvg}
    </svg>
  `;

  container.querySelectorAll('.chart-node').forEach(node => {
    node.addEventListener('click', () => loadSessionIntoEditor(node.dataset.sessionId));
  });
}

export function renderWeaponStatsTable() {
  const tbody = document.getElementById('weaponStatsTableBody');
  tbody.innerHTML = '';

  if (store.sessions.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">Noch keine Daten vorhanden.</td></tr>';
    return;
  }

  const byWeapon = new Map();
  store.sessions.forEach(s => {
    const st = computeStatistics(cloneSessionToEditor(s));
    const key = s.weaponName || 'Unbenannt';
    if (!byWeapon.has(key)) {
      byWeapon.set(key, {
        weapon: key,
        count: 0,
        shots: 0,
        scoreSum: 0,
        bestScore: -1,
        bestMax: 0,
        lastDate: '',
        modes: new Set()
      });
    }
    const entry = byWeapon.get(key);
    entry.count += 1;
    entry.shots += st.totalShots;
    entry.scoreSum += st.totalScore;
    entry.modes.add(s.scoringMode);
    if (entry.bestScore < 0 || scoreRatio(st) > entry.bestScore / (entry.bestMax || 1)) {
      entry.bestScore = st.totalScore;
      entry.bestMax = st.maxTotal;
    }
    if ((s.date || '') > entry.lastDate) entry.lastDate = s.date || '';
  });

  const rows = [...byWeapon.values()].sort((a, b) => b.shots - a.shots);
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-white/[0.03] transition';
    const singleMode = r.modes.size === 1;
    const avgShot = (singleMode && r.shots > 0) ? formatGermanDecimal(r.scoreSum / r.shots) : '–';
    const best = singleMode ? `${r.bestScore} / ${r.bestMax}` : 'Gemischt';

    tr.innerHTML = `
      <td class="py-2.5 pr-3 font-semibold text-white">${escapeHtml(r.weapon)}</td>
      <td class="py-2.5 px-2 text-right text-slate-300">${r.count}</td>
      <td class="py-2.5 px-2 text-right font-bold text-gold-400">${r.shots}</td>
      <td class="py-2.5 px-2 text-right text-slate-200">${avgShot}</td>
      <td class="py-2.5 px-2 text-right text-emerald-400 font-semibold">${best}</td>
      <td class="py-2.5 pl-2 text-right text-slate-400">${formatShortDate(r.lastDate)}</td>
    `;
    tbody.appendChild(tr);
  });
}
