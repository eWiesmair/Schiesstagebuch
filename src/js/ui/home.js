// Home-Screen: Kennzahlen + Trend, Erfassen/Tagebuch (mit Ballistik: Erfassen/Ballistik + Tagebuch-Zeile), die neuesten Einträge („Zuletzt“) und
// gruppierte Einstiege (Auswerten: Analyse, Nachweis · Verwalten: Stammdaten, Einstellungen).
// Warnungen (Backup, Fristen) stehen als Abzeichen direkt am Ziel.
import { summarizeAuthorityLog } from '../core/authority.js';
import { GERMAN_MONTHS } from '../core/constants.js';
import { summarizeEntry } from '../core/entry.js';
import { formatDateTime, formatGermanDecimal, formatShortDate } from '../core/format.js';
import { cloneSessionToEditor, getTodayIso, getWeaponLabel } from '../core/model.js';
import { summarizeRecentRecord } from '../core/record.js';
import { ballisticsHomeInfo } from './ballistics.js';
import { currentBackupReminder } from './backupReminder.js';
import { analyzeTrend, sparklinePoints, TREND_MIN_ENTRIES } from '../core/trend.js';
import { chronological, getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { openEntryView } from './entryView.js';

export const HOME_RECENT_COUNT = 3;   // Einträge unter „Zuletzt“
const SPARK_POINTS = 12;              // Werte in der Trend-Kurve
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const formatCount = (n) => n.toLocaleString('de-DE');

export function renderHomeView() {
  const sessions = store.sessions; // sortiert: neueste zuerst
  const today = getTodayIso();
  const recent = summarizeRecentRecord(sessions, today);

  byId('homeSetupHint').classList.toggle('hidden', store.scoringProfiles.length > 0);
  byId('homeKpiEntries').textContent = formatCount(sessions.length);
  byId('homeKpiShots').textContent = formatCount(recent.shots);
  byId('homeKpiTermine').textContent = formatCount(recent.count);
  renderTrend(sessions);

  const weapon = getWeaponLabel(store.state);
  byId('homeEditorInfo').textContent = store.isDirty
    ? `⚠ Ungespeicherte Aktivität offen${weapon ? ` (${weapon})` : ''}`
    : 'Neuer Eintrag';
  const logbookInfo = sessions.length
    ? plural(sessions.length, 'Eintrag', 'Einträge')
    : 'Noch keine Einträge';
  byId('homeLogbookInfo').textContent = logbookInfo;
  byId('homeLogbookRowInfo').textContent = logbookInfo;
  renderRecent(sessions);

  // Mit Funktion „Ballistik“: Ballistik-Kachel neben Erfassen, Tagebuch als Zeile darunter; sonst Tagebuch-Kachel
  const ballistics = store.ballisticsEnabled;
  byId('homeTileBallistics').classList.toggle('hidden', !ballistics);
  byId('homeTileLogbook').classList.toggle('hidden', ballistics);
  byId('homeRowLogbook').classList.toggle('hidden', !ballistics);
  if (ballistics) byId('homeBallisticsInfo').textContent = ballisticsHomeInfo();

  const authority = summarizeAuthorityLog(store.authorityLog, today);
  byId('homeProofInfo').textContent = `${plural(recent.count, 'Termin', 'Termine')} in 12 Mon.`
    + (authority.lastCheck ? ` • Kontrolle ${formatShortDate(authority.lastCheck.date)}` : '');
  setBadge('homeProofBadge', authority.dueCount
    ? `⚠ ${authority.dueCount === 1 ? 'Frist fällig' : `${authority.dueCount} Fristen fällig`}` : '');

  byId('homeMasterInfo').textContent = [
    plural(store.customWeapons.length, 'Waffe', 'Waffen'),
    plural(store.customRanges.length, 'Stand', 'Stände')
  ].join(' • ');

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

// Trend-Zeile: Einschätzung mit Ø und kleiner Kurve der letzten Leistungswerte
function renderTrend(sessions) {
  const points = [...sessions]
    .sort(chronological)
    .map(s => ({ date: s.date, stats: getSessionSummary(s) }))
    .filter(p => p.stats.totalShots > 0)
    .map(p => ({ date: p.date, value: p.stats.performancePct }));
  const trend = analyzeTrend(points);
  const verdict = {
    better: ['▲ Du wirst besser', 'text-emerald-400'],
    stable: ['● Leistung stabil', 'text-gold-300'],
    worse: ['▼ Zuletzt schwächer', 'text-amber-300']
  }[trend.verdict];
  const info = byId('homeStatsInfo');
  info.textContent = verdict
    ? `${verdict[0]} · Ø ${formatGermanDecimal(trend.recentAvg)} %`
    : `Trend ab ${TREND_MIN_ENTRIES} Einträgen (${trend.count}/${TREND_MIN_ENTRIES})`;
  info.className = `flex-1 min-w-0 text-xs sm:text-sm font-semibold leading-snug ${verdict ? verdict[1] : 'text-slate-400'}`;

  const spark = byId('homeTrendSpark');
  const values = points.slice(-SPARK_POINTS).map(p => p.value);
  spark.classList.toggle('hidden', values.length < 2);
  if (values.length >= 2) spark.querySelector('polyline').setAttribute('points', sparklinePoints(values, 112, 28));
}

// „Zuletzt“: die neuesten Einträge (Datum links, Art/Titel/Details, Ergebnis rechts)
function renderRecent(sessions) {
  byId('homeRecent').classList.toggle('hidden', !sessions.length);
  const list = byId('homeRecentList');
  list.innerHTML = '';
  sessions.slice(0, HOME_RECENT_COUNT).forEach(s => {
    const e = summarizeEntry(cloneSessionToEditor(s), store.scoringProfiles);
    const [, m, d] = (s.date || '').split('-');
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-tactical-850 transition touch-manipulation';
    row.setAttribute('aria-label', `${e.date} ${e.title} ansehen`);
    const el = (parent, tag, cls, text) => {
      const n = document.createElement(tag);
      n.className = cls;
      if (text !== undefined) n.textContent = text;
      parent.appendChild(n);
      return n;
    };

    const date = el(row, 'span', 'w-10 shrink-0 text-center');
    el(date, 'span', 'block text-lg font-bold text-white leading-none', d || '–');
    el(date, 'span', 'block text-[10px] text-slate-400 uppercase mt-0.5', m ? GERMAN_MONTHS[Number(m) - 1] || '' : '');

    const mid = el(row, 'span', 'flex-1 min-w-0');
    el(mid, 'span', `block text-[10px] font-bold tracking-wider uppercase ${e.highlight ? 'text-gold-400' : 'text-slate-500'}`, e.type);
    el(mid, 'span', 'block text-sm font-bold text-white truncate', e.title);
    if (e.subtitle) el(mid, 'span', 'block text-xs text-slate-400 truncate', e.subtitle);

    if (e.primary || e.secondary) {
      const res = el(row, 'span', 'shrink-0 text-right');
      if (e.primary) el(res, 'span', 'block font-condensed text-lg font-bold leading-tight text-gold-300', e.primary);
      if (e.secondary) el(res, 'span', 'block text-[11px] text-slate-400', e.secondary);
    }

    row.addEventListener('click', () => openEntryView(s.id, 'home'));
    list.appendChild(row);
  });
}
