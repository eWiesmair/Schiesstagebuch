// Home-Screen: Einstieg in Aktivität, Stammdaten, Analyse und Daten – mit Kurzinfos.
import { formatDateTime, formatGermanDecimal, formatShortDate } from '../core/format.js';
import { cloneSessionToEditor } from '../core/model.js';
import { computeStatistics } from '../core/stats.js';
import { getBackupReminder } from '../core/storage.js';
import { analyzeTrend, TREND_MIN_ENTRIES } from '../core/trend.js';
import { chronological } from '../core/session.js';
import { store } from '../store.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function renderHomeView() {
  const sessions = store.sessions;
  const latest = sessions[0]; // sortiert: neueste zuerst
  document.getElementById('homeActivityInfo').textContent = sessions.length
    ? `${plural(sessions.length, 'Eintrag', 'Einträge')} • zuletzt ${formatShortDate(latest.date)}${store.isDirty ? ' • ungespeicherte Aktivität offen' : ''}`
    : (store.isDirty ? 'Ungespeicherte Aktivität offen' : 'Noch keine Aktivität');

  document.getElementById('homeMasterInfo').textContent = [
    plural(store.customWeapons.length, 'Waffe', 'Waffen'),
    `${store.customAmmo.length} Munition`,
    plural(store.scoringProfiles.length, 'Wertungsmodus', 'Wertungsmodi')
  ].join(' • ');

  const points = [...sessions]
    .sort(chronological)
    .map(s => ({ date: s.date, stats: computeStatistics(cloneSessionToEditor(s)) }))
    .filter(p => p.stats.totalShots > 0)
    .map(p => ({ date: p.date, value: p.stats.performancePct }));
  const trend = analyzeTrend(points);
  const verdict = { better: '▲ Du wirst besser', stable: '● Leistung stabil', worse: '▼ Zuletzt schwächer' }[trend.verdict];
  document.getElementById('homeStatsInfo').textContent = verdict
    ? `${verdict} (Ø ${formatGermanDecimal(trend.recentAvg)} %)`
    : `Trend ab ${TREND_MIN_ENTRIES} Einträgen (${trend.count}/${TREND_MIN_ENTRIES})`;

  const reminder = getBackupReminder(store.lastBackupAt, sessions);
  const backupEl = document.getElementById('homeBackupInfo');
  backupEl.textContent = reminder.due
    ? `⚠ ${reminder.reason}`
    : (store.lastBackupAt ? `Letztes Backup: ${formatDateTime(store.lastBackupAt)}` : 'Noch keine Einträge zu sichern');
  backupEl.className = `mt-auto text-[11px] sm:text-xs font-semibold ${reminder.due ? 'text-amber-300' : 'text-gold-300'}`;
}
