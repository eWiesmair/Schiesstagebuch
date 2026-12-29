// Ballistik-Ansicht: Schussrichtung (Schnellwahl, Grad, Kompass des Handys) und Breitengrad für die Erddrehung
// (Phase 4, Entscheidungen E2 A + B, E3 A, E7 A). Der Kompass läuft nur, solange sein Fenster offen ist; gespeichert
// wird nur die Richtung. „vom Standort“ rundet auf ganze Grad und sendet nichts.
import {
  AZIMUTH_CHIPS, averageHeading, azimuthText, compassHeading, isFlat, latitudeText
} from '../../core/ballistics/direction.js';
import { cleanAzimuth } from '../../core/ballistics/hold.js';
import { compassText } from '../../core/ballistics/weather.js';
import { toNumberOrNull } from '../../core/util.js';
import { showToast } from '../dialogs.js';
import { byId, setChipOn } from '../dom.js';
import { hideModal, showModal } from '../modal.js';
import { state, update } from './calcState.js';
import { currentPosition, latitudeOf } from './weatherDialog.js';

/* -------------------------------- Eingaben -------------------------------- */
export function renderDirectionInputs() {
  const chips = byId('balAzChips');
  chips.innerHTML = '';
  AZIMUTH_CHIPS.forEach(([label, deg]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.azimuth = String(deg);
    b.className = 'chip min-h-[36px] px-0 text-xs';
    b.textContent = label;
    setChipOn(b, state.azimuthDeg === deg);
    chips.appendChild(b);
  });
  byId('balAzimuth').value = state.azimuthDeg === null ? '' : String(state.azimuthDeg);
  byId('balAzText').textContent = state.azimuthDeg === null ? 'Grad · leer = ohne Richtung' : `° = ${compassText(state.azimuthDeg)}`;

  byId('balLatitude').value = state.latitudeDeg === null ? '' : String(Math.abs(state.latitudeDeg));
  const hemi = byId('balLatHemi');
  hemi.innerHTML = '';
  ['N', 'S'].forEach(h => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.hemi = h;
    b.className = 'chip min-h-[36px] w-10 text-xs';
    b.textContent = h;
    b.setAttribute('aria-label', h === 'N' ? 'Nordhalbkugel' : 'Südhalbkugel');
    setChipOn(b, state.latitudeDeg !== null && (h === 'S') === (state.latitudeDeg < 0));
    hemi.appendChild(b);
  });
}

// Breitengrad aus Feld und Halbkugel: Süd = negativ; leer = ohne Erddrehung
function setLatitude(abs, south) {
  update(() => { state.latitudeDeg = abs === null ? null : (south && abs ? -abs : abs); });
}

const LAT_ERRORS = {
  denied: 'Standort nicht freigegeben. Trage den Breitengrad von Hand ein.',
  position: 'Standort nicht ermittelbar. Trage den Breitengrad von Hand ein.',
  unsupported: 'Dieser Browser kann den Standort nicht bestimmen. Trage den Breitengrad von Hand ein.'
};

async function latitudeFromHere() {
  const pos = await currentPosition();
  const lat = pos.error ? null : latitudeOf(pos.lat);
  if (lat === null) { showToast(LAT_ERRORS[pos.error] || LAT_ERRORS.position); return; }
  update(() => { state.latitudeDeg = lat; });
  showToast(`Breitengrad ${latitudeText(lat)} übernommen`);
}

/* --------------------------------- Kompass --------------------------------- */
const COMPASS_WAIT_MS = 3000;
const COMPASS_SAMPLES = 12;
let compass = { on: false, readings: [], flat: true, eventName: null, timer: null, frame: 0 };

const screenAngle = () => {
  const o = typeof screen !== 'undefined' && screen.orientation ? screen.orientation.angle : window.orientation;
  return Number.isFinite(o) ? o : 0;
};

function onOrientation(e) {
  const heading = compassHeading(e, screenAngle());
  if (heading === null) return;
  compass.readings = [...compass.readings, heading].slice(-COMPASS_SAMPLES);
  compass.flat = isFlat(e);
  if (!compass.frame) compass.frame = requestAnimationFrame(() => { compass.frame = 0; drawCompass(); });
}

function stopCompass() {
  if (compass.eventName) window.removeEventListener(compass.eventName, onOrientation);
  clearTimeout(compass.timer);
  if (compass.frame) cancelAnimationFrame(compass.frame);
  compass = { on: false, readings: [], flat: true, eventName: null, timer: null, frame: 0 };
}

const COMPASS_FAIL = {
  none: 'Dieses Gerät liefert keine Kompass-Richtung. Gib die Richtung von Hand ein.',
  denied: 'Kompass nicht freigegeben. Erlaube „Bewegung und Ausrichtung“ im Browser oder gib die Richtung von Hand ein.'
};

function failCompass(reason) {
  stopCompass();
  byId('balCompassValue').textContent = '–';
  byId('balCompassState').textContent = COMPASS_FAIL[reason];
  byId('btnBalCompassOk').disabled = true;
  drawRose(null);
}

// Rose: Spitze = Oberkante des Handys (Schussrichtung), die Himmelsrichtungen drehen sich darunter
function drawRose(heading) {
  const svg = byId('balCompassRose');
  const c = 52;
  const letters = heading === null ? '' : [['N', 0], ['O', 90], ['S', 180], ['W', 270]].map(([l, deg]) => {
    const a = ((deg - heading) * Math.PI) / 180;
    const x = c + 40 * Math.sin(a);
    const y = c - 40 * Math.cos(a);
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="700" fill="${l === 'N' ? '#F0CA7A' : '#94a3b8'}">${l}</text>`;
  }).join('');
  svg.innerHTML = `<circle cx="${c}" cy="${c}" r="50" fill="#0D0F13" stroke="rgba(255,255,255,0.18)"/>`
    + `<path d="M${c} 26 L${c + 6} ${c} L${c} ${c - 6} L${c - 6} ${c} Z" fill="${heading === null ? '#475569' : '#D8B46E'}"/>`
    + `<circle cx="${c}" cy="${c}" r="3.5" fill="${heading === null ? '#475569' : '#D8B46E'}"/>${letters}`;
}

function drawCompass() {
  const avg = averageHeading(compass.readings);
  if (avg === null) return;
  const deg = cleanAzimuth(avg);
  // Grad groß, Himmelsrichtung in normaler Schrift (in der schmalen Schrift sähe „O“ wie „0“ aus)
  const value = byId('balCompassValue');
  value.textContent = `${deg}° `;
  const dir = document.createElement('span');
  dir.className = 'font-sans text-xl font-semibold text-slate-200';
  dir.textContent = compassText(deg);
  value.appendChild(dir);
  byId('balCompassState').textContent = compass.flat ? 'Live vom Kompass des Handys' : 'Handy flacher halten';
  byId('btnBalCompassOk').disabled = !compass.flat;
  drawRose(avg);
}

function listenCompass() {
  // Chrome (Android): Richtung gegen Nord nur im Ereignis „deviceorientationabsolute“; Safari (iPhone): webkitCompassHeading
  compass.eventName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  compass.on = true;
  window.addEventListener(compass.eventName, onOrientation);
}

// Ohne Werte nach kurzer Zeit: kein Kompass (die Wartezeit läuft erst nach der Freigabe)
function waitForCompass() {
  if (!compass.on) return;
  clearTimeout(compass.timer);
  compass.timer = setTimeout(() => { if (compass.on && !compass.readings.length) failCompass('none'); }, COMPASS_WAIT_MS);
}

function openCompass() {
  stopCompass();
  showModal('balCompassModal', { dismiss: closeCompass });
  byId('balCompassValue').textContent = '–';
  byId('balCompassState').textContent = 'Kompass wird gestartet …';
  byId('btnBalCompassOk').disabled = true;
  drawRose(null);
  const DOE = window.DeviceOrientationEvent;
  if (typeof DOE === 'undefined') { failCompass('none'); return; }
  listenCompass();
  // iPhone: Freigabe direkt nach dem Tippen erfragen; nur ein klares „abgelehnt“ bricht ab (Chrome kennt die Abfrage
  // auch, antwortet aber anders)
  if (typeof DOE.requestPermission === 'function') {
    DOE.requestPermission()
      .then(r => (r === 'denied' && !compass.readings.length ? failCompass('denied') : waitForCompass()))
      .catch(() => waitForCompass());
    return;
  }
  waitForCompass();
}

function closeCompass() {
  stopCompass();
  hideModal('balCompassModal');
}

function takeCompass() {
  const avg = averageHeading(compass.readings);
  if (avg === null) return;
  const deg = cleanAzimuth(avg);
  closeCompass();
  update(() => { state.azimuthDeg = deg; });
  showToast(`Schussrichtung ${azimuthText(deg)} übernommen`);
}

export function bindDirectionEvents() {
  byId('balAzChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-azimuth]');
    if (b) update(() => { state.azimuthDeg = Number(b.dataset.azimuth); });
  });
  byId('balAzimuth').addEventListener('change', (e) => {
    const raw = e.target.value.trim();
    if (!raw) { update(() => { state.azimuthDeg = null; }); return; }
    const n = cleanAzimuth(toNumberOrNull(raw, 0, 360));
    update(() => { if (n !== null) state.azimuthDeg = n; });
  });
  byId('balLatitude').addEventListener('change', (e) => {
    const raw = e.target.value.trim();
    const south = state.latitudeDeg !== null && state.latitudeDeg < 0;
    if (!raw) { setLatitude(null, false); return; }
    const n = toNumberOrNull(raw, -90, 90);
    if (n === null) { update(() => {}); return; }
    setLatitude(Math.abs(Math.round(n)), n < 0 || south);
  });
  byId('balLatHemi').addEventListener('click', (e) => {
    const b = e.target.closest('[data-hemi]');
    if (!b) return;
    const abs = state.latitudeDeg === null ? null : Math.abs(state.latitudeDeg);
    if (abs === null) { byId('balLatitude').focus(); return; }
    setLatitude(abs, b.dataset.hemi === 'S');
  });
  byId('btnBalLatHere').addEventListener('click', latitudeFromHere);
  byId('btnBalCompass').addEventListener('click', openCompass);
  byId('btnBalCompassClose').addEventListener('click', closeCompass);
  byId('btnBalCompassCancel').addEventListener('click', closeCompass);
  byId('btnBalCompassOk').addEventListener('click', takeCompass);
}
