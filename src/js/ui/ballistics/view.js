// Ballistik-Ansicht: Rechner (Eingaben, Vergrößerung, Klicks, Wind-Uhr), Ergebnis-Kästen und Schusstafel.
// Oben Kombination und Entfernung, darunter Wind/Wetter/Erddrehung als eine zugeklappte Zeile, dann Ausgabe, Ergebnis und Absehen.
import { dopeTableRow } from '../../core/ballistics/dopeCard.js';
import {
  availableModes, elevationMarks, gridRanges, holdLimitRange, holdOutput, magRange, OUTPUT_MODE_LABELS, opticReticle, sfpMags, sfpTable, usableClick, windText
} from '../../core/ballistics/hold.js';
import { drawableReticle, reticleExtent } from '../../core/ballistics/reticleDraw.js';
import { computeShots, resultNotes } from '../../core/ballistics/shots.js';
import {
  causeText, combinedHoldText, combinedTurretPart, heightCauses, holdBoxText, holdLimitText, holdOnlyText, huntMagText, magText, pointsText, sideCauses, truingValueText, turretBoxText, windPerMsText, windShortText
} from '../../core/ballistics/text.js';
import { weatherClock } from '../../core/ballistics/weather.js';
import { comboLabel } from '../../core/combos.js';
import { formatFixed, formatShortDate } from '../../core/format.js';
import { mradToUnit, unitShort } from '../../core/optics.js';
import { store } from '../../store.js';
import { comboRefs } from '../comboStore.js';
import { addLine, byId, setChipOn } from '../dom.js';
import { combos, compute, currentCombo, directionLine, distanceOf, gridOf, holdLimitOf, magOf, modeOf, opticOf, scaleOf, sfpOf, shotConditions, state, weatherLine, weatherOf, weatherText } from './calcState.js';
import { renderDirectionInputs } from './direction.js';
import { renderDope } from './dope.js';
import { geeLine, renderGeeStale } from './gee.js';
import { hideReticle, renderReticle } from './reticle.js';
import { renderTrueBox } from './truing.js';

/* ------------------------------- Darstellung ------------------------------- */
export function renderBallisticsView() {
  const empty = byId('balEmpty');
  const main = byId('balMain');
  const combo = store.ballisticsEnabled ? currentCombo() : null;
  if (!combo) {
    empty.classList.remove('hidden');
    main.classList.add('hidden');
    byId('balEmptyText').textContent = store.ballisticsEnabled
      ? 'Noch keine Kombination angelegt. Lege in den Stammdaten Waffe, Optik und Munition an und verbinde sie zu einer Kombination.'
      : 'Die Funktion „Ballistik“ ist ausgeschaltet. Du kannst sie unter Einstellungen → Funktionen einschalten.';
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
  const gee = geeLine(combo);
  byId('balGee').textContent = gee;
  byId('balGee').classList.toggle('hidden', !gee);
  renderGeeStale(byId('balGeeStale'), combo);

  const grid = gridOf(combo);
  byId('balDistance').value = String(distanceOf(combo));

  byId('balWindSpeed').value = formatFixed(state.windSpeed);
  byId('balWindText').textContent = windText(state.windSpeed, state.windClock);
  renderClock();

  const w = weatherOf(combo);
  byId('balTemp').value = formatFixed(w.tempC, 0);
  byId('balPressure').value = formatFixed(w.pressureHpa, 0);
  byId('balHumidity').value = formatFixed(w.humidity, 0);
  byId('balAngle').value = formatFixed(state.lookAngleDeg, 0);
  const direction = directionLine();
  byId('balWeatherSummary').textContent = `Wetter ${weatherText(w)}`
    + (state.lookAngleDeg ? ` · Winkel ${formatFixed(state.lookAngleDeg, 0)}°` : '')
    + (direction ? ` · ${direction}` : '');
  // Zeile gold, sobald Wind oder Winkel vom Startwert 0 abweichen: dann rechnet der Rechner mehr als die Entfernung
  const changed = state.windSpeed > 0 || state.lookAngleDeg !== 0;
  byId('balWindSummary').textContent = windShortText(state.windSpeed, state.windClock);
  byId('balWindSummary').classList.toggle('text-gold-300', state.windSpeed > 0);
  byId('balWindSummary').classList.toggle('text-white', !(state.windSpeed > 0));
  byId('balWeather').classList.toggle('border-gold-500/50', changed);
  byId('balWeather').classList.toggle('border-white/10', !changed);
  renderDirectionInputs();
  byId('balWeatherSource').textContent = state.weatherAt
    ? `Wetter von ${weatherClock(state.weatherAt)} Uhr (~1 km) – änderbar.`
    : w.fromZero ? 'Fleck-Wetter der Kombination. „Wetter abrufen“ lädt die aktuellen Werte für deinen Standort.' : 'Eigene Eingabe.';
  byId('balWeatherCredit').classList.toggle('hidden', !state.weatherAt);
  byId('btnBalZeroWeather').classList.toggle('hidden', w.fromZero);

  const optic = opticOf(combo);
  const modeWrap = byId('balMode');
  modeWrap.innerHTML = '';
  // Absehen „nur halten“ (Prisma mit VEP-CDR): keine Wahl Turm/Absehen/Kombiniert
  modeWrap.classList.toggle('hidden', Boolean(optic) && opticReticle(optic).holdOnly);
  const modes = optic ? availableModes(optic) : ['turret'];
  const mode = optic ? modeOf(combo, optic) : 'turret';
  Object.entries(OUTPUT_MODE_LABELS).forEach(([key, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mode = key;
    b.disabled = !modes.includes(key);
    b.className = 'chip !min-h-[36px] text-sm';
    setChipOn(b, key === mode);
    b.textContent = label;
    if (b.disabled) b.title = 'Absehen ohne Haltemarken';
    modeWrap.appendChild(b);
  });

  // Jagdabsehen ohne Marken (4A-I): Vergrößerung nur für die Zeichnung, in jedem Modus (Nutzer 2026-12-29, E5 A)
  const huntMag = Boolean(optic) && opticReticle(optic).freeHold && drawableReticle(optic) !== null;
  const showMag = (sfpOf(optic) && mode !== 'turret') || huntMag;
  byId('balMagBox').classList.toggle('hidden', !showMag);
  if (showMag) renderMagBox(combo, optic, huntMag);

  byId('balGridFrom').value = String(grid.from);
  byId('balGridTo').value = String(grid.to);
  byId('balGridStep').value = String(grid.step);
}

// Vergrößerung (SFP): Schnellwahl, ±0,5, Regler, „1 Strich = …“, SFP-Tabelle (Entscheidung 4);
// hunt: Jagdabsehen ohne Marken – nur Schnellwahl und wo die Balkenspitzen liegen
function renderMagBox(combo, optic, hunt = false) {
  const ret = opticReticle(optic);
  const range = magRange(optic);
  const mag = magOf(combo, optic);
  const f = hunt ? 1 : mag / ret.calibrationMag;
  const input = byId('balMag');
  input.min = String(range.min);
  input.max = String(range.max);
  input.value = String(mag);
  byId('balMagFine').classList.toggle('hidden', hunt);
  byId('balMagText').textContent = `${magText(mag)}${mag === ret.calibrationMag ? ' – Absehen stimmt' : ''}`;
  byId('btnBalMagMinus').disabled = mag <= range.min;
  byId('btnBalMagPlus').disabled = mag >= range.max;
  const mags = sfpMags(optic);
  const chips = byId('balMagChips');
  chips.innerHTML = '';
  mags.forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mag = String(m);
    b.className = 'chip min-w-0 px-1 text-xs leading-none';
    setChipOn(b, m === mag);
    b.innerHTML = `<span></span>${m === ret.calibrationMag ? '<small class="block text-[9px] font-bold text-emerald-300">Kal.</small>' : ''}`;
    b.firstChild.textContent = magText(m);
    chips.appendChild(b);
  });
  if (hunt) {
    byId('balMagFacts').textContent = huntMagText(drawableReticle(optic, mag).sub);
    return;
  }
  const u = unitShort(ret.unit);
  const ext = reticleExtent(drawableReticle(optic));
  // eine Zeile: „1 Strich = 1,00 mrad · 10,0 cm/100 m · Skala unten bis 10,0“
  byId('balMagFacts').textContent = [
    `1 Strich = ${formatFixed(1 / f, 2)} ${u}`,
    `${ret.unit === 'mrad' ? formatFixed(10 / f, 1) : formatFixed(2.908 / f, 1)} cm/100 m`,
    ext && ext.down ? `Skala unten bis ${formatFixed(ext.down / f, 1)}` : ''
  ].filter(Boolean).join(' · ');
  const cols = mags.includes(mag) ? mags : [...mags, mag].sort((a, b) => a - b);
  const table = sfpTable(optic, cols);
  const body = byId('balSfpBody');
  body.innerHTML = '';
  if (!table) return;
  const cur = (m) => (m === mag ? ' bg-gold-500/15 text-gold-300 font-bold' : '');
  const head = document.createElement('tr');
  head.innerHTML = `<th class="px-1 py-1 text-left text-slate-400 font-semibold">Strich</th>${cols.map(m => `<th class="px-1 py-1 text-right font-semibold cursor-pointer text-slate-300${cur(m)}" data-mag="${m}" tabindex="0">${magText(m)}</th>`).join('')}`;
  body.appendChild(head);
  table.forEach(({ line, values }) => {
    const tr = document.createElement('tr');
    tr.className = 'border-t border-white/[0.06]';
    tr.innerHTML = `<td class="px-1 py-0.5 text-slate-400">${line}</td>${values.map((v, i) => `<td class="px-1 py-0.5 text-right text-slate-200${cur(cols[i])}">${formatFixed(v, 2)}</td>`).join('')}`;
    body.appendChild(tr);
  });
}

// Kombiniert: Grenze „Absehen bis“ (Strich im Glas), Schritt 0,5 bzw. 1 MOA
function renderHoldBox(optic, o) {
  const t = o && o.mode === 'combined' && o.elevation.turret ? o.elevation.turret : null;
  byId('balHoldBox').classList.toggle('hidden', !t);
  if (!t) return;
  const { min, max, step } = holdLimitRange(optic);
  const input = byId('balHoldLimit');
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(t.limit);
  byId('btnBalHoldLimitMinus').disabled = t.limit <= min;
  byId('btnBalHoldLimitPlus').disabled = t.limit >= max;
  byId('balHoldLimitText').textContent = holdLimitText(t.limit, step);
  byId('balHoldLimitHint').textContent = elevationMarks(optic)
    ? 'Höhe im Absehen bis zu diesem Strich, immer genau auf einem Strich. Den Rest der Höhe und die Seite drehst du am Turm.'
    : 'Höhe im Absehen bis zu diesem Strich. Die Striche deines Absehens kennt die App nicht, darum ohne Runden auf einen Strich. Den Rest der Höhe und die Seite drehst du am Turm.';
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

// Seitenwinkel von 1 m/s Wind von 3 Uhr auf der Entfernung (ohne Drall und Erddrehung: Differenz zu ohne Wind)
function windPerMs(setup, combo, dist, optic) {
  const calm = computeShots(setup, shotConditions(combo, [dist], null));
  const one = computeShots(setup, shotConditions(combo, [dist], { speed: 1, clock: 3 }));
  const [a] = calm.ok ? calm.rows : [];
  const [b] = one.ok ? one.rows : [];
  if (!a || !b) return null;
  const unit = optic.unit || 'mrad';
  return windPerMsText(mradToUnit(Math.abs(b.rightMrad - a.rightMrad), unit), unit, usableClick(optic));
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
    renderHoldBox(optic, null);
    renderTable(combo, null, ranges, dist);
    return;
  }
  const { result, setup } = calc;
  const [row, ...tableRows] = result.rows;
  if (!row) {
    addLine(warn, `Das Geschoss erreicht ${dist} m nicht.`, 'text-amber-300 text-sm');
    hideReticle();
    renderHoldBox(optic, null);
  } else {
    const mode = modeOf(combo, optic);
    const mag = magOf(combo, optic);
    const o = holdOutput(row, optic, { mode, mag, holdLimit: holdLimitOf(combo, optic) });
    // Turm: zwei Kästen; Absehen: eine große Zeile über dem Absehen (Entscheidung 3A); Kombiniert (Nutzer 2027-01-02):
    // die zwei Turm-Kästen wie bei „Turm“, darunter das Absehen wie bei „Absehen“ für den Rest der Höhe
    const ret = opticReticle(optic);
    const split = o.mode === 'turret' || Boolean(o.mode === 'combined' && o.elevation.turret);
    const mark = sfpOf(optic) ? mag : null;
    if (o.mode === 'turret') out.append(resultBox(turretBoxText('Höhe', o.elevation), o), resultBox(turretBoxText('Seite', o.windage, true), o));
    else if (split) {
      out.append(resultBox(turretBoxText('Höhe', combinedTurretPart(o)), o), resultBox(turretBoxText('Seite', o.windage, true), o),
        resultBox(combinedHoldText(o, mark, scaleOf(optic, o)), o, { wide: true }));
    } else if (ret.holdOnly || ret.freeHold) out.append(resultBox(holdOnlyText(o, drawableReticle(optic)), o, { wide: true }));
    else out.append(resultBox(holdBoxText(o, mark, scaleOf(optic, o)), o, { wide: true }));
    // Kombiniert: Seite am Turm → für Böen immer sichtbar, wie viel 1 m/s Seitenwind ausmacht (Nutzer 2026-12-29)
    const perMs = o.mode === 'combined' ? windPerMs(setup, combo, dist, optic) : null;
    if (perMs) addLine(split ? out.children[1] : out.lastElementChild, perMs, 'text-xs text-gold-200 leading-snug');
    // Gründe für Höhe (Flugbahn, Sprung, Erddrehung) und Seite (Wind, Drall, Erddrehung) als Liste mit Pfeilen, in den Details
    // (Nutzer 2027-01-02): bei Turm und Kombiniert je im eigenen Turm-Kasten, sonst zwei Spalten im breiten Kasten
    const height = heightCauses(row);
    const side = sideCauses(row, o);
    if (split) {
      if (height) out.children[0].appendChild(causeBlock([height], true));
      if (side) out.children[1].appendChild(causeBlock([side], true));
    } else if (height || side) out.lastElementChild.appendChild(causeBlock([height, side].filter(Boolean)));
    addDetailsToggle(out);
    renderHoldBox(optic, o);
    const advice = renderReticle(combo, optic, o);
    if (advice) addLine(warn, `${advice}.`, 'text-red-300 text-sm font-semibold');
    [
      ['V0', `${formatFixed(result.v0, 0)} m/s`],
      ['v', `${formatFixed(row.velocity, 0)} m/s`],
      row.energyJ !== null ? ['E', `${formatFixed(row.energyJ, 0)} J`] : null,
      ['Flugzeit', `${formatFixed(row.time, 2)} s`]
    ].filter(Boolean).forEach(([k, v]) => {
      const span = document.createElement('span');
      span.innerHTML = `${k} <b class="text-white font-semibold"></b>`;
      span.querySelector('b').textContent = v;
      facts.appendChild(span);
    });
    o.warnings.forEach(t => addLine(warn, t, 'text-amber-300 text-sm'));
    if (row.mach < 1.2 && row.mach > 0.9 && result.startMach > 1) addLine(warn, 'Geschoss nahe der Schallgrenze – die Streuung kann zunehmen.', 'text-amber-300 text-sm');
  }
  if (calc.truing) addLine(notes, `Abgeglichen am ${formatShortDate(calc.truing.at)} aus ${pointsText(calc.truing.points)}: ${truingValueText(calc.truing, calc.baseSetup)}.`, 'text-[11px] text-gold-300');
  [...resultNotes(result, setup), ...calc.hints].forEach(t => addLine(notes, t, 'text-[11px] text-slate-400'));
  renderTable(combo, tableRows, ranges, dist, optic);
}

// Ergebnis-Kasten (Texte: core/ballistics/text.js). wide: eine Zeile über die ganze Breite (Absehen, Kombiniert),
// dazu der Haltepunkt als data-up/data-right (Ablesung), data-wide.
// Überschrift und große Zeile stehen immer da; sub und bdc sind Details (Nutzer 2026-12-29, E1 A), keep: sub bleibt stehen.
function resultBox({ title, big, sub, bdc, keep = false }, o, { wide = false } = {}) {
  const box = document.createElement('div');
  box.className = `${wide ? 'col-span-2 ' : ''}rounded-xl bg-tactical-950 border ${wide ? 'border-gold-500/30' : 'border-white/10'} px-3 py-2.5 min-w-0`;
  box.innerHTML = '<div class="flex items-center justify-between gap-2 min-h-[28px]"><div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 min-w-0"></div></div>'
    + `<div class="${wide ? 'text-3xl' : 'text-[26px] min-[400px]:text-3xl'} font-condensed font-bold text-gold-300 leading-tight"></div>`;
  box.firstChild.firstChild.textContent = title;
  box.children[1].textContent = big;
  box.children[1].dataset.big = '';
  if (sub) {
    if (keep) addLine(box, sub, 'text-xs text-slate-300 leading-snug');
    else detailLine(box, sub, 'text-xs text-slate-300 leading-snug');
  }
  if (bdc) detailLine(box, bdc, 'text-xs text-gold-200 pt-0.5');
  box.dataset.mode = o.mode;
  box.dataset.result = 'box';
  if (wide) {
    box.dataset.wide = '';
    box.dataset.up = String(Math.round(o.elevation.value * 100) / 100);
    box.dataset.right = String(Math.round(o.windage.value * 100) / 100);
  }
  return box;
}

// Gründe als Liste (Details): je Gruppe Überschrift, dann je Grund „Name … Wert Pfeil“; inBox: Überschrift nur „Grund“,
// weil der Kasten schon „Höhe“ bzw. „Seite“ heißt. Vorgelesen wird der Satz („Grund Seite: Wind 36 cm links, …“).
function causeBlock(groups, inBox = false) {
  const block = document.createElement('div');
  block.className = `mt-1.5 pt-1.5 border-t border-white/10 ${groups.length > 1 ? 'grid grid-cols-2 gap-x-3' : ''}`;
  block.dataset.detail = '';
  block.dataset.causes = groups.map(g => g.title).join(' · ');
  block.classList.toggle('hidden', !detailsOpen);
  groups.forEach(group => {
    const col = document.createElement('div');
    col.className = 'min-w-0';
    col.setAttribute('aria-label', causeText(group));
    col.setAttribute('role', 'group');
    const head = document.createElement('div');
    head.className = 'text-[10px] font-bold uppercase tracking-wider text-slate-400';
    head.textContent = inBox ? 'Grund' : group.title;
    col.appendChild(head);
    group.items.forEach(item => {
      const line = document.createElement('div');
      line.className = 'flex justify-between gap-2 text-xs text-slate-300 leading-relaxed';
      line.dataset.cause = item.name;
      if (item.dir) line.dataset.dir = item.dir;
      line.innerHTML = '<span class="min-w-0 truncate"></span><span class="shrink-0 font-medium text-slate-100 whitespace-nowrap"></span>';
      line.firstChild.textContent = item.name;
      line.lastChild.textContent = item.value;
      const arrow = document.createElement('span');
      arrow.className = 'inline-block w-3.5 ml-1 text-center text-gold-300';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = item.arrow;
      line.lastChild.appendChild(arrow);
      col.appendChild(line);
    });
    block.appendChild(col);
  });
  return block;
}

// Details im Ergebnis: bei jedem App-Start zu, bleiben offen, solange die App läuft (E2 A)
let detailsOpen = false;
function detailLine(parent, text, cls) {
  const el = addLine(parent, text, cls);
  el.dataset.detail = '';
  el.classList.toggle('hidden', !detailsOpen);
  return el;
}

// Knopf „Details ▾“ rechts oben im (letzten) Kasten, nur wenn es Details gibt; Tippen auf einen Kasten klappt auch
function addDetailsToggle(out) {
  if (!out.querySelector('[data-detail]')) return;
  const boxes = out.querySelectorAll('[data-result]');
  boxes.forEach(box => box.classList.add('cursor-pointer'));
  const head = boxes[boxes.length - 1].firstChild;
  const compact = !('wide' in boxes[boxes.length - 1].dataset);
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'btnBalDetails';
  b.className = `shrink-0 -mr-1 h-7 ${compact ? 'min-w-[28px] px-1.5' : 'px-2.5'} rounded-lg bg-gold-500/10 border border-gold-500/25 text-xs font-semibold text-gold-400 active:scale-95`;
  head.appendChild(b);
  renderDetailsToggle();
}

function renderDetailsToggle() {
  const b = byId('btnBalDetails');
  if (!b) return;
  const boxes = byId('balOut').querySelectorAll('[data-result]');
  const compact = !('wide' in boxes[boxes.length - 1].dataset);
  b.textContent = compact ? (detailsOpen ? '▴' : '▾') : `Details ${detailsOpen ? '▴' : '▾'}`;
  b.setAttribute('aria-expanded', String(detailsOpen));
  if (compact) b.setAttribute('aria-label', detailsOpen ? 'Details ausblenden' : 'Details zeigen');
}

/** Details im Ergebnis auf- bzw. zuklappen (Knopf oder Tippen auf einen Ergebnis-Kasten). */
export function toggleResultDetails() {
  detailsOpen = !detailsOpen;
  byId('balOut').querySelectorAll('[data-detail]').forEach(el => el.classList.toggle('hidden', !detailsOpen));
  renderDetailsToggle();
}

function renderTable(combo, rows, ranges, dist, optic = null) {
  const head = byId('balTableHeadRow');
  const body = byId('balTableBody');
  const unit = unitShort(optic ? optic.unit : 'mrad');
  // Absehen „nur halten“ (Entscheidung 4A): Höhe und Seite zum Halten, keine Klick-Spalten
  const holdOnly = Boolean(optic) && opticReticle(optic).holdOnly;
  head.innerHTML = '';
  body.innerHTML = '';
  const w = weatherOf(combo);
  const direction = directionLine();
  byId('balTableHead').textContent = `${comboLabel(combo, comboRefs())} · ${windText(state.windSpeed, state.windClock)} · ${weatherLine(w)}`
    + (state.lookAngleDeg ? ` · Winkel ${formatFixed(state.lookAngleDeg, 0)}°` : '')
    + (direction ? ` · ${direction}` : '');
  const tr = document.createElement('tr');
  tr.className = 'text-slate-400';
  const cols = holdOnly ? ['m', `Höhe ${unit}`, `Seite ${unit}`, 'm/s', 'J'] : ['m', `Höhe ${unit}`, 'Klicks', `Seite ${unit}`, 'Klicks', 'm/s', 'J'];
  cols.forEach((t, i) => {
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
    if (!r) cells = cols.map((_, j) => (j ? '–' : String(range)));
    else {
      const t = dopeTableRow(r, optic);
      if (t.stopped) stopped = true;
      cells = holdOnly
        ? [t.range, t.upHold, t.sideHold, t.velocity, t.energy]
        : [t.range, t.up, t.upClicks, t.side, t.sideClicks, t.velocity, t.energy];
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
