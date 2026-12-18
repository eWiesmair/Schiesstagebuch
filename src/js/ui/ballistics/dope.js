// Ballistik-Ansicht: Messpunkte („Treffer bestätigen“) an der Kombination.
import { dopeSourceLabel } from '../../core/ballistics/entryDope.js';
import { holdOutput, usableClick } from '../../core/ballistics/hold.js';
import { weatherClock } from '../../core/ballistics/weather.js';
import { addDopePoint, dopeNeededMrad, removeDopePoint } from '../../core/combos.js';
import { formatFixed } from '../../core/format.js';
import { restoreRemoved } from '../../core/masterRemoval.js';
import { toNumberOrNull, unitShort } from '../../core/optics.js';
import { MOA_PER_MRAD } from '../../core/shotPlot.js';
import { store } from '../../store.js';
import { deleteWithUndo, showToast } from '../dialogs.js';
import { persist } from '../master/common.js';
import { byId } from '../dom.js';
import { currentCombo, distanceOf, opticOf, state, weatherLine, weatherOf } from './calcState.js';
import { compute, renderBallisticsView } from './view.js';

/* ------------------------ Messpunkte („Treffer bestätigen“) ------------------------ */
// Ein Messpunkt hält fest, welche Höhe auf einer Entfernung wirklich nötig war (gedreht + Lage der Gruppe),
// mit Wetter und Winkel des Rechners. Gespeichert an der Kombination (abgeglichen, im Backup).
export const dp = { unit: 'clicks', dir: -1 };
const isDopeDialogOpen = () => !byId('balDopeModal').classList.contains('hidden');
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const dayText = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
// 1 Einheit der Optik in mrad
export const unitMrad = (unit) => (unit === 'moa' ? 1 / MOA_PER_MRAD : 1);
// Prisma (Absehen „nur halten“) und Optiken ohne Klickwert: Eingabe nur als Winkel
export const clickOf = usableClick;

// Kombinationen speichern (mit Fehlerhinweis); false = nicht gespeichert
export const saveCombos = () => persist('customCombos', store.customCombos);

export function renderDope(combo) {
  const list = byId('balDopeList');
  const points = [...(combo.dope || [])].reverse();
  byId('balDopeCount').textContent = points.length ? `${points.length} gespeichert` : '';
  list.innerHTML = '';
  const entryIds = new Set(store.sessions.map(s => s.id));
  points.forEach(p => {
    const li = document.createElement('li');
    li.className = 'flex items-center gap-2 py-2';
    li.dataset.point = p.id;
    const text = document.createElement('div');
    text.className = 'min-w-0 flex-1';
    const main = document.createElement('div');
    main.className = 'text-slate-200 tabular-nums';
    main.textContent = `${p.distanceM} m · nötig ${formatFixed(p.upMrad, 2)} mrad${p.clicks !== null ? ` (${p.clicks > 0 ? '▲' : p.clicks < 0 ? '▼' : ''}${Math.abs(p.clicks)} Kl. gedreht)` : ''}`;
    const sub = document.createElement('div');
    sub.className = 'text-[11px] text-slate-400';
    sub.textContent = [
      dayText(p.date),
      p.offsetCm ? `Gruppe ${formatFixed(Math.abs(p.offsetCm), 1)} cm ${p.offsetCm > 0 ? 'hoch' : 'tief'}` : '',
      p.tempC !== null ? `${formatFixed(p.tempC, 0)} °C` : '',
      p.pressureHpa !== null ? `${formatFixed(p.pressureHpa, 0)} hPa` : '',
      p.lookAngleDeg ? `Winkel ${formatFixed(p.lookAngleDeg, 0)}°` : '',
      dopeSourceLabel(p, id => entryIds.has(id)),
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

export function renderDopeDialog() {
  const ctx = dopeContext();
  if (!ctx) return;
  const u = unitShort(ctx.unit);
  if (!ctx.click) dp.unit = 'angle';
  byId('balDopeModalTitle').textContent = `Treffer bestätigen · ${ctx.dist} m`;
  const o = ctx.row ? holdOutput(ctx.row, ctx.optic, { mode: 'turret' }).elevation : null;
  byId('balDopeCalc').textContent = ctx.atZero
    ? 'Das ist die Fleck-Entfernung – dort ist die Höhe immer 0, ein Messpunkt sagt hier nichts aus.'
    : o ? `Rechner: ${o.value >= 0 ? '▲' : '▼'} ${o.clicks !== null ? `${Math.abs(o.clicks)} Klicks (${formatFixed(Math.abs(o.value))} ${u})` : `${formatFixed(Math.abs(o.value))} ${u}`}` : 'Für diese Entfernung gibt es keine Rechnung.';
  // Ohne Klicks bleibt nur der Winkel: keine Umschaltung, Eingabe = Korrektur (gedreht + gehalten)
  byId('balDopeUnit').classList.toggle('hidden', !ctx.click);
  byId('balDopeValueName').textContent = ctx.click ? 'Gedreht' : `Korrektur in ${u} (gedreht + gehalten)`;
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
    + ` · Winkel ${formatFixed(state.lookAngleDeg, 0)}° · ${dayText(todayIso())}`;
  updateDopeNeed(ctx);
}

export function updateDopeNeed(ctx = dopeContext()) {
  const r = ctx ? readDope(ctx) : null;
  const u = unitShort(ctx ? ctx.unit : 'mrad');
  byId('balDopeNeed').textContent = r
    ? `Nötig: ${formatFixed(r.upMrad, 2)} mrad${ctx.unit === 'moa' ? ` (${formatFixed(r.upMrad * MOA_PER_MRAD, 2)} ${u})` : ''}${ctx.click ? ` · ${formatFixed(r.upMrad / (ctx.click * unitMrad(ctx.unit)), 1)} Klicks` : ''}`
    : 'Bitte die Höhe als Zahl eingeben.';
  byId('btnBalDopeSave').disabled = !r || ctx.atZero;
}

// Vorbelegt mit der Rechnung (Turm), damit am Stand nur die Abweichung zu ändern ist
export function openDopeDialog() {
  const ctx = dopeContext();
  if (!ctx) return;
  dp.unit = ctx.click ? 'clicks' : 'angle';
  dp.dir = -1;
  const o = ctx.row ? holdOutput(ctx.row, ctx.optic, { mode: 'turret' }).elevation : null;
  byId('balDopeValue').value = !o ? '' : dp.unit === 'clicks' && o.clicks !== null ? String(o.clicks) : formatFixed(o.value, 1);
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
export function switchDopeUnit(unit) {
  const ctx = dopeContext();
  if (!ctx || unit === dp.unit || (unit === 'clicks' && !ctx.click)) return;
  const v = toNumberOrNull(byId('balDopeValue').value, -3000, 3000);
  if (v !== null) byId('balDopeValue').value = unit === 'clicks' ? String(Math.round(v / ctx.click)) : formatFixed(v * ctx.click, 2);
  dp.unit = unit;
  renderDopeDialog();
}

export async function saveDopeDialog() {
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

export function confirmDeleteDope(pointId) {
  const combo = currentCombo();
  const p = combo && (combo.dope || []).find(x => x.id === pointId);
  if (!p) return;
  const index = combo.dope.indexOf(p);
  // Kombination im Store durch next(alt) ersetzen und speichern; false = Kombination nicht mehr da
  const update = (next) => {
    const fresh = store.customCombos.find(c => c.id === combo.id);
    if (!fresh) return false;
    const changed = next(fresh);
    store.customCombos = store.customCombos.map(c => (c.id === changed.id ? changed : c));
    renderBallisticsView();
    return saveCombos();
  };
  deleteWithUndo({
    title: 'Messpunkt löschen?',
    message: `Messpunkt ${p.distanceM} m vom ${dayText(p.date)} löschen?`,
    done: 'Messpunkt gelöscht',
    undone: 'Messpunkt wiederhergestellt',
    remove: () => update(c => removeDopePoint(c, pointId)),
    undo: () => update(c => ({ ...c, dope: restoreRemoved(c.dope, p, index) }))
  });
}
