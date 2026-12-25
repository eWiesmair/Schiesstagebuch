// Waffen-Wartung (Nutzer 2026-12-25): Reinigung, Teiletausch, Service an der Waffe; Schüsse seither je Kaliber aus den
// Einträgen, Hinweis „Reinigung fällig“. Reine Funktionen; Anzeige: ui/master/maintenance.js.
// An der Waffe gespeichert (nur vorhandene Angaben): maintenance [{ id, date, type, caliber ('' = alle), note }],
// cleanAfterShots, cleanAfterMonths, shotsBefore [{ caliber, shots }] (vor der App geschossen).
import { normalizeCaliber } from './ammo.js';
import { cleanIsoDate, cleanText, formatCount, formatShortDate, isIsoDate, plural, toIsoDate } from './format.js';
import { getCountedShots } from './model.js';
import { getSessionSummary } from './session.js';
import { canDefineFormat, isShootingSession } from './sessionType.js';
import { createId, toNumberOrNull } from './util.js';

export const MAINTENANCE_TYPES = [
  { id: 'cleaning', label: 'Reinigung' },
  { id: 'part', label: 'Teil getauscht' },
  { id: 'service', label: 'Service' },
  { id: 'other', label: 'Sonstiges' }
];
const TYPE_IDS = MAINTENANCE_TYPES.map(t => t.id);
export const maintenanceTypeLabel = (id) => (MAINTENANCE_TYPES.find(t => t.id === id) || MAINTENANCE_TYPES[3]).label;

export const MAX_CLEAN_SHOTS = 99999;
export const MAX_CLEAN_MONTHS = 120;
export const MAX_SHOTS_BEFORE = 999999;

const sameCaliber = (a, b) => normalizeCaliber(a) === normalizeCaliber(b);
const isRealDate = (iso) => isIsoDate(iso) && toIsoDate(new Date(`${iso}T12:00:00`)) === iso;

/* --------------------------------- Prüfen --------------------------------- */

/** Ganze Zahl von 1 bis max, sonst null (leer oder ungültig) */
export function toCount(value, max) {
  const n = toNumberOrNull(value, 1, max);
  return n !== null && Number.isInteger(n) ? n : null;
}

function sanitizeMaintenance(raw) {
  const ids = new Set();
  return (Array.isArray(raw) ? raw : []).map(m => {
    const date = cleanIsoDate(m && m.date);
    if (!isRealDate(date)) return null;
    let id = cleanText(m.id, 80);
    if (!id || ids.has(id)) id = `m_${createId()}`;
    ids.add(id);
    return { id, date, type: TYPE_IDS.includes(m.type) ? m.type : 'other', caliber: cleanText(m.caliber, 40), note: cleanText(m.note, 200) };
  }).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date)); // neueste zuerst; gleicher Tag: Reihenfolge bleibt
}

// Bis ein Kaliber: eine Zahl für die ganze Waffe (bleibt beim Umbenennen); Wechselsystem: nur Kaliber der Waffe
function sanitizeShotsBefore(raw, calibers) {
  const list = (Array.isArray(raw) ? raw : []).map(b => ({ caliber: cleanText(b && b.caliber, 40), shots: toCount(b && b.shots, MAX_SHOTS_BEFORE) }))
    .filter(b => b.shots !== null);
  if (calibers.length <= 1) return list.slice(0, 1).map(b => ({ caliber: calibers[0] || '', shots: b.shots }));
  return calibers.map(caliber => {
    const own = list.find(b => sameCaliber(b.caliber, caliber));
    return own ? { caliber, shots: own.shots } : null;
  }).filter(Boolean);
}

/** Wartungs-Felder einer Waffe prüfen; leere entfallen (Waffen ohne Wartung bleiben wie bisher) */
export function sanitizeWeaponMaintenance(raw, calibers) {
  const out = {};
  const maintenance = sanitizeMaintenance(raw.maintenance);
  const shotsBefore = sanitizeShotsBefore(raw.shotsBefore, calibers);
  const cleanAfterShots = toCount(raw.cleanAfterShots, MAX_CLEAN_SHOTS);
  const cleanAfterMonths = toCount(raw.cleanAfterMonths, MAX_CLEAN_MONTHS);
  if (maintenance.length) out.maintenance = maintenance;
  if (shotsBefore.length) out.shotsBefore = shotsBefore;
  if (cleanAfterShots !== null) out.cleanAfterShots = cleanAfterShots;
  if (cleanAfterMonths !== null) out.cleanAfterMonths = cleanAfterMonths;
  return out;
}

/* --------------------------------- Zählen --------------------------------- */

/**
 * Scharfe Schüsse eines Eintrags für Verschleiß und Reinigung (Nutzer E2 A): Training und Bewerb (auch ohne Ablauf,
 * Schusszahl von Hand) und Weiterbildung; DryFire und Siegerehrung nicht. null = Eintrag zählt nicht (Weiterbildung ohne Schuss, z. B. Theorie);
 * 0 = geschossen, aber ohne Schusszahl.
 */
export function getWearShots(session) {
  const shots = getCountedShots(session, isShootingSession(session) ? getSessionSummary(session).totalShots : 0);
  return shots || (canDefineFormat(session) ? 0 : null);
}

// Einträge je Waffe (ID, ältere ohne ID über den Namen) in einem Durchgang: Map Waffen-ID → [{ date, caliber, shots }]
function collectUsage(weapons, sessions) {
  const byId = new Map(weapons.map(w => [w.id, []]));
  const idByName = new Map(weapons.map(w => [w.name.toLowerCase(), w.id]));
  (sessions || []).forEach(s => {
    const id = byId.has(s.weaponId) ? s.weaponId : idByName.get(String(s.weaponName || '').trim().toLowerCase());
    const shots = id ? getWearShots(s) : null;
    if (shots !== null) byId.get(id).push({ date: s.date || '', caliber: s.weaponCaliber || '', shots });
  });
  return byId;
}

// Tag plus Monate; fehlt der Tag im Zielmonat, dessen letzter („2026-08-31“ + 6 → „2027-02-28“)
export function addMonths(iso, months) {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m + months, 0, 12);
  return toIsoDate(new Date(y, m - 1 + months, Math.min(d, last.getDate()), 12));
}

const sumShots = (list) => list.reduce((sum, u) => sum + u.shots, 0);

function buildStatus(weapon, usage, todayIso) {
  const single = weapon.calibers.length <= 1; // alles zählt zusammen, auch Einträge mit anderer Schreibweise des Kalibers
  const maintenance = weapon.maintenance || [];
  const uses = (caliber) => (u) => single || !caliber || sameCaliber(u.caliber, caliber);
  const counters = (single ? [weapon.calibers[0] || ''] : weapon.calibers).map(caliber => {
    const own = usage.filter(uses(caliber));
    const before = (weapon.shotsBefore || []).find(b => single || sameCaliber(b.caliber, caliber));
    const cleaning = maintenance.find(m => m.type === 'cleaning' && (single || !m.caliber || sameCaliber(m.caliber, caliber)));
    const since = cleaning ? own.filter(u => u.date > cleaning.date) : []; // Schüsse vom Tag der Reinigung: davor
    const shots = sumShots(since);
    const due = Boolean(cleaning) && Boolean((weapon.cleanAfterShots && shots >= weapon.cleanAfterShots)
      || (weapon.cleanAfterMonths && addMonths(cleaning.date, weapon.cleanAfterMonths) <= todayIso));
    return {
      caliber, cleanedAt: cleaning ? cleaning.date : '', shots, entries: since.length,
      withoutShots: since.filter(u => !u.shots).length, due,
      before: before ? before.shots : 0, total: sumShots(own) + (before ? before.shots : 0)
    };
  });
  const unassigned = single ? [] : usage.filter(u => !weapon.calibers.some(c => sameCaliber(c, u.caliber)));
  return {
    counters,
    due: counters.some(c => c.due),
    history: maintenance.map(m => ({ ...m, shotsSince: sumShots(usage.filter(u => u.date > m.date && uses(m.caliber)(u))) })),
    unassigned: { entries: unassigned.length, shots: sumShots(unassigned) } // Wechselsystem: Eintrag ohne passendes Kaliber
  };
}

/** Stand einer Waffe: { counters je Kaliber, due, history (mit shotsSince), unassigned } */
export function getMaintenanceStatus(weapon, sessions, todayIso) {
  return buildStatus(weapon, collectUsage([weapon], sessions).get(weapon.id), todayIso);
}

/** Waffen, deren Reinigung fällig ist (Startseite, Symbol im App-Kopf). Ohne eingestellten Hinweis wird nichts gerechnet. */
export function getWeaponsDueForCleaning(weapons, sessions, todayIso) {
  const list = (weapons || []).filter(w => (w.cleanAfterShots || w.cleanAfterMonths) && (w.maintenance || []).some(m => m.type === 'cleaning'));
  if (!list.length) return [];
  const usage = collectUsage(list, sessions);
  return list.filter(w => buildStatus(w, usage.get(w.id), todayIso).due);
}

/* ---------------------------------- Texte ---------------------------------- */

/** Zeit seit einem Tag: „heute“, „5 Tage“, „7 Wochen“, „4 Monate“ */
export function describeSince(iso, todayIso) {
  const days = Math.round((Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86400000);
  if (days <= 0) return 'heute';
  if (days < 14) return plural(days, 'Tag', 'Tage');
  if (days < 84) return plural(Math.floor(days / 7), 'Woche', 'Wochen');
  return plural(Math.floor(days / 30.44), 'Monat', 'Monate');
}

/** „ca. 1.480“ */
export const approxShots = (n) => (n ? `ca. ${formatCount(n)}` : '0');

/** „Gesamt: 9 mm ca. 3.850 Schuss (davon 1.200 vor der App) · .22 lr ca. 640 Schuss“ */
export function describeTotals(counters) {
  return `Gesamt: ${counters.map(c => [
    counters.length > 1 ? c.caliber : '', `${approxShots(c.total)} Schuss`, c.before ? `(davon ${formatCount(c.before)} vor der App)` : ''
  ].filter(Boolean).join(' ')).join(' · ')}`;
}

/** „500 Schuss oder 6 Monaten“ ('' ohne Hinweis) */
export function describeInterval(weapon) {
  return [
    weapon.cleanAfterShots ? `${formatCount(weapon.cleanAfterShots)} Schuss` : '',
    weapon.cleanAfterMonths ? plural(weapon.cleanAfterMonths, 'Monat', 'Monaten') : ''
  ].filter(Boolean).join(' oder ');
}

/** Abgleich-Dialog: „2 Wartungen, zuletzt 05.11.2026“ bzw. „9 mm: 1.200“ */
export function formatMaintenanceValue(field, value) {
  const list = Array.isArray(value) ? value : [];
  if (!list.length) return '—';
  if (field === 'maintenance') return `${plural(list.length, 'Wartung', 'Wartungen')}, zuletzt ${formatShortDate(list[0].date)}`;
  return list.map(b => `${b.caliber ? `${b.caliber}: ` : ''}${formatCount(b.shots)}`).join(', ');
}
