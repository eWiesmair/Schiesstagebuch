// Tagebuch-Filter und Waffen-Tabelle der Analyse (reine Funktionen; Anzeige in ui/logbook.js und ui/statsView.js).
// Auswertung je Disziplin: core/disciplines.js.
import { formatShortDate } from './format.js';
import { getWearShots } from './maintenance.js';
import { getWeaponLabel } from './model.js';
import { getSessionType, getSessionTypeLabel } from './sessionType.js';

/** Jahr eines Eintrags („JJJJ“, aus dem Datum) */
export const entryYear = (s) => String(s.date || '').slice(0, 4);

/** Auswahlwerte der Filter: Jahre (neueste zuerst), Waffen (Waffe + Kaliber, alphabetisch), Distanzen (nach Metern) */
export function getEntryFilterOptions(sessions) {
  const list = sessions || [];
  const unique = (values) => [...new Set(values.filter(Boolean))];
  return {
    years: unique(list.map(entryYear)).filter(y => /^\d{4}$/.test(y)).sort().reverse(),
    weapons: unique(list.map(getWeaponLabel)).sort((a, b) => a.localeCompare(b, 'de')),
    distances: unique(list.map(s => s.distance)).sort((a, b) => (parseFloat(a) || 9999) - (parseFloat(b) || 9999))
  };
}

/**
 * Passt ein Eintrag zum Filter? Leere Werte filtern nicht.
 * filter: { year, weapon (Waffe + Kaliber), distance, mode (Wertungsart), type (Art), query (Suchtext, klein geschrieben) }
 */
export function matchesEntryFilter(s, { year = '', weapon = '', distance = '', mode = '', type = '', query = '' } = {}) {
  if (year && entryYear(s) !== year) return false;
  if (weapon && getWeaponLabel(s) !== weapon) return false;
  if (distance && s.distance !== distance) return false;
  if (mode && s.scoringMode !== mode) return false;
  if (type && getSessionType(s) !== type) return false;
  if (query) {
    const hay = [s.weaponName, s.weaponCaliber, s.distance, s.ammo, s.location, s.date, formatShortDate(s.date), getSessionTypeLabel(s), s.competitionName, s.competitionReport]
      .join(' ').toLowerCase();
    if (!hay.includes(query)) return false;
  }
  return true;
}

/** Waffen-Tabelle der Analyse: je Waffe + Kaliber Einträge, Schuss, letzter Termin; meiste Schuss zuerst. Zählt wie die Wartung (core/maintenance.js). */
export function aggregateByWeapon(sessions) {
  const byWeapon = new Map();
  (sessions || []).forEach(s => {
    const shots = getWearShots(s);
    if (shots === null) return;
    const key = getWeaponLabel(s) || 'Unbenannt';
    if (!byWeapon.has(key)) byWeapon.set(key, { weapon: key, count: 0, shots: 0, lastDate: '' });
    const entry = byWeapon.get(key);
    entry.count += 1;
    entry.shots += shots;
    if ((s.date || '') > entry.lastDate) entry.lastDate = s.date || '';
  });
  return [...byWeapon.values()].sort((a, b) => b.shots - a.shots);
}
