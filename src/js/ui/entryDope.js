// Eintrag › Trefferbild › „Für die Ballistik“ (Funktion „Ballistik“, Phase 3): aus Distanz, Lage der Gruppe und den
// bei diesem Training gedrehten Klicks einen Messpunkt an einer Kombination speichern (ersetzt einen früheren
// Punkt desselben Eintrags). Wetter = Fleck-Wetter der Kombination, weil der Eintrag keines kennt.
import { entryDopePoint, entryGroup, entryPointOf, putEntryPoint, rankCombosForEntry } from '../core/ballistics/entryDope.js';
import { holdOutput, usableClick } from '../core/ballistics/hold.js';
import { buildSetup, computeShots } from '../core/ballistics/shots.js';
import { comboLabel } from '../core/combos.js';
import { opticUnit, unitMrad, unitShort } from '../core/optics.js';
import { toNumberOrNull } from '../core/util.js';
import { isSightCorrectionWeapon, MOA_PER_MRAD } from '../core/shotPlot.js';
import { store } from '../store.js';
import { comboRefs, saveCombo } from './comboStore.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { formatFixed } from '../core/format.js';

const ed = { sessionId: null, comboId: null };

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
  });
  byId('entryDopeValue').addEventListener('input', () => { const ctx = context(); if (ctx && !ctx.group.reason) updateNeed(ctx); });
  byId('btnEntryDope').addEventListener('click', saveEntryDope);
}
