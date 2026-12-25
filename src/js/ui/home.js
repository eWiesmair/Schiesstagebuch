// Home-Screen: Erfassen (mit Ballistik: Erfassen/Ballistik), drei Blöcke mit gleich aufgebauten Zeilen (Tagebuch: neueste
// Einträge, Analyse: Entwicklung je Disziplin, Nachweis: Kennzahlen der letzten 12 Monate) und gruppierte Einstiege (Auswerten: Tagebuch, Analyse, Nachweis · Verwalten: Stammdaten, Einstellungen).
// Warnungen (Backup, Fristen, Reinigung) stehen als Abzeichen direkt am Ziel.
import { summarizeAuthorityLog } from '../core/authority.js';
import { GERMAN_MONTHS } from '../core/constants.js';
import { summarizeEntry } from '../core/entry.js';
import { formatCount, formatDateTime, formatShortDate, formatUpTo, plural } from '../core/format.js';
import { cloneSessionToEditor, getTodayIso, getWeaponLabel } from '../core/model.js';
import { summarizeActivity } from '../core/record.js';
import { isShootingSession } from '../core/sessionType.js';
import { appointmentsEmptyText, createAppointmentRow, homeAppointmentRows } from './appointments.js';
import { ballisticsHomeInfo } from './ballistics.js';
import { currentBackupReminder } from './backupReminder.js';
import { renderHeaderHints } from './headerHints.js';
import { getWeaponsDueForCleaning } from '../core/maintenance.js';
import { averageValue, getMetric, measuredItems, recentTrends, shortVerdict } from '../core/disciplines.js';
import { sparklinePoints, TREND_MIN_ENTRIES } from '../core/trend.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { openEntryView } from './entryView.js';
import { switchView } from './router.js';
import { openDiscipline, VERDICT_CLS } from './statsView.js';

const SPARK_POINTS = 12; // Werte in der Trend-Kurve

export function renderHomeView() {
  const sessions = store.sessions; // sortiert: neueste zuerst
  const today = getTodayIso();
  const activity = summarizeActivity(sessions, today);

  byId('homeDemoHint').classList.toggle('hidden', !store.demoActive);
  byId('homeSetupHint').classList.toggle('hidden', store.scoringProfiles.length > 0);

  const weapon = getWeaponLabel(store.state);
  byId('homeEditorInfo').textContent = store.isDirty
    ? `⚠ Ungespeicherter Eintrag offen${weapon ? ` (${weapon})` : ''}`
    : 'Neuer Eintrag';
  byId('homeLogbookInfo').textContent = sessions.length
    ? plural(sessions.length, 'Eintrag', 'Einträge')
    : 'Noch keine Einträge';
  renderAppointments();
  renderRecent(sessions);
  renderTrends(sessions);
  renderActivity(activity);

  // Mit Funktion „Ballistik“: Ballistik-Kachel neben Erfassen; sonst Erfassen über die ganze Breite
  const ballistics = store.ballisticsEnabled;
  byId('homeTileBallistics').classList.toggle('hidden', !ballistics);
  byId('homeTileEditor').toggleAttribute('data-wide', !ballistics);
  if (ballistics) byId('homeBallisticsInfo').textContent = ballisticsHomeInfo();

  const authority = summarizeAuthorityLog(store.authorityLog, today);
  byId('homeProofInfo').textContent = `${plural(activity.termine.recent, 'Termin', 'Termine')} in 12 Mon.`
    + (authority.lastCheck ? ` • Kontrolle ${formatShortDate(authority.lastCheck.date)}` : '');
  setBadge('homeProofBadge', authority.dueCount
    ? `⚠ ${authority.dueCount === 1 ? 'Frist fällig' : `${authority.dueCount} Fristen fällig`}` : '');

  byId('homeMasterInfo').textContent = [
    plural(store.customWeapons.length, 'Waffe', 'Waffen'),
    plural(store.customRanges.length, 'Stand', 'Stände')
  ].join(' • ');
  const due = getWeaponsDueForCleaning(store.customWeapons, sessions, today).length;
  setBadge('homeMasterBadge', due ? `⚠ ${due === 1 ? 'Reinigung' : `${due} Reinigungen`}` : '');
  renderHeaderHints(); // neuer Tag: Fälligkeit nach Monaten

  const reminder = currentBackupReminder();
  byId('homeBackupInfo').textContent = reminder.due
    ? reminder.reason
    : (store.lastBackupAt ? `Backup: ${formatDateTime(store.lastBackupAt)}` : 'Backup, Cloud, Datenbanken');
  byId('homeBackupBadge').classList.toggle('hidden', !reminder.due);
}

function setBadge(id, text) {
  const el = byId(id);
  el.textContent = text;
  el.classList.toggle('hidden', !text);
}

// Zeile eines Blocks, überall gleich: links Datum, Kurve oder Balken (left: Element), Mitte Kopfzeile/Titel/Details, rechts Ergebnis.
// valueId: feste ID der Zahl (Tests); wrap: Details umbrechen statt kürzen
function addRow(list, { left, wrap = false, label = '', labelCls = 'text-slate-500', title, subtitle = '', value = '', note = '', valueId = '', ariaLabel = '', onClick }) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-tactical-850 transition touch-manipulation';
  if (ariaLabel) row.setAttribute('aria-label', ariaLabel);
  row.appendChild(left);
  const mid = addSpan(row, 'flex-1 min-w-0');
  if (label) addSpan(mid, `block text-[10px] font-bold tracking-wider uppercase ${labelCls}`, label);
  addSpan(mid, 'block text-sm font-bold text-white truncate', title);
  if (subtitle) addSpan(mid, `block text-xs text-slate-400${wrap ? '' : ' truncate'}`, subtitle);
  if (value || note) {
    const res = addSpan(row, 'shrink-0 text-right');
    if (value) addSpan(res, 'block font-condensed text-lg font-bold leading-tight text-gold-300', value).id = valueId;
    if (note) addSpan(res, 'block text-[11px] text-slate-400', note);
  }
  row.addEventListener('click', onClick);
  list.appendChild(row);
}

function addSpan(parent, cls, text) {
  const n = document.createElement('span');
  n.className = cls;
  if (text !== undefined) n.textContent = text;
  parent.appendChild(n);
  return n;
}

function leftCell(html = '') {
  const cell = document.createElement('span');
  cell.className = 'w-10 shrink-0 text-center';
  cell.innerHTML = html;
  return cell;
}

const GRAPH_W = 40;
const GRAPH_H = 28;
const graph = (content) => leftCell(`<svg class="block w-10 h-7" viewBox="0 0 ${GRAPH_W} ${GRAPH_H}" aria-hidden="true">${content}</svg>`);

// Block neu zeichnen; ohne Zeilen ausgeblendet
function renderBlock(id, rows) {
  byId(id).classList.toggle('hidden', !rows.length);
  const list = byId(`${id}List`);
  list.innerHTML = '';
  rows.forEach(row => addRow(list, row));
}

// Termine aus dem Kalender (Funktion „Termine“): nächster Termin und nächster Bewerb
function renderAppointments() {
  const rows = homeAppointmentRows();
  byId('homeAppointments').classList.toggle('hidden', !rows);
  const list = byId('homeAppointmentsList');
  list.replaceChildren(...(rows || []).map(createAppointmentRow));
  if (rows && !rows.length) addRow(list, { left: leftCell(), title: 'Keine kommenden Termine', subtitle: appointmentsEmptyText(), wrap: true, onClick: () => switchView('backup:features', { openSection: 'featureAppointments' }) });
}

// Tagebuch: die neuesten Einträge
function renderRecent(sessions) {
  renderBlock('homeRecent', sessions.slice(0, store.homeOptions.entries).map(s => {
    const e = summarizeEntry(cloneSessionToEditor(s), store.scoringProfiles);
    const [, m, d] = (s.date || '').split('-');
    const date = leftCell();
    addSpan(date, 'block text-lg font-bold text-white leading-none', d || '–');
    addSpan(date, 'block text-[10px] text-slate-400 uppercase mt-0.5', m ? GERMAN_MONTHS[Number(m) - 1] || '' : '');
    return {
      left: date, label: e.type, labelCls: e.highlight ? 'text-gold-400' : undefined, title: e.title, subtitle: e.subtitle,
      value: e.primary, note: e.secondary, ariaLabel: `${e.date} ${e.title} ansehen`, onClick: () => openEntryView(s.id, 'home')
    };
  }));
}

// Analyse: Entwicklung der zuletzt geschossenen Disziplinen (nie über Waffen oder Distanzen gemischt)
function renderTrends(sessions) {
  const max = store.homeOptions.trends;
  const trends = recentTrends(sessions, store.customWeapons, max);
  if (!trends.length) {
    renderBlock('homeTrends', max > 0 && sessions.some(isShootingSession) ? [trendsPendingRow()] : []);
    return;
  }
  renderBlock('homeTrends', trends.map(({ discipline, trend }) => {
    const { short } = getMetric(discipline);
    const values = measuredItems(discipline).slice(-SPARK_POINTS).map(i => i.value);
    return {
      left: graph(`<polyline fill="none" stroke="#E2B862" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${sparklinePoints(values, GRAPH_W, GRAPH_H)}"/>`),
      label: shortVerdict(trend), labelCls: VERDICT_CLS[trend.verdict], title: discipline.weapon, subtitle: `${discipline.title} · ${discipline.subtitle}`,
      value: short(averageValue(trend.recent)), note: `davor ${short(trend.previousAvg).replace('Ø ', '')}`,
      onClick: () => openDiscipline(discipline.key)
    };
  }));
}

// Noch keine Disziplin mit genug Einträgen: Hinweis, was für die erste Einschätzung fehlt (Nutzer 2026-12-25)
const trendsPendingRow = () => ({
  left: graph('<polyline fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round" stroke-linejoin="round" points="2,23 10,19 18,21 28,10 38,5"/>'),
  title: `Einschätzung ab ${TREND_MIN_ENTRIES} gleichen Einträgen`, subtitle: 'Gleiche Waffe, Distanz und Scheibe, mit erfassten Treffern', wrap: true,
  onClick: () => switchView('stats')
});

// Ein Balken je Monat; Monate ohne Wert als grauer Strich
function monthBars(months) {
  const max = Math.max(...months, 1);
  const step = GRAPH_W / months.length;
  return months.map((v, i) => {
    const h = v ? Math.max(3, (v / max) * GRAPH_H) : 1.5;
    return `<rect x="${(i * step).toFixed(1)}" y="${(GRAPH_H - h).toFixed(1)}" width="${(step - 1).toFixed(1)}" height="${h.toFixed(1)}" rx="0.8" fill="${v ? '#E2B862' : '#475569'}"/>`;
  }).join('');
}

const perMonth = (v) => (v >= 20 ? formatCount(Math.round(v)) : formatUpTo(v, 1));

// Nachweis: Einträge, Schuss und Termine der letzten 12 Monate
function renderActivity(activity) {
  renderBlock('homeActivity', [['Einträge', 'entries', 'homeKpiEntries'], ['Schuss', 'shots', 'homeKpiShots'], ['Termine', 'termine', 'homeKpiTermine']].map(([title, key, valueId]) => {
    const { recent, total, months } = activity[key];
    return {
      left: graph(monthBars(months)), title, subtitle: `Ø ${perMonth(recent / 12)} im Monat`,
      value: formatCount(recent), valueId, note: `gesamt ${formatCount(total)}`, onClick: () => switchView('proof')
    };
  }));
}
