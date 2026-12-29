import { describe, expect, it } from 'vitest';
import { describeDataStatus } from '../src/js/core/dataStatus.js';
import { formatWhen } from '../src/js/core/format.js';

const now = new Date(2026, 11, 26, 12, 0);
const TODAY = new Date(2026, 11, 26, 8, 12).toISOString();
const EARLIER = new Date(2026, 11, 20, 8, 12).toISOString();
const calm = { due: false, reason: '', unsaved: 0 };
const due = { due: true, reason: '7 Änderungen seit dem letzten Backup', unsaved: 7 };
const status = (o) => describeDataStatus({ reminder: calm, lastBackupAt: TODAY, entries: 5, now, ...o });

describe('describeDataStatus', () => {
  it('gesichert: mit und ohne Änderungen seither', () => {
    expect(status()).toEqual({ tone: 'ok', title: 'Alles gesichert', text: 'Letztes Backup heute 08:12', pill: 'Gesichert', fix: null });
    expect(status({ reminder: { ...calm, unsaved: 1 }, lastBackupAt: EARLIER })).toMatchObject({ title: 'Gesichert', text: 'Letztes Backup 20.12.2026 · 1 Änderung seitdem' });
    expect(status({ reminder: { ...calm, unsaved: 2 }, github: 'ready' }).text).toBe('Letztes Backup heute 08:12 · 2 Änderungen seitdem, die App sichert sie von selbst');
  });
  it('noch nie gesichert: die Cloud ersetzt kein Backup; ohne Einträge keine Warnung', () => {
    expect(status({ lastBackupAt: '', entries: 1 })).toMatchObject({ tone: 'warn', title: 'Nur auf diesem Gerät', text: 'Noch kein Backup. 1 Eintrag liegt nur hier.', pill: 'Kein Backup' });
    expect(status({ lastBackupAt: '', cloud: true })).toMatchObject({ tone: 'warn', title: 'Noch kein Backup', pill: 'Kein Backup' });
    expect(status({ lastBackupAt: '', entries: 0 })).toMatchObject({ tone: '', title: 'Noch nichts zu sichern', pill: '' });
  });
  it('fällig: Grund aus der Backup-Erinnerung', () => {
    expect(status({ reminder: due })).toMatchObject({ tone: 'warn', title: 'Backup fällig', text: due.reason, fix: null });
  });
  it('GitHub: dauerhafter Fehler führt zur Verbindung, sonst bleibt „Jetzt sichern“', () => {
    expect(status({ github: 'ready', problem: 'Schlüssel abgelaufen' })).toMatchObject({ title: 'Backup klappt nicht', text: 'Schlüssel abgelaufen', fix: { page: 'conn-github' } });
    expect(status({ github: 'ready', reminder: due })).toMatchObject({ title: 'Backup klappt nicht', text: due.reason, fix: null });
    expect(status({ github: 'locked' })).toMatchObject({ tone: 'warn', title: 'Backup noch nicht fertig', fix: { page: 'github' } });
    expect(status({ github: 'off', problem: 'Schlüssel abgelaufen' }).title).toBe('Alles gesichert'); // Backup dort ausgeschaltet
  });
  it('Demo-Daten gehen vor', () => {
    expect(status({ demo: true, github: 'ready', reminder: due })).toMatchObject({ tone: '', title: 'Demo-Daten geladen', fix: { page: 'template' } });
  });
});

describe('formatWhen', () => {
  it('heute mit Uhrzeit, sonst nur das Datum', () => {
    expect(formatWhen(TODAY, now)).toBe('heute 08:12');
    expect(formatWhen(EARLIER, now)).toBe('20.12.2026');
    expect(formatWhen(EARLIER, now, { time: true })).toBe('20.12.2026, 08:12');
    expect(formatWhen('', now)).toBe('–');
  });
});
