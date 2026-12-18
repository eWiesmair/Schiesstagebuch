// Ansicht „Ballistik“ (Funktion „Ballistik“): Rechner und Schusstafel für eine Kombination.
// Eingaben (Kombination, Entfernung, Wind, Wetter, je Kombination Ausgabe/Vergrößerung/Raster) merkt sich nur
// dieses Gerät (Meta „ballisticsCalc“, nicht abgeglichen, nicht im Backup).
import { STANDARD_WEATHER } from '../core/ballistics/atmosphere.js';
import { buildDopeCard, DOPE_PNG, dopeCardFilename, dopeCardHtml, layoutDopeCard, renderDopeCardTo } from '../core/ballistics/dopeCard.js';
import {
  availableModes, defaultGrid, defaultMode, fieldOfView, gridRanges, holdOutput, magRange, OUTPUT_MODE_LABELS, opticReticle,
  sanitizeCalcState, sanitizeGrid, viewMags, windText
} from '../core/ballistics/hold.js';
import { autoHalf, drawableReticle, markCaption, markOutside, reticleMark, reticleSvg } from '../core/ballistics/reticleDraw.js';
import { buildSetup, computeShots, resultNotes } from '../core/ballistics/shots.js';
import { fitTruing, predictUpMrad, sameTruing, setupWith, truingKind, truingRecord, usablePoints } from '../core/ballistics/truing.js';
import { compassText, fetchWeather, WEATHER_ERRORS, weatherClock } from '../core/ballistics/weather.js';
import { addDopePoint, comboLabel, dopeNeededMrad, removeDopePoint, sanitizeDope, sanitizeTruing } from '../core/combos.js';
import { dbGetMeta, dbSetMeta } from '../core/db.js';
import { findCatalogOptic, toNumberOrNull } from '../core/optics.js';
import { MOA_PER_MRAD } from '../core/shotPlot.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { dataUrlToBlob, triggerBlobDownload } from './export.js';

// Zahl mit Komma; gerundete Null ohne Minus („0,0“ statt „−0,0“)
const de = (n, digits = 1) => {
  const s = n.toFixed(digits);
  return (Number(s) === 0 ? s.replace('-', '') : s).replace('.', ',').replace(/^-/, '−');
};
const refs = () => ({ weapons: store.customWeapons, optics: store.customOptics, ammo: store.customAmmo });
const unitShort = (unit) => (unit === 'moa' ? 'MOA' : 'mrad');

let state = sanitizeCalcState(null);
let loaded = false;
let saveTimer = null;
// Absehen-Grafik: was zuletzt gezeichnet wurde (für das Vollbild) und Zoom/Ausschnitt im Vollbild
let retView = null;
const retZoom = { z: 1, cx: 0, cy: 0 };
const MAX_RET_ZOOM = 8;
// FFP-Ansicht je Kombination: 'auto' (Ausschnitt um das X) oder eine Vergrößerung (Sehfeld wie im Glas);
// nur für diese Sitzung, nicht gespeichert
const retViews = {};

// Gemerkte Eingaben beim Start laden (gerätebezogen)
export async function loadBallisticsCalc() {
  state = sanitizeCalcState(await dbGetMeta('ballisticsCalc', null));
  loaded = true;
}

function saveSoon() {
  if (!loaded) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { dbSetMeta('ballisticsCalc', state).catch(() => {}); }, 400);
}

function combos() {
  const r = refs();
  return [...store.customCombos]
    .map(c => ({ c, label: comboLabel(c, r) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'de'));
}

function currentCombo() {
  const list = store.customCombos;
  return list.find(c => c.id === state.comboId) || combos()[0]?.c || null;
}

const opticOf = (combo) => store.customOptics.find(o => o.id === combo.opticId) || null;
const gridOf = (combo) => (state.grids[combo.id] ? sanitizeGrid(state.grids[combo.id], combo.zeroDistanceM) : defaultGrid(combo.zeroDistanceM));
const distanceOf = (combo) => state.distanceM ?? (combo.zeroDistanceM !== null && combo.zeroDistanceM <= 75 ? 100 : 300);

function modeOf(combo, optic) {
  const wanted = state.modes[combo.id] || defaultMode(optic);
  return availableModes(optic).includes(wanted) ? wanted : 'turret';
}

function magOf(combo, optic) {
  const range = magRange(optic);
  const m = state.mags[combo.id];
  return m !== undefined ? Math.min(range.max, Math.max(range.min, m)) : range.start;
}

// Wetter: eigene Eingabe bzw. per Knopf geholt, sonst Fleck-Wetter der Kombination, sonst Standard (Feuchte 0 %)
function weatherOf(combo) {
  const zeroT = combo.zeroTempC ?? STANDARD_WEATHER.tempC;
  const zeroP = combo.zeroPressureHpa ?? STANDARD_WEATHER.pressureHpa;
  return {
    tempC: state.tempC ?? zeroT,
    pressureHpa: state.pressureHpa ?? zeroP,
    humidity: state.humidity ?? STANDARD_WEATHER.humidity,
    fromZero: state.tempC === null && state.pressureHpa === null && state.humidity === null
  };
}

const weatherLine = (w) => `${de(w.tempC, 0)} °C · ${de(w.pressureHpa, 0)} hPa${state.humidity !== null ? ` · ${de(w.humidity, 0)} %` : ''}`;

/* ------------------------------- Darstellung ------------------------------- */
export function renderBallisticsView() {
  const empty = byId('balEmpty');
  const main = byId('balMain');
  const combo = store.ballisticsEnabled ? currentCombo() : null;
  if (!combo) {
    empty.classList.remove('hidden');
    main.classList.add('hidden');
    byId('balEmptyText').textContent = store.ballisticsEnabled
      ? 'Noch keine Kombination. Lege in den Stammdaten Waffe, Optik und Munition an und verbinde sie zu einer Kombination.'
      : 'Die Funktion „Ballistik“ ist aus. Du kannst sie unter Einstellungen → Funktionen einschalten.';
    byId('btnBalEmptyGo').textContent = store.ballisticsEnabled ? 'Kombination anlegen' : 'Zu den Funktionen';
    hideReticle();
    return;
  }
  empty.classList.add('hidden');
  main.classList.remove('hidden');
  state.comboId = combo.id;
  renderInputs(combo);
  renderResult(combo);
  renderDope(combo);
  renderTrueBox(combo);
}

function renderInputs(combo) {
  const sel = byId('balCombo');
  sel.innerHTML = '';
  combos().forEach(({ c, label }) => sel.append(new Option(label, c.id)));
  sel.value = combo.id;

  const grid = gridOf(combo);
  const dist = distanceOf(combo);
  byId('balDistance').value = String(dist);
  const chips = byId('balDistChips');
  chips.innerHTML = '';
  gridRanges(grid).forEach(r => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.range = String(r);
    b.className = `shrink-0 min-h-[36px] px-3 rounded-full border text-xs font-semibold transition active:scale-95 ${r === dist
      ? 'bg-gold-500/15 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/15 text-slate-300 hover:border-gold-400'}`;
    b.textContent = String(r);
    b.setAttribute('aria-pressed', String(r === dist));
    chips.appendChild(b);
  });

  byId('balWindSpeed').value = de(state.windSpeed);
  byId('balWindText').textContent = windText(state.windSpeed, state.windClock);
  renderClock();

  const w = weatherOf(combo);
  byId('balTemp').value = de(w.tempC, 0);
  byId('balPressure').value = de(w.pressureHpa, 0);
  byId('balHumidity').value = de(w.humidity, 0);
  byId('balAngle').value = de(state.lookAngleDeg, 0);
  byId('balWeatherSummary').textContent = `Wetter ${weatherLine(w)}${w.fromZero ? ' (Fleck)' : state.weatherAt ? ` (online ${weatherClock(state.weatherAt)})` : ''}`
    + (state.lookAngleDeg ? ` · Winkel ${de(state.lookAngleDeg, 0)}°` : '');
  byId('balWeatherSource').textContent = state.weatherAt
    ? `Wetter von ${weatherClock(state.weatherAt)} Uhr (Open-Meteo, ~1 km) – änderbar.`
    : w.fromZero ? 'Fleck-Wetter der Kombination. „Wetter holen“ fragt den Wetterdienst für deinen Standort.' : 'Eigene Eingabe.';
  byId('btnBalZeroWeather').classList.toggle('hidden', w.fromZero);

  const optic = opticOf(combo);
  const modeWrap = byId('balMode');
  modeWrap.innerHTML = '';
  const modes = optic ? availableModes(optic) : ['turret'];
  const mode = optic ? modeOf(combo, optic) : 'turret';
  Object.entries(OUTPUT_MODE_LABELS).forEach(([key, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mode = key;
    b.disabled = !modes.includes(key);
    b.setAttribute('aria-pressed', String(key === mode));
    b.className = `min-h-[44px] rounded-xl border text-sm font-semibold transition active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed ${key === mode
      ? 'bg-gold-500/15 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/15 text-white hover:border-gold-400'}`;
    b.textContent = label;
    if (b.disabled) b.title = 'Absehen ohne Haltemarken';
    modeWrap.appendChild(b);
  });

  const ret = optic ? opticReticle(optic) : null;
  const showMag = Boolean(ret && ret.focalPlane === 'sfp' && mode !== 'turret' && ret.calibrationMag !== null);
  byId('balMagBox').classList.toggle('hidden', !showMag);
  if (showMag) {
    const range = magRange(optic);
    const mag = magOf(combo, optic);
    const input = byId('balMag');
    input.min = String(range.min);
    input.max = String(range.max);
    input.value = String(mag);
    byId('balMagText').textContent = `${de(mag, mag % 1 ? 1 : 0)}×${mag === ret.calibrationMag ? ' – Absehen stimmt' : ''}`;
  }

  byId('balGridFrom').value = String(grid.from);
  byId('balGridTo').value = String(grid.to);
  byId('balGridStep').value = String(grid.step);
}

const CLOCK_C = 66;
function renderClock() {
  const svg = byId('balClock');
  const pos = (h, r) => {
    const a = ((h % 12) * Math.PI) / 6;
    return [CLOCK_C + r * Math.sin(a), CLOCK_C - r * Math.cos(a)];
  };
  const [ax, ay] = pos(state.windClock, 34);
  const on = state.windSpeed > 0;
  const hours = Array.from({ length: 12 }, (_, i) => i + 1).map(h => {
    const [x, y] = pos(h, 51);
    const active = h === state.windClock;
    return `<g class="bal-clock-hour cursor-pointer" data-clock="${h}" role="button" tabindex="0" aria-pressed="${active}" aria-label="Wind von ${h} Uhr">`
      + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="${active ? '#D8B46E' : 'transparent'}"/>`
      + `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" fill="${active ? '#0D0F13' : '#94a3b8'}">${h}</text></g>`;
  }).join('');
  svg.innerHTML = `<circle cx="${CLOCK_C}" cy="${CLOCK_C}" r="64" fill="#0D0F13" stroke="rgba(255,255,255,0.15)"/>`
    + (on
      ? `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${CLOCK_C}" y2="${CLOCK_C}" stroke="#F0CA7A" stroke-width="3" stroke-linecap="round"/><circle cx="${CLOCK_C}" cy="${CLOCK_C}" r="4" fill="#F0CA7A"/>`
      : `<text x="${CLOCK_C}" y="${CLOCK_C}" text-anchor="middle" dominant-baseline="central" font-size="10" fill="#64748b">still</text>`)
    + hours;
}

function compute(combo, ranges) {
  const { ok, missing, hints, setup, baseSetup, truing } = buildSetup(combo, refs());
  if (!ok) return { ok: false, missing, hints };
  const w = weatherOf(combo);
  const result = computeShots(setup, {
    ranges,
    weather: { tempC: w.tempC, pressureHpa: w.pressureHpa, humidity: w.humidity },
    wind: { speed: state.windSpeed, clock: state.windClock },
    lookAngleDeg: state.lookAngleDeg
  });
  return { ok: result.ok, error: result.error, hints, setup, baseSetup, truing, result };
}

function renderResult(combo) {
  const optic = opticOf(combo);
  const dist = distanceOf(combo);
  const grid = gridOf(combo);
  const ranges = gridRanges(grid);
  const calc = compute(combo, [dist, ...ranges]);
  const out = byId('balOut');
  const facts = byId('balFacts');
  const warn = byId('balWarn');
  const notes = byId('balNotes');
  [out, facts, warn, notes].forEach(el => { el.innerHTML = ''; });
  byId('balMissing').classList.toggle('hidden', calc.ok || !calc.missing);
  if (!calc.ok) {
    if (calc.missing) byId('balMissingText').textContent = `Für die Rechnung fehlt: ${calc.missing.join(', ')}.`;
    else addLine(warn, calc.error || 'Keine Rechnung möglich.', 'text-amber-300 text-sm');
    hideReticle();
    renderTable(combo, null, ranges, dist);
    return;
  }
  const { result, setup } = calc;
  const [row, ...tableRows] = result.rows;
  if (!row) {
    addLine(warn, `Das Geschoss erreicht ${dist} m nicht.`, 'text-amber-300 text-sm');
    hideReticle();
  } else {
    const mode = modeOf(combo, optic);
    const o = holdOutput(row, optic, { mode, mag: magOf(combo, optic) });
    out.append(outBox('Höhe', o.elevation, false, o.mode), outBox('Seite', o.windage, true, o.mode));
    renderReticle(combo, optic, o);
    [
      ['V0', `${de(result.v0, 0)} m/s`],
      ['v', `${de(row.velocity, 0)} m/s`],
      row.energyJ !== null ? ['E', `${de(row.energyJ, 0)} J`] : null,
      ['Flugzeit', `${de(row.time, 2)} s`]
    ].filter(Boolean).forEach(([k, v]) => {
      const span = document.createElement('span');
      span.innerHTML = `${k} <b class="text-white font-semibold"></b>`;
      span.querySelector('b').textContent = v;
      facts.appendChild(span);
    });
    o.warnings.forEach(t => addLine(warn, t, 'text-amber-300 text-sm'));
    if (row.mach < 1.2 && row.mach > 0.9 && result.startMach > 1) addLine(warn, 'Geschoss nahe der Schallgrenze – die Streuung kann zunehmen.', 'text-amber-300 text-sm');
  }
  if (calc.truing) addLine(notes, `Abgeglichen am ${dayText(calc.truing.at)} aus ${pointsText(calc.truing.points)}: ${truingValueText(calc.truing, calc.baseSetup)}.`, 'text-[11px] text-gold-300');
  [...resultNotes(result, setup), ...calc.hints].forEach(t => addLine(notes, t, 'text-[11px] text-slate-400'));
  renderTable(combo, tableRows, ranges, dist, optic);
}

/* ------------------------------ Absehen-Grafik ------------------------------ */
function hideReticle() {
  byId('balRetBox').classList.add('hidden');
  byId('balRetMini').innerHTML = '';
  retView = null;
  if (isReticleModalOpen()) closeReticleModal();
}

// FFP mit bekanntem Sehfeld: Ansicht nach Vergrößerung wählbar (Werte bleiben gleich, nur der Ausschnitt ändert sich)
function ffpViews(optic) {
  const cat = findCatalogOptic(optic.catalogId);
  if (fieldOfView(optic, 1, cat) === null) return null;
  return { mags: viewMags(optic), fov: (mag) => fieldOfView(optic, mag, cat) };
}

// halbe Kantenlänge des Ausschnitts ohne Zoom: Auto = um X und Mitte, sonst halbes Sehfeld bei der Vergrößerung
function viewHalf() {
  if (!retView) return 4;
  return retView.view === 'auto' ? autoHalf(retView.mark, retView.drawable.unit) : retView.ffp.fov(retView.view) / 2;
}

// Knöpfe „Auto · 1× · …“ (Rechner und Vollbild)
function renderViewChips(wrapId) {
  const wrap = byId(wrapId);
  wrap.classList.toggle('hidden', !retView || !retView.ffp);
  wrap.innerHTML = '';
  if (!retView || !retView.ffp) return;
  const row = document.createElement('div');
  row.className = 'flex flex-wrap justify-center gap-1.5';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Ansicht nach Vergrößerung');
  ['auto', ...retView.ffp.mags].forEach((v) => {
    const b = document.createElement('button');
    const on = v === retView.view;
    b.type = 'button';
    b.dataset.view = String(v);
    b.setAttribute('aria-pressed', String(on));
    b.className = `min-h-[36px] min-w-[44px] px-2.5 rounded-lg border text-xs font-semibold transition active:scale-95 ${on
      ? 'bg-gold-500/15 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/15 text-white hover:border-gold-400'}`;
    b.textContent = v === 'auto' ? 'Auto' : `${de(v, v % 1 ? 1 : 0)}×`;
    row.appendChild(b);
  });
  const note = document.createElement('p');
  note.className = 'text-[11px] text-slate-400 text-center leading-snug pt-1';
  note.textContent = retView.view === 'auto'
    ? 'FFP: Haltewerte gelten bei jeder Vergrößerung. Die Ansicht zeigt nur einen anderen Ausschnitt.'
    : `FFP: Haltewerte gelten bei jeder Vergrößerung. Sehfeld bei ${de(retView.view, retView.view % 1 ? 1 : 0)}× ≈ ${de(retView.ffp.fov(retView.view), 0)} ${unitShort(retView.drawable.unit)} (geschätzt).`;
  wrap.append(row, note);
}

function setReticleView(v) {
  if (!retView || !retView.ffp) return;
  const view = v === 'auto' ? 'auto' : Number(v);
  if (view !== 'auto' && !retView.ffp.mags.includes(view)) return;
  retViews[retView.comboId] = view;
  retZoom.z = 1;
  retZoom.cx = 0;
  retZoom.cy = 0;
  renderBallisticsView();
}

// Absehen mit X (nur in den Modi Absehen/Kombiniert und nur für Absehen mit Haltemarken bzw. eigene Absehen)
function renderReticle(combo, optic, o) {
  const drawable = o.mode !== 'turret' ? drawableReticle(optic) : null;
  if (!drawable) { hideReticle(); return; }
  const mark = reticleMark(o);
  const ret = opticReticle(optic);
  const mag = magOf(combo, optic);
  const sfp = ret.focalPlane === 'sfp' && ret.calibrationMag !== null;
  const grid = drawable.kind === 'grid';
  const ffp = ffpViews(optic);
  const wanted = retViews[combo.id];
  const view = ffp && wanted !== undefined && (wanted === 'auto' || ffp.mags.includes(wanted)) ? wanted : 'auto';
  retView = {
    comboId: combo.id,
    drawable,
    mark,
    label: grid ? 'Hilfsraster – nicht dein Absehen' : '',
    caption: markCaption(mark, drawable.unit, { combined: o.mode === 'combined', outside: markOutside(drawable, mark) }),
    title: `${grid ? `Hilfsraster (${unitShort(drawable.unit)})` : `Absehen ${drawable.name}`}${sfp ? ` · ${de(mag, mag % 1 ? 1 : 0)}×` : ''}${view !== 'auto' ? ` · Ansicht ${de(view, view % 1 ? 1 : 0)}×` : ''}`,
    sfp,
    ffp,
    view
  };
  byId('balRetBox').classList.remove('hidden');
  byId('balRetName').textContent = retView.title;
  byId('balRetMini').innerHTML = reticleSvg(drawable, { mark, half: viewHalf(), id: 'balRetMiniSvg', label: retView.label, smallMark: view !== 'auto' });
  byId('balRetCap').textContent = retView.caption;
  renderViewChips('balRetView');
  if (isReticleModalOpen()) renderReticleModal();
}

const isReticleModalOpen = () => !byId('balRetModal').classList.contains('hidden');

function renderReticleModal() {
  if (!retView) return;
  const base = viewHalf();
  const half = base / retZoom.z;
  byId('balRetModalTitle').textContent = retView.title;
  byId('balRetStage').innerHTML = reticleSvg(retView.drawable, {
    mark: retView.mark, half, cx: retZoom.cx, cy: retZoom.cy, id: 'balRetBigSvg', label: retZoom.z === 1 ? retView.label : '',
    smallMark: retView.view !== 'auto' && retZoom.z < 3
  });
  renderViewChips('balRetModalView');
  byId('balRetModalCap').textContent = retView.caption;
  byId('btnBalRetZoomIn').disabled = retZoom.z >= MAX_RET_ZOOM;
  byId('btnBalRetZoomOut').disabled = retZoom.z <= 1;
  const combo = currentCombo();
  const optic = combo ? opticOf(combo) : null;
  byId('balRetModalMagBox').classList.toggle('hidden', !retView.sfp || !optic);
  if (retView.sfp && optic) {
    const range = magRange(optic);
    const mag = magOf(combo, optic);
    const input = byId('balRetModalMag');
    input.min = String(range.min);
    input.max = String(range.max);
    input.value = String(mag);
    byId('balRetModalMagText').textContent = byId('balMagText').textContent;
  }
}

// Zoom um einen Punkt (Absehen-Einheiten); bei z = 1 wieder mittig
function zoomReticle(factor, at = null) {
  if (!retView) return;
  const z = Math.min(MAX_RET_ZOOM, Math.max(1, retZoom.z * factor));
  if (at) {
    const k = retZoom.z / z;
    retZoom.cx = at.x - (at.x - retZoom.cx) * k;
    retZoom.cy = at.y - (at.y - retZoom.cy) * k;
  }
  retZoom.z = z;
  clampPan();
  renderReticleModal();
}

// Knöpfe: Ausschnitt auf die Mitte zwischen Absehen-Mitte und X legen (beides im Bild);
// passt beides nicht mehr hinein, auf das X
function stepReticleZoom(factor) {
  if (!retView) return;
  retZoom.z = Math.min(MAX_RET_ZOOM, Math.max(1, retZoom.z * factor));
  const half = viewHalf() / retZoom.z;
  const { x, y } = retView.mark;
  const both = Math.max(Math.abs(x), Math.abs(y)) / 2 + half * 0.25 <= half;
  retZoom.cx = both ? x / 2 : x;
  retZoom.cy = both ? y / 2 : y;
  clampPan();
  renderReticleModal();
}

function resetReticleZoom() {
  retZoom.z = 1;
  clampPan();
  renderReticleModal();
}

function clampPan() {
  if (retZoom.z <= 1) { retZoom.cx = 0; retZoom.cy = 0; return; }
  const base = viewHalf();
  const lim = base * 1.6;
  retZoom.cx = Math.min(lim, Math.max(-lim, retZoom.cx));
  retZoom.cy = Math.min(lim, Math.max(-lim, retZoom.cy));
}

export function openReticleModal() {
  if (!retView) return;
  retZoom.z = 1;
  retZoom.cx = 0;
  retZoom.cy = 0;
  byId('balRetModal').classList.remove('hidden');
  renderReticleModal();
  byId('btnBalRetClose').focus();
}

export function closeReticleModal() {
  const wasOpen = isReticleModalOpen();
  byId('balRetModal').classList.add('hidden');
  byId('balRetStage').innerHTML = '';
  if (wasOpen && !byId('balRetBox').classList.contains('hidden')) byId('btnBalRetBig').focus();
}

// Bildschirm-Punkt → Absehen-Einheiten im aktuellen Ausschnitt
function stagePoint(clientX, clientY) {
  const rect = byId('balRetStage').getBoundingClientRect();
  const base = viewHalf();
  const half = base / retZoom.z;
  return {
    x: retZoom.cx - half + ((clientX - rect.left) / rect.width) * 2 * half,
    y: retZoom.cy - half + ((clientY - rect.top) / rect.height) * 2 * half
  };
}

// Zwei Finger: zoomen; ein Finger/Maus: verschieben; Doppeltipp: ganz zeigen; Mausrad: zoomen
function bindReticleGestures() {
  const stage = byId('balRetStage');
  const pointers = new Map();
  let pinch = null;
  let drag = null;
  let lastTap = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (!retView) return;
    stage.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), z: retZoom.z };
      drag = null;
    } else if (pointers.size === 1) {
      drag = { x: e.clientX, y: e.clientY, cx: retZoom.cx, cy: retZoom.cy };
      const now = Date.now();
      if (now - lastTap < 320) { resetReticleZoom(); lastTap = 0; drag = null; return; }
      lastTap = now;
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!retView || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.dist > 0) zoomReticle((pinch.z * d) / pinch.dist / retZoom.z, stagePoint((a.x + b.x) / 2, (a.y + b.y) / 2));
    } else if (drag && retZoom.z > 1) {
      const rect = stage.getBoundingClientRect();
      const half = viewHalf() / retZoom.z;
      retZoom.cx = drag.cx - ((e.clientX - drag.x) / rect.width) * 2 * half;
      retZoom.cy = drag.cy - ((e.clientY - drag.y) / rect.height) * 2 * half;
      clampPan();
      renderReticleModal();
    }
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) drag = null;
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('wheel', (e) => {
    if (!retView) return;
    e.preventDefault();
    zoomReticle(e.deltaY < 0 ? 1.25 : 0.8, stagePoint(e.clientX, e.clientY));
  }, { passive: false });
}

function addLine(wrap, text, cls) {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = text;
  wrap.appendChild(p);
}

// Ausgabe-Kasten: Turm (Klicks) oder Absehen (Haltepunkt)
function outBox(title, part, side, mode) {
  const box = document.createElement('div');
  box.className = 'rounded-xl bg-tactical-950 border border-white/10 px-3 py-2.5 min-w-0';
  const where = part.kind === 'turret' ? 'Turm' : 'Absehen';
  const zero = Math.abs(part.value) < 0.05;
  const dir = side ? (part.value >= 0 ? 'rechts' : 'links') : (part.value >= 0 ? 'hoch' : 'tief');
  let big;
  let sub;
  if (part.kind === 'turret' && part.stop) {
    big = `▲ ${part.stop.clicks !== null ? part.stop.clicks : de(part.stop.value)}`;
    sub = `${part.stop.clicks !== null ? 'Klicks hoch' : unitShort(part.unit)} bis zum Anschlag (Zero-Stop) · Rest ${de(part.stop.rest)} ${unitShort(part.unit)} ≈ ${de(part.stop.restCm, 0)} cm höher halten`;
  } else if (part.kind === 'turret' && part.clicks !== null) {
    big = zero || part.clicks === 0 ? '0' : `${side ? (part.clicks > 0 ? 'R' : 'L') : (part.clicks > 0 ? '▲' : '▼')} ${Math.abs(part.clicks)}`;
    sub = part.clicks === 0 ? 'Klicks · bleibt auf Null' : `Klicks ${dir} · ${de(Math.abs(part.value))} ${unitShort(part.unit)} · ${de(part.cm, 0)} cm`;
  } else if (part.kind === 'turret') {
    big = zero ? '0' : de(Math.abs(part.value));
    sub = zero ? `${unitShort(part.unit)} · bleibt auf Null` : `${unitShort(part.unit)} ${dir} · ${de(part.cm, 0)} cm`;
  } else {
    big = zero ? '0' : de(Math.abs(part.value));
    const holdDir = side ? (part.value >= 0 ? 'rechts' : 'links') : (part.value >= 0 ? 'höher' : 'tiefer');
    sub = zero ? 'Mitte halten' : `${unitShort(part.unit)} ${holdDir} halten · ${de(part.cm, 0)} cm`;
  }
  box.innerHTML = '<div class="text-[11px] font-bold uppercase tracking-wider text-slate-400"></div>'
    + '<div class="text-3xl font-condensed font-bold text-gold-300 leading-tight"></div>'
    + '<div class="text-xs text-slate-300 leading-snug"></div>';
  const [t, b, s] = box.children;
  t.textContent = `${title} · ${where}`;
  b.textContent = big;
  s.textContent = sub;
  if (part.bdc) {
    const r = part.bdc.rest;
    addLine(box, Math.abs(r) < 0.05
      ? `${part.bdc.name} genau`
      : `${part.bdc.name}, Ziel ${de(Math.abs(r))} ${r > 0 ? 'unter' : 'über'} den Punkt`, 'text-xs text-gold-200 pt-0.5');
  }
  box.dataset.mode = mode;
  return box;
}

function renderTable(combo, rows, ranges, dist, optic = null) {
  const head = byId('balTableHeadRow');
  const body = byId('balTableBody');
  const unit = unitShort(optic ? optic.unit : 'mrad');
  head.innerHTML = '';
  body.innerHTML = '';
  const w = weatherOf(combo);
  byId('balTableHead').textContent = `${comboLabel(combo, refs())} · ${windText(state.windSpeed, state.windClock)} · ${weatherLine(w)}`
    + (state.lookAngleDeg ? ` · Winkel ${de(state.lookAngleDeg, 0)}°` : '');
  const tr = document.createElement('tr');
  tr.className = 'text-slate-400';
  ['m', `Höhe ${unit}`, 'Klicks', `Seite ${unit}`, 'Klicks', 'm/s', 'J'].forEach((t, i) => {
    const th = document.createElement('th');
    th.className = `px-1 py-1.5 font-semibold whitespace-nowrap ${i ? 'text-right' : 'text-left'}`;
    th.textContent = t;
    tr.appendChild(th);
  });
  head.appendChild(tr);
  let stopped = false;
  byId('balTableStopNote').classList.add('hidden');
  if (!rows) return;
  ranges.forEach((range, i) => {
    const r = rows[i];
    const row = document.createElement('tr');
    row.dataset.range = String(range);
    row.tabIndex = 0;
    row.className = `cursor-pointer border-t border-white/[0.06] hover:bg-white/[0.03] ${range === dist ? 'bg-gold-500/10 text-gold-300 font-bold' : 'text-slate-200'}`;
    if (range === dist) row.setAttribute('aria-current', 'true');
    let cells;
    if (!r) cells = [String(range), '–', '–', '–', '–', '–', '–'];
    else {
      const o = holdOutput(r, optic, { mode: 'turret' });
      const up = o.elevation;
      const side = o.windage;
      const clk = (c, isSide) => (c === null ? '–' : c === 0 ? '0' : `${isSide ? (c > 0 ? 'R' : 'L') : (c > 0 ? '▲' : '▼')}${Math.abs(c)}`);
      if (up.stop) stopped = true;
      cells = [String(range), de(up.value), up.stop ? `${clk(up.stop.clicks, false)}+` : clk(up.clicks, false), de(side.value), clk(side.clicks, true), de(r.velocity, 0), r.energyJ === null ? '–' : de(r.energyJ, 0)];
    }
    cells.forEach((t, j) => {
      const td = document.createElement('td');
      td.className = `px-1 py-1.5 whitespace-nowrap ${j ? 'text-right' : 'text-left'}`;
      td.textContent = t;
      row.appendChild(td);
    });
    body.appendChild(row);
  });
  byId('balTableStopNote').classList.toggle('hidden', !stopped);
}

/* ------------------------ Schusstafel als Bild / Druck ------------------------ */
// Tafel wie am Schirm (Raster, Wetter, Wind, Winkel), dazu „je 1 m/s“: ohne Wind und mit 1 m/s von 3 Uhr gerechnet
function currentDopeCard() {
  const combo = currentCombo();
  if (!combo) return null;
  const { ok, setup, baseSetup, truing } = buildSetup(combo, refs());
  if (!ok) return null;
  const ranges = gridRanges(gridOf(combo));
  const w = weatherOf(combo);
  const run = (wind) => computeShots(setup, {
    ranges,
    weather: { tempC: w.tempC, pressureHpa: w.pressureHpa, humidity: w.humidity },
    wind,
    lookAngleDeg: state.lookAngleDeg
  });
  const main = run({ speed: state.windSpeed, clock: state.windClock });
  if (!main.ok || !main.rows.some(Boolean)) return null;
  const calm = state.windSpeed > 0 ? run({ speed: 0, clock: 12 }) : main;
  const perMs = run({ speed: 1, clock: 3 });
  const date = new Date();
  const title = comboLabel(combo, refs());
  const card = buildDopeCard({
    title,
    zeroM: combo.zeroDistanceM,
    trued: truing ? `abgeglichen ${dayText(truing.at)} (${truingValueText(truing, baseSetup)})` : null,
    weather: {
      tempC: w.tempC,
      pressureHpa: w.pressureHpa,
      humidity: state.humidity !== null ? w.humidity : null,
      source: w.fromZero ? 'zero' : state.weatherAt ? 'online' : 'own',
      at: state.weatherAt ? weatherClock(state.weatherAt) : null
    },
    wind: { speed: state.windSpeed, clock: state.windClock },
    lookAngleDeg: state.lookAngleDeg,
    date,
    optic: opticOf(combo),
    ranges,
    rows: main.rows,
    calm: calm.ok ? calm.rows : null,
    perMs: perMs.ok ? perMs.rows : null
  });
  return { card, filename: dopeCardFilename(title, date) };
}

const NO_CARD = 'Keine Schusstafel – erst die fehlenden Daten der Kombination ergänzen.';

// Bild synchron erzeugen: iPhone/Safari öffnet das Teilen-Menü nur direkt nach dem Antippen
function dopeCardBlob(card) {
  const c = document.createElement('canvas');
  c.width = DOPE_PNG.width;
  const layout = layoutDopeCard(c.getContext('2d'), card);
  c.height = layout.height; // setzt den Kontext zurück -> danach zeichnen
  renderDopeCardTo(c.getContext('2d'), card, layout);
  try {
    const url = c.toDataURL('image/png');
    return url.startsWith('data:image/png') ? dataUrlToBlob(url) : null;
  } catch {
    return null;
  }
}

function saveDopeCard(blob, filename) {
  triggerBlobDownload(blob, filename);
  showToast(`Im Download-Ordner gespeichert: ${filename}`);
}

export function shareDopeCard() {
  const made = currentDopeCard();
  if (!made) return showToast(NO_CARD);
  const blob = dopeCardBlob(made.card);
  if (!blob) return showToast('Das Bild konnte nicht erstellt werden.');
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const file = typeof File === 'function' ? new File([blob], made.filename, { type: 'image/png' }) : null;
  if (isTouch && file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Schusstafel' }).catch(err => {
      if (err && err.name === 'AbortError') return;
      saveDopeCard(blob, made.filename);
    });
    return undefined;
  }
  saveDopeCard(blob, made.filename);
  return undefined;
}

// Druckdialog: nur die Tafel (Kartengröße oben auf der Seite); der Titel wird zum Vorschlag für den PDF-Namen
export function printDopeCard() {
  const made = currentDopeCard();
  if (!made) return showToast(NO_CARD);
  const sheet = byId('balPrintSheet');
  sheet.innerHTML = dopeCardHtml(made.card);
  const oldTitle = document.title;
  const restore = () => {
    document.body.classList.remove('print-dope');
    document.title = oldTitle;
    sheet.innerHTML = '';
    window.removeEventListener('afterprint', restore);
  };
  document.body.classList.add('print-dope');
  document.title = made.filename.replace(/\.png$/, '');
  window.addEventListener('afterprint', restore);
  try {
    window.print();
  } catch (err) {
    console.warn('Drucken nicht möglich:', err);
    restore();
    showToast('Drucken wird hier nicht unterstützt.');
  }
  return undefined;
}

/* ------------------------ Messpunkte („Treffer bestätigen“) ------------------------ */
// Ein Messpunkt hält fest, welche Höhe auf einer Entfernung wirklich nötig war (gedreht + Lage der Gruppe),
// mit Wetter und Winkel des Rechners. Gespeichert an der Kombination (abgeglichen, im Backup).
const dp = { unit: 'clicks', dir: -1 };
const isDopeDialogOpen = () => !byId('balDopeModal').classList.contains('hidden');
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dayText = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
// 1 Einheit der Optik in mrad
const unitMrad = (unit) => (unit === 'moa' ? 1 / MOA_PER_MRAD : 1);
const clickOf = (optic) => (optic && typeof optic.clickValue === 'number' && optic.clickValue > 0 ? optic.clickValue : null);

async function saveCombos() {
  try {
    await dbSetMeta('customCombos', store.customCombos);
  } catch (err) {
    console.error('Kombination speichern fehlgeschlagen:', err);
    showToast('Konnte nicht dauerhaft gespeichert werden.');
  }
}

function renderDope(combo) {
  const list = byId('balDopeList');
  const points = [...(combo.dope || [])].reverse();
  byId('balDopeCount').textContent = points.length ? `${points.length} gespeichert` : '';
  list.innerHTML = '';
  points.forEach(p => {
    const li = document.createElement('li');
    li.className = 'flex items-center gap-2 py-2';
    li.dataset.point = p.id;
    const text = document.createElement('div');
    text.className = 'min-w-0 flex-1';
    const main = document.createElement('div');
    main.className = 'text-slate-200 tabular-nums';
    main.textContent = `${p.distanceM} m · nötig ${de(p.upMrad, 2)} mrad${p.clicks !== null ? ` (${p.clicks > 0 ? '▲' : p.clicks < 0 ? '▼' : ''}${Math.abs(p.clicks)} Kl. gedreht)` : ''}`;
    const sub = document.createElement('div');
    sub.className = 'text-[11px] text-slate-400';
    sub.textContent = [
      dayText(p.date),
      p.offsetCm ? `Gruppe ${de(Math.abs(p.offsetCm), 1)} cm ${p.offsetCm > 0 ? 'hoch' : 'tief'}` : '',
      p.tempC !== null ? `${de(p.tempC, 0)} °C` : '',
      p.pressureHpa !== null ? `${de(p.pressureHpa, 0)} hPa` : '',
      p.lookAngleDeg ? `Winkel ${de(p.lookAngleDeg, 0)}°` : '',
      p.sessionId ? 'aus dem Tagebuch' : '',
      p.use === false ? 'nicht verwendet' : ''
    ].filter(Boolean).join(' · ');
    text.append(main, sub);
    const del = document.createElement('button');
    del.type = 'button';
    del.dataset.delete = p.id;
    del.className = 'shrink-0 w-10 h-10 rounded-lg text-slate-400 hover:text-red-300 hover:bg-white/5';
    del.setAttribute('aria-label', `Messpunkt ${p.distanceM} m vom ${dayText(p.date)} löschen`);
    del.textContent = '✕';
    li.append(text, del);
    list.appendChild(li);
  });
}

function dopeContext() {
  const combo = currentCombo();
  if (!combo) return null;
  const optic = opticOf(combo);
  const dist = distanceOf(combo);
  const unit = optic && optic.unit === 'moa' ? 'moa' : 'mrad';
  const calc = compute(combo, [dist]);
  const row = calc.ok ? calc.result.rows[0] : null;
  return { combo, optic, dist, unit, click: clickOf(optic), row, atZero: combo.zeroDistanceM !== null && dist === combo.zeroDistanceM };
}

// Eingabe → nötige Höhe in mrad (null = ungültig)
function readDope(ctx) {
  const value = toNumberOrNull(byId('balDopeValue').value, -3000, 3000);
  const cmText = byId('balDopeCm').value.trim();
  const cm = cmText ? toNumberOrNull(cmText, 0, 500) : 0;
  if (value === null || cm === null) return null;
  const clicks = dp.unit === 'clicks' ? Math.round(value) : null;
  const offsetCm = cm ? cm * dp.dir : 0; // + = Gruppe lag hoch
  const upMrad = dopeNeededMrad({
    clicks: dp.unit === 'clicks' ? clicks : value,
    clickMrad: dp.unit === 'clicks' ? ctx.click * unitMrad(ctx.unit) : unitMrad(ctx.unit),
    offsetCm,
    distanceM: ctx.dist
  });
  return upMrad === null ? null : { upMrad, clicks, offsetCm };
}

function renderDopeDialog() {
  const ctx = dopeContext();
  if (!ctx) return;
  const u = unitShort(ctx.unit);
  if (!ctx.click) dp.unit = 'angle';
  byId('balDopeModalTitle').textContent = `Treffer bestätigen · ${ctx.dist} m`;
  const o = ctx.row ? holdOutput(ctx.row, ctx.optic, { mode: 'turret' }).elevation : null;
  byId('balDopeCalc').textContent = ctx.atZero
    ? 'Das ist die Fleck-Entfernung – dort ist die Höhe immer 0, ein Messpunkt sagt hier nichts aus.'
    : o ? `Rechner: ${o.clicks !== null ? `${o.clicks >= 0 ? '▲' : '▼'} ${Math.abs(o.clicks)} Klicks (${de(o.value)} ${u})` : `${de(o.value)} ${u}`}` : 'Für diese Entfernung gibt es keine Rechnung.';
  byId('balDopeUnit').querySelectorAll('button').forEach(b => {
    const on = b.dataset.unit === dp.unit;
    if (b.dataset.unit === 'angle') b.textContent = u;
    b.disabled = b.dataset.unit === 'clicks' && !ctx.click;
    b.setAttribute('aria-pressed', String(on));
    b.className = `min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold disabled:opacity-40 ${on ? 'bg-gold-500/15 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/15 text-slate-300'}`;
  });
  byId('balDopeDir').querySelectorAll('button').forEach(b => {
    const on = Number(b.dataset.dir) === dp.dir;
    b.setAttribute('aria-pressed', String(on));
    b.className = `min-h-[44px] rounded-xl border text-sm font-semibold ${on ? 'bg-gold-500/15 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/15 text-slate-300'}`;
  });
  const w = weatherOf(ctx.combo);
  byId('balDopeWx').textContent = `Gespeichert mit Wetter und Winkel aus dem Rechner: ${weatherLine(w)}${w.fromZero ? ' (Fleck)' : state.weatherAt ? ` (online ${weatherClock(state.weatherAt)})` : ''}`
    + ` · Winkel ${de(state.lookAngleDeg, 0)}° · ${dayText(todayIso())}`;
  updateDopeNeed(ctx);
}

function updateDopeNeed(ctx = dopeContext()) {
  const r = ctx ? readDope(ctx) : null;
  const u = unitShort(ctx ? ctx.unit : 'mrad');
  byId('balDopeNeed').textContent = r
    ? `Nötig: ${de(r.upMrad, 2)} mrad${ctx.unit === 'moa' ? ` (${de(r.upMrad * MOA_PER_MRAD, 2)} ${u})` : ''}${ctx.click ? ` · ${de(r.upMrad / (ctx.click * unitMrad(ctx.unit)), 1)} Klicks` : ''}`
    : 'Bitte die gedrehte Höhe als Zahl eingeben.';
  byId('btnBalDopeSave').disabled = !r || ctx.atZero;
}

// Vorbelegt mit der Rechnung (Turm), damit am Stand nur die Abweichung zu ändern ist
function openDopeDialog() {
  const ctx = dopeContext();
  if (!ctx) return;
  dp.unit = ctx.click ? 'clicks' : 'angle';
  dp.dir = -1;
  const o = ctx.row ? holdOutput(ctx.row, ctx.optic, { mode: 'turret' }).elevation : null;
  byId('balDopeValue').value = !o ? '' : dp.unit === 'clicks' && o.clicks !== null ? String(o.clicks) : de(o.value, 1);
  byId('balDopeCm').value = '';
  renderDopeDialog();
  byId('balDopeModal').classList.remove('hidden');
  byId('balDopeValue').focus({ preventScroll: true });
}

export function closeDopeDialog() {
  const wasOpen = isDopeDialogOpen();
  byId('balDopeModal').classList.add('hidden');
  if (wasOpen) byId('btnBalDopeAdd').focus();
}

// Klicks ↔ Winkel umrechnen, damit der eingegebene Wert erhalten bleibt
function switchDopeUnit(unit) {
  const ctx = dopeContext();
  if (!ctx || unit === dp.unit || (unit === 'clicks' && !ctx.click)) return;
  const v = toNumberOrNull(byId('balDopeValue').value, -3000, 3000);
  if (v !== null) byId('balDopeValue').value = unit === 'clicks' ? String(Math.round(v / ctx.click)) : de(v * ctx.click, 2);
  dp.unit = unit;
  renderDopeDialog();
}

async function saveDopeDialog() {
  const ctx = dopeContext();
  const r = ctx ? readDope(ctx) : null;
  if (!r || ctx.atZero) return;
  const w = weatherOf(ctx.combo);
  const next = addDopePoint(ctx.combo, {
    date: todayIso(),
    distanceM: ctx.dist,
    upMrad: r.upMrad,
    clicks: r.clicks,
    offsetCm: r.offsetCm,
    tempC: w.tempC,
    pressureHpa: w.pressureHpa,
    humidity: state.humidity !== null ? w.humidity : null,
    lookAngleDeg: state.lookAngleDeg
  });
  if (!next) return;
  store.customCombos = store.customCombos.map(c => (c.id === next.id ? next : c));
  closeDopeDialog();
  renderBallisticsView();
  showToast(`Messpunkt ${ctx.dist} m gespeichert`);
  await saveCombos();
}

function confirmDeleteDope(pointId) {
  const combo = currentCombo();
  const p = combo && (combo.dope || []).find(x => x.id === pointId);
  if (!p) return;
  openConfirm('Messpunkt löschen?', `Messpunkt ${p.distanceM} m vom ${dayText(p.date)} löschen?`, async () => {
    const fresh = store.customCombos.find(c => c.id === combo.id);
    if (!fresh) return;
    const next = removeDopePoint(fresh, pointId);
    store.customCombos = store.customCombos.map(c => (c.id === next.id ? next : c));
    renderBallisticsView();
    showToast('Messpunkt gelöscht');
    await saveCombos();
  }, { okLabel: 'Löschen' });
}

/* ------------------------ Abgleich (Truing) ------------------------ */
// Genau ein Wert wird an die Messpunkte angepasst: die wirksame V0 – bei gemessener V0 ein Faktor auf den BC.
// Vorschau (Rest je Punkt, Tafel vorher/nachher) → Übernehmen; Rückgängig stellt den vorigen Stand her.
const isTrueDialogOpen = () => !byId('balTrueModal').classList.contains('hidden');
const signed = (n, digits = 2) => (Math.abs(n) < 0.5 * 10 ** -digits ? de(0, digits) : `${n > 0 ? '+' : '−'}${de(Math.abs(n), digits)}`);
const pointsText = (n) => `${n} ${n === 1 ? 'Messpunkt' : 'Messpunkten'}`;
let trueFit = null;

// „V0 312 m/s“ bzw. „BC 0,102 (× 0,85)“
function truingValueText(truing, baseSetup) {
  return truing.kind === 'bc'
    ? `BC ${de(baseSetup.bc * truing.bcFactor, 3)} (× ${de(truing.bcFactor, 2)})`
    : `V0 ${de(truing.v0, 0)} m/s`;
}
const baseValueText = (kind, baseSetup) => (kind === 'bc' ? `BC ${de(baseSetup.bc, 3)}` : `V0 ${de(baseSetup.v0Ref, 0)} m/s`);

function trueContext() {
  const combo = currentCombo();
  if (!combo) return null;
  const s = buildSetup(combo, refs());
  return s.ok ? { combo, ...s, kind: truingKind(combo), optic: opticOf(combo) } : null;
}

function renderTrueBox(combo) {
  const info = byId('balTrueInfo');
  const s = buildSetup(combo, refs());
  const usable = s.ok ? usablePoints(combo.dope, combo.zeroDistanceM).length : 0;
  byId('btnBalTrue').disabled = !s.ok || (!usable && !combo.truing);
  byId('btnBalTrue').textContent = combo.truing ? 'Abgleich ansehen' : 'Abgleichen';
  if (!s.ok) info.textContent = 'Abgleich erst, wenn die Kombination vollständig ist.';
  else if (s.truing) info.textContent = `Abgeglichen am ${dayText(s.truing.at)} aus ${pointsText(s.truing.points)}: rechnet mit ${truingValueText(s.truing, s.baseSetup)} statt ${baseValueText(s.truing.kind, s.baseSetup)}.`;
  else if (combo.truing) info.textContent = 'Der gespeicherte Abgleich passt nicht mehr zur Kombination (V0 gemessen bzw. entfernt) – bitte neu abgleichen.';
  else if (usable) info.textContent = `Noch nicht abgeglichen – die Rechnung nutzt ${truingKind(combo) === 'bc' ? 'deine gemessene V0 und den BC der Packung' : 'V0 und BC der Packung'}.`;
  else info.textContent = 'Abgleich ab einem Messpunkt außerhalb der Fleck-Entfernung.';
}

function cell(tr, text, cls = '') {
  const td = document.createElement('td');
  td.className = `py-1.5 px-1 ${cls}`;
  td.textContent = text;
  tr.appendChild(td);
  return td;
}

function renderTruePoints(ctx, fit) {
  const table = byId('balTruePts');
  table.innerHTML = '<thead><tr class="text-[11px] text-slate-400 text-right"><th class="w-8"></th><th class="text-left font-semibold px-1">Datum</th><th class="font-semibold px-1">m</th><th class="font-semibold px-1">nötig</th><th class="font-semibold px-1">bisher</th><th class="font-semibold px-1">danach</th></tr></thead>';
  const body = document.createElement('tbody');
  const res = new Map(fit.ok ? fit.residuals.map(r => [r.id, r]) : []);
  const points = ctx.combo.dope || [];
  if (!points.length) {
    const tr = document.createElement('tr');
    cell(tr, 'Noch keine Messpunkte. Im Rechner „Treffer bestätigen“.', 'text-xs text-slate-400').colSpan = 6;
    body.appendChild(tr);
  }
  points.forEach(p => {
    const atZero = p.distanceM === ctx.combo.zeroDistanceM;
    const r = res.get(p.id);
    const used = r ? r.used : false;
    const before = r ? r.before : (() => { const u = predictUpMrad(ctx.setup, p); return u === null ? null : u - p.upMrad; })();
    const tr = document.createElement('tr');
    tr.className = `border-t border-white/[0.06] text-right ${p.use === false || atZero ? 'text-slate-500' : 'text-slate-200'}`;
    const box = cell(tr, '', 'text-center');
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'w-5 h-5 accent-[#D8B46E]';
    chk.dataset.use = p.id;
    chk.checked = p.use !== false;
    chk.disabled = atZero;
    chk.setAttribute('aria-label', atZero ? `Punkt ${p.distanceM} m liegt auf der Fleck-Entfernung` : `Punkt ${p.distanceM} m vom ${dayText(p.date)} verwenden`);
    box.appendChild(chk);
    cell(tr, dayText(p.date).slice(0, 6), 'text-left');
    cell(tr, String(p.distanceM));
    cell(tr, de(p.upMrad, 2));
    cell(tr, before === null ? '–' : signed(before));
    cell(tr, used && r.after !== null ? signed(r.after) : '–', used ? 'font-semibold text-gold-300' : '');
    body.appendChild(tr);
  });
  table.appendChild(body);
}

function renderTrueResult(ctx, fit) {
  const box = byId('balTrueRes');
  box.innerHTML = '';
  const line = (text, cls = 'text-slate-300') => addLine(box, text, cls);
  if (!fit.ok) {
    line(fit.reason === 'unreachable'
      ? 'Mit diesen Messpunkten ist keine Rechnung möglich – bitte die Punkte prüfen.'
      : 'Für den Abgleich braucht es mindestens einen Messpunkt mit Haken außerhalb der Fleck-Entfernung.', 'text-slate-400 text-xs');
    return;
  }
  const record = truingRecord(fit, null, todayIso());
  line(`Ergebnis aus ${pointsText(fit.used)}: ${fit.kind === 'bc' ? 'BC' : 'V0'} angepasst`, 'font-semibold text-white');
  if (fit.kind === 'bc') {
    line(`V0 ${de(ctx.baseSetup.v0Ref, 0)} m/s (gemessen, bleibt)`);
    line(`BC ${de(ctx.baseSetup.bc, 3)} → ${de(ctx.baseSetup.bc * fit.value, 3)} (× ${de(fit.value, 2)})`, 'text-gold-300 font-semibold');
  } else {
    line(`V0 ${de(fit.baseValue, 0)} → ${de(fit.value, 0)} m/s (${signed(fit.deviation * 100, 1)} %)`, 'text-gold-300 font-semibold');
    line(`BC ${de(ctx.baseSetup.bc, 3)} (Packung, bleibt)`);
  }
  const click = clickOf(ctx.optic);
  const clickMrad = click ? click * unitMrad(ctx.optic.unit) : null;
  line(`Rest: max. ${de(fit.maxRest, 2)} mrad${clickMrad ? (fit.maxRest < clickMrad / 2 ? ' (unter ½ Klick)' : ` (${de(fit.maxRest / clickMrad, 1)} Klicks)`) : ''}`);
  line(fit.kind === 'bc'
    ? 'Deine V0 ist gemessen, deshalb wird der BC angepasst. Am meisten bringt ein Punkt auf deiner weitesten Entfernung.'
    : 'V0 und BC wirken auf Stand-Entfernungen fast gleich, deshalb wird nur ein Wert angepasst: die V0, mit der die Rechnung deine Treffer trifft. Am meisten bringt ein Punkt auf deiner weitesten Entfernung.', 'text-[11px] text-slate-400');
  if (fit.warn) {
    line(fit.atLimit
      ? 'Der Wert liegt am Rand des Suchbereichs – die Messpunkte passen nicht zur Rechnung. Bitte Visierhöhe, Fleck-Entfernung und Klickwert der Optik prüfen.'
      : 'Große Abweichung – bitte Visierhöhe, Fleck-Entfernung und Klickwert der Optik prüfen, bevor du übernimmst.', 'text-amber-300 text-xs');
  }
  if (ctx.truing && sameTruing(ctx.truing, record)) line('Dieser Abgleich ist bereits übernommen.', 'text-emerald-300 text-xs');
}

function renderTrueTable(ctx, fit) {
  const wrap = byId('balTrueTable');
  wrap.innerHTML = '';
  if (!fit.ok) return;
  const ranges = gridRanges(gridOf(ctx.combo));
  const w = weatherOf(ctx.combo);
  const cond = { ranges, weather: { tempC: w.tempC, pressureHpa: w.pressureHpa, humidity: w.humidity }, lookAngleDeg: state.lookAngleDeg };
  const before = computeShots(ctx.setup, cond);
  const after = computeShots(setupWith(ctx.baseSetup, fit.kind, fit.value), cond);
  if (!before.ok || !after.ok) return;
  const u = unitShort(ctx.optic && ctx.optic.unit === 'moa' ? 'moa' : 'mrad');
  const byClicks = !!clickOf(ctx.optic);
  addLine(wrap, 'Schusstafel vorher / nachher (Höhe)', 'text-sm font-semibold text-white');
  const table = document.createElement('table');
  table.className = 'w-full text-sm tabular-nums';
  table.innerHTML = `<thead><tr class="text-[11px] text-slate-400 text-right"><th class="text-left font-semibold px-1">m</th><th class="font-semibold px-1">bisher ${byClicks ? 'Kl.' : u}</th><th class="font-semibold px-1">abgeglichen</th><th class="font-semibold px-1">Δ</th></tr></thead>`;
  const body = document.createElement('tbody');
  const fmt = (row) => {
    if (!row) return { text: '–', n: null };
    const o = holdOutput(row, ctx.optic, { mode: 'turret' }).elevation;
    if (byClicks && o.clicks !== null) return { text: `${o.clicks > 0 ? '▲' : o.clicks < 0 ? '▼' : ''}${Math.abs(o.clicks)}`, n: o.clicks };
    return { text: de(o.value), n: o.value };
  };
  ranges.forEach((range, i) => {
    const a = fmt(before.rows[i]);
    const b = fmt(after.rows[i]);
    const d = a.n !== null && b.n !== null ? b.n - a.n : null;
    const tr = document.createElement('tr');
    tr.className = 'border-t border-white/[0.06] text-right text-slate-200';
    cell(tr, String(range), 'text-left');
    cell(tr, a.text);
    cell(tr, b.text, 'font-semibold text-gold-300');
    cell(tr, d === null ? '–' : byClicks ? (d === 0 ? '0' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`) : signed(d, 1), d ? 'text-white' : 'text-slate-500');
    body.appendChild(tr);
  });
  table.appendChild(body);
  wrap.appendChild(table);
  addLine(wrap, `Bei ${weatherLine(w)}, ohne Wind${state.lookAngleDeg ? `, Winkel ${de(state.lookAngleDeg, 0)}°` : ''}.`, 'text-[11px] text-slate-400');
}

function renderTrueDialog() {
  const ctx = trueContext();
  if (!ctx) { closeTrueDialog(); return; }
  byId('balTrueCombo').textContent = comboLabel(ctx.combo, refs());
  const fit = fitTruing(ctx.baseSetup, ctx.combo.dope, ctx.kind, ctx.setup);
  trueFit = fit.ok ? fit : null;
  renderTruePoints(ctx, fit);
  renderTrueResult(ctx, fit);
  renderTrueTable(ctx, fit);
  const already = fit.ok && ctx.truing && sameTruing(ctx.truing, truingRecord(fit, null, todayIso()));
  byId('btnBalTrueApply').disabled = !fit.ok || already;
  byId('btnBalTrueUndo').disabled = !ctx.combo.truing;
}

function openTrueDialog() {
  if (!trueContext()) return;
  byId('balTrueModal').classList.remove('hidden');
  renderTrueDialog();
  byId('btnBalTrueClose').focus({ preventScroll: true });
}

export function closeTrueDialog() {
  const wasOpen = isTrueDialogOpen();
  byId('balTrueModal').classList.add('hidden');
  trueFit = null;
  if (wasOpen) byId('btnBalTrue').focus();
}

function replaceCombo(next) {
  store.customCombos = store.customCombos.map(c => (c.id === next.id ? next : c));
}

async function toggleTruePoint(pointId, use) {
  const combo = currentCombo();
  if (!combo) return;
  replaceCombo({ ...combo, dope: sanitizeDope((combo.dope || []).map(p => (p.id === pointId ? { ...p, use } : p))) });
  renderBallisticsView();
  renderTrueDialog();
  await saveCombos();
}

async function applyTrue() {
  const ctx = trueContext();
  if (!ctx || !trueFit) return;
  const truing = sanitizeTruing(truingRecord(trueFit, ctx.combo.truing, todayIso()));
  replaceCombo({ ...ctx.combo, truing });
  closeTrueDialog();
  renderBallisticsView();
  showToast(`Abgleich übernommen: ${truingValueText(truing, ctx.baseSetup)}`);
  await saveCombos();
}

async function undoTrue() {
  const combo = currentCombo();
  if (!combo || !combo.truing) return;
  const prev = combo.truing.prev ? sanitizeTruing({ ...combo.truing.prev, prev: null }) : null;
  replaceCombo({ ...combo, truing: prev });
  renderBallisticsView();
  if (isTrueDialogOpen()) renderTrueDialog();
  showToast(prev ? 'Vorheriger Abgleich wiederhergestellt' : 'Abgleich zurückgenommen – rechnet wieder ohne Abgleich');
  await saveCombos();
}

/* -------------------------------- Eingaben -------------------------------- */
function update(change) {
  change();
  saveSoon();
  renderBallisticsView();
}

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
  ['balMag', 'balRetModalMag'].forEach(id => byId(id).addEventListener('input', (e) => {
    const combo = currentCombo();
    if (combo) update(() => { state.mags[combo.id] = Number(e.target.value); });
  }));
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

/* ------------------------- Wetter per Knopf (Open-Meteo) ------------------------- */
// Ablauf: Hinweis zum Standort (nur beim ersten Mal) → Standort + Abfrage → Werte zeigen → übernehmen oder verwerfen
let wx = { phase: 'closed', result: null, error: null, run: 0 };

const isWeatherDialogOpen = () => !byId('balWxModal').classList.contains('hidden');

function openWeatherDialog() {
  byId('balWxModal').classList.remove('hidden');
  if (state.weatherConsent) startWeatherFetch();
  else showWeather({ phase: 'consent' });
}

export function closeWeatherDialog() {
  const wasOpen = isWeatherDialogOpen();
  wx = { phase: 'closed', result: null, error: null, run: wx.run + 1 };
  byId('balWxModal').classList.add('hidden');
  if (wasOpen) byId('btnBalFetchWeather').focus();
}

function currentPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
      resolve({ error: 'unsupported' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => resolve({ error: err && err.code === 1 ? 'denied' : 'position' }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 }
    );
  });
}

async function startWeatherFetch() {
  const run = wx.run + 1;
  showWeather({ phase: 'loading', run });
  const pos = await currentPosition();
  if (wx.run !== run) return; // inzwischen geschlossen
  if (pos.error) { showWeather({ phase: 'error', error: pos.error, run }); return; }
  if (navigator.onLine === false) { showWeather({ phase: 'error', error: 'offline', run }); return; }
  const res = await fetchWeather(pos.lat, pos.lon);
  if (wx.run !== run) return;
  showWeather(res.weather ? { phase: 'result', result: res.weather, run } : { phase: 'error', error: res.error, run });
}

function showWeather(next) {
  wx = { result: null, error: null, run: wx.run, ...next };
  const title = byId('balWxTitle');
  const body = byId('balWxBody');
  const ok = byId('btnBalWxOk');
  const cancel = byId('btnBalWxCancel');
  const take = byId('balWxTakeWindWrap');
  body.innerHTML = '';
  take.classList.add('hidden');
  ok.disabled = false;
  cancel.textContent = 'Abbrechen';
  const para = (text, cls = '') => { const p = document.createElement('p'); p.textContent = text; if (cls) p.className = cls; body.appendChild(p); };
  if (wx.phase === 'consent') {
    title.textContent = 'Wetter online holen?';
    para('Dein Standort wird auf etwa 1 km gerundet an den freien Wetterdienst Open-Meteo geschickt. Gespeichert werden nur die Werte, nicht der Ort.');
    para('Das Handy fragt beim ersten Mal nach der Standort-Freigabe. Ohne Knopfdruck geht nichts ins Netz.', 'text-xs text-slate-400');
    ok.textContent = 'Wetter holen';
  } else if (wx.phase === 'loading') {
    title.textContent = 'Wetter wird geholt …';
    para('Standort bestimmen und Open-Meteo fragen (höchstens 10 s).', 'text-slate-300');
    ok.textContent = 'Bitte warten';
    ok.disabled = true;
  } else if (wx.phase === 'error') {
    title.textContent = 'Kein Wetter';
    para(WEATHER_ERRORS[wx.error] || WEATHER_ERRORS.data, 'text-amber-200');
    cancel.textContent = 'Schließen';
    ok.textContent = 'Nochmal';
  } else if (wx.phase === 'result') {
    const r = wx.result;
    title.textContent = `Wetter${r.time ? ` um ${weatherClock(r.time)} Uhr` : ''}`;
    const dl = document.createElement('dl');
    dl.className = 'grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1';
    const row = (k, v) => {
      if (v === null) return;
      const dt = document.createElement('dt');
      dt.className = 'text-slate-400';
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.className = 'font-semibold text-white';
      dd.textContent = v;
      dl.append(dt, dd);
    };
    row('Temperatur', `${de(r.tempC)} °C`);
    row('Luftdruck am Ort', `${de(r.pressureHpa, 0)} hPa`);
    row('Luftfeuchte', r.humidity === null ? null : `${de(r.humidity, 0)} %`);
    row('Wind (10 m Höhe)', r.windSpeed === null ? null
      : `${de(r.windSpeed)} m/s${r.windFromDeg !== null && r.windSpeed > 0 ? ` aus ${compassText(r.windFromDeg)} (${de(r.windFromDeg, 0)}°)` : ''}${r.windGust !== null ? `, Böen ${de(r.windGust)}` : ''}`);
    body.appendChild(dl);
    if (r.windSpeed !== null) {
      para('Wind in 10 m Höhe – am Stand meist schwächer. Die Richtung stellst du an der Uhr, weil die App deine Schussrichtung nicht kennt.', 'text-xs text-slate-400');
      take.classList.remove('hidden');
      byId('balWxTakeWind').checked = false;
      byId('balWxTakeWindText').textContent = `Windstärke ${de(Math.min(30, r.windSpeed))} m/s auch übernehmen`;
    }
    cancel.textContent = 'Verwerfen';
    ok.textContent = 'Übernehmen';
  }
}

// Ortszeit „JJJJ-MM-TTTHH:MM“ (falls die Antwort keine Zeit nennt)
function localMinute() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function weatherDialogOk() {
  if (wx.phase === 'consent') {
    state.weatherConsent = true;
    saveSoon();
    startWeatherFetch();
  } else if (wx.phase === 'error') {
    startWeatherFetch();
  } else if (wx.phase === 'result') {
    const r = wx.result;
    const takeWind = byId('balWxTakeWind').checked && r.windSpeed !== null;
    update(() => {
      state.tempC = Math.round(r.tempC * 10) / 10;
      state.pressureHpa = Math.round(r.pressureHpa);
      if (r.humidity !== null) state.humidity = Math.round(r.humidity);
      state.weatherAt = r.time || localMinute();
      if (takeWind) state.windSpeed = Math.min(30, Math.round(r.windSpeed * 2) / 2);
    });
    closeWeatherDialog();
  }
}

// Startseite: Info-Zeile der Kachel „Ballistik“
export function ballisticsHomeInfo() {
  const combo = currentCombo();
  if (!combo) return 'Kombination anlegen';
  const dist = state.distanceM;
  return `${comboLabel(combo, refs())}${dist ? ` · zuletzt ${dist} m` : ''}`;
}
