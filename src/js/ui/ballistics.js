// Ansicht „Ballistik“ (Funktion „Ballistik“): Rechner und Schusstafel für eine Kombination.
// Eingaben (Kombination, Entfernung, Wind, Wetter, je Kombination Ausgabe/Vergrößerung/Raster) merkt sich nur
// dieses Gerät (Meta „ballisticsCalc“, nicht abgeglichen, nicht im Backup).
// Aufgeteilt nach Themen in ui/ballistics/ (calcState, view, reticle, dopeCardExport, dope, truing, weatherDialog);
// hier: Bedienung binden, Info der Startseite und die Funktionen, die andere Teile der App brauchen.
import { magRange, sanitizeGrid } from '../core/ballistics/hold.js';
import { comboLabel } from '../core/combos.js';
import { toNumberOrNull } from '../core/optics.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { currentCombo, distanceOf, gridOf, opticOf, refs, state } from './ballistics/calcState.js';
import {
  closeDopeDialog, confirmDeleteDope, dp, openDopeDialog, renderDopeDialog, saveDopeDialog, switchDopeUnit,
  updateDopeNeed
} from './ballistics/dope.js';
import { printDopeCard, shareDopeCard } from './ballistics/dopeCardExport.js';
import {
  bindReticleGestures, closeReticleModal, openReticleModal, setReticleView, stepReticleZoom
} from './ballistics/reticle.js';
import { applyTrue, closeTrueDialog, openTrueDialog, toggleTruePoint, undoTrue } from './ballistics/truing.js';
import { update } from './ballistics/view.js';
import { closeWeatherDialog, openWeatherDialog, weatherDialogOk } from './ballistics/weatherDialog.js';

// Von anderen Teilen der App gebraucht (Start, Ansicht wechseln, Zurück-Taste)
export { loadBallisticsCalc } from './ballistics/calcState.js';
export { closeDopeDialog } from './ballistics/dope.js';
export { closeReticleModal } from './ballistics/reticle.js';
export { closeTrueDialog } from './ballistics/truing.js';
export { renderBallisticsView } from './ballistics/view.js';
export { closeWeatherDialog } from './ballistics/weatherDialog.js';

/* -------------------------------- Eingaben -------------------------------- */

function readNumber(id, min, max) {
  return toNumberOrNull(byId(id).value, min, max);
}

function setDistance(m) {
  update(() => { state.distanceM = Math.min(2000, Math.max(5, Math.round(m))); });
}

function stepDistance(sign) {
  const combo = currentCombo();
  if (!combo) return;
  const step = gridOf(combo).step;
  const d = distanceOf(combo);
  // auf das Raster einrasten, dann einen Schritt weiter
  const next = sign > 0 ? Math.floor(d / step) * step + step : Math.ceil(d / step) * step - step;
  setDistance(next);
}

function setGrid() {
  const combo = currentCombo();
  if (!combo) return;
  const grid = {
    from: readNumber('balGridFrom', 5, 2000) ?? gridOf(combo).from,
    to: readNumber('balGridTo', 5, 2000) ?? gridOf(combo).to,
    step: readNumber('balGridStep', 5, 500) ?? gridOf(combo).step
  };
  update(() => { state.grids[combo.id] = sanitizeGrid(grid, combo.zeroDistanceM); });
}

function pickClock(target) {
  const g = target.closest('[data-clock]');
  if (!g) return;
  update(() => {
    state.windClock = Number(g.dataset.clock);
    if (!state.windSpeed) state.windSpeed = 2;
  });
}

export function bindBallisticsEvents(goToCombos, goToFeatures) {
  byId('btnBalEmptyGo').addEventListener('click', () => (store.ballisticsEnabled ? goToCombos(null) : goToFeatures()));
  byId('btnBalEditCombo').addEventListener('click', () => goToCombos(state.comboId));
  byId('balCombo').addEventListener('change', (e) => update(() => { state.comboId = e.target.value; }));
  byId('btnBalDistMinus').addEventListener('click', () => stepDistance(-1));
  byId('btnBalDistPlus').addEventListener('click', () => stepDistance(1));
  byId('balDistChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-range]');
    if (b) setDistance(Number(b.dataset.range));
  });
  byId('btnBalWindMinus').addEventListener('click', () => update(() => { state.windSpeed = Math.max(0, Math.round((state.windSpeed - 0.5) * 2) / 2); }));
  byId('btnBalWindPlus').addEventListener('click', () => update(() => { state.windSpeed = Math.min(30, Math.round((state.windSpeed + 0.5) * 2) / 2); }));
  byId('balClock').addEventListener('click', (e) => pickClock(e.target));
  byId('balClock').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickClock(e.target); }
  });
  byId('btnBalZeroWeather').addEventListener('click', () => update(() => {
    state.tempC = null;
    state.pressureHpa = null;
    state.humidity = null;
    state.weatherAt = null;
  }));
  byId('btnBalFetchWeather').addEventListener('click', openWeatherDialog);
  byId('btnBalShareTable').addEventListener('click', shareDopeCard);
  byId('btnBalDopeAdd').addEventListener('click', openDopeDialog);
  byId('btnBalDopeCancel').addEventListener('click', closeDopeDialog);
  byId('btnBalDopeSave').addEventListener('click', saveDopeDialog);
  byId('balDopeModal').addEventListener('click', (e) => { if (e.target.id === 'balDopeModal') closeDopeDialog(); });
  ['balDopeValue', 'balDopeCm'].forEach(id => byId(id).addEventListener('input', () => updateDopeNeed()));
  byId('balDopeUnit').addEventListener('click', (e) => { const b = e.target.closest('[data-unit]'); if (b) switchDopeUnit(b.dataset.unit); });
  byId('balDopeDir').addEventListener('click', (e) => {
    const b = e.target.closest('[data-dir]');
    if (!b) return;
    dp.dir = Number(b.dataset.dir);
    renderDopeDialog();
  });
  byId('balDopeList').addEventListener('click', (e) => { const b = e.target.closest('[data-delete]'); if (b) confirmDeleteDope(b.dataset.delete); });
  byId('btnBalTrue').addEventListener('click', openTrueDialog);
  byId('btnBalTrueClose').addEventListener('click', closeTrueDialog);
  byId('btnBalTrueApply').addEventListener('click', applyTrue);
  byId('btnBalTrueUndo').addEventListener('click', undoTrue);
  byId('balTrueModal').addEventListener('click', (e) => { if (e.target.id === 'balTrueModal') closeTrueDialog(); });
  byId('balTruePts').addEventListener('change', (e) => { const c = e.target.closest('[data-use]'); if (c) toggleTruePoint(c.dataset.use, c.checked); });
  byId('btnBalPrintTable').addEventListener('click', printDopeCard);
  byId('btnBalWxCancel').addEventListener('click', closeWeatherDialog);
  byId('btnBalWxOk').addEventListener('click', weatherDialogOk);
  byId('balWxModal').addEventListener('click', (e) => { if (e.target.id === 'balWxModal') closeWeatherDialog(); });
  byId('balMode').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    const combo = currentCombo();
    if (b && !b.disabled && combo) update(() => { state.modes[combo.id] = b.dataset.mode; });
  });
  const setMag = (m) => {
    const combo = currentCombo();
    const optic = combo ? opticOf(combo) : null;
    if (!optic || !Number.isFinite(m)) return;
    const { min, max } = magRange(optic);
    update(() => { state.mags[combo.id] = Math.min(max, Math.max(min, Math.round(m * 2) / 2)); });
  };
  ['balMag', 'balRetModalMag'].forEach(id => byId(id).addEventListener('input', (e) => setMag(Number(e.target.value))));
  byId('btnBalMagMinus').addEventListener('click', () => setMag(Number(byId('balMag').value) - 0.5));
  byId('btnBalMagPlus').addEventListener('click', () => setMag(Number(byId('balMag').value) + 0.5));
  ['balMagChips', 'balSfpBody'].forEach(id => byId(id).addEventListener('click', (e) => {
    const b = e.target.closest('[data-mag]');
    if (b) setMag(Number(b.dataset.mag));
  }));
  byId('balSfpBody').addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-mag]');
    if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setMag(Number(b.dataset.mag)); }
  });
  const setClicks = (n) => {
    const combo = currentCombo();
    if (combo && Number.isFinite(n)) update(() => { state.clicks[combo.id] = Math.max(0, Math.min(Number(byId('balClicks').max), Math.round(n))); });
  };
  byId('balClicks').addEventListener('input', (e) => setClicks(Number(e.target.value)));
  byId('btnBalClicksMinus').addEventListener('click', () => setClicks(Number(byId('balClicks').value) - 1));
  byId('btnBalClicksPlus').addEventListener('click', () => setClicks(Number(byId('balClicks').value) + 1));
  byId('balRetOpts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-opt]');
    if (!b) return;
    update(() => {
      if (b.dataset.opt === 'night') state.retNight = !state.retNight;
      else state.retLabels = b.dataset.opt;
    });
  });
  ['balRetView', 'balRetModalView'].forEach(id => byId(id).addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (b) setReticleView(b.dataset.view);
  }));
  byId('btnBalRetBig').addEventListener('click', openReticleModal);
  byId('balRetMini').addEventListener('click', openReticleModal);
  byId('btnBalRetClose').addEventListener('click', closeReticleModal);
  byId('balRetModal').addEventListener('click', (e) => { if (e.target.id === 'balRetModal') closeReticleModal(); });
  byId('btnBalRetZoomIn').addEventListener('click', () => stepReticleZoom(1.5));
  byId('btnBalRetZoomOut').addEventListener('click', () => stepReticleZoom(1 / 1.5));
  bindReticleGestures();
  // Zahlenfelder: beim Verlassen bzw. Enter übernehmen; ungültige Eingaben stellt die Anzeige wieder her
  const fields = {
    balDistance: () => { const n = readNumber('balDistance', 5, 2000); if (n !== null) state.distanceM = Math.round(n); },
    balWindSpeed: () => { const n = readNumber('balWindSpeed', 0, 30); if (n !== null) state.windSpeed = Math.round(n * 10) / 10; },
    balTemp: () => { const n = readNumber('balTemp', -40, 60); if (n !== null) { state.tempC = n; state.weatherAt = null; } },
    balPressure: () => { const n = readNumber('balPressure', 500, 1100); if (n !== null) { state.pressureHpa = n; state.weatherAt = null; } },
    balHumidity: () => { const n = readNumber('balHumidity', 0, 100); if (n !== null) { state.humidity = n; state.weatherAt = null; } },
    balAngle: () => { const n = readNumber('balAngle', -60, 60); if (n !== null) state.lookAngleDeg = n; }
  };
  Object.entries(fields).forEach(([id, apply]) => {
    byId(id).addEventListener('change', () => update(apply));
  });
  ['balGridFrom', 'balGridTo', 'balGridStep'].forEach(id => byId(id).addEventListener('change', setGrid));
  document.querySelectorAll('.bal-input').forEach(el => el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
  }));
  byId('balTableBody').addEventListener('click', (e) => {
    const r = e.target.closest('[data-range]');
    if (!r) return;
    setDistance(Number(r.dataset.range));
    byId('balCalc').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  byId('balTableBody').addEventListener('keydown', (e) => {
    const r = e.target.closest('[data-range]');
    if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setDistance(Number(r.dataset.range)); }
  });
}

// Startseite: Info-Zeile der Kachel „Ballistik“
export function ballisticsHomeInfo() {
  const combo = currentCombo();
  if (!combo) return 'Kombination anlegen';
  const dist = state.distanceM;
  return `${comboLabel(combo, refs())}${dist ? ` · zuletzt ${dist} m` : ''}`;
}
