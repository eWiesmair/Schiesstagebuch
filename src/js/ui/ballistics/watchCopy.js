// Einstellungen → Funktionen → Garmin → Ballistik: alle Kombinationen als Text für die Uhr-App kopieren
// (core/ballistics/watchExport.js, Format STB1) und zeigen, was kopiert wurde und was fehlt.
// Nur mit der Funktion „Ballistik“; Ausgabe und Tafel-Raster je Kombination kommen aus den gemerkten Eingaben des Rechners.
import { watchCopyText } from '../../core/ballistics/text.js';
import { buildWatchText } from '../../core/ballistics/watchExport.js';
import { toIsoDate } from '../../core/format.js';
import { store } from '../../store.js';
import { copyText } from '../about.js';
import { comboRefs } from '../comboStore.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { combos, state } from './calcState.js';

export function renderWatchCopy() {
  const on = store.ballisticsEnabled;
  byId('settingsRow-garmin-ballistics').classList.toggle('hidden', !on);
  if (!on) byId('balWatchResult').classList.add('hidden');
  const any = store.customCombos.length > 0;
  const btn = byId('btnBalWatchCopy');
  btn.disabled = !any;
  btn.querySelector('span').textContent = any ? 'Für Uhr kopieren' : 'Noch keine Kombination';
}

function showResult(out) {
  const t = watchCopyText(out);
  byId('balWatchTitle').textContent = t.title;
  byId('balWatchNames').textContent = t.names;
  byId('balWatchNames').classList.toggle('hidden', !t.names);
  byId('balWatchSkipped').textContent = t.skipped;
  byId('balWatchSkipped').classList.toggle('hidden', !t.skipped);
  byId('balWatchResult').classList.remove('hidden');
}

async function copyForWatch() {
  const out = buildWatchText(combos().map(x => x.c), comboRefs(), { calc: state, date: toIsoDate(new Date()) });
  if (out.text && !(await copyText(out.text))) {
    showToast('Kopieren hat nicht geklappt');
    return;
  }
  showResult(out);
}

export function bindWatchCopyEvents() {
  byId('btnBalWatchCopy').addEventListener('click', copyForWatch);
}
