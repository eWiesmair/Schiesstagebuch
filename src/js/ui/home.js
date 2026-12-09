// Home-Screen: Einstieg in Erfassen, Tagebuch, Stammdaten, Analyse, Nachweis und Einstellungen – mit Kurzinfos.
import { summarizeAuthorityLog } from '../core/authority.js';
import { formatDateTime, formatGermanDecimal, formatShortDate } from '../core/format.js';
import { cloneSessionToEditor, getTodayIso, getWeaponLabel } from '../core/model.js';
import { summarizeRecentRecord } from '../core/record.js';
import { computeStatistics } from '../core/stats.js';
import { getBackupReminder } from '../core/storage.js';
import { analyzeTrend, TREND_MIN_ENTRIES } from '../core/trend.js';
import { chronological } from '../core/session.js';
import { store } from '../store.js';
import { byId } from './dom.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function renderHomeView() {
  const sessions = store.sessions;
  const latest = sessions[0]; // sortiert: neueste zuerst
  const weapon = getWeaponLabel(store.state);
  byId('homeEditorInfo').textContent = store.isDirty
    ? `⚠ Ungespeicherte Aktivität offen${weapon ? ` (${weapon})` : ''}`
    : 'Startet mit leerer Maske';

  byId('homeLogbookInfo').textContent = sessions.length
    ? `${plural(sessions.length, 'Eintrag', 'Einträge')} • zuletzt ${formatShortDate(latest.date)}`
    : 'Noch keine Einträge';

  byId('homeMasterInfo').textContent = [
    plural(store.customWeapons.length, 'Waffe', 'Waffen'),
    plural(store.customRanges.length, 'Stand', 'Stände')
  ].join(' • ');

  const points = [...sessions]
    .sort(chronological)
    .map(s => ({ date: s.date, stats: computeStatistics(cloneSessionToEditor(s)) }))
    .filter(p => p.stats.totalShots > 0)
    .map(p => ({ date: p.date, value: p.stats.performancePct }));
  const trend = analyzeTrend(points);
  const verdict = { better: '▲ Du wirst besser', stable: '● Leistung stabil', worse: '▼ Zuletzt schwächer' }[trend.verdict];
  byId('homeStatsInfo').textContent = verdict
    ? `${verdict} (Ø ${formatGermanDecimal(trend.recentAvg)} %)`
    : `Trend ab ${TREND_MIN_ENTRIES} Einträgen (${trend.count}/${TREND_MIN_ENTRIES})`;

  const today = getTodayIso();
  const authority = summarizeAuthorityLog(store.authorityLog, today);
  const proofEl = byId('homeProofInfo');
  proofEl.textContent = authority.dueCount
    ? `⚠ ${authority.dueCount === 1 ? 'Frist fällig' : `${authority.dueCount} Fristen fällig`}`
    : `${plural(summarizeRecentRecord(sessions, today).count, 'Termin', 'Termine')} in 12 Mon.`
      + (authority.lastCheck ? ` • Kontrolle ${formatShortDate(authority.lastCheck.date)}` : '');
  proofEl.className = `mt-auto text-[10px] sm:text-xs font-semibold leading-snug break-words ${authority.dueCount ? 'text-amber-300' : 'text-gold-300'}`;

  const reminder = getBackupReminder(store.lastBackupAt, sessions);
  const backupEl = byId('homeBackupInfo');
  backupEl.textContent = reminder.due
    ? '⚠ Backup fällig'
    : (store.lastBackupAt ? `Backup: ${formatDateTime(store.lastBackupAt)}` : 'Noch nichts zu sichern');
  backupEl.className = `mt-auto text-[10px] sm:text-xs font-semibold leading-snug break-words ${reminder.due ? 'text-amber-300' : 'text-gold-300'}`;
}
