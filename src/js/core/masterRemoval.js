// Stammdaten löschen: eine Regel für alle Arten (Waffe, Munition, Optik, Absehen, Kombination, Schießstand, Scheibe,
// Wertungsmodus, Scheibenkarte, Verein, Behördenkontakt).
// - Gesperrt, solange ein anderer Stammdatensatz davon abhängt und sonst unbrauchbar würde
//   (Waffe/Optik/Munition in einer Kombination, Scheibe in einem Wertungsmodus mit Ringwertung,
//   Waffe/Schießstand/Wertungsmodus in einer Scheibenkarte).
// - Gespeicherte Einträge sperren nicht: sie behalten ihre Angaben (ID und Name); die Rückfrage nennt die Anzahl.
// - Absehen in einer Optik sperrt nicht: Der Name bleibt bei der Optik stehen; die Rückfrage nennt die Optiken (Nutzer 2026-12-31).
// Rückfrage und Rückgängig: ui/master/common.js (confirmRemoveMaster) über ui/dialogs.js (deleteWithUndo).
import { comboLabel } from './combos.js';
import { ownReticleOf } from './ownReticles.js';
import { countSessionsWithProfile } from './profiles.js';
import { countSessionsUsing } from './refs.js';
import { plural } from './format.js';

// Je Art: Feld der Einträge mit der ID (Anzahl in der Rückfrage) und abhängige Stammdaten (sperren).
// Wertungsmodus: Die ID wird nicht nachgeführt wie bei Waffe, Munition, Schießstand (refs.js) – Zuordnung wie im Tagebuch.
const REMOVAL_RULES = {
  weapon: { sessionKey: 'weaponId', comboKey: 'weaponId', cardKey: 'weaponId' },
  ammo: { sessionKey: 'ammoId', comboKey: 'ammoId' },
  optic: { comboKey: 'opticId' },
  reticle: { opticKey: 'reticleId' },
  range: { sessionKey: 'rangeId', cardKey: 'rangeId' },
  profile: { sessionProfile: true, cardKey: 'profileId' },
  target: { profileTarget: true },
  card: {},
  combo: {},
  club: {},
  authority: {}
};

export const MASTER_REMOVAL_KINDS = Object.keys(REMOVAL_RULES);

const quoted = (names) => names.map(n => `„${n}“`).join(', ');

/**
 * Was beim Löschen betroffen ist. data: { sessions, customCombos, customWeapons, customOptics, customAmmo,
 * scoringProfiles, targetCards } (Form des UI-Stores).
 * Liefert { blockers: [{ label, names }], sessions, uses? } – blockers leer = Löschen erlaubt; uses: [{ label, names }] =
 * verwendet, ohne zu sperren (nur Absehen).
 */
export function planMasterRemoval(kind, id, data = {}) {
  const rule = REMOVAL_RULES[kind] || {};
  const blockers = [];
  if (rule.comboKey) {
    const refs = { weapons: data.customWeapons || [], optics: data.customOptics || [], ammo: data.customAmmo || [] };
    const combos = (data.customCombos || []).filter(c => c && c[rule.comboKey] === id);
    if (combos.length) blockers.push({ label: combos.length === 1 ? 'Kombination' : 'Kombinationen', names: combos.map(c => comboLabel(c, refs)) });
  }
  if (rule.profileTarget) {
    const profiles = (data.scoringProfiles || []).filter(p => p && ['rings', 'group'].includes(p.mode) && p.targetId === id);
    if (profiles.length) blockers.push({ label: profiles.length === 1 ? 'Wertungsmodus' : 'Wertungsmodi', names: profiles.map(p => p.name) });
  }
  if (rule.cardKey) {
    const cards = (data.targetCards || []).filter(c => c && c[rule.cardKey] === id);
    if (cards.length) blockers.push({ label: cards.length === 1 ? 'Scheibenkarte' : 'Scheibenkarten', names: cards.map(c => c.name) });
  }
  const sessions = rule.sessionProfile ? countSessionsWithProfile(data.sessions, id, data.scoringProfiles)
    : rule.sessionKey ? countSessionsUsing(data.sessions, rule.sessionKey, id) : 0;
  if (!rule.opticKey) return { blockers, sessions };
  const optics = (data.customOptics || []).filter(o => o && (o[rule.opticKey] === id || ownReticleOf(o, data.customReticles)?.id === id));
  return { blockers, sessions, uses: optics.length ? [{ label: optics.length === 1 ? 'Optik' : 'Optiken', names: optics.map(o => o.name) }] : [] };
}

// Hinweis, wenn gesperrt: „X“ wird noch verwendet: Kombination „A“ (bitte zuerst dort ändern oder löschen).
export function describeRemovalBlock(name, plan) {
  const uses = plan.blockers.map(b => `${b.label} ${quoted(b.names)}`).join('; ');
  return `„${name}“ wird noch verwendet: ${uses} (bitte zuerst dort ändern oder löschen).`;
}

// Text der Rückfrage; note: Zusatz der Art (z. B. „Waffe, Optik und Munition bleiben erhalten.“)
export function describeRemovalQuestion(name, plan, note = '') {
  const used = plan.sessions
    ? ` In ${plural(plan.sessions, 'Eintrag', 'Einträgen')} verwendet. Gespeicherte Einträge behalten ihre Angaben.`
    : '';
  const uses = (plan.uses || []).map(u => ` Verwendet in ${u.label} ${quoted(u.names)}. Dort bleibt nur der Name stehen.`).join('');
  return `„${name}“ löschen?${used}${uses}${note ? ` ${note}` : ''}`;
}

/** Gelöschten Datensatz an seiner alten Stelle wieder einfügen (unverändert, falls die ID inzwischen wieder da ist). */
export function restoreRemoved(list, record, index) {
  const current = Array.isArray(list) ? list : [];
  if (!record || current.some(x => x && x.id === record.id)) return current;
  const at = Math.max(0, Math.min(index, current.length));
  return [...current.slice(0, at), record, ...current.slice(at)];
}
