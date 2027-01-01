import { describe, expect, it } from 'vitest';
import { BACKUP_SETTING_DEFAULTS, BACKUP_SETTING_LABELS, sanitizeBackupSettings } from '../src/js/core/backup.js';
import { SYNC_SETTINGS } from '../src/js/core/journal.js';
import { DEFAULT_RECORD_OPTIONS } from '../src/js/core/record.js';
import { getSharedSetting, readSharedSetting, SHARED_SETTING_KEYS } from '../src/js/core/settings.js';

describe('Geteilte Einstellungen (eine Tabelle)', () => {
  it('Journal und Backup leiten Typ, Standard und Bezeichnung aus der Tabelle ab', () => {
    expect(Object.keys(SYNC_SETTINGS)).toEqual(SHARED_SETTING_KEYS);
    expect(SYNC_SETTINGS).toEqual({ mantisEnabled: 'boolean', laserEnabled: 'boolean', ballisticsEnabled: 'boolean', appointmentsEnabled: 'boolean', calendarSource: 'object', recordOptions: 'object', homeOptions: 'object', analysisOptions: 'object', shortCodes: 'object' });
    expect(BACKUP_SETTING_DEFAULTS).toEqual({ mantisEnabled: false, laserEnabled: false, ballisticsEnabled: false, appointmentsEnabled: false, calendarSource: { url: '' }, recordOptions: DEFAULT_RECORD_OPTIONS, homeOptions: { appointments: 3, entries: 3, trends: 3 },
      analysisOptions: { innerZone: 'plot' }, shortCodes: { weapon: {}, caliber: {}, range: {}, profile: {}, ammo: {} } });
    expect(BACKUP_SETTING_LABELS.recordOptions).toBe('Optionen des Trainingsnachweises');
    expect(getSharedSetting('autoSync')).toBeNull(); // gerätebezogen, nicht geteilt
  });

  it('liest gespeicherte Werte wie bisher: Schalter nur bei true an, Optionen geprüft', () => {
    expect(readSharedSetting('mantisEnabled', true)).toBe(true);
    expect(readSharedSetting('mantisEnabled', 'ja')).toBe(false);
    expect(readSharedSetting('laserEnabled', null)).toBe(false);
    expect(readSharedSetting('recordOptions', null)).toEqual(DEFAULT_RECORD_OPTIONS);
    expect(readSharedSetting('recordOptions', { showResults: false }).showResults).toBe(false);
    expect(readSharedSetting('homeOptions', null)).toEqual({ appointments: 3, entries: 3, trends: 3 });
    expect(readSharedSetting('homeOptions', { entries: 0, trends: 4, extra: 1 })).toEqual({ appointments: 3, entries: 0, trends: 3 }); // vor #297 gespeichert: ohne Termine
    expect(readSharedSetting('homeOptions', { appointments: 5, entries: 1, trends: 1 }).appointments).toBe(5);
    expect(readSharedSetting('shortCodes', { weapon: { w1: 'cs-2' }, quatsch: { a: 'B' } })).toEqual({ weapon: { w1: 'CS2' }, caliber: {}, range: {}, profile: {}, ammo: {} });
    expect(readSharedSetting('analysisOptions', null)).toEqual({ innerZone: 'plot' });
    expect(readSharedSetting('analysisOptions', { innerZone: 'plus', extra: 1 })).toEqual({ innerZone: 'plus' });
    expect(readSharedSetting('analysisOptions', { innerZone: 'beides' })).toEqual({ innerZone: 'plot' });
    expect(readSharedSetting('unbekannt', true)).toBeUndefined();
  });

  it('Backup-Einstellungen: Optionen werden geprüft, Ungültiges fällt weg', () => {
    const out = sanitizeBackupSettings({ ballisticsEnabled: true, recordOptions: { showResults: false, period: 'quatsch' }, laserEnabled: 1 });
    expect(out.ballisticsEnabled).toBe(true);
    expect(out.recordOptions.showResults).toBe(false);
    expect(out.recordOptions.period).toBe(DEFAULT_RECORD_OPTIONS.period);
    expect(out).not.toHaveProperty('laserEnabled');
  });
});
