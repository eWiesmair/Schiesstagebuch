// GEE im Rechner und auf „Fleck vergleichen“ (Nutzer 2026-12-31, G4 A): Kombination mit Häkchen „Auf GEE eingeschossen“ –
// Zeile „Fleck 169 m · auf GEE eingeschossen“ und, wenn die gerechnete GEE nicht mehr zum eingetragenen Fleck passt
// (Munition, V0 oder Abgleich geändert), ein Hinweis mit „Übernehmen“. Der Fleck ändert sich nie von selbst (F1 A).
import { buildSetup } from '../../core/ballistics/shots.js';
import { geeCheckText, geeStaleText } from '../../core/ballistics/text.js';
import { comboGee } from '../../core/ballistics/zeroCompare.js';
import { sanitizeCombo } from '../../core/combos.js';
import { store } from '../../store.js';
import { comboRefs, saveCombo } from '../comboStore.js';
import { showToast } from '../dialogs.js';

// Die Suche rechnet etwa 20 Flugbahnen: Ergebnis merken, solange Kombination und Stammdaten dieselben Objekte sind
let cache = null;
const sameRefs = (a, b) => a && Object.keys(b).every(k => a[k] === b[k]);

/** comboGee der Kombination (core/ballistics/zeroCompare.js), zwischengespeichert. */
export function geeOf(combo) {
  if (!combo || !combo.zeroGee) return null;
  const key = {
    combo, weapons: store.customWeapons, optics: store.customOptics, ammo: store.customAmmo, reticles: store.customReticles
  };
  if (cache && sameRefs(cache.key, key)) return cache.value;
  const value = comboGee(combo, comboRefs(), buildSetup);
  cache = { key, value };
  return value;
}

/** Zeile unter der Kombination: „Fleck 169 m · auf GEE eingeschossen“ (leer ohne Häkchen). */
export const geeLine = (combo) => (combo && combo.zeroGee && combo.zeroDistanceM !== null ? `Fleck ${combo.zeroDistanceM} m · auf GEE eingeschossen` : '');

/**
 * Hinweis „GEE jetzt … m“ in wrap zeigen oder ausblenden: Text in [data-gee-text], Knopf [data-gee-adopt].
 * Liefert true, wenn der Hinweis sichtbar ist.
 */
export function renderGeeStale(wrap, combo) {
  const g = geeOf(combo);
  const show = Boolean(g && g.ok && g.stale);
  wrap.classList.toggle('hidden', !show);
  if (show) wrap.querySelector('[data-gee-text]').textContent = `${geeStaleText(g.gee, combo.zeroDistanceM)} Nach dem Übernehmen neu einschießen: ${geeCheckText(g)}.`;
  return show;
}

/** „Übernehmen“: gerechnete GEE als Fleck speichern; danach onDone() zum Neuzeichnen. */
export async function adoptGee(combo, onDone) {
  const g = geeOf(combo);
  if (!g || !g.ok || !g.stale) return;
  const next = sanitizeCombo({ ...combo, zeroDistanceM: g.gee });
  if (!next || !(await saveCombo(next))) return;
  showToast(`Fleck ${g.gee} m übernommen. Neu einschießen: ${geeCheckText(g)}.`, { ms: 6000 });
  onDone();
}
