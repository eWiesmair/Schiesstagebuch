// Analyse: Übersicht der Disziplinen (Waffe + Kaliber + Distanz + Scheibe, nie gemischt) und Detailseite einer Disziplin
// mit Einschätzung, Trefferlage, Verlauf, Serien, Munition und Gefühl. Rechnen und Texte: core/disciplines.js.
import { formatCount, formatShortDate, escapeHtml, plural } from '../core/format.js';
import { getCompetitionName } from '../core/competition.js';
import { aggregateByWeapon } from '../core/analysis.js';
import {
  averageSpread, averageValue, collectPlot, compareAmmo, compareFeelings, compareRearSupport, describeDiscipline, disciplineTrend, filterDiscipline, getMetric, groupByDiscipline, maxValue,
  measuredItems, seriesAverages, shortVerdict, weaponOptions
} from '../core/disciplines.js';
import { feelingLabel, getFeeling } from '../core/feeling.js';
import { getSessionType } from '../core/sessionType.js';
import { getViewRadius, missText, ringRadius } from '../core/shotPlot.js';
import { aggregateYearly, TREND_CHART_YEARLY_FROM } from '../core/trend.js';
import { store } from '../store.js';
import { addLine, byId, fillSelect, setChipOn } from './dom.js';
import { openEntryView } from './entryView.js';
import { feelingFace } from './feelingFace.js';
import { renderLineChart } from './lineChart.js';
import { registerView, switchView } from './router.js';
import { renderTargetPreview, renderTargetSvg } from './targetSvg.js';

export const VERDICT_CLS = { better: 'text-emerald-300', stable: 'text-sky-300', worse: 'text-red-300', insufficient: 'text-slate-400' };
const CELL = 'py-2.5 px-2 text-right';

const getDisciplines = () => groupByDiscipline(store.sessions, store.customWeapons, store.analysisOptions);
const centerPoint = (plot) => (plot && plot.center ? { x: plot.center.meanX, y: plot.center.meanY } : null);

/* ------------------------------ Übersicht ------------------------------ */

// Kleine Scheibe mit dem Treffpunkt der letzten Einträge; ohne Trefferlage nur die Scheibe, ohne Scheibe die Wertungsart
function thumbnail(discipline, trend) {
  const cls = 'block w-full h-full';
  const plot = collectPlot(discipline, trend.recent);
  if (plot && plot.center) {
    const { face } = plot;
    const far = Math.hypot(plot.center.meanX, plot.center.meanY) * 1.25;
    const R = face.kind === 'grid' ? getViewRadius(face, [centerPoint(plot)]) : Math.max(ringRadius(face, Math.max(1, face.top - 3)), far);
    return renderTargetSvg(face, { R, mean: centerPoint(plot), meanScale: 3, thumbnail: true, className: cls });
  }
  if (discipline.target) return renderTargetPreview(discipline.target, { className: cls });
  return `<span class="flex h-full items-center justify-center bg-tactical-950 px-1 text-center text-xs font-bold text-gold-400">${discipline.mode === 'ipsc' ? 'IPSC' : 'Platten'}</span>`;
}

// „Liegend · Zweibein · bewegt“ nur zwischen den Angaben umbrechen
const stanceHtml = (stance) => stance.split(' · ').map(part => `<span class="whitespace-nowrap">${escapeHtml(part)}</span>`).join(' · ');

// Zeile: Distanz mit Anzahl, darunter der Anschlag, darunter die Scheibe mit den Wertungen „Präzision 1–11 | 1–10 + X“ (Nutzer 2027-01-02, E1 C)
function disciplineRow(discipline) {
  const trend = disciplineTrend(discipline);
  const value = averageValue(trend.recent);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.discipline = discipline.key;
  btn.className = 'w-full flex items-center gap-3 rounded-2xl bg-tactical-900 hover:bg-tactical-850 border border-white/10 hover:border-gold-500/40 p-2.5 text-left transition touch-manipulation';
  btn.innerHTML = `
    <span class="block w-16 h-16 shrink-0 overflow-hidden rounded-xl" aria-hidden="true">${thumbnail(discipline, trend)}</span>
    <span class="min-w-0 flex-1">
      <span class="flex flex-wrap items-baseline gap-x-2">
        <span class="text-base font-bold text-white">${escapeHtml(discipline.heading)}</span>
        <span class="whitespace-nowrap text-xs text-slate-400">${plural(discipline.items.length, 'Eintrag', 'Einträge')}</span>
      </span>
      ${discipline.stance ? `<span class="block text-[13px] font-semibold leading-snug text-slate-200">${stanceHtml(discipline.stance)}</span>` : ''}
      <span class="block text-xs text-slate-300">${escapeHtml(discipline.subtitle)}${discipline.otherScoring ? ` <span class="whitespace-nowrap"><span class="text-slate-500">|</span> ${escapeHtml(discipline.otherScoring)}</span>` : ''}</span>
    </span>
    <span class="shrink-0 text-right">
      <span class="block font-condensed text-2xl font-bold leading-tight text-white">${value === null ? '–' : getMetric(discipline).short(value)}</span>
      <span class="block text-xs font-semibold ${VERDICT_CLS[trend.verdict]}">${shortVerdict(trend)}</span>
    </span>`;
  return btn;
}

// Auswahl „Waffe + Kaliber“, ab zwei Waffen sichtbar. Gibt es die gewählte nicht mehr (z. B. Eintrag gelöscht): wieder alle
function renderWeaponFilter(disciplines) {
  const options = weaponOptions(disciplines);
  if (options.length < 2 || !options.some(([key]) => key === store.statsWeapon)) store.statsWeapon = '';
  const select = byId('statsWeapon');
  fillSelect(select, options, { first: ['', 'Alle Waffen'] });
  select.value = store.statsWeapon;
  select.classList.toggle('hidden', options.length < 2);
  select.classList.toggle('chip-on', Boolean(store.statsWeapon));
}

function renderOverview() {
  const all = getDisciplines();
  renderWeaponFilter(all);
  const disciplines = store.statsWeapon ? all.filter(d => d.weaponKey === store.statsWeapon) : all;
  byId('disciplineHint').classList.toggle('hidden', !disciplines.length);

  const list = byId('disciplineList');
  list.innerHTML = '';
  if (!disciplines.length) addLine(list, 'Noch keine Trainings oder Bewerbe mit Treffern.', 'rounded-2xl bg-tactical-900 border border-white/10 py-6 text-center text-xs text-slate-400');
  const byWeapon = new Map();
  disciplines.forEach(d => {
    if (!byWeapon.has(d.weaponKey)) byWeapon.set(d.weaponKey, []);
    byWeapon.get(d.weaponKey).push(d);
  });
  byWeapon.forEach(group => {
    const section = document.createElement('section');
    section.className = 'space-y-2';
    const h = document.createElement('h2');
    h.className = 'px-1 text-sm font-bold text-slate-300';
    h.textContent = group[0].weapon;
    section.append(h, ...group.map(disciplineRow));
    list.appendChild(section);
  });
  renderWeaponStatsTable();
}

function renderWeaponStatsTable() {
  const rows = aggregateByWeapon(store.sessions);
  byId('weaponStatsTableBody').innerHTML = rows.map(r => `
    <tr>
      <td class="py-2.5 pr-3 font-semibold text-white">${escapeHtml(r.weapon)}</td>
      <td class="${CELL} text-slate-300">${r.count}</td>
      <td class="${CELL} font-bold text-gold-400">${formatCount(r.shots)}</td>
      <td class="${CELL} pr-0 text-slate-400">${formatShortDate(r.lastDate)}</td>
    </tr>`).join('') || '<tr><td colspan="4" class="py-6 text-center text-slate-400">Noch keine Daten vorhanden.</td></tr>';
}

/* ------------------------------ Detailseite ------------------------------ */

// Gewählte Einträge (letzte, davor, alle); ohne Vergleich immer alle
function selectItems(discipline, trend) {
  const { span } = store.statsDetail;
  if (!trend.blockSize || span === 'all') return measuredItems(discipline);
  return trend[span];
}

function renderSwitches(whole, trend) {
  const { span, type } = store.statsDetail;
  const types = new Set(whole.items.map(i => getSessionType(i.session)));
  byId('statsTypeSwitch').classList.toggle('hidden', types.size < 2);
  byId('statsTypeSwitch').querySelectorAll('button').forEach(b => setChipOn(b, b.dataset.type === type));
  byId('statsSpanSwitch').classList.toggle('hidden', !trend.blockSize);
  byId('statsSpanSwitch').querySelectorAll('button').forEach(b => {
    setChipOn(b, b.dataset.span === span);
    if (b.dataset.span === 'recent') b.textContent = `Letzte ${trend.blockSize}`;
    if (b.dataset.span === 'previous') b.textContent = `${trend.blockSize} davor`;
  });
}

function renderVerdict(discipline, trend) {
  const { title, lines } = describeDiscipline(discipline, trend);
  const keepUnits = (text) => text.replace(/(\d) (mm|m|%|mrad|MOA)(?![a-zäöü])/gi, '$1\u00a0$2'); // Zahl und Einheit nicht umbrechen
  byId('statsVerdict').textContent = keepUnits(title);
  byId('statsVerdict').className = `text-base font-bold ${VERDICT_CLS[trend.verdict]}`;
  byId('statsVerdictText').innerHTML = '';
  lines.forEach(line => addLine(byId('statsVerdictText'), keepUnits(line)));
}

// Trefferlage der Auswahl mit Treffpunkt; bei den letzten Einträgen auch der Treffpunkt davor
function renderPlot(discipline, trend, items) {
  const plot = collectPlot(discipline, items);
  const grid = discipline.mode === 'group';
  const has = Boolean(plot && plot.center);
  byId('statsPlot').classList.toggle('hidden', !has);
  const before = has && trend.blockSize && store.statsDetail.span === 'recent' ? centerPoint(collectPlot(discipline, trend.previous)) : null;
  if (has) {
    byId('statsPlotSvg').innerHTML = renderTargetSvg(plot.face, {
      R: getViewRadius(plot.face, plot.points), shots: plot.points.map(({ x, y }) => ({ x, y, kind: 'active' })),
      caliberMm: plot.points[plot.points.length - 1].caliberMm, mean: centerPoint(plot), meanScale: 2, before, className: 'block w-full h-auto'
    });
    const others = plot.others.points ? `, davon ${formatCount(plot.others.points)} aus ${plot.others.label}` : '';
    byId('statsPlotCount').textContent = `${formatCount(plot.center.count)} Treffer aus ${plural(plot.entries, 'Eintrag', 'Einträgen')}${others}`;
  }
  byId('statsPlotBefore').classList.toggle('hidden', !before);
  const missing = plot ? plot.shots - (has ? plot.center.count : 0) : 0;
  byId('statsPlotMissing').classList.toggle('hidden', !missing);
  byId('statsPlotMissing').textContent = has && grid ? `${missText(missing)}, nicht in der Trefferlage enthalten.` : has
    ? `${formatCount(missing)} von ${formatCount(plot.shots)} Treffern haben keine Lage und fehlen hier.`
    : 'Keine Trefferlage vorhanden, da diese Einträge kein Trefferbild enthalten.';

  const metric = getMetric(discipline);
  const value = averageValue(items);
  const numbers = [[value === null ? '–' : metric.format(value), metric.label]];
  if (has) {
    const spread = grid ? averageSpread(items) : plot.center.meanRadius;
    numbers.push([spread === null ? '–' : `${Math.round(spread)} mm`, grid ? 'Ø Streukreis je Runde' : 'Streuung (mittlerer Abstand)']);
    numbers.push([`${Math.round(Math.hypot(plot.center.meanX, plot.center.meanY))} mm`, 'Treffpunkt neben der Mitte']);
  } else {
    numbers.push([formatCount(items.length), 'Einträge'], [formatCount(items.reduce((a, i) => a + i.shots, 0)), 'Schüsse']);
  }
  byId('statsNumbers').innerHTML = numbers.map(([v, label]) => `
    <div class="border-t border-white/10 pt-2"><div class="font-condensed text-2xl font-bold text-white">${escapeHtml(v)}</div><div class="text-xs leading-snug text-slate-400">${escapeHtml(label)}</div></div>`).join('');
}

function drawChart(container, discipline, points, label) {
  const metric = getMetric(discipline);
  container.innerHTML = renderLineChart(points, { width: container.clientWidth, format: metric.axis, minSpan: metric.minSpan, max: maxValue(discipline), label });
  container.scrollLeft = container.scrollWidth; // neueste Einträge zuerst sichtbar
}

function entryPoint(metric, { session: s, value }) {
  const diamond = getSessionType(s) === 'competition';
  const name = diamond ? getCompetitionName(s) : '';
  const date = formatShortDate(s.date);
  const feeling = getFeeling(s);
  return { value, label: date, id: s.id, diamond, icon: feeling ? feelingFace(feeling, 18) : '', title: [date, diamond ? `Bewerb${name ? `: ${name}` : ''}` : '', `${metric.label} ${metric.format(value)}`, feeling ? `Gefühl: ${feelingLabel(feeling)}` : ''].filter(Boolean).join(' · ') };
}

function renderTrendChart(discipline) {
  const metric = getMetric(discipline);
  const items = measuredItems(discipline);
  const container = byId('trendChartContainer');
  byId('statsChartTitle').textContent = `Verlauf: ${metric.label} je Eintrag`;
  if (!items.length) {
    container.innerHTML = '';
    byId('chartHint').textContent = { ipsc: 'Der Hit Factor wird nur bei Einträgen mit Zeit berechnet.', group: 'Der Abstand wird ab 2 Treffern je Runde berechnet.' }[discipline.mode] || 'Keine Treffer eingetragen.';
    return;
  }
  const better = metric.lowerIsBetter ? 'Kleiner ist besser. ' : '';
  // Viele Einträge über mehrere Jahre: Jahresmittel statt einzelner Punkte
  const years = items.length >= TREND_CHART_YEARLY_FROM
    ? aggregateYearly(items.map(i => ({ date: i.session.date, value: i.value, weight: i.weight }))) : [];
  if (years.length > 1) {
    byId('statsChartTitle').textContent = `Verlauf: ${metric.label} je Jahr`;
    byId('chartHint').textContent = `${better}Jahresmittel (ab ${TREND_CHART_YEARLY_FROM} Einträgen), in Klammern die Anzahl der Einträge`;
    drawChart(container, discipline, years.map(y => ({
      value: y.value, label: `${y.year} (${y.count})`, title: `${y.year}: ${metric.label} ${metric.format(y.value)} aus ${plural(y.count, 'Eintrag', 'Einträgen')}`
    })), `Verlauf ${metric.label} je Jahr`);
    return;
  }
  const points = items.map(i => entryPoint(metric, i));
  byId('chartHint').textContent = `${better}Tippe auf einen Punkt, um den Eintrag zu öffnen.${points.some(p => p.diamond) ? ' Raute = Bewerb.' : ''}${points.some(p => p.icon) ? ' Gesicht = Gefühl.' : ''}`;
  drawChart(container, discipline, points, `Verlauf ${metric.label} je Eintrag`);
}

function renderSeries(discipline, items) {
  const metric = getMetric(discipline);
  const series = seriesAverages(discipline, items);
  byId('statsSeries').classList.toggle('hidden', series.length < 2);
  if (series.length < 2) return;
  byId('statsSeriesHint').textContent = `Mittelwert der gewählten Einträge. Eine ${metric.lowerIsBetter ? 'steigende' : 'fallende'} Linie zeigt nachlassende Ergebnisse gegen Ende.`;
  byId('statsSeriesTitle').textContent = `Innerhalb des Trainings: ${metric.label} je Serie`;
  drawChart(byId('statsSeriesChart'), discipline, series.map(s => ({
    value: s.value, label: `Serie ${s.index}`, title: `Serie ${s.index}: ${metric.format(s.value)}`
  })), `${metric.label} je Serie`);
}

// Vergleichstabelle (Munition, Auflage hinten): ab zwei Zeilen sichtbar; id: Karte, dazu …Metric, …Spread, …Note und …Body.
// Letzte Spalte: mittlerer Abstand vom Treffpunkt, bei der Wertung Streuung der Streukreis (der Abstand ist dort die Kennzahl)
function renderComparison(id, discipline, rows) {
  const metric = getMetric(discipline);
  const grid = discipline.mode === 'group';
  const spreadOf = (r) => (grid ? r.avgSpread : r.meanRadius);
  byId(`${id}Spread`).textContent = grid ? 'Ø Streukreis' : 'Streuung';
  byId(`${id}Note`).textContent = grid ? 'Alle Einträge. Ø Abstand = mittlerer Abstand zum Treffpunkt der Runde, kleiner ist besser.' : 'Alle Einträge. Streuung = mittlerer Abstand vom Treffpunkt.';
  byId(id).classList.toggle('hidden', rows.length < 2);
  byId(`${id}Metric`).textContent = metric.label;
  byId(`${id}Body`).innerHTML = rows.map(r => `
    <tr>
      <td class="py-2.5 pr-2 font-semibold text-white break-words">${escapeHtml(r.name)}</td>
      <td class="${CELL} text-slate-300">${formatCount(r.shots)}</td>
      <td class="${CELL} font-bold text-gold-400">${metric.format(r.value)}</td>
      <td class="${CELL} pr-0 text-slate-300">${spreadOf(r) === null ? '–' : `${Math.round(spreadOf(r))} mm`}</td>
    </tr>`).join('');
}

function renderFeelings(discipline) {
  const metric = getMetric(discipline);
  const { rows, text } = compareFeelings(discipline);
  byId('statsFeeling').classList.toggle('hidden', rows.length < 2);
  byId('statsFeelingMetric').textContent = metric.label;
  byId('statsFeelingText').textContent = text;
  byId('statsFeelingBody').innerHTML = rows.map(r => `
    <tr>
      <td class="py-2.5 pr-2 font-semibold text-white"><span class="flex items-center gap-2">${feelingFace(r.feeling, 22)}${r.label}</span></td>
      <td class="${CELL} text-slate-300">${r.count}</td>
      <td class="${CELL} pr-0 font-bold text-gold-400">${metric.format(r.value)}</td>
    </tr>`).join('');
}

function renderDetail(whole) {
  const discipline = filterDiscipline(whole, store.statsDetail.type);
  const trend = disciplineTrend(discipline);
  const items = selectItems(discipline, trend);
  byId('statsDetailWeapon').textContent = whole.weapon;
  byId('statsDetailTitle').textContent = `${whole.title} · ${whole.subtitle}`;
  byId('statsDetailConverted').textContent = whole.converted;
  byId('statsDetailConverted').classList.toggle('hidden', !whole.converted);
  renderSwitches(whole, trend);
  renderVerdict(discipline, trend);
  renderPlot(discipline, trend, items);
  renderTrendChart(discipline);
  renderSeries(discipline, items);
  renderFeelings(discipline);
  renderComparison('statsRear', discipline, compareRearSupport(discipline));
  renderComparison('statsAmmo', discipline, compareAmmo(discipline));
}

/* ------------------------------ Ansicht ------------------------------ */

export function renderStatsView() {
  const { key } = store.statsDetail;
  // Disziplin inzwischen weg (z. B. Eintrag gelöscht): Übersicht zeigen
  const current = key === null ? null : getDisciplines().find(d => d.key === key) || null;
  byId('statsOverview').classList.toggle('hidden', Boolean(current));
  byId('statsDetail').classList.toggle('hidden', !current);
  if (current) renderDetail(current); else renderOverview();
}

let lastKey = null; // zuletzt geöffnete Disziplin: „Vor“ und „Zurück“ aus dem Eintrag führen wieder dorthin

export function openDiscipline(key) {
  lastKey = key;
  Object.assign(store.statsDetail, { span: 'recent', type: '' });
  switchView('stats:detail');
}

export function bindStatsEvents() {
  registerView('stats', {
    render: renderStatsView,
    page: name => (name === 'detail' ? name : null),
    open: page => { store.statsDetail.key = page === 'detail' ? lastKey : null; renderStatsView(); }
  });
  byId('statsWeapon').addEventListener('change', (e) => { store.statsWeapon = e.target.value; renderStatsView(); });
  byId('disciplineList').addEventListener('click', (e) => {
    const row = e.target.closest('[data-discipline]');
    if (row) openDiscipline(row.dataset.discipline);
  });
  byId('btnStatsBack').addEventListener('click', () => switchView('stats'));
  // Art bzw. Auswahl der Einträge wechseln
  [['statsTypeSwitch', 'type'], ['statsSpanSwitch', 'span']].forEach(([id, field]) => {
    byId(id).addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      store.statsDetail[field] = btn.dataset[field];
      renderStatsView();
    });
  });
  byId('trendChartContainer').addEventListener('click', (e) => {
    const node = e.target.closest('[data-session-id]');
    if (node) openEntryView(node.dataset.sessionId, 'stats:detail');
  });
}
