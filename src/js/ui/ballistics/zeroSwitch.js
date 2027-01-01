// „Fleck auf … m umstellen“ im Rechner (Nutzer 2027-01-01, F2 A): nach den Kontrollschüssen auf dem kurzen Fleck
// den Fleck der Kombination auf die gedrehte Entfernung setzen – mit Rückfrage (Türme auf 0, Messpunkte) und
// „Rückgängig“ (stellt die Kombination wie vorher wieder her).
import { comboWithZero, usedDopeCount } from '../../core/ballistics/zeroCheck.js';
import { zeroSwitchText } from '../../core/ballistics/text.js';
import { sanitizeCombo } from '../../core/combos.js';
import { store } from '../../store.js';
import { saveCombo } from '../comboStore.js';
import { showToast, openConfirm } from '../dialogs.js';
import { refreshView } from '../router.js';
import { saveSoon, state } from './calcState.js';

/** Rückfrage öffnen und den Fleck der Kombination auf toM umstellen. */
export function askZeroSwitch(combo, toM) {
  if (!combo || !(toM > 0) || combo.zeroDistanceM === toM) return;
  const before = combo;
  const { title, message } = zeroSwitchText({ fromM: combo.zeroDistanceM, toM, points: usedDopeCount(combo) });
  openConfirm(title, message, async () => {
    const next = sanitizeCombo(comboWithZero(combo, toM));
    if (!next || !(await saveCombo(next))) return;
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
  }, { okLabel: 'Umstellen', danger: false });
}
