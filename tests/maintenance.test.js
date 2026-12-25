import { describe, expect, it } from 'vitest';
import {
  addMonths, describeInterval, describeSince, describeTotals, formatMaintenanceValue, getMaintenanceStatus, getWeaponsDueForCleaning, getWearShots
} from '../src/js/core/maintenance.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { sanitizeWeapon } from '../src/js/core/weapons.js';

const TODAY = '2026-12-25';
let n = 0;
// Gespeicherter Eintrag mit so vielen Treffern (höchstens 10) bzw. Schusszahl von Hand (rest)
function session(date, hits, rest = {}) {
  const st = createNewEditorState({ roundsCount: 2, shotsPerRound: 5, ringMax: 10, weaponId: 'w1', weaponName: 'Testpistole', weaponCaliber: '9×19', ...rest });
  const flat = Array.from({ length: 10 }, (_, i) => (i < hits ? '9' : ''));
  return { ...st, id: `s${n += 1}`, date, rounds: [flat.slice(0, 5), flat.slice(5)], updatedAt: `${date}T10:00:00.000Z` };
}
const weapon = (over = {}) => sanitizeWeapon({ id: 'w1', name: 'Testpistole', calibers: ['9×19', '.22 lr'], ...over });
const cleaned = (date, caliber = '', type = 'cleaning') => ({ id: `m-${date}-${caliber}-${type}`, date, type, caliber });

describe('Wartung an der Waffe prüfen', () => {
  it('Waffe ohne Wartung bekommt keine neuen Felder', () => {
    expect(Object.keys(weapon())).toEqual(['id', 'name', 'icon', 'calibers']);
    expect(Object.keys(weapon({ maintenance: [], shotsBefore: [{ caliber: '9×19', shots: 0 }], cleanAfterShots: '', cleanAfterMonths: null }))).toEqual(['id', 'name', 'icon', 'calibers']);
  });

  it('sortiert neueste zuerst, verwirft ungültige Tage, ergänzt IDs und bleibt beim zweiten Prüfen gleich', () => {
    const w = weapon({
      maintenance: [cleaned('2026-01-05'), { date: '2026-02-30', type: 'cleaning' }, { date: '2026-03-01', type: 'evil', note: '  Feder ' }, { ...cleaned('2026-01-05'), note: 'gleiche ID' }, null],
      cleanAfterShots: '500', cleanAfterMonths: 6, shotsBefore: [{ caliber: '9mm Luger', shots: '1200' }, { caliber: '.45', shots: 5 }]
    });
    expect(w.maintenance.map(m => [m.date, m.type, m.note])).toEqual([['2026-03-01', 'other', 'Feder'], ['2026-01-05', 'cleaning', ''], ['2026-01-05', 'cleaning', 'gleiche ID']]);
    expect(new Set(w.maintenance.map(m => m.id)).size).toBe(3);
    expect(w).toMatchObject({ cleanAfterShots: 500, cleanAfterMonths: 6, shotsBefore: [{ caliber: '9×19', shots: 1200 }] });
    expect(sanitizeWeapon(w)).toEqual(w);
  });

  it('ein Kaliber: Schuss vor der App bleiben beim Ergänzen oder Umbenennen des Kalibers', () => {
    expect(weapon({ calibers: ['.45 ACP'], shotsBefore: [{ caliber: '', shots: 300 }] }).shotsBefore).toEqual([{ caliber: '.45 ACP', shots: 300 }]);
    expect(weapon({ calibers: [], shotsBefore: [{ caliber: '9×19', shots: 300 }] }).shotsBefore).toEqual([{ caliber: '', shots: 300 }]);
  });
});

describe('Schüsse zählen', () => {
  it('Training, Bewerb und Weiterbildung zählen; DryFire, Siegerehrung und Theorie nicht', () => {
    expect(getWearShots(session('2026-05-01', 7))).toBe(7);
    expect(getWearShots(session('2026-05-01', 4, { sessionType: 'competition' }))).toBe(4);
    expect(getWearShots(session('2026-05-01', 0, { sessionType: 'course', shotCount: 80 }))).toBe(80);
    expect(getWearShots(session('2026-05-01', 0, { sessionType: 'course' }))).toBeNull();
    expect(getWearShots(session('2026-05-01', 0, { sessionType: 'dryfire' }))).toBeNull();
    expect(getWearShots(session('2026-05-01', 0, { sessionType: 'ceremony', shotCount: 120 }))).toBeNull();
    // Ohne Ablauf (z. B. IPSC): Schusszahl von Hand; fehlt sie, zählt der Eintrag trotzdem als geschossen
    expect(getWearShots(session('2026-05-01', 0, { withFormat: false, shotCount: 150 }))).toBe(150);
    expect(getWearShots(session('2026-05-01', 0, { sessionType: 'competition', withFormat: false }))).toBe(0);
    expect(getWearShots(session('2026-05-01', 0))).toBe(0);
  });

  it('je Kaliber seit der letzten Reinigung; der Tag der Reinigung zählt als davor', () => {
    const sessions = [
      session('2026-11-05', 10), session('2026-11-06', 6), session('2026-12-01', 0), session('2026-12-02', 8, { weaponCaliber: '9mm Luger' }),
      session('2026-12-03', 5, { weaponCaliber: '.22lr' }), session('2026-12-04', 3, { weaponCaliber: '' }),
      session('2026-12-05', 9, { weaponId: 'w2', weaponName: 'Andere' }), session('2026-10-01', 2, { weaponId: null })
    ];
    const w = weapon({ maintenance: [cleaned('2026-11-05', '9×19'), cleaned('2026-09-01', '', 'part')], shotsBefore: [{ caliber: '9×19', shots: 1200 }] });
    const status = getMaintenanceStatus(w, sessions, TODAY);
    expect(status.counters).toEqual([
      { caliber: '9×19', cleanedAt: '2026-11-05', shots: 14, entries: 3, withoutShots: 1, due: false, before: 1200, total: 1226 },
      { caliber: '.22 lr', cleanedAt: '', shots: 0, entries: 0, withoutShots: 0, due: false, before: 0, total: 5 }
    ]);
    expect(status.history.map(m => m.shotsSince)).toEqual([14, 34]);
    expect(status.unassigned).toEqual({ entries: 1, shots: 3 });
    expect(describeTotals(status.counters)).toBe('Gesamt: 9×19 ca. 1.226 Schuss (davon 1.200 vor der App) · .22 lr ca. 5 Schuss');
  });

  it('ein Kaliber: alle Einträge zählen, auch mit anderer Schreibweise', () => {
    const status = getMaintenanceStatus(weapon({ calibers: ['9×19'], maintenance: [cleaned('2026-05-01', '.357')] }),
      [session('2026-05-02', 4, { weaponCaliber: '' }), session('2026-05-03', 5)], TODAY);
    expect(status.counters[0]).toMatchObject({ shots: 9, entries: 2 });
    expect(status.unassigned.entries).toBe(0);
  });
});

describe('Reinigung fällig', () => {
  const sessions = [session('2026-12-01', 10), session('2026-12-02', 10)];
  const due = (over) => getWeaponsDueForCleaning([weapon(over)], sessions, TODAY).length === 1;

  it('nach Schuss oder Monaten, was zuerst eintritt; genau am Wert ist fällig', () => {
    expect(due({ maintenance: [cleaned('2026-11-30')], cleanAfterShots: 20 })).toBe(true);
    expect(due({ maintenance: [cleaned('2026-11-30')], cleanAfterShots: 21 })).toBe(false);
    expect(due({ maintenance: [cleaned('2026-06-25')], cleanAfterMonths: 6 })).toBe(true);
    expect(due({ maintenance: [cleaned('2026-06-26')], cleanAfterMonths: 6 })).toBe(false);
    expect(due({ maintenance: [cleaned('2026-11-30')], cleanAfterShots: 20, cleanAfterMonths: 60 })).toBe(true);
  });

  it('ohne Hinweis oder ohne eingetragene Reinigung nie; nur „Reinigung“ setzt zurück', () => {
    expect(due({ maintenance: [cleaned('2020-01-01')] })).toBe(false);
    expect(due({ cleanAfterShots: 1, cleanAfterMonths: 1 })).toBe(false);
    expect(due({ maintenance: [cleaned('2026-12-20', '', 'service'), cleaned('2026-11-30')], cleanAfterShots: 20 })).toBe(true);
    expect(due({ maintenance: [cleaned('2026-12-20', '.22 lr'), cleaned('2026-11-30')], cleanAfterShots: 20 })).toBe(true); // anderes Kaliber
    expect(due({ maintenance: [cleaned('2026-12-02'), cleaned('2026-11-30')], cleanAfterShots: 1 })).toBe(false);
  });
});

describe('Texte', () => {
  it('Monate zählen bis zum Monatsende', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2026-12-25', 1)).toBe('2027-01-25');
  });

  it('Zeit seit der Reinigung, Hinweis und Abgleich-Dialog', () => {
    expect(['2026-12-25', '2026-12-24', '2026-12-12', '2026-11-05', '2026-10-03', '2026-10-02', '2025-12-20'].map(d => describeSince(d, TODAY)))
      .toEqual(['heute', '1 Tag', '13 Tage', '7 Wochen', '11 Wochen', '2 Monate', '12 Monate']);
    expect(describeInterval({ cleanAfterShots: 1500, cleanAfterMonths: 1 })).toBe('1.500 Schuss oder 1 Monat');
    expect(describeInterval({ cleanAfterMonths: 6 })).toBe('6 Monaten');
    expect(describeInterval({})).toBe('');
    expect(formatMaintenanceValue('maintenance', [cleaned('2026-11-05'), cleaned('2026-01-01')])).toBe('2 Wartungen, zuletzt 05.11.2026');
    expect(formatMaintenanceValue('shotsBefore', [{ caliber: '9×19', shots: 1200 }])).toBe('9×19: 1.200');
    expect(formatMaintenanceValue('maintenance', undefined)).toBe('—');
  });
});
