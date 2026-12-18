// Stammdaten-Listen an einer Stelle: Meta-Schlüssel (= Feld im store) → Prüffunktion und Zusammenführen beim
// Backup-Import. Genutzt beim Start, nach dem Cloud-Abgleich (Neuladen) und beim Backup-Import.
// Die Datensatz-Art für Journal/Cloud steht in journal.js (SYNC_LIST_KINDS); tests/masterLists.test.js prüft,
// dass beide Listen dieselben Schlüssel haben.
import { sanitizeAmmoList } from './ammo.js';
import { mergeAuthorityLog, sanitizeAuthorityLog } from './authority.js';
import { mergeMasterList } from './backup.js';
import { mergeComboDope, sanitizeComboList } from './combos.js';
import { SHOOTER_META_KEY } from './journal.js';
import { resolveStartupMasterData, sanitizeScoringProfileList, sanitizeWeaponList } from './masterdata.js';
import { sanitizeOpticList } from './optics.js';
import { sanitizeClubList, sanitizeShooter } from './people.js';
import { sanitizeRangeList } from './ranges.js';
import { sanitizeTargetList } from './targets.js';

/**
 * key: Meta-Schlüssel und Feld im store · sanitize: Liste prüfen · merge (optional): Backup-Import zusammenführen
 * (Standard: vorhandene bleiben, neue IDs kommen dazu – mergeMasterList).
 */
export const MASTER_LISTS = [
  { key: 'customWeapons', sanitize: sanitizeWeaponList },
  { key: 'customAmmo', sanitize: sanitizeAmmoList },
  { key: 'customOptics', sanitize: sanitizeOpticList },
  {
    key: 'customCombos',
    sanitize: sanitizeComboList,
    // vorhandene Kombinationen bleiben; ihre Messpunkte aus dem Backup kommen dazu, bei gewähltem Abgleich (V4)
    // auch Abgleich und Häkchen „im Abgleich verwenden“
    merge: (local, incoming, { takeTruing = [] } = {}) =>
      mergeMasterList(mergeComboDope(local, incoming, takeTruing), incoming, sanitizeComboList)
  },
  { key: 'customRanges', sanitize: sanitizeRangeList },
  { key: 'clubs', sanitize: sanitizeClubList },
  // Behördenkontakte: neuerer Stand gewinnt (je Eintrag eigenes Änderungsdatum)
  { key: 'authorityLog', sanitize: sanitizeAuthorityLog, merge: (local, incoming) => mergeAuthorityLog(local, incoming).list },
  { key: 'targets', sanitize: sanitizeTargetList },
  { key: 'scoringProfiles', sanitize: sanitizeScoringProfileList }
];
export const MASTER_LIST_KEYS = MASTER_LISTS.map(l => l.key);

// Wertungsmodi und Scheiben werden beim Lesen über resolveStartupMasterData aufgelöst (neue App: ohne; ältere
// Daten: Scheiben ergänzen)
const STARTUP_RESOLVED = new Set(['scoringProfiles', 'targets']);

/**
 * Alle Stammdaten aus den gespeicherten Meta-Werten lesen. getMeta(key, fallback) wie dbGetMeta.
 * Liefert { values: { <Meta-Schlüssel>: Liste, shooter }, persist: { <Meta-Schlüssel>: Liste } } – persist sind
 * beim Auflösen angelegte Listen, die der Start einmal speichert.
 */
export async function readMasterData(getMeta) {
  const values = {};
  for (const { key, sanitize } of MASTER_LISTS) {
    if (!STARTUP_RESOLVED.has(key)) values[key] = sanitize(await getMeta(key, []));
  }
  values.shooter = sanitizeShooter(await getMeta(SHOOTER_META_KEY, null));
  const master = resolveStartupMasterData(await getMeta('scoringProfiles', null), await getMeta('targets', null));
  values.scoringProfiles = master.profiles;
  values.targets = master.targets;
  return { values, persist: master.persist };
}

/** Stammdaten-Liste aus einem Backup mit der vorhandenen zusammenführen (siehe MASTER_LISTS). */
export function mergeBackupMasterList(key, local, incoming, options = {}) {
  const def = MASTER_LISTS.find(l => l.key === key);
  if (!def) throw new Error(`Unbekannte Stammdaten-Liste: ${key}`);
  return def.merge ? def.merge(local, incoming, options) : mergeMasterList(local, incoming, def.sanitize);
}
