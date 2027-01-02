// Ansicht „Ballistik“ (Funktion „Ballistik“): Rechner und Schusstafel für eine Kombination.
// Eingaben (Kombination, Entfernung, Wind, Wetter, Schussrichtung/Breitengrad, je Kombination Ausgabe/Vergrößerung/Raster) merkt sich nur
// dieses Gerät (Meta „ballisticsCalc“, nicht abgeglichen, nicht im Backup).
// Aufgeteilt nach Themen in ui/ballistics/ (calcState, view, reticle, dopeCardExport, dope, truing, weatherDialog, direction,
// watchCopy);
// jedes Teilmodul verbindet seine Knöpfe selbst. Hier: Bedienung des Rechners und Info der Startseite.
import { cleanHoldLimit, magRange, sanitizeGrid } from '../core/ballistics/hold.js';
import { comboLabel } from '../core/combos.js';
import { toNumberOrNull } from '../core/util.js';
import { store } from '../store.js';
import { currentCombo, distanceOf, gridOf, opticOf, state, update } from './ballistics/calcState.js';
import { bindDirectionEvents } from './ballistics/direction.js';
import { bindDopeEvents } from './ballistics/dope.js';
import { bindCompareEvents, renderCompare, startCompare } from './ballistics/compare.js';
import { bindDopeCardEvents } from './ballistics/dopeCardExport.js';
import { adoptGee } from './ballistics/gee.js';
import { bindReticleEvents } from './ballistics/reticle.js';
import { bindTruingEvents } from './ballistics/truing.js';
import { renderBallisticsView, toggleResultDetails } from './ballistics/view.js';
import { bindWatchCopyEvents } from './ballistics/watchCopy.js';
import { bindWeatherEvents } from './ballistics/weatherDialog.js';
import { comboRefs } from './comboStore.js';
import { byId } from './dom.js';
import { newRecord, openRecordEditor } from './itemPage.js';
import { previousView } from './navHistory.js';
import { registerView, switchView } from './router.js';
import { bindZeroWizardEvents, openZeroWizard } from './ballistics/zeroWizard.js';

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

// Kombination anlegen/bearbeiten: Datensatz-Seite im Bearbeiten-Modus, Zurück führt zum Rechner
function editCombo(id) {
  if (id) openRecordEditor('combo', id);
  else newRecord('combo');
}

// Unterseite: null = Rechner, 'fleck' = „Fleck vergleichen“ (eigener Verlaufseintrag, Nutzer 2026-12-31, E1 C)
const PAGES = ['fleck'];
let page = null;

function renderView() {
  const compare = page === 'fleck' && store.ballisticsEnabled && Boolean(currentCombo());
  byId('balCompare').classList.toggle('hidden', !compare);
  if (!compare) { renderBallisticsView(); return; }
  byId('balEmpty').classList.add('hidden');
  byId('balMain').classList.add('hidden');
  renderCompare();
}

function openView(name) {
  page = name;
  if (page === 'fleck') startCompare();
  renderView();
}

export function bindBallisticsEvents() {
  registerView('ballistics', { render: renderView, open: openView, page: (name) => (PAGES.includes(name) ? name : null) });
  bindCompareEvents();
  byId('btnBalCompare').addEventListener('click', () => switchView('ballistics:fleck'));
  byId('btnBalWizard').addEventListener('click', openZeroWizard);
  bindZeroWizardEvents();
  byId('btnBalCompareBack').addEventListener('click', () => switchView(previousView() || 'ballistics'));
  bindDopeEvents();
  bindDopeCardEvents();
  bindReticleEvents();
  bindTruingEvents();
  bindWeatherEvents();
  bindDirectionEvents();
  bindWatchCopyEvents();
  byId('btnBalEmptyGo').addEventListener('click', () => {
    if (store.ballisticsEnabled) editCombo(null);
    else switchView('backup:features');
  });
  byId('btnBalEditCombo').addEventListener('click', () => editCombo(state.comboId));
  byId('balCombo').addEventListener('change', (e) => update(() => { state.comboId = e.target.value; }));
  byId('balGeeStale').querySelector('[data-gee-adopt]').addEventListener('click', () => {
    const combo = currentCombo();
    if (combo) adoptGee(combo, () => update(() => {}));
  });
  byId('btnBalDistMinus').addEventListener('click', () => stepDistance(-1));
  byId('btnBalDistPlus').addEventListener('click', () => stepDistance(1));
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
  // Ergebnis: Pfeil bzw. Tippen auf einen Kasten mit Details klappt alle Details auf und zu
  byId('balOut').addEventListener('click', (e) => {
    const box = e.target.closest('[data-result]');
    if (box && box.querySelector('[data-details-toggle]')) toggleResultDetails();
  });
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
  // Kombiniert: Grenze „Absehen bis“ in Strichen (Schritt 0,5 bzw. 1 MOA), je Kombination gemerkt
  const setHoldLimit = (v) => {
    const combo = currentCombo();
    const optic = combo ? opticOf(combo) : null;
    if (combo && optic && Number.isFinite(v)) update(() => { state.holdLimits[combo.id] = cleanHoldLimit(optic, v); });
  };
  const stepOf = () => Number(byId('balHoldLimit').step) || 0.5;
  byId('balHoldLimit').addEventListener('input', (e) => setHoldLimit(Number(e.target.value)));
  byId('btnBalHoldLimitMinus').addEventListener('click', () => setHoldLimit(Number(byId('balHoldLimit').value) - stepOf()));
  byId('btnBalHoldLimitPlus').addEventListener('click', () => setHoldLimit(Number(byId('balHoldLimit').value) + stepOf()));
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
  return `${comboLabel(combo, comboRefs())}${dist ? ` · zuletzt ${dist} m` : ''}`;
}
