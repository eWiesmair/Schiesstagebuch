// Trefferbild-Dialog: Treffer auf der Scheibe setzen, verschieben und prüfen.
// Der Dialog arbeitet auf einer Kopie (core/plotEdit.js) – erst „Übernehmen“ schreibt in den Eintrag.
import { formatMm1 } from '../core/format.js';
import {
  addMiss, addShot, changeRound, chooseToken, createPlotEdit, describePlotEdit, describeSelected, findShotAt, getEditShot,
  insertLinkShots, placeShot, plotEditResult, removeSelected, restoreShot, selectNextBorder, setCaliber, snapshotShot, toggleSelected
} from '../core/plotEdit.js';
import { createPlotView, MAX_PLOT_ZOOM, placeView, pointInView, showPoint, stepZoom, viewHalf, zoomText } from '../core/plotView.js';
import { getTileStyle } from '../core/scoring.js';
import { describeGroupAngles, getGroupAngles, getViewRadius } from '../core/shotPlot.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId, setChipOn } from './dom.js';
import { renderDisciplineUI } from './discipline.js';
import { markDirty } from './draft.js';
import { renderRoundsUI } from './hits.js';
import { hideModal, showModal } from './modal.js';
import { renderCanvas } from './preview.js';
import { applyTileStyle } from './roundsGrid.js';
import { renderTargetSvg } from './targetSvg.js';

let work = null; // Arbeitsstand (createPlotEdit), null = Dialog zu
let full = false; // ganze Scheibe statt Ausschnitt
let newEntry = null; // „Stattdessen neuer Eintrag“ bzw. „Anderen Eintrag wählen“ (nur mit Scheibenkarte)
let view = createPlotView(); // Zoom und Ausschnitt
let armed = false; // „+ Neuer Treffer“: der nächste Tipp setzt immer einen neuen Treffer
let drag = null; // ein Finger: { s: Treffer zum Ziehen, tap: Treffer zum Auswählen (oder null), x, y: Start, at: Punkt in mm, before, moved }
let pinch = null; // zwei Finger: { dist, z, at: Punkt zwischen den Fingern in mm }
const pointers = new Map(); // Finger auf der Scheibe

export function isShotPlotOpen() {
  return !byId('shotPlotModal').classList.contains('hidden');
}

function closeShotPlot() {
  hideModal('shotPlotModal');
  work = null;
  resetGestures();
}

function resetGestures() {
  drag = null;
  pinch = null;
  pointers.clear();
}

/**
 * Dialog öffnen. imported: Ergebnis von parseShotLink (Treffer werden in eine Runde eingesetzt, bei mehr Treffern in die folgenden leeren).
 * Mit Scheibenkarte (ui/cardLink.js): addRound (volle Einträge um eine Runde erweitern), intro (Text vor dem Hinweis),
 * onNewEntry (Knopf für einen anderen Eintrag, sonst ausgeblendet; newEntryLabel: seine Aufschrift). format: neuer Ablauf für die Treffer (ui/shotLink.js).
 */
export function openShotPlot(imported = null, { addRound = false, intro = '', onNewEntry = null, newEntryLabel = 'Stattdessen neuer Eintrag', format = null } = {}) {
  const edit = createPlotEdit(store.state, store.activeRound);
  if (!edit) return showToast('Für das Trefferbild ist eine Scheibe mit Maßen erforderlich (Stammdaten → Scheiben). Wähle sie im Wertungsmodus aus.');
  work = edit;
  full = false;
  armed = false;
  view = createPlotView();
  resetGestures();
  if (imported) insertLinkShots(work, imported, { activeRound: store.activeRound, targetName: store.state.target.name, addRound, intro, format });
  newEntry = onNewEntry;
  byId('btnPlotNewEntry').textContent = newEntryLabel;
  byId('btnPlotNewEntry').classList.toggle('hidden', !newEntry);
  byId('inputPlotCaliber').value = formatMm1(work.caliber);
  showModal('shotPlotModal', { dismiss: closeShotPlot });
  byId('shotPlotModal').firstElementChild.scrollTop = 0; // Hinweis (welcher Eintrag) sichtbar, auch nach dem letzten „Übernehmen“ ganz unten
  renderShotPlot();
}

const viewRadius = () => getViewRadius(work.face, [...work.shots.values()], { full });

function renderShotPlot() {
  const { round, rounds, note } = work;
  const info = describePlotEdit(work);
  byId('plotRoundLabel').textContent = info.title;
  [['btnPlotPrevRound', round === 0], ['btnPlotNextRound', round >= rounds.length - 1]].forEach(([id, off]) => {
    byId(id).disabled = off;
    byId(id).classList.toggle('opacity-40', off);
  });
  byId('plotNote').textContent = note;
  byId('plotNote').classList.toggle('hidden', !note);

  renderTarget(info);
  renderSelected();
  renderSlots(info.slots);

  byId('plotStats').textContent = info.stats;
  const borders = byId('btnPlotBorders');
  borders.classList.toggle('hidden', !info.openTotal);
  borders.textContent = `Grenzfälle prüfen (${info.openTotal})`;
  // Visierkorrektur und Streuung als Winkel (Distanz des Eintrags, aktuelle Runde)
  const angles = describeGroupAngles(getGroupAngles(store.state, info.group));
  byId('plotAngles').textContent = angles.join('\n');
  byId('plotAngles').classList.toggle('hidden', !angles.length);
}

// Scheibe mit allen Treffern (andere Runden blass) und die Knöpfe darunter; beim Zoomen und Verschieben genügt das.
// Gezoomt bleibt der Ausschnitt stehen, auch wenn ein neuer Treffer weiter außen liegt.
function renderTarget({ shots, mean } = describePlotEdit(work)) {
  if (view.z === 1) Object.assign(view, { R: viewRadius(), cx: 0, cy: 0 });
  byId('plotTargetWrap').innerHTML = renderTargetSvg(work.face, {
    R: viewHalf(view), cx: view.cx, cy: view.cy, shots, caliberMm: work.caliber, mean, className: 'w-full h-full block'
  });
  byId('btnPlotFull').textContent = full ? 'Spiegel' : 'Ganze Scheibe';
  byId('plotZoomText').textContent = zoomText(view);
  byId('btnPlotZoomOut').disabled = view.z <= 1;
  byId('btnPlotZoomIn').disabled = view.z >= MAX_PLOT_ZOOM;
  const add = byId('btnPlotAdd');
  add.setAttribute('aria-pressed', String(armed));
  add.classList.toggle('is-armed', armed);
  byId('plotHint').textContent = armed ? HINT_ARMED : HINT;
}

const HINT = 'Tippen: Treffer setzen oder auswählen · Treffer ziehen: verschieben · Zwei Finger: zoomen · Freie Fläche ziehen: Ausschnitt verschieben';
const HINT_ARMED = 'Tippe auf die Stelle. Der neue Treffer wird immer gesetzt, auch auf einem vorhandenen.';

// Den ausgewählten Treffer ins Bild holen (Auswahl über Kachel oder „Grenzfälle prüfen“ bei Zoom)
const showSelected = () => showPoint(view, getEditShot(work, work.selected));

function renderSelected() {
  const sel = describeSelected(work);
  byId('plotSelected').classList.toggle('hidden', !sel);
  if (!sel) return;
  byId('plotSelectedText').textContent = sel.text;
  byId('plotSelectedOptions').replaceChildren(...sel.options.map(t => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.plotOption = t;
    btn.className = 'chip min-w-[2.5rem] px-2.5 py-1.5 text-sm font-bold font-condensed';
    setChipOn(btn, t === sel.token);
    btn.textContent = t;
    btn.addEventListener('click', change(() => {
      if (chooseToken(work, t) === 'done') showToast('Alle Grenzfälle geprüft');
      showSelected();
    }));
    return btn;
  }));
}

// Kachel-Markierung je Grenzfall-Stand, Fehlschuss rot: Rahmen und Punkt (ausgewählt: weißer Rahmen, der Punkt zeigt den Stand)
const SLOT_RING = { open: 'ring-2 ring-yellow-400', ok: 'ring-2 ring-emerald-500', miss: 'ring-2 ring-red-500' };
const SLOT_DOT = { open: 'bg-yellow-400', ok: 'bg-emerald-400' };
const SLOT_TITLE = { open: 'Grenzfall offen', ok: 'Grenzfall bestätigt', miss: 'Fehlschuss' };

function renderSlots(status = []) {
  const wrap = byId('plotSlots');
  const row = work.rounds[work.round];
  wrap.style.gridTemplateColumns = `repeat(${Math.min(row.length, 10)}, minmax(0, 1fr))`;
  wrap.replaceChildren(...row.map((token, s) => {
    const hasPlot = Boolean(getEditShot(work, s));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.plotSlot = String(s);
    const state = status[s] || null;
    const ring = s === work.selected ? 'ring-2 ring-white' : (SLOT_RING[state] || '');
    btn.className = `relative h-8 rounded-lg font-condensed font-bold text-sm flex items-center justify-center ${ring}`;
    if (state === 'miss') btn.dataset.miss = '';
    else if (state) btn.dataset.border = state;
    const style = getTileStyle(token, 'rings', work.ringMax);
    if (style) {
      applyTileStyle(btn, style);
      btn.textContent = token;
      if (state === 'miss') btn.style.color = '#fca5a5';
    } else {
      btn.className += ' bg-tactical-950 border border-dashed border-white/15 text-slate-600';
      btn.textContent = '–';
    }
    if (hasPlot) {
      const dot = document.createElement('span');
      dot.className = `absolute top-0.5 right-1 ${state ? 'w-2 h-2' : 'w-1.5 h-1.5'} rounded-full ${SLOT_DOT[state] || 'bg-sky-400'}`;
      btn.appendChild(dot);
    }
    btn.title = [`Schuss ${s + 1}`, hasPlot ? 'auf der Scheibe' : '', SLOT_TITLE[state] || ''].filter(Boolean).join(' · ');
    btn.addEventListener('click', change(() => { toggleSelected(work, s); showSelected(); }));
    return btn;
  }));
}

// Bedienelement, das den Arbeitsstand ändert: danach neu zeichnen
const change = (fn) => () => {
  if (!work) return;
  fn();
  renderShotPlot();
};

/* --------------------------- Antippen / Ziehen / Zoomen auf der Scheibe --------------------------- */
// Stelle im Bild als Anteil 0 … 1 (von links bzw. oben)
function fractionOf({ x, y }) {
  const rect = byId('plotTargetWrap').querySelector('svg').getBoundingClientRect();
  return [(x - rect.left) / rect.width, (y - rect.top) / rect.height];
}

const pointAt = (pos) => pointInView(view, ...fractionOf(pos));
const round1 = (v) => Math.round(v * 10) / 10;
// Fingerposition in mm ab Scheibenmitte, auf 0,1 mm
function toMm(pos) {
  const { x, y } = pointAt(pos);
  return { x: round1(x), y: round1(y) };
}

// Mitte und Abstand der beiden Finger
function pinchState() {
  const [a, b] = [...pointers.values()];
  return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
}

function startPinch() {
  // Der erste Finger hat schon einen Treffer verschoben: zurück an die alte Stelle
  if (drag && drag.moved && drag.before) {
    restoreShot(work, drag.before);
    renderShotPlot();
  }
  drag = null;
  const { mid, dist } = pinchState();
  pinch = { dist, z: view.z, at: pointAt(mid) };
}

function onPointerDown(e) {
  if (!work) return;
  const pos = { x: e.clientX, y: e.clientY };
  pointers.set(e.pointerId, pos);
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
  e.preventDefault();
  if (pointers.size === 2) return startPinch();
  if (pointers.size > 2) return;
  const p = toMm(pos);
  const s = armed ? null : findShotAt(work, p, viewHalf(view), { preferSelected: true });
  drag = {
    ...pos, s, tap: armed ? null : findShotAt(work, p, viewHalf(view)), at: pointAt(pos),
    before: s === null ? null : snapshotShot(work, s), moved: false
  };
}

function onPointerMove(e) {
  if (!work || !pointers.has(e.pointerId)) return;
  const pos = { x: e.clientX, y: e.clientY };
  pointers.set(e.pointerId, pos);
  if (pinch) {
    const { mid, dist } = pinchState();
    placeView(view, (pinch.z * dist) / pinch.dist, pinch.at, ...fractionOf(mid));
    return renderTarget();
  }
  if (!drag) return;
  if (!drag.moved && Math.hypot(pos.x - drag.x, pos.y - drag.y) < 6) return;
  drag.moved = true;
  if (drag.s !== null) {
    placeShot(work, drag.s, toMm(pos));
    renderShotPlot();
  } else if (view.z > 1) {
    placeView(view, view.z, drag.at, ...fractionOf(pos));
    renderTarget();
  }
}

const showRoundFull = () => showToast('Die Runde ist vollständig. Lösche zuerst einen Treffer oder wechsle die Runde.');

// Ohne Bewegung: vorhandenen Treffer auswählen bzw. neuen setzen
function onPointerUp(e) {
  pointers.delete(e.pointerId);
  pinch = null;
  if (!work || !drag) return;
  const { tap, moved } = drag;
  drag = null;
  if (moved) return;
  if (tap !== null) {
    toggleSelected(work, tap);
  } else {
    const result = addShot(work, toMm({ x: e.clientX, y: e.clientY }));
    if (result === 'full') showRoundFull();
    if (result !== 'added') return;
    armed = false;
  }
  renderShotPlot();
}

function applyShotPlot() {
  if (!work) return;
  const { fields, next } = plotEditResult(work);
  Object.assign(store.state, fields);
  store.activeRound = next.round;
  store.activeShot = next.shot;
  closeShotPlot();
  markDirty();
  renderCanvas();
  renderRoundsUI();
  if (fields.shotsPerRound) renderDisciplineUI(); // Ablauf aus dem Treffer-Link
  showToast('Trefferbild übernommen');
}

export function bindShotPlotEvents() {
  const onClick = (id, fn) => byId(id).addEventListener('click', fn);
  onClick('btnOpenShotPlot', () => openShotPlot());
  onClick('btnPlotClose', closeShotPlot);
  onClick('btnPlotCancel', closeShotPlot);
  onClick('btnPlotApply', applyShotPlot);
  onClick('btnPlotNewEntry', () => {
    const run = newEntry;
    closeShotPlot();
    if (run) run();
  });
  onClick('btnPlotPrevRound', change(() => changeRound(work, -1)));
  onClick('btnPlotNextRound', change(() => changeRound(work, 1)));
  onClick('btnPlotFull', change(() => { full = !full; view.z = 1; }));
  onClick('btnPlotAdd', change(() => { armed = !armed; }));
  onClick('btnPlotZoomIn', change(() => stepZoom(view, 1, getEditShot(work, work.selected))));
  onClick('btnPlotZoomOut', change(() => stepZoom(view, -1, getEditShot(work, work.selected))));
  onClick('btnPlotMiss', change(() => { if (addMiss(work) === 'full') showRoundFull(); }));
  onClick('btnPlotDelete', change(() => removeSelected(work)));
  onClick('btnPlotBorders', change(() => { selectNextBorder(work); showSelected(); }));

  const caliberInput = byId('inputPlotCaliber');
  caliberInput.addEventListener('input', () => {
    if (!work || !caliberInput.value.trim()) return;
    setCaliber(work, caliberInput.value);
    renderShotPlot();
  });
  caliberInput.addEventListener('blur', () => { if (work) caliberInput.value = formatMm1(work.caliber); });

  const wrap = byId('plotTargetWrap');
  wrap.addEventListener('pointerdown', onPointerDown);
  wrap.addEventListener('pointermove', onPointerMove);
  wrap.addEventListener('pointerup', onPointerUp);
  wrap.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId);
    pinch = null;
    drag = null;
  });
}
