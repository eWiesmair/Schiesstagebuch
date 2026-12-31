// Stammdaten-Listen an einer Stelle: Meta-Schlüssel (= Feld im store) → Prüffunktion. Genutzt beim Start, nach dem
// Cloud-Abgleich (Neuladen) und beim Backup-Import (Abgleich-Dialog, core/backupPlan.js).
// Die Datensatz-Art für Journal/Cloud steht in journal.js (SYNC_LIST_KINDS); tests/masterLists.test.js prüft,
// dass beide Listen dieselben Schlüssel haben.
import { sanitizeAmmoList } from './ammo.js';
import { sanitizeAuthorityLog } from './authority.js';
import { sanitizeComboList } from './combos.js';
import { SHOOTER_META_KEY } from './journal.js';
import { sanitizeCardList } from './cards.js';
import { resolveStartupMasterData, sanitizeScoringProfileList } from './profiles.js';
import { sanitizeWeaponList } from './weapons.js';
import { sanitizeOpticList } from './optics.js';
import { sanitizeReticleList } from './ownReticles.js';
import { sanitizeClubList, sanitizeShooter } from './people.js';
import { sanitizeRangeList } from './ranges.js';
import { sanitizeTargetList } from './targets.js';

/** key: Meta-Schlüssel und Feld im store · sanitize: Liste prüfen */
export const MASTER_LISTS = [
  { key: 'customWeapons', sanitize: sanitizeWeaponList },
  { key: 'customAmmo', sanitize: sanitizeAmmoList },
  { key: 'customOptics', sanitize: sanitizeOpticList },
  { key: 'customReticles', sanitize: sanitizeReticleList },
  { key: 'customCombos', sanitize: sanitizeComboList },
  { key: 'customRanges', sanitize: sanitizeRangeList },
  { key: 'clubs', sanitize: sanitizeClubList },
  { key: 'authorityLog', sanitize: sanitizeAuthorityLog },
  { key: 'targets', sanitize: sanitizeTargetList },
  { key: 'scoringProfiles', sanitize: sanitizeScoringProfileList },
  { key: 'targetCards', sanitize: sanitizeCardList }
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
