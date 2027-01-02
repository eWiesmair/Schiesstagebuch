// Fleck-Assistent (Nutzer 2027-01-02, E1–E8 A): Symbol neben „Kombination“ im Rechner. Vom kurzen Fleck (z. B. 25 m) auf
// eine weitere Entfernung: 1 Höhe drehen, 2 Seite drehen, 3 Kontrollschüsse auf dem kurzen Fleck – Treffer auf einer Scheibe
// aus den Stammdaten antippen (Bedienung wie im Trefferbild, ui/plotGestures.js), nichts wird gespeichert; daneben:
// nachdrehen und neue Serie –, 4 Türme auf 0 und Fleck umstellen (ui/ballistics/zeroSwitch.js, mit „Rückgängig“).
// Rechnung: core/ballistics/zeroWizard.js, Texte: core/ballistics/text.js.
import {
  aimLabel, checkDeviationText, clicksDirText, WIZARD_BLOCKED, wizardShotHint, wizardStepTitle, wizardSwitchText, wizardTotalText,
  wizardTurn, wizardTurnHint, zeroSwitchDopeText
} from '../../core/ballistics/text.js';
import { buildSetup } from '../../core/ballistics/shots.js';
import { usedDopeCount } from '../../core/ballistics/zeroCheck.js';
import {
  addFix, WIZARD_MAX_SHOTS, WIZARD_STEPS, wizardAim, wizardBlocker, wizardDeviation, wizardStartDistance, wizardTotal
} from '../../core/ballistics/zeroWizard.js';
import { comboLabel } from '../../core/combos.js';
import { createPlotView, MAX_PLOT_ZOOM, stepZoom, viewHalf, zoomText } from '../../core/plotView.js';
import { getViewRadius, parseCaliberMm } from '../../core/shotPlot.js';
import { getFaceOf, isGridTarget } from '../../core/targets.js';
import { toNumberOrNull } from '../../core/util.js';
import { store } from '../../store.js';
import { comboRefs } from '../comboStore.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { hideModal, showModal } from '../modal.js';
import { bindPlotGestures } from '../plotGestures.js';
import { renderTargetSvg } from '../targetSvg.js';
import { currentCombo, distanceOf, opticOf, saveSoon, state } from './calcState.js';
import { switchZero } from './zeroSwitch.js';
import { newTarget } from '../master/targets.js';

const NEW_TARGET = '__new';
const MODAL = 'zeroWizardModal';

// Arbeitsstand (null = zu): { comboId, toM, step, shots: [{ x, y }] (aktuelle Serie, mm), past: frühere Serien, selected,
// extra: { up, right } (nachgedrehte Klicks), zeroReset, full }
let wz = null;
// „+ Neue Rasterscheibe …“: Stand, mit dem der Assistent nach dem Anlegen weitergeht, und die Scheiben davor
let resume = null;
let view = createPlotView();
let gestures = null;
let armed = false; // „+ Neuer Treffer“: der nächste Tipp setzt immer einen neuen Treffer (wie im Trefferbild)

/* --------------------------------- Daten --------------------------------- */
function context() {
  const combo = wz ? store.customCombos.find(c => c.id === wz.comboId) || null : null;
  if (!combo) return null;
  const optic = opticOf(combo);
  const zeroM = combo.zeroDistanceM;
  const aim = aimOf(combo, wz.toM);
  const target = store.targets.find(t => t.id === state.wizardTargetId) || store.targets.find(isGridTarget) || store.targets[0] || null;
  const face = target ? getFaceOf(target) : null;
  return { combo, optic, zeroM, aim, target, face, caliber: parseCaliberMm(combo.caliber) || (face && face.caliber) || 5.6 };
}

// Rechnung nur neu, wenn sich Kombination, Stammdaten oder Ziel-Entfernung ändern (Ziehen zeichnet sehr oft)
let aimCache = null;
function aimOf(combo, toM) {
  const keys = [combo, toM, store.customWeapons, store.customOptics, store.customAmmo, store.customReticles];
  if (aimCache && aimCache.keys.every((k, i) => k === keys[i])) return aimCache.aim;
  const s = buildSetup(combo, comboRefs());
  const aim = s.ok ? wizardAim(s.setup, combo.zeroDistanceM, toM) : null;
  aimCache = { keys, aim };
  return aim;
}

const freshRun = (combo) => ({
  comboId: combo.id, toM: wizardStartDistance(combo.zeroDistanceM, distanceOf(combo)), step: 1,
  shots: [], past: [], selected: null, extra: { up: 0, right: 0 }, zeroReset: false, full: false
});

// Serie und Nachgedrehtes gelten nur für die Ziel-Entfernung, mit der geschossen wurde
function resetSeries() {
  Object.assign(wz, { shots: [], past: [], selected: null, extra: { up: 0, right: 0 } });
}

/* ------------------------------- Öffnen/Schließen ------------------------------- */
export function openZeroWizard() {
  const combo = currentCombo();
  const blocker = wizardBlocker(combo, combo ? opticOf(combo) : null);
  if (blocker) return showToast(WIZARD_BLOCKED[blocker]);
  if (resume && resume.run.comboId === combo.id) {
    const added = store.targets.find(t => !resume.targetIds.includes(t.id));
    if (added) {
      state.wizardTargetId = added.id;
      saveSoon();
    }
    wz = resume.run;
  } else {
    wz = freshRun(combo);
  }
  resume = null;
  armed = false;
  view = createPlotView();
  byId('zwZeroReset').checked = wz.zeroReset;
  showModal(MODAL, { dismiss: closeZeroWizard });
  render();
}

function closeZeroWizard() {
  hideModal(MODAL);
  wz = null;
  if (gestures) gestures.reset();
}

/* --------------------------------- Zeichnen --------------------------------- */
const HINT = 'Tippen: Treffer setzen oder auswählen · Treffer ziehen: verschieben · Zwei Finger: zoomen · Freie Fläche ziehen: Ausschnitt verschieben · Goldener Kreis = Sollpunkt';
const HINT_ARMED = 'Tippe auf die Stelle. Der neue Treffer wird immer gesetzt, auch auf einem vorhandenen.';

function render() {
  const ctx = context();
  if (!ctx) return closeZeroWizard();
  const { combo, zeroM, aim } = ctx;
  byId('zwStepTitle').textContent = wizardStepTitle(wz.step, zeroM);
  byId('zwDots').querySelectorAll('span').forEach((d, i) => { d.className = `h-1.5 rounded-full ${i < wz.step ? 'bg-gold-500' : 'bg-tactical-700'}`; });
  byId('zwCombo').textContent = `${comboLabel(combo, comboRefs())} · Fleck ${zeroM} m → ${wz.toM ? `${wz.toM} m` : '…'}`;
  document.querySelectorAll('[data-zw-step]').forEach(el => el.classList.toggle('hidden', Number(el.dataset.zwStep) !== wz.step));
  [renderStep1, renderStep2, renderStep3, renderStep4][wz.step - 1](ctx);
  const back = byId('btnZwBack');
  back.textContent = wz.step === 1 ? 'Abbrechen' : '‹ Zurück';
  const next = byId('btnZwNext');
  next.disabled = !aim || (wz.step === 4 && !wz.zeroReset);
  next.textContent = nextLabel(ctx);
}

function nextLabel({ aim, optic }) {
  if (wz.step === 4) return `Fleck auf ${wz.toM} m umstellen`;
  if (wz.step === 1) return aim && aim.upClicks ? 'Gedreht ›' : 'Weiter ›';
  if (wz.step === 2) return aim && aim.rightClicks ? 'Gedreht ›' : 'Weiter ›';
  const dev = wizardDeviation(aim, wz.shots, optic);
  return dev && !dev.upClicks && !dev.rightClicks ? 'Passt ›' : 'Weiter ›';
}

function renderTurn(prefix, clicks, side, ctx) {
  const t = wizardTurn(clicks, side);
  byId(`zw${prefix}Big`).textContent = ctx.aim ? t.big : '–';
  byId(`zw${prefix}Sub`).textContent = ctx.aim ? t.sub : '';
  byId(`zw${prefix}Hint`).textContent = ctx.aim
    ? wizardTurnHint(clicks, side, wz.toM)
    : wz.toM ? `Keine Rechnung für ${wz.toM} m möglich.` : 'Bitte gib die Entfernung ein, für die du drehen willst (z. B. 100).';
}

function renderStep1(ctx) {
  byId('zwDistanceLabel').textContent = `Von Fleck ${ctx.zeroM} m auf (m)`;
  const input = byId('zwDistance');
  if (document.activeElement !== input) input.value = wz.toM ? String(wz.toM) : '';
  renderTurn('Up', ctx.aim ? ctx.aim.upClicks : 0, false, ctx);
}

const renderStep2 = (ctx) => renderTurn('Right', ctx.aim ? ctx.aim.rightClicks : 0, true, ctx);

function renderStep3(ctx) {
  const select = byId('zwTarget');
  // Rasterscheiben zuerst (zum Einschießen gedacht), dann die Ringscheiben
  const list = [...store.targets.filter(isGridTarget), ...store.targets.filter(t => !isGridTarget(t))];
  select.replaceChildren(...[...list.map(t => [t.id, t.name]), [NEW_TARGET, '+ Neue Rasterscheibe …']].map(([value, label]) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    return o;
  }));
  select.value = ctx.target ? ctx.target.id : NEW_TARGET;
  renderTarget(ctx);
  const del = byId('btnZwDelete');
  del.textContent = wz.selected !== null ? 'Treffer löschen' : 'Letzten löschen';
  del.disabled = !wz.shots.length;
  const dev = wizardDeviation(ctx.aim, wz.shots, ctx.optic);
  const d = dev ? checkDeviationText(dev, ctx.aim) : { where: wizardShotHint(ctx.zeroM, wz.shots.length), fix: '' };
  byId('zwWhere').textContent = d.where;
  byId('zwFix').textContent = d.fix;
  byId('zwFix').classList.toggle('hidden', !d.fix);
  byId('zwResult').className = `rounded-xl border px-3 py-2 space-y-0.5 ${!dev ? 'border-white/10' : d.fix ? 'border-gold-500/60 bg-gold-500/10' : 'border-emerald-500/60 bg-emerald-500/10'}`;
  byId('btnZwAgain').classList.toggle('hidden', !d.fix);
}

// Scheibe mit Sollpunkt, früheren Serien (blass) und der aktuellen Serie; gezoomt bleibt der Ausschnitt stehen
function renderTarget(ctx = context()) {
  const wrap = byId('zwTargetWrap');
  if (!ctx.face) {
    wrap.innerHTML = '<p class="p-4 text-sm text-slate-300">Leg zuerst eine Scheibe an („+ Neue Rasterscheibe …“).</p>';
    return;
  }
  const aim = ctx.aim ? { x: ctx.aim.rightCm * 10, y: ctx.aim.upCm * 10 } : null;
  const all = [...wz.past.flat(), ...wz.shots];
  if (view.z === 1) {
    const R = wz.full ? getViewRadius(ctx.face, [], { full: true }) : getViewRadius(ctx.face, aim ? [...all, aim] : all);
    Object.assign(view, { R, cx: 0, cy: 0 });
  }
  const dev = wizardDeviation(ctx.aim, wz.shots, ctx.optic);
  wrap.innerHTML = renderTargetSvg(ctx.face, {
    R: viewHalf(view), cx: view.cx, cy: view.cy, caliberMm: ctx.caliber, aim, aimLabel: aimLabel(ctx.aim),
    shots: [
      ...wz.past.flat().map(p => ({ ...p, kind: 'other' })),
      ...wz.shots.map((p, i) => ({ ...p, kind: 'active', selected: i === wz.selected, label: String(i + 1) }))
    ],
    mean: dev ? dev.mean : null,
    className: 'w-full h-full block'
  });
  byId('btnZwFull').textContent = wz.full ? 'Spiegel' : 'Ganze Scheibe';
  byId('zwZoomText').textContent = zoomText(view);
  const add = byId('btnZwAdd');
  add.setAttribute('aria-pressed', String(armed));
  add.classList.toggle('is-armed', armed);
  byId('zwHint').textContent = armed ? HINT_ARMED : HINT;
  byId('btnZwZoomOut').disabled = view.z <= 1;
  byId('btnZwZoomIn').disabled = view.z >= MAX_PLOT_ZOOM;
}

function renderStep4({ combo, zeroM, aim }) {
  const t = wizardTotalText(wizardTotal(aim, wz.extra), aim, wz.extra);
  byId('zwTotalLabel').textContent = `Gedreht für ${wz.toM} m`;
  byId('zwTotalUp').textContent = t.up;
  byId('zwTotalSide').textContent = t.side;
  byId('zwTotalDetail').textContent = t.detail;
  byId('zwTotalDetail').classList.toggle('hidden', !t.detail);
  byId('zwSwitchText').textContent = wizardSwitchText(wz.toM);
  const dope = zeroSwitchDopeText(zeroM, usedDopeCount(combo));
  byId('zwDopeText').textContent = dope;
  byId('zwDopeText').classList.toggle('hidden', !dope);
}

/* ------------------------------ Treffer antippen ------------------------------ */
// Nächster Treffer der aktuellen Serie bei p (wie core/plotEdit.js findShotAt)
function shotAt(p, half, preferSelected = false) {
  const ctx = context();
  const reach = Math.max((ctx ? ctx.caliber : 5.6) / 2, half * 0.07);
  const near = (s) => Math.hypot(s.x - p.x, s.y - p.y) <= reach;
  if (preferSelected && wz.selected !== null && near(wz.shots[wz.selected])) return wz.selected;
  let best = null;
  wz.shots.forEach((s, i) => {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d <= reach && (!best || d < best.d)) best = { i, d };
  });
  return best ? best.i : null;
}

const GESTURES = {
  active: () => Boolean(wz && wz.step === 3 && context()?.face),
  view: () => view,
  grab: (p, half) => (armed ? null : shotAt(p, half, true)),
  pick: (p, half) => (armed ? null : shotAt(p, half)),
  snapshot: (i) => ({ i, ...wz.shots[i] }),
  restore: ({ i, x, y }) => { wz.shots[i] = { x, y }; render(); },
  move: (i, p) => { wz.shots[i] = p; render(); },
  renderTarget: () => renderTarget(),
  tap: (picked, p) => {
    if (picked !== null) {
      wz.selected = wz.selected === picked ? null : picked;
    } else if (wz.shots.length >= WIZARD_MAX_SHOTS) {
      return showToast(`Höchstens ${WIZARD_MAX_SHOTS} Treffer je Serie. Lösche zuerst einen Treffer.`);
    } else {
      wz.shots.push(p);
      wz.selected = null;
      armed = false;
    }
    render();
  }
};

/* --------------------------------- Bedienung --------------------------------- */
const act = (fn) => () => {
  if (!wz) return;
  fn();
  render();
};

async function next() {
  const ctx = context();
  if (!ctx || !ctx.aim) return;
  if (wz.step < WIZARD_STEPS) {
    wz.step += 1;
    if (wz.step === 3) view = createPlotView();
    byId(MODAL).firstElementChild.scrollTop = 0;
    return render();
  }
  if (!wz.zeroReset) return;
  if (await switchZero(ctx.combo, wz.toM)) closeZeroWizard();
}

function leaveForNewTarget() {
  resume = { run: wz, targetIds: store.targets.map(t => t.id) };
  hideModal(MODAL);
  wz = null;
  showToast('Leg die Scheibe an und öffne danach den Fleck-Assistenten wieder: Er macht bei den Kontrollschüssen weiter.');
  newTarget('grid');
}

export function bindZeroWizardEvents() {
  const onClick = (id, fn) => byId(id).addEventListener('click', fn);
  onClick('btnZwClose', closeZeroWizard);
  onClick('btnZwBack', () => {
    if (!wz) return;
    if (wz.step === 1) return closeZeroWizard();
    wz.step -= 1;
    render();
  });
  onClick('btnZwNext', next);
  byId('zwDistance').addEventListener('input', act(() => {
    const m = toNumberOrNull(byId('zwDistance').value, 5, 2000);
    const toM = m === null ? null : Math.round(m);
    if (toM === wz.toM) return;
    wz.toM = toM;
    resetSeries();
  }));
  byId('zwTarget').addEventListener('change', (e) => {
    if (!wz) return;
    if (e.target.value === NEW_TARGET) return leaveForNewTarget();
    state.wizardTargetId = e.target.value;
    saveSoon();
    view = createPlotView();
    render();
  });
  onClick('btnZwAdd', act(() => { armed = !armed; }));
  onClick('btnZwZoomIn', act(() => stepZoom(view, 1, wz.selected !== null ? wz.shots[wz.selected] : null)));
  onClick('btnZwZoomOut', act(() => stepZoom(view, -1, wz.selected !== null ? wz.shots[wz.selected] : null)));
  onClick('btnZwFull', act(() => { wz.full = !wz.full; view.z = 1; }));
  onClick('btnZwDelete', act(() => {
    if (wz.selected !== null) wz.shots.splice(wz.selected, 1);
    else wz.shots.pop();
    wz.selected = null;
  }));
  onClick('btnZwAgain', act(() => {
    const ctx = context();
    const dev = ctx ? wizardDeviation(ctx.aim, wz.shots, ctx.optic) : null;
    if (!dev) return;
    wz.extra = addFix(wz.extra, dev);
    wz.past.push(wz.shots);
    wz.shots = [];
    wz.selected = null;
    showToast(`Nachgedreht: ${clicksDirText(dev.upClicks, dev.rightClicks)}. Schieß jetzt die nächste Serie.`);
  }));
  byId('zwZeroReset').addEventListener('change', act(() => { wz.zeroReset = byId('zwZeroReset').checked; }));
  gestures = bindPlotGestures(byId('zwTargetWrap'), GESTURES);
}
