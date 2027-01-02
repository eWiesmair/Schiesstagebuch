// Eintrag › Trefferbild › „Für die Ballistik“ (Funktion „Ballistik“, Phase 3): aus Distanz, Lage der Gruppe und den
// bei diesem Training gedrehten Klicks einen Messpunkt an einer Kombination speichern (ersetzt einen früheren
// Punkt desselben Eintrags). Wetter = Fleck-Wetter der Kombination, weil der Eintrag keines kennt.
import { entryDopePoint, entryGroup, entryPointOf, putEntryPoint, rankCombosForEntry } from '../core/ballistics/entryDope.js';
import { holdOutput, usableClick } from '../core/ballistics/hold.js';
import { buildSetup, computeShots } from '../core/ballistics/shots.js';
import { comboLabel } from '../core/combos.js';
import { opticUnit, unitMrad, unitShort } from '../core/optics.js';
import { toNumberOrNull } from '../core/util.js';
import { computeGroupStats, getPlotFace, isSightCorrectionWeapon, MOA_PER_MRAD, normalizeShotPlots } from '../core/shotPlot.js';
import { store } from '../store.js';
import { comboRefs, saveCombo } from './comboStore.js';
import { showToast } from './dialogs.js';
import { byId, setChipOn } from './dom.js';
import { formatFixed } from '../core/format.js';
import { checkAim, checkDeviation } from '../core/ballistics/zeroCheck.js';
import { aimLabel, checkAimText, checkDeviationText } from '../core/ballistics/text.js';

// check: „Kontrolle nach dem Drehen“ (Nutzer 2027-01-01, F3 A, F4 A) – an/aus und „gedreht für … m“, nur solange der
// Eintrag offen ist (nicht gespeichert); Start 100 m
const CHECK_START_M = 100;
const ed = { sessionId: null, comboId: null, check: { on: false, dialM: CHECK_START_M } };
let onCheckChange = () => {};

function context() {
  const state = store.viewState;
  const sessionId = store.viewEntryId;
  const combo = store.customCombos.find(c => c.id === ed.comboId) || null;
  if (!state || !combo) return null;
  const optic = comboRefs().optics.find(o => o.id === combo.opticId) || null;
  const unit = opticUnit(optic);
  const click = usableClick(optic);
  return {
    state, sessionId, combo, optic, unit,
    isClicks: !!click,
    // 1 eingegebene Einheit in mrad
    stepMrad: (click || 1) * unitMrad(unit),
    group: entryGroup(state),
    existing: entryPointOf(combo, sessionId)
  };
}

// Rechnerwert (Turm) für die Distanz mit dem Fleck-Wetter – Vorbelegung
function calcValue(ctx) {
  const s = buildSetup(ctx.combo, comboRefs());
  if (!s.ok) return null;
  const r = computeShots(s.setup, { ranges: [ctx.group.distanceM], weather: s.setup.zeroWeather });
  const row = r.ok ? r.rows[0] : null;
  if (!row) return null;
  const o = holdOutput(row, ctx.optic, { mode: 'turret' }).elevation;
  return ctx.isClicks ? o.clicks : o.value;
}

function readPoint(ctx) {
  const v = toNumberOrNull(byId('entryDopeValue').value, -3000, 3000);
  if (v === null || ctx.group.reason) return null;
  return entryDopePoint({ state: ctx.state, sessionId: ctx.sessionId, combo: ctx.combo, group: ctx.group, clicks: v, clickMrad: ctx.stepMrad, isClicks: ctx.isClicks });
}

function updateNeed(ctx) {
  const p = readPoint(ctx);
  const atZero = ctx.group.distanceM === ctx.combo.zeroDistanceM;
  byId('entryDopeNeed').textContent = atZero
    ? 'Die Distanz entspricht der Fleck-Entfernung. Die Höhe ist dort immer 0, ein Messpunkt ist daher nicht aussagekräftig.'
    : p ? `Nötig: ${formatFixed(p.upMrad, 2)} mrad${ctx.unit === 'moa' ? ` (${formatFixed(p.upMrad * MOA_PER_MRAD, 2)} MOA)` : ''}` : 'Bitte gib die Höhe als Zahl ein.';
  byId('btnEntryDope').disabled = !p || atZero;
}

// Eingaben (Kombination, Vorbelegung) neu setzen
function fillForm(ctx) {
  const u = unitShort(ctx.unit);
  byId('entryDopeValueLabel').textContent = ctx.isClicks ? `Gedreht bei diesem Training (Klicks, + = hoch)` : `Korrektur bei diesem Training (${u}, gedreht + gehalten, + = hoch)`;
  const v = ctx.existing
    ? (ctx.isClicks && ctx.existing.clicks !== null ? ctx.existing.clicks : (ctx.existing.upMrad + (ctx.existing.offsetCm * 10) / ctx.existing.distanceM) / ctx.stepMrad)
    : calcValue(ctx);
  byId('entryDopeValue').value = v === null || v === undefined ? '' : ctx.isClicks ? String(Math.round(v)) : formatFixed(v, 2);
}

function renderInfo(ctx) {
  const g = ctx.group;
  const z = ctx.combo;
  const wx = `${formatFixed(z.zeroTempC ?? 15, 0)} °C · ${formatFixed(z.zeroPressureHpa ?? 1013.25, 0)} hPa`;
  byId('entryDopeInfo').textContent = [
    `${g.distanceM} m`,
    g.offsetCm ? `Gruppe ${formatFixed(Math.abs(g.offsetCm), 1)} cm ${g.offsetCm > 0 ? 'hoch' : 'tief'} (${g.count} Treffer)` : `Gruppe mittig (${g.count} Treffer)`,
    `Wetter: Fleck-Wetter der Kombination (${wx})`,
    ctx.existing ? `bereits übernommen: nötig ${formatFixed(ctx.existing.upMrad, 2)} mrad – Speichern ersetzt ihn` : ''
  ].filter(Boolean).join(' · ');
  byId('btnEntryDope').textContent = ctx.existing ? 'Messpunkt ersetzen' : 'Als Messpunkt übernehmen';
}

/** Block unter dem Trefferbild: nur mit Funktion „Ballistik“, Kombinationen und Visier-Waffe. */
export function renderEntryDope() {
  const box = byId('entryDope');
  const state = store.viewState;
  const show = !!state && store.ballisticsEnabled && store.customCombos.length > 0 && isSightCorrectionWeapon(state);
  box.classList.toggle('hidden', !show);
  if (!show) return;
  if (ed.sessionId !== store.viewEntryId || !store.customCombos.some(c => c.id === ed.comboId)) {
    if (ed.sessionId !== store.viewEntryId) ed.check = { on: false, dialM: CHECK_START_M };
    ed.sessionId = store.viewEntryId;
    const withPoint = store.customCombos.find(c => entryPointOf(c, ed.sessionId));
    ed.comboId = (withPoint || rankCombosForEntry(store.customCombos, state)[0]).id;
  }
  const select = byId('entryDopeCombo');
  select.innerHTML = '';
  rankCombosForEntry(store.customCombos, state).forEach(c => {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = comboLabel(c, comboRefs());
    select.appendChild(o);
  });
  select.value = ed.comboId;
  const ctx = context();
  const missing = ctx.group.reason;
  byId('entryDopeMissing').classList.toggle('hidden', !missing);
  byId('entryDopeForm').classList.toggle('hidden', !!missing);
  renderCheck(ctx);
  if (missing) {
    byId('entryDopeMissing').textContent = missing === 'distance'
      ? 'Trage für einen Messpunkt die Distanz des Trainings ein (z. B. „100 m“).'
      : 'Für einen Messpunkt sind mindestens 3 Treffer mit Lage im Trefferbild erforderlich.';
    return;
  }
  fillForm(ctx);
  renderInfo(ctx);
  updateNeed(ctx);
}

/* ------------------------- Kontrolle nach dem Drehen ------------------------- */
// Sollpunkt (mm, + = rechts bzw. hoch) und Lage der Gruppe dazu, oder null (aus, ohne Klickwert, nicht erreichbar)
function checkOf(ctx) {
  if (!ctx || ctx.group.reason || !ctx.isClicks) return null;
  const s = buildSetup(ctx.combo, comboRefs());
  if (!s.ok) return null;
  const aim = checkAim(s.setup, { atM: ctx.group.distanceM, dialM: ed.check.dialM });
  if (!aim) return { aim: null, dev: null };
  const face = getPlotFace(ctx.state);
  const g = face ? computeGroupStats(normalizeShotPlots(ctx.state.shotPlots, ctx.state.rounds)) : null;
  return { aim, dev: checkDeviation(aim, g, ctx.optic) };
}

/** Sollpunkt fürs Trefferbild des Eintrags ({ x, y } in mm, label: Schild) oder null, wenn die Kontrolle aus ist. */
export function entryCheckMark() {
  const show = !!store.viewState && store.ballisticsEnabled && isSightCorrectionWeapon(store.viewState);
  if (!show || !ed.check.on || ed.sessionId !== store.viewEntryId) return null;
  const c = checkOf(context());
  return c && c.aim ? { x: c.aim.rightCm * 10, y: c.aim.upCm * 10, label: aimLabel(c.aim) } : null;
}

/** Trefferbild neu zeichnen, wenn sich die Kontrolle ändert (ui/entryView.js). */
export function setEntryCheckListener(fn) {
  onCheckChange = fn;
}

function renderCheck(ctx) {
  const avail = Boolean(ctx && !ctx.group.reason && ctx.isClicks);
  byId('entryCheck').classList.toggle('hidden', !avail);
  if (!avail) return;
  const btn = byId('btnEntryCheck');
  setChipOn(btn, ed.check.on);
  byId('entryCheckBody').classList.toggle('hidden', !ed.check.on);
  if (!ed.check.on) return;
  const input = byId('entryCheckDial');
  if (document.activeElement !== input) input.value = ed.check.dialM ? String(ed.check.dialM) : '';
  const c = checkOf(ctx);
  const aimText = !ed.check.dialM
    ? 'Bitte gib die Entfernung ein, für die du gedreht hast (z. B. 100).'
    : c && c.aim ? `${checkAimText(c.aim)}.` : `Keine Rechnung für ${ed.check.dialM} m möglich.`;
  const d = c && c.aim ? checkDeviationText(c.dev, c.aim) : { where: '', fix: '' };
  byId('entryCheckAim').textContent = aimText;
  byId('entryCheckWhere').textContent = d.where;
  byId('entryCheckWhere').classList.toggle('hidden', !d.where);
  byId('entryCheckFix').textContent = d.fix;
  byId('entryCheckFix').classList.toggle('hidden', !d.fix);
}

function changeCheck(change) {
  change();
  renderCheck(context());
  onCheckChange();
}

async function saveEntryDope() {
  const ctx = context();
  const p = ctx ? readPoint(ctx) : null;
  if (!p || ctx.group.distanceM === ctx.combo.zeroDistanceM) return;
  const next = putEntryPoint(ctx.combo, p);
  const saved = saveCombo(next);
  renderEntryDope();
  showToast(`Messpunkt ${p.distanceM} m ${ctx.existing ? 'ersetzt' : 'gespeichert'}`);
  await saved;
}

export function bindEntryDopeEvents() {
  byId('entryDopeCombo').addEventListener('change', (e) => {
    ed.comboId = e.target.value;
    renderEntryDope();
    onCheckChange();
  });
  byId('btnEntryCheck').addEventListener('click', () => changeCheck(() => { ed.check.on = !ed.check.on; }));
  byId('entryCheckDial').addEventListener('input', (e) => changeCheck(() => {
    const m = toNumberOrNull(e.target.value, 1, 3000);
    ed.check.dialM = m === null ? null : Math.round(m);
  }));
  byId('entryDopeValue').addEventListener('input', () => { const ctx = context(); if (ctx && !ctx.group.reason) updateNeed(ctx); });
  byId('btnEntryDope').addEventListener('click', saveEntryDope);
}
