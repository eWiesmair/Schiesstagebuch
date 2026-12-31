// Kombinationen (Funktion „Ballistik“) im Store: Verweise auflösen und eine geänderte Kombination speichern –
// für Stammdaten, Ballistik-Rechner und „Für die Ballistik“ im Eintrag.
import { withReticle } from '../core/ownReticles.js';
import { store } from '../store.js';
import { persist } from './persist.js';

/** Optik samt ihrem eigenen Absehen (optic.reticle) für Rechner und Zeichnung – nur zum Lesen, nie speichern. */
export const resolvedOptic = (optic) => withReticle(optic, store.customReticles);

/** Stammdaten, auf die Kombinationen verweisen (für comboLabel, buildSetup, resolveCombo …). */
export const comboRefs = () => ({ weapons: store.customWeapons, optics: store.customOptics.map(resolvedOptic), ammo: store.customAmmo });

/** Kombination (gleiche id) sofort im Store ersetzen und speichern; das Versprechen liefert true/false (Fehlerhinweis in persist). */
export function saveCombo(next) {
  store.customCombos = store.customCombos.map(c => (c.id === next.id ? next : c));
  return persist('customCombos', store.customCombos);
}
