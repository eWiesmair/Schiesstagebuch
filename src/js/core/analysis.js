// Tagebuch-Filter und Kennzahlen der Analyse (reine Funktionen; Anzeige in ui/logbook.js und ui/statsView.js).
import { formatShortDate } from './format.js';
import { getWeaponLabel } from './model.js';
import { getSessionSummary } from './session.js';
import { getSessionType, getSessionTypeLabel, isShootingSession } from './sessionType.js';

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

/** Anteil am Maximum – macht Ergebnisse mit unterschiedlichem Ablauf vergleichbar */
export function scoreRatio(stats) {
  return stats.maxTotal > 0 ? stats.totalScore / stats.maxTotal : 0;
}

/**
 * Kennzahlen der Analyse über Einträge [{ session, stats }] (stats: getSessionSummary).
 * Bester Eintrag und Durchschnitte nur, wenn alle dieselbe Wertungsart haben oder eine im Filter gewählt ist (modeFiltered).
 */
export function summarizeAnalysis(items, { modeFiltered = false } = {}) {
  const sum = (key) => items.reduce((acc, item) => acc + item.stats[key], 0);
  const count = items.length;
  const totalShots = sum('totalShots');
  const sameMode = modeFiltered || (count > 0 && new Set(items.map(i => i.session.scoringMode)).size === 1);
  const result = { count, totalShots, sameMode, best: null, avgSeries: null, avgShot: null, xCount: 0 };
  if (!count || !sameMode) return result;
  const totalScore = sum('totalScore');
  const totalRounds = sum('activeRoundsCount');
  result.best = items.reduce((best, item) => (scoreRatio(item.stats) > scoreRatio(best.stats) ? item : best), items[0]);
  result.avgSeries = totalRounds > 0 ? totalScore / totalRounds : 0;
  result.avgShot = totalShots > 0 ? totalScore / totalShots : 0;
  result.xCount = items[0].session.scoringMode === 'rings' ? sum('xCount') : 0;
  return result;
}

/**
 * Waffen-Tabelle der Analyse: je Waffe + Kaliber (Training und Bewerb) Einträge, Schuss, Ø je Schuss, bestes Ergebnis
 * (höchster Anteil am Maximum) und letzter Termin; meiste Schuss zuerst. Mit mehreren Wertungsarten: avgShot/best = null.
 */
export function aggregateByWeapon(sessions) {
  const byWeapon = new Map();
  (sessions || []).filter(isShootingSession).forEach(s => {
    const st = getSessionSummary(s);
    const key = getWeaponLabel(s) || 'Unbenannt';
    if (!byWeapon.has(key)) byWeapon.set(key, { weapon: key, count: 0, shots: 0, scoreSum: 0, best: null, lastDate: '', modes: new Set() });
    const entry = byWeapon.get(key);
    entry.count += 1;
    entry.shots += st.totalShots;
    entry.scoreSum += st.totalScore;
    entry.modes.add(s.scoringMode);
    // bisher Bestes: Anteil am Maximum (ohne Maximum: Punkte)
    if (!entry.best || scoreRatio(st) > entry.best.totalScore / (entry.best.maxTotal || 1)) entry.best = { totalScore: st.totalScore, maxTotal: st.maxTotal };
    if ((s.date || '') > entry.lastDate) entry.lastDate = s.date || '';
  });
  return [...byWeapon.values()]
    .sort((a, b) => b.shots - a.shots)
    .map(({ weapon, count, shots, scoreSum, best, lastDate, modes }) => {
      const single = modes.size === 1;
      return { weapon, count, shots, avgShot: single && shots > 0 ? scoreSum / shots : null, best: single ? best : null, lastDate };
    });
}
