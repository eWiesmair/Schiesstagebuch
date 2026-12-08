// Verknüpfung der Aktivitäten mit den Stammdaten (Waffe, Munition, Schießstand) über eindeutige IDs.
// Die Aktivität speichert die ID und eine Kopie des Namens. Der Name wird hier aus den Stammdaten
// nachgeführt – eine Umbenennung in den Stammdaten wirkt damit auf alle Einträge.
// Ältere Einträge ohne ID werden einmalig über den Namen zugeordnet. Ist der Datensatz gelöscht,
// bleiben ID und Name der Aktivität erhalten.
import { findAmmoForState } from './ammo.js';
import { findWeaponForState } from './masterdata.js';
import { findRangeForState } from './ranges.js';

const REF_KEYS = ['weaponId', 'weaponName', 'weaponIcon', 'ammoId', 'ammo', 'rangeId', 'location'];

/**
 * Liefert die Felder, die sich durch die Stammdaten ändern ({} = alles aktuell).
 * master: { weapons, ammo, ranges }
 */
export function resolveSessionRefs(session, { weapons = [], ammo = [], ranges = [] } = {}) {
  if (!session) return {};
  const next = {};
  const weapon = findWeaponForState(weapons, session);
  if (weapon) Object.assign(next, { weaponId: weapon.id, weaponName: weapon.name, weaponIcon: weapon.icon });
  else if (!String(session.weaponName || '').trim()) next.weaponId = '';

  const rec = findAmmoForState(ammo, session);
  if (rec) Object.assign(next, { ammoId: rec.id, ammo: rec.name });
  else if (!String(session.ammo || '').trim()) next.ammoId = '';

  const range = findRangeForState(ranges, session);
  if (range) Object.assign(next, { rangeId: range.id, location: range.name });
  else if (!String(session.location || '').trim()) next.rangeId = '';

  return Object.fromEntries(Object.entries(next).filter(([k, v]) => (session[k] || '') !== v && REF_KEYS.includes(k)));
}

// Bringt eine Aktivität auf den Stand der Stammdaten (verändert das Objekt). true = geändert.
export function linkSessionRefs(session, master) {
  const changes = resolveSessionRefs(session, master);
  if (!Object.keys(changes).length) return false;
  Object.assign(session, changes);
  return true;
}

// Verknüpft alle Aktivitäten; liefert die geänderten (zum Zurückschreiben in die Datenbank).
export function linkAllSessions(sessions, master) {
  return (sessions || []).filter(s => linkSessionRefs(s, master));
}

// Anzahl der Aktivitäten, die einen Stammdatensatz verwenden (über die ID)
export function countSessionsUsing(sessions, key, id) {
  return id ? (sessions || []).filter(s => s && s[key] === id).length : 0;
}
