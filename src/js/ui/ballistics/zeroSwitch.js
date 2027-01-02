// Fleck umstellen (Nutzer 2027-01-01, F2 A; seit 2027-01-02 Schritt 4 des Fleck-Assistenten, ui/ballistics/zeroWizard.js):
// den Fleck der Kombination auf die gedrehte Entfernung setzen – Messpunkte des alten Flecks aus, mit „Rückgängig“
// (stellt die Kombination wie vorher wieder her).
import { comboWithZero } from '../../core/ballistics/zeroCheck.js';
import { sanitizeCombo } from '../../core/combos.js';
import { store } from '../../store.js';
import { saveCombo } from '../comboStore.js';
import { showToast } from '../dialogs.js';
import { refreshView } from '../router.js';
import { saveSoon, state } from './calcState.js';

/** Fleck der Kombination auf toM umstellen; true = gespeichert. */
export async function switchZero(combo, toM) {
  if (!combo || !(toM > 0) || combo.zeroDistanceM === toM) return false;
  const before = combo;
  const next = sanitizeCombo(comboWithZero(combo, toM));
  if (!next || !(await saveCombo(next))) return false;
  // Entfernung bleibt stehen (ohne eigene Eingabe hinge der Startwert sonst vom Fleck ab: 100 bzw. 300 m)
  if (state.distanceM === null) {
    state.distanceM = toM;
    saveSoon();
  }
  refreshView('ballistics');
  showToast(`Fleck ${toM} m gespeichert.`, {
    action: {
      label: 'Rückgängig',
      run: async () => {
        if (!store.customCombos.some(c => c.id === before.id)) return;
        if (await saveCombo(before)) {
          refreshView('ballistics');
          showToast(`Wieder Fleck ${before.zeroDistanceM} m.`);
        }
      }
    }
  });
  return true;
}
