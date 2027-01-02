// Fleck-Assistent (Nutzer 2027-01-02, E1–E8 A): Symbol neben „Kombination“ im Rechner. Vom kurzen Fleck (z. B. 25 m) auf
// eine weitere Entfernung: 1 Höhe drehen, 2 Seite drehen, 3 Kontrollschüsse auf dem kurzen Fleck – Treffer auf einer Scheibe
// aus den Stammdaten antippen (Bedienung wie im Trefferbild, ui/plotGestures.js), nichts wird gespeichert; daneben:
// nachdrehen und neue Serie –, 4 Türme auf 0 und Fleck umstellen (ui/ballistics/zeroSwitch.js, mit „Rückgängig“).
// Zweiter Weg „Neu einschießen“ (Nutzer 2027-01-02, E1–E7 A): Entfernung, Serien auf die Mitte (bei GEE auf den Hochschuss)
// mit Korrektur in Klicks bis „Sitzt“, dann Türme auf 0 und Fleck bzw. GEE speichern; danach auf Wunsch gleich umstellen.
// Ohne Fleck und bei GEE startet der Assistent gleich mit „Neu einschießen“, sonst mit der Wahl des Wegs.
// Rechnung: core/ballistics/zeroWizard.js, Texte: core/ballistics/text.js.
import {
  aimLabel, checkDeviationText, clicksDirText, WIZARD_BLOCKED, wizardShotHint, wizardStepTitle, wizardSwitchText, wizardTotalText,
  wizardLinkText, wizardTurn, wizardTurnHint, zeroInDeviationText, zeroInLabel, zeroInPlanText, zeroInSaveText, zeroInStepTitle, zeroInTotalText,
  zeroSwitchDopeText
} from '../../core/ballistics/text.js';
import { geeInfo } from '../../core/ballistics/zeroCompare.js';
import { buildSetup } from '../../core/ballistics/shots.js';
import { usedDopeCount } from '../../core/ballistics/zeroCheck.js';
import {
  addFix, WIZARD_MAX_SHOTS, WIZARD_MIN_SHOTS, wizardAim, wizardBlocker, wizardDeviation, wizardLinkShots, wizardModes, wizardStartDistance,
  wizardSteps, wizardTotal, zeroInAim, zeroInStartDistance, zeroInTarget
} from '../../core/ballistics/zeroWizard.js';
import { comboLabel } from '../../core/combos.js';
import { extractShotLink, parseShotLink } from '../../core/shotLink.js';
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
import { geeOf } from './gee.js';
import { switchZero } from './zeroSwitch.js';
import { newTarget } from '../master/targets.js';

const NEW_TARGET = '__new';
const MODAL = 'zeroWizardModal';

// Arbeitsstand (null = zu): { comboId, mode: null (Wahl) | 'new' | 'switch', step, toM (Umstellen: Ziel), atM (Neu: Entfernung),
// shots: [{ x, y }] (aktuelle Serie, mm), past: frühere Serien, selected, extra: { up, right } (nachgedrehte Klicks), zeroReset,
// full, saved (Neu: gespeicherte Entfernung bzw. GEE, sonst null), linkCaliber (Kaliber aus einem eingefügten Link, mm) }
let wz = null;
// „+ Neue Rasterscheibe …“: Stand, mit dem der Assistent nach dem Anlegen weitergeht, und die Scheiben davor
let resume = null;
let view = createPlotView();
let gestures = null;
let armed = false; // „+ Neuer Treffer“: der nächste Tipp setzt immer einen neuen Treffer (wie im Trefferbild)

/* --------------------------------- Daten --------------------------------- */
// shootM = Entfernung, auf die geschossen wird (Umstellen: der Fleck, Neu: die gewählte); label = Schild am Sollpunkt
function context() {
  const combo = wz ? store.customCombos.find(c => c.id === wz.comboId) || null : null;
  if (!combo) return null;
  const optic = opticOf(combo);
  const zeroM = combo.zeroDistanceM;
  const aim = wz.mode === 'switch' ? aimOf(combo, wz.toM) : wz.mode === 'new' ? zeroInAimOf(combo, wz.atM) : null;
  const target = store.targets.find(t => t.id === state.wizardTargetId) || store.targets.find(isGridTarget) || store.targets[0] || null;
  const face = target ? getFaceOf(target) : null;
  return {
    combo, optic, zeroM, aim, target, face, caliber: wz.linkCaliber || parseCaliberMm(combo.caliber) || (face && face.caliber) || 5.6,
    shootM: wz.mode === 'new' ? wz.atM : zeroM, label: wz.mode === 'new' ? zeroInLabel(aim) : aimLabel(aim)
  };
}

const onTarget = () => Boolean(wz) && ((wz.mode === 'switch' && wz.step === 3) || (wz.mode === 'new' && wz.step === 2));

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

// Neu einschießen: Sollpunkt auf atM (Mitte; bei GEE der Hochschuss, gerechnet wie in zeroCompare.js geeInfo)
let newAimCache = null;
function zeroInAimOf(combo, atM) {
  const keys = [combo, atM, store.customWeapons, store.customOptics, store.customAmmo, store.customReticles];
  if (newAimCache && newAimCache.keys.every((k, i) => k === keys[i])) return newAimCache.aim;
  let aim = null;
  if (!combo.zeroGee) aim = zeroInAim(atM);
  else if (atM > 0) {
    const s = buildSetup({ ...combo, zeroDistanceM: combo.zeroDistanceM ?? 100 }, comboRefs());
    const info = s.ok ? geeInfo(s.setup, { checkM: atM }) : null;
    aim = info && info.checkM === atM ? zeroInAim(atM, info) : null;
  }
  newAimCache = { keys, aim };
  return aim;
}

function freshRun(combo, mode = null) {
  const modes = wizardModes(combo);
  const m = mode || (modes.length === 1 ? modes[0] : null);
  const g = combo.zeroGee ? geeOf(combo) : null;
  return {
    comboId: combo.id, mode: m, step: m ? 1 : 0,
    toM: combo.zeroDistanceM > 0 ? wizardStartDistance(combo.zeroDistanceM, distanceOf(combo)) : null,
    atM: zeroInStartDistance(combo, g && g.ok ? g.checkM : null),
    shots: [], past: [], selected: null, extra: { up: 0, right: 0 }, zeroReset: false, full: false, saved: null, linkCaliber: null
  };
}

// Serie und Nachgedrehtes gelten nur für die Ziel-Entfernung, mit der geschossen wurde
function resetSeries() {
  Object.assign(wz, { shots: [], past: [], selected: null, extra: { up: 0, right: 0 }, zeroReset: false, saved: null });
}

function chooseMode(mode) {
  wz.mode = mode;
  wz.step = mode ? 1 : 0;
  resetSeries();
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
  showLinkBox(false);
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
  const { combo, zeroM } = ctx;
  const steps = wz.mode ? wizardSteps(wz.mode) : 0;
  byId('zwStepTitle').textContent = !wz.mode ? 'Was hast du vor?'
    : wz.mode === 'new' ? zeroInStepTitle(wz.step, wz.atM, combo.zeroGee) : wizardStepTitle(wz.step, zeroM);
  const dots = byId('zwDots');
  dots.className = `grid ${steps === 3 ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5`;
  dots.classList.toggle('hidden', !steps);
  dots.replaceChildren(...Array.from({ length: steps }, (_, i) => Object.assign(document.createElement('span'), {
    className: `h-1.5 rounded-full ${i < wz.step ? 'bg-gold-500' : 'bg-tactical-700'}`
  })));
  byId('zwCombo').textContent = comboLine(ctx);
  const section = !wz.mode ? '0' : wz.mode === 'switch' ? String(wz.step) : ['n1', '3', 'n3'][wz.step - 1];
  document.querySelectorAll('[data-zw-step]').forEach(el => el.classList.toggle('hidden', el.dataset.zwStep !== section));
  ({ 0: renderChoice, 1: renderStep1, 2: renderStep2, 3: renderStep3, 4: renderStep4, n1: renderNew1, n3: renderNew3 })[section](ctx);
  byId('zwZeroReset').checked = wz.zeroReset;
  byId('zwNewZeroReset').checked = wz.zeroReset;
  const back = byId('btnZwBack');
  back.textContent = !wz.mode || (wz.step === 1 && wizardModes(combo).length === 1) ? 'Abbrechen' : '‹ Zurück';
  // gespeichert: nur noch „Fertig“ (bzw. „Weiter: umstellen“)
  back.classList.toggle('hidden', Boolean(wz.saved));
  const next = byId('btnZwNext');
  next.classList.toggle('col-span-2', Boolean(wz.saved));
  next.classList.toggle('hidden', !wz.mode);
  next.disabled = !nextEnabled(ctx);
  next.textContent = nextLabel(ctx);
}

function comboLine({ combo, zeroM }) {
  const name = comboLabel(combo, comboRefs());
  if (wz.mode === 'switch') return `${name} · Fleck ${zeroM} m → ${wz.toM ? `${wz.toM} m` : '…'}`;
  if (combo.zeroGee) return `${name} · auf GEE eingeschossen`;
  if (wz.saved) return `${name} · Fleck ${zeroM} m`;
  return `${name} · ${zeroM ? `Fleck bisher ${zeroM} m` : 'noch kein Fleck'}`;
}

function nextEnabled({ aim }) {
  if (!wz.mode || !aim) return false;
  if (wz.mode === 'switch') return wz.step !== 4 || wz.zeroReset;
  if (wz.step === 2) return wz.shots.length >= WIZARD_MIN_SHOTS || wz.past.length > 0;
  if (wz.step === 3) return Boolean(wz.saved) || wz.zeroReset;
  return true;
}

function nextLabel(ctx) {
  const { aim, optic } = ctx;
  if (wz.mode === 'new') {
    if (wz.step === 3) {
      const saveM = zeroInTarget(ctx.combo, aim);
      if (wz.saved) return 'Fertig';
      if (!saveM) return 'Abschließen';
      return aim.gee ? `GEE ${saveM} m speichern` : `Fleck ${saveM} m speichern`;
    }
    const dev = wz.step === 2 ? wizardDeviation(aim, wz.shots, optic) : null;
    return dev && !dev.upClicks && !dev.rightClicks ? 'Sitzt ›' : 'Weiter ›';
  }
  if (wz.step === 4) return `Fleck auf ${wz.toM} m umstellen`;
  if (wz.step === 1) return aim && aim.upClicks ? 'Gedreht ›' : 'Weiter ›';
  if (wz.step === 2) return aim && aim.rightClicks ? 'Gedreht ›' : 'Weiter ›';
  const dev = wizardDeviation(aim, wz.shots, optic);
  return dev && !dev.upClicks && !dev.rightClicks ? 'Passt ›' : 'Weiter ›';
}

function renderChoice({ zeroM }) {
  byId('zwModeSwitchSub').textContent = `Vom Fleck ${zeroM} m auf eine weitere Entfernung: Höhe, Seite, Kontrollschüsse, Fleck umstellen`;
}

function renderNew1({ aim }) {
  const input = byId('zwAtDistance');
  if (document.activeElement !== input) input.value = wz.atM ? String(wz.atM) : '';
  byId('zwPlanText').textContent = zeroInPlanText(aim, wz.atM);
}

function renderNew3(ctx) {
  const { combo, zeroM, aim, optic } = ctx;
  const t = zeroInTotalText(wz.extra, wz.past.length + (wz.shots.length ? 1 : 0));
  byId('zwNewTotal').textContent = t.big;
  byId('zwNewDetail').textContent = t.detail;
  const dev = wizardDeviation(aim, wz.shots, optic);
  byId('zwNewOpen').classList.toggle('hidden', !dev || (!dev.upClicks && !dev.rightClicks) || Boolean(wz.saved));
  const saveM = zeroInTarget(combo, aim);
  byId('zwNewSaveText').textContent = wz.saved ? '' : zeroInSaveText(aim, saveM);
  const dope = !wz.saved && saveM && zeroM ? zeroSwitchDopeText(zeroM, usedDopeCount(combo)) : '';
  byId('zwNewDopeText').textContent = dope;
  byId('zwNewDopeText').classList.toggle('hidden', !dope);
  byId('zwNewZeroReset').closest('label').classList.toggle('hidden', Boolean(wz.saved));
  byId('zwNewDone').classList.toggle('hidden', !wz.saved);
  if (!wz.saved) return;
  byId('zwNewDoneText').textContent = aim.gee ? `Eingeschossen auf GEE ${wz.saved} m.` : `Eingeschossen: Fleck ${wz.saved} m.`;
  const then = byId('btnZwThenSwitch');
  then.classList.toggle('hidden', Boolean(combo.zeroGee));
  then.textContent = `Weiter: auf ${wizardStartDistance(wz.saved, distanceOf(combo))} m umstellen ›`;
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
  const text = wz.mode === 'new' ? zeroInDeviationText : checkDeviationText;
  const d = dev ? text(dev, ctx.aim) : { where: wizardShotHint(ctx.shootM, wz.shots.length), fix: '' };
  byId('zwWhere').textContent = d.where;
  byId('zwFix').textContent = d.fix;
  byId('zwFix').classList.toggle('hidden', !d.fix);
  byId('zwResult').className = `rounded-xl border px-3 py-2 space-y-0.5 ${!dev ? 'border-white/10' : d.fix ? 'border-gold-500/60 bg-gold-500/10' : 'border-emerald-500/60 bg-emerald-500/10'}`;
  const again = byId('btnZwAgain');
  again.classList.toggle('hidden', !d.fix);
  again.textContent = wz.mode === 'new' ? 'Gedreht – neue Serie' : 'Nachgedreht – neue Serie';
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
    R: viewHalf(view), cx: view.cx, cy: view.cy, caliberMm: ctx.caliber, aim, aimLabel: ctx.label,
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

/* ------------------------------ Link einfügen (E4 A) ------------------------------ */
// Antwort der KI-Foto-Auswertung (oder nur der Link): Treffer ersetzen die aktuelle Serie, Scheibe und Kaliber aus dem Link
const LINK_HINT = 'Die ganze KI-Antwort einfügen genügt, die App sucht den Link heraus. Die Treffer ersetzen die aktuelle Serie.';

function showLinkBox(open) {
  byId('zwLinkBox').classList.toggle('hidden', !open);
  byId('btnZwLink').setAttribute('aria-expanded', String(open));
  byId('zwLinkInput').value = '';
  readPastedLink();
}

// Eingefügten Text prüfen: Ergebnis von wizardLinkShots oder null (Hinweis im Feld)
function readPastedLink() {
  const text = byId('zwLinkInput').value.trim();
  const hash = text ? extractShotLink(text) : '';
  const link = hash ? parseShotLink(hash) : null;
  const found = link && link.ok ? wizardLinkShots(link, store.targets) : null;
  byId('zwLinkInfo').textContent = found ? wizardLinkText(found)
    : !text ? LINK_HINT
      : link ? link.error : 'Kein Treffer-Link gefunden. Kopiere die vollständige Antwort der KI und füge sie erneut ein.';
  byId('btnZwLinkApply').disabled = !found;
  return found;
}

function applyPastedLink() {
  const found = readPastedLink();
  if (!wz || !found) return;
  if (found.targetId && found.targetId !== state.wizardTargetId) {
    state.wizardTargetId = found.targetId;
    saveSoon();
  }
  Object.assign(wz, { shots: found.shots, selected: null, linkCaliber: found.caliberMm || wz.linkCaliber });
  armed = false;
  view = createPlotView();
  showLinkBox(false);
  showToast(`Übernommen: ${wizardLinkText(found)}`);
  render();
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
  active: () => onTarget() && Boolean(context()?.face),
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
  if (!ctx || !ctx.aim || !nextEnabled(ctx)) return;
  if (wz.step < wizardSteps(wz.mode)) {
    wz.step += 1;
    if (onTarget()) view = createPlotView();
    byId(MODAL).firstElementChild.scrollTop = 0;
    return render();
  }
  if (wz.mode === 'switch') {
    if (await switchZero(ctx.combo, wz.toM)) closeZeroWizard();
    return;
  }
  // Neu einschießen: speichern (mit „Rückgängig“ im Hinweis), danach bleibt der Assistent für „Weiter: umstellen“ offen
  if (wz.saved) return closeZeroWizard();
  const saveM = zeroInTarget(ctx.combo, ctx.aim);
  if (saveM && !(await switchZero(ctx.combo, saveM))) return;
  if (!wz) return;
  wz.saved = ctx.aim.gee || ctx.aim.atM;
  render();
}

function leaveForNewTarget() {
  resume = { run: wz, targetIds: store.targets.map(t => t.id) };
  hideModal(MODAL);
  wz = null;
  showToast('Leg die Scheibe an und öffne danach den Fleck-Assistenten wieder: Er macht bei den Treffern weiter.');
  newTarget('grid');
}

export function bindZeroWizardEvents() {
  const onClick = (id, fn) => byId(id).addEventListener('click', fn);
  onClick('btnZwClose', closeZeroWizard);
  onClick('btnZwBack', () => {
    if (!wz) return;
    const ctx = context();
    if (!wz.mode || !ctx) return closeZeroWizard();
    if (wz.step === 1) return wizardModes(ctx.combo).length > 1 ? act(() => chooseMode(null))() : closeZeroWizard();
    wz.step -= 1;
    render();
  });
  onClick('btnZwModeNew', act(() => chooseMode('new')));
  onClick('btnZwModeSwitch', act(() => chooseMode('switch')));
  onClick('btnZwThenSwitch', act(() => {
    const ctx = context();
    if (ctx) wz = freshRun(ctx.combo, 'switch');
  }));
  byId('zwAtDistance').addEventListener('input', act(() => {
    const m = toNumberOrNull(byId('zwAtDistance').value, 5, 1000);
    const atM = m === null ? null : Math.round(m);
    if (atM === wz.atM) return;
    wz.atM = atM;
    resetSeries();
  }));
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
  onClick('btnZwLink', () => {
    if (!wz) return;
    const open = byId('zwLinkBox').classList.contains('hidden');
    showLinkBox(open);
    if (open) byId('zwLinkInput').focus();
  });
  byId('zwLinkInput').addEventListener('input', readPastedLink);
  onClick('btnZwLinkApply', applyPastedLink);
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
    showToast(`${wz.mode === 'new' ? 'Gedreht' : 'Nachgedreht'}: ${clicksDirText(dev.upClicks, dev.rightClicks)}. Schieß jetzt die nächste Serie.`);
  }));
  ['zwZeroReset', 'zwNewZeroReset'].forEach(id => byId(id).addEventListener('change', act(() => { wz.zeroReset = byId(id).checked; })));
  gestures = bindPlotGestures(byId('zwTargetWrap'), GESTURES);
}
