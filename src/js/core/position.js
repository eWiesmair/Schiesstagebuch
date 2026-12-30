// Anschlag eines Eintrags (Training, Bewerb, DryFire) mit Langwaffe: liegend, sitzend, kniend oder stehend, freiwillig (Nutzer 2026-12-30).
// Ohne Angabe fehlt das Feld `position` ganz, damit ältere Einträge im Abgleich unverändert bleiben.
import { getSessionTypeConfig } from './sessionType.js';
import { isLongGun } from './weapons.js';

/** Auswahl in der Reihenfolge der Knöpfe: [{ id, label }] */
export const POSITIONS = [
  { id: 'prone', label: 'Liegend' },
  { id: 'sitting', label: 'Sitzend' },
  { id: 'kneeling', label: 'Kniend' },
  { id: 'standing', label: 'Stehend' }
];

/** „Liegend“; ohne oder mit unbekannter Angabe '' */
export const positionLabel = (id) => POSITIONS.find(p => p.id === id)?.label || '';

/** Hat der Eintrag einen Anschlag? Nur mit gewählter Langwaffe, nicht bei IPSC (dort wechselt er innerhalb der Stage). */
export function offersPosition(state) {
  const type = getSessionTypeConfig(state);
  return Boolean(type.position && state && String(state.weaponName || '').trim() && isLongGun(state.weaponIcon)
    && !(type.live && state.scoringMode === 'ipsc'));
}

/** Anschlag eines Eintrags ('prone' …) oder '' (keine Angabe bzw. Eintrag ohne Anschlag) */
export const getPosition = (state) => (offersPosition(state) && positionLabel(state.position) ? state.position : '');
