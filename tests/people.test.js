import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import {
  describeFederation, describeMembership, hasShooter, sanitizeClub, sanitizeClubList, sanitizeShooter
} from '../src/js/core/people.js';

describe('Schütze', () => {
  it('bereinigt Felder und verwirft ungültige Werte', () => {
    const s = sanitizeShooter({ name: '  Max   Muster ', birthDate: '23.05.1980', country: 'deutschland', permitNo: 'WP 1', extra: 'x' });
    expect(s).toEqual({
      name: 'Max Muster', birthDate: '', street: '', zip: '', city: '', country: 'Deutschland',
      phone: '', email: '', permitNo: 'WP 1'
    });
    expect(sanitizeShooter({ birthDate: '1980-05-23' }).birthDate).toBe('1980-05-23');
    expect(sanitizeShooter(null).country).toBe('Österreich');
  });

  it('gilt erst mit Namen als angelegt', () => {
    expect(hasShooter(null)).toBe(false);
    expect(hasShooter(sanitizeShooter({ city: 'Linz' }))).toBe(false);
    expect(hasShooter(sanitizeShooter({ name: 'Max' }))).toBe(true);
  });
});

describe('Vereine', () => {
  it('braucht einen Namen und vergibt eine ID', () => {
    expect(sanitizeClub({ memberNo: '1' })).toBeNull();
    const c = sanitizeClub({ name: 'SV Test', memberNo: '0815', memberSince: '2019' });
    expect(c.id).toMatch(/^c_/);
    expect(c.country).toBe('Österreich');
  });

  it('Homepage wie beim Schießstand: nur http(s), ergänzt https://', () => {
    expect(sanitizeClub({ name: 'SV', homepage: 'www.sv.at' }).homepage).toBe('https://www.sv.at');
    expect(sanitizeClub({ name: 'SV', homepage: 'javascript:alert(1)' }).homepage).toBe('');
  });

  it('entfernt doppelte Namen und IDs und sortiert', () => {
    const list = sanitizeClubList([
      { id: 'a', name: 'Zeta' }, { id: 'a', name: 'Alpha' }, { name: 'zeta' }, null, { name: '' }
    ]);
    expect(list.map(c => c.name)).toEqual(['Alpha', 'Zeta']);
    expect(new Set(list.map(c => c.id)).size).toBe(2);
  });

  it('beschreibt Mitgliedschaft und Verband', () => {
    const c = sanitizeClub({ name: 'SV', memberNo: '0815', memberSince: '2019', federation: 'LSV', licenseNo: '12' });
    expect(describeMembership(c)).toBe('Mitgl.-Nr. 0815 · seit 2019');
    expect(describeFederation(c)).toBe('LSV · Lizenz-Nr. 12');
    expect(describeMembership(sanitizeClub({ name: 'X' }))).toBe('');
  });

  it('ist im JSON-Backup enthalten', () => {
    const shooter = sanitizeShooter({ name: 'Max' });
    const clubs = sanitizeClubList([{ name: 'SV' }]);
    const backup = buildBackupObject({ customWeapons: [], customAmmo: [], shooter, clubs, sessions: [] });
    expect(backup.shooterProfile).toEqual(shooter);
    expect(backup.clubs).toEqual(clubs);
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }).clubs).toEqual([]);
  });
});
