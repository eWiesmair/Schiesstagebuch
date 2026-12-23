// Ballistik-Ansicht: Abgleich (Truing) aus den Messpunkten – Vorschau, Übernehmen, Rückgängig.
import { gridRanges, holdOutput, usableClick } from '../../core/ballistics/hold.js';
import { buildSetup, computeShots } from '../../core/ballistics/shots.js';
import {
  fitTruing, predictUpMrad, sameTruing, setupWith, truingKind, truingRecord, usablePoints
} from '../../core/ballistics/truing.js';
import { comboLabel, sanitizeDope, sanitizeTruing } from '../../core/combos.js';
import { formatDayMonth, formatFixed, formatShortDate, plural } from '../../core/format.js';
import { opticUnit, unitMrad, unitShort } from '../../core/optics.js';
import { comboRefs, saveCombo } from '../comboStore.js';
import { showToast } from '../dialogs.js';
import { addLine, byId } from '../dom.js';
import { hideModal, showModal } from '../modal.js';
import { refreshView } from '../router.js';
import { currentCombo, gridOf, opticOf, state, weatherLine, weatherOf } from './calcState.js';
import { getTodayIso } from '../../core/model.js';

/* ------------------------ Abgleich (Truing) ------------------------ */
// Genau ein Wert wird an die Messpunkte angepasst: die wirksame V0 – bei gemessener V0 ein Faktor auf den BC.
// Vorschau (Rest je Punkt, Tafel vorher/nachher) → Übernehmen; Rückgängig stellt den vorigen Stand her.
const isTrueDialogOpen = () => !byId('balTrueModal').classList.contains('hidden');
const signed = (n, digits = 2) => (Math.abs(n) < 0.5 * 10 ** -digits ? formatFixed(0, digits) : `${n > 0 ? '+' : '−'}${formatFixed(Math.abs(n), digits)}`);
export const pointsText = (n) => `${plural(n, 'Messpunkt', 'Messpunkten')}`;
let trueFit = null;

// „V0 312 m/s“ bzw. „BC 0,102 (× 0,85)“ (ohne Rechen-Grundlage nur „BC × 0,85“)
export function truingValueText(truing, baseSetup) {
  if (truing.kind === 'bc' && !(baseSetup && baseSetup.bc)) return `BC × ${formatFixed(truing.bcFactor, 2)}`;
  return truing.kind === 'bc'
    ? `BC ${formatFixed(baseSetup.bc * truing.bcFactor, 3)} (× ${formatFixed(truing.bcFactor, 2)})`
    : `V0 ${formatFixed(truing.v0, 0)} m/s`;
}
const baseValueText = (kind, baseSetup) => (kind === 'bc' ? `BC ${formatFixed(baseSetup.bc, 3)}` : `V0 ${formatFixed(baseSetup.v0Ref, 0)} m/s`);

function trueContext() {
  const combo = currentCombo();
  if (!combo) return null;
  const s = buildSetup(combo, comboRefs());
  return s.ok ? { combo, ...s, kind: truingKind(combo), optic: opticOf(combo) } : null;
}

export function renderTrueBox(combo) {
  const info = byId('balTrueInfo');
  const s = buildSetup(combo, comboRefs());
  const usable = s.ok ? usablePoints(combo.dope, combo.zeroDistanceM).length : 0;
  byId('btnBalTrue').disabled = !s.ok || (!usable && !combo.truing);
  byId('btnBalTrue').textContent = combo.truing ? 'Abgleich ansehen' : 'Abgleichen';
  if (!s.ok) info.textContent = 'Abgleich erst, wenn die Kombination vollständig ist.';
  else if (s.truing) info.textContent = `Abgeglichen am ${formatShortDate(s.truing.at)} aus ${pointsText(s.truing.points)}: rechnet mit ${truingValueText(s.truing, s.baseSetup)} statt ${baseValueText(s.truing.kind, s.baseSetup)}.`;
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
    chk.setAttribute('aria-label', atZero ? `Punkt ${p.distanceM} m liegt auf der Fleck-Entfernung` : `Punkt ${p.distanceM} m vom ${formatShortDate(p.date)} verwenden`);
    box.appendChild(chk);
    cell(tr, formatDayMonth(p.date), 'text-left');
    cell(tr, String(p.distanceM));
    cell(tr, formatFixed(p.upMrad, 2));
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
  const record = truingRecord(fit, null, getTodayIso());
  line(`Ergebnis aus ${pointsText(fit.used)}: ${fit.kind === 'bc' ? 'BC' : 'V0'} angepasst`, 'font-semibold text-white');
  if (fit.kind === 'bc') {
    line(`V0 ${formatFixed(ctx.baseSetup.v0Ref, 0)} m/s (gemessen, bleibt)`);
    line(`BC ${formatFixed(ctx.baseSetup.bc, 3)} → ${formatFixed(ctx.baseSetup.bc * fit.value, 3)} (× ${formatFixed(fit.value, 2)})`, 'text-gold-300 font-semibold');
  } else {
    line(`V0 ${formatFixed(fit.baseValue, 0)} → ${formatFixed(fit.value, 0)} m/s (${signed(fit.deviation * 100, 1)} %)`, 'text-gold-300 font-semibold');
    line(`BC ${formatFixed(ctx.baseSetup.bc, 3)} (Packung, bleibt)`);
  }
  const click = usableClick(ctx.optic);
  const clickMrad = click ? click * unitMrad(ctx.optic.unit) : null;
  line(`Rest: max. ${formatFixed(fit.maxRest, 2)} mrad${clickMrad ? (fit.maxRest < clickMrad / 2 ? ' (unter ½ Klick)' : ` (${formatFixed(fit.maxRest / clickMrad, 1)} Klicks)`) : ''}`);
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
  const u = unitShort(opticUnit(ctx.optic));
  const byClicks = !!usableClick(ctx.optic);
  addLine(wrap, 'Schusstafel vorher / nachher (Höhe)', 'text-sm font-semibold text-white');
  const table = document.createElement('table');
  table.className = 'w-full text-sm tabular-nums';
  table.innerHTML = `<thead><tr class="text-[11px] text-slate-400 text-right"><th class="text-left font-semibold px-1">m</th><th class="font-semibold px-1">bisher ${byClicks ? 'Kl.' : u}</th><th class="font-semibold px-1">abgeglichen</th><th class="font-semibold px-1">Δ</th></tr></thead>`;
  const body = document.createElement('tbody');
  const fmt = (row) => {
    if (!row) return { text: '–', n: null };
    const o = holdOutput(row, ctx.optic, { mode: 'turret' }).elevation;
    if (byClicks && o.clicks !== null) return { text: `${o.clicks > 0 ? '▲' : o.clicks < 0 ? '▼' : ''}${Math.abs(o.clicks)}`, n: o.clicks };
    return { text: formatFixed(o.value), n: o.value };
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
  addLine(wrap, `Bei ${weatherLine(w)}, ohne Wind${state.lookAngleDeg ? `, Winkel ${formatFixed(state.lookAngleDeg, 0)}°` : ''}.`, 'text-[11px] text-slate-400');
}

function renderTrueDialog() {
  const ctx = trueContext();
  if (!ctx) { closeTrueDialog(); return; }
  byId('balTrueCombo').textContent = comboLabel(ctx.combo, comboRefs());
  const fit = fitTruing(ctx.baseSetup, ctx.combo.dope, ctx.kind, ctx.setup);
  trueFit = fit.ok ? fit : null;
  renderTruePoints(ctx, fit);
  renderTrueResult(ctx, fit);
  renderTrueTable(ctx, fit);
  const already = fit.ok && ctx.truing && sameTruing(ctx.truing, truingRecord(fit, null, getTodayIso()));
  byId('btnBalTrueApply').disabled = !fit.ok || already;
  byId('btnBalTrueUndo').disabled = !ctx.combo.truing;
}

function openTrueDialog() {
  if (!trueContext()) return;
  showModal('balTrueModal', { dismiss: closeTrueDialog });
  renderTrueDialog();
  byId('btnBalTrueClose').focus({ preventScroll: true });
}

function closeTrueDialog() {
  hideModal('balTrueModal');
  trueFit = null;
}

async function toggleTruePoint(pointId, use) {
  const combo = currentCombo();
  if (!combo) return;
  const saved = saveCombo({ ...combo, dope: sanitizeDope((combo.dope || []).map(p => (p.id === pointId ? { ...p, use } : p))) });
  refreshView('ballistics');
  renderTrueDialog();
  await saved;
}

async function applyTrue() {
  const ctx = trueContext();
  if (!ctx || !trueFit) return;
  const truing = sanitizeTruing(truingRecord(trueFit, ctx.combo.truing, getTodayIso()));
  const saved = saveCombo({ ...ctx.combo, truing });
  closeTrueDialog();
  refreshView('ballistics');
  showToast(`Abgleich übernommen: ${truingValueText(truing, ctx.baseSetup)}`);
  await saved;
}

async function undoTrue() {
  const combo = currentCombo();
  if (!combo || !combo.truing) return;
  const prev = combo.truing.prev ? sanitizeTruing({ ...combo.truing.prev, prev: null }) : null;
  const saved = saveCombo({ ...combo, truing: prev });
  refreshView('ballistics');
  if (isTrueDialogOpen()) renderTrueDialog();
  showToast(prev ? 'Vorheriger Abgleich wiederhergestellt' : 'Abgleich zurückgenommen – rechnet wieder ohne Abgleich');
  await saved;
}

export function bindTruingEvents() {
  byId('btnBalTrue').addEventListener('click', openTrueDialog);
  byId('btnBalTrueClose').addEventListener('click', closeTrueDialog);
  byId('btnBalTrueX').addEventListener('click', closeTrueDialog);
  byId('btnBalTrueApply').addEventListener('click', applyTrue);
  byId('btnBalTrueUndo').addEventListener('click', undoTrue);
  byId('balTruePts').addEventListener('change', (e) => { const c = e.target.closest('[data-use]'); if (c) toggleTruePoint(c.dataset.use, c.checked); });
}
