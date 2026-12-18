// Ballistik-Ansicht: Rechner (Eingaben, Vergrößerung, Klicks, Wind-Uhr), Ergebnis-Kästen und Schusstafel.
import {
  availableModes, gridRanges, holdOutput, magRange, OUTPUT_MODE_LABELS, opticReticle, sfpMags, sfpTable, windText
} from '../../core/ballistics/hold.js';
import { drawableReticle, reticleExtent, reticleMark } from '../../core/ballistics/reticleDraw.js';
import { buildSetup, computeShots, resultNotes } from '../../core/ballistics/shots.js';
import { weatherClock } from '../../core/ballistics/weather.js';
import { comboLabel } from '../../core/combos.js';
import { formatFixed, formatShortDate } from '../../core/format.js';
import { unitShort } from '../../core/optics.js';
import { store } from '../../store.js';
import { byId } from '../dom.js';
import { clicksOf, combos, currentCombo, distanceOf, gridOf, magOf, magText, modeOf, opticOf, refs, saveSoon, scaleOf, sfpOf, state, weatherLine, weatherOf } from './calcState.js';
import { renderDope } from './dope.js';
import { hideReticle, renderReticle } from './reticle.js';
import { pointsText, renderTrueBox, truingValueText } from './truing.js';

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

  byId('balWindSpeed').value = formatFixed(state.windSpeed);
  byId('balWindText').textContent = windText(state.windSpeed, state.windClock);
  renderClock();

  const w = weatherOf(combo);
  byId('balTemp').value = formatFixed(w.tempC, 0);
  byId('balPressure').value = formatFixed(w.pressureHpa, 0);
  byId('balHumidity').value = formatFixed(w.humidity, 0);
  byId('balAngle').value = formatFixed(state.lookAngleDeg, 0);
  byId('balWeatherSummary').textContent = `Wetter ${weatherLine(w)}${w.fromZero ? ' (Fleck)' : state.weatherAt ? ` (online ${weatherClock(state.weatherAt)})` : ''}`
    + (state.lookAngleDeg ? ` · Winkel ${formatFixed(state.lookAngleDeg, 0)}°` : '');
  byId('balWeatherSource').textContent = state.weatherAt
    ? `Wetter von ${weatherClock(state.weatherAt)} Uhr (Open-Meteo, ~1 km) – änderbar.`
    : w.fromZero ? 'Fleck-Wetter der Kombination. „Wetter holen“ fragt den Wetterdienst für deinen Standort.' : 'Eigene Eingabe.';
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
    b.setAttribute('aria-pressed', String(key === mode));
    b.className = `min-h-[44px] rounded-xl border text-sm font-semibold transition active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed ${key === mode
      ? 'bg-gold-500/15 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/15 text-white hover:border-gold-400'}`;
    b.textContent = label;
    if (b.disabled) b.title = 'Absehen ohne Haltemarken';
    modeWrap.appendChild(b);
  });

  const showMag = sfpOf(optic) && mode !== 'turret';
  byId('balMagBox').classList.toggle('hidden', !showMag);
  if (showMag) renderMagBox(combo, optic);

  byId('balGridFrom').value = String(grid.from);
  byId('balGridTo').value = String(grid.to);
  byId('balGridStep').value = String(grid.step);
}

// Vergrößerung (SFP): Schnellwahl, ±0,5, Regler, „1 Strich = …“, SFP-Tabelle (Entscheidung 4)
function renderMagBox(combo, optic) {
  const ret = opticReticle(optic);
  const range = magRange(optic);
  const mag = magOf(combo, optic);
  const f = mag / ret.calibrationMag;
  const input = byId('balMag');
  input.min = String(range.min);
  input.max = String(range.max);
  input.value = String(mag);
  byId('balMagText').textContent = `${magText(mag)}${mag === ret.calibrationMag ? ' – Absehen stimmt' : ''}`;
  byId('btnBalMagMinus').disabled = mag <= range.min;
  byId('btnBalMagPlus').disabled = mag >= range.max;
  const mags = sfpMags(optic);
  const chips = byId('balMagChips');
  chips.innerHTML = '';
  mags.forEach(m => {
    const b = document.createElement('button');
    const on = m === mag;
    b.type = 'button';
    b.dataset.mag = String(m);
    b.setAttribute('aria-pressed', String(on));
    b.className = `shrink-0 min-h-[38px] min-w-[44px] px-2.5 rounded-full border text-xs font-semibold leading-none transition active:scale-95 ${on
      ? 'bg-gold-500/15 border-gold-400 text-gold-300' : 'bg-tactical-900 border-white/15 text-slate-200 hover:border-gold-400'}`;
    b.innerHTML = `<span></span>${m === ret.calibrationMag ? '<small class="block text-[9px] font-bold text-emerald-300">Kal.</small>' : ''}`;
    b.firstChild.textContent = magText(m);
    chips.appendChild(b);
  });
  const u = unitShort(ret.unit);
  const ext = reticleExtent(drawableReticle(optic));
  const facts = [
    ['1 Strich =', `${formatFixed(1 / f, 2)} ${u}`],
    ['auf 100 m', ret.unit === 'mrad' ? `${formatFixed(10 / f, 1)} cm` : `${formatFixed(2.908 / f, 1)} cm`],
    ['Skala unten', ext && ext.down ? `bis ${formatFixed(ext.down / f, 1)}` : '–']
  ];
  const wrap = byId('balMagFacts');
  wrap.innerHTML = '';
  facts.forEach(([k, v]) => {
    const d = document.createElement('div');
    d.className = 'rounded-lg bg-tactical-900 border border-white/10 px-1.5 py-1 min-w-0';
    d.innerHTML = '<small class="block text-[10px] font-semibold text-slate-400"></small><b class="block text-sm text-white tabular-nums"></b>';
    d.firstChild.textContent = k;
    d.lastChild.textContent = v;
    wrap.appendChild(d);
  });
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

// Kombiniert: Turm-Klicks (fest bzw. höchstens), Regler bis „alles am Turm“
function renderClickBox(combo, o) {
  const t = o && o.mode === 'combined' && o.elevation.turret ? o.elevation.turret : null;
  byId('balClickBox').classList.toggle('hidden', !t);
  if (!t) return;
  const wanted = clicksOf(combo);
  const n = Math.abs(t.clicks);
  const input = byId('balClicks');
  input.max = String(Math.max(t.max, wanted ?? 0, 1));
  input.value = String(wanted ?? n);
  byId('btnBalClicksMinus').disabled = (wanted ?? n) <= 0;
  byId('btnBalClicksPlus').disabled = (wanted ?? n) >= Number(input.max);
  const dir = t.clicks < 0 ? '▼' : '▲';
  byId('balClicksText').textContent = `${dir} ${n} Kl. = ${formatFixed(Math.abs(t.value))} ${unitShort(t.unit)}${n < Math.abs(t.need) ? ` (alles: ${Math.abs(t.need)})` : ''}`;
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

export function compute(combo, ranges) {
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
    renderClickBox(combo, null);
    renderTable(combo, null, ranges, dist);
    return;
  }
  const { result, setup } = calc;
  const [row, ...tableRows] = result.rows;
  if (!row) {
    addLine(warn, `Das Geschoss erreicht ${dist} m nicht.`, 'text-amber-300 text-sm');
    hideReticle();
    renderClickBox(combo, null);
  } else {
    const mode = modeOf(combo, optic);
    const mag = magOf(combo, optic);
    const o = holdOutput(row, optic, { mode, mag, turretClicks: clicksOf(combo) });
    // Turm: zwei Kästen; Absehen/Kombiniert: eine große Zeile über dem Absehen (Entscheidung 3A)
    if (o.mode === 'turret') out.append(outBox('Höhe', o.elevation, false, o.mode), outBox('Seite', o.windage, true, o.mode));
    else if (opticReticle(optic).holdOnly) out.append(holdOnlyBox(o, drawableReticle(optic)));
    else out.append(holdBox(o, sfpOf(optic) ? mag : null, scaleOf(optic, o)));
    renderClickBox(combo, o);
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

export function addLine(wrap, text, cls) {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = text;
  wrap.appendChild(p);
}

// Ergebnis im Absehen/Kombiniert als eine große Zeile: „Marke 5,4 · 0,9 links“ bzw. „▲ 30 Kl. + Marke 2,1“.
// Marke = Ablesung an der Skala (SFP bei der eingestellten Vergrößerung), wahr = Winkel unabhängig von der Vergrößerung.
// scale (markScale) folgt dem Zahlen-Schalter: „echte mrad“ → Marke in echten mrad, Strich-Ablesung in der Unterzeile.
function holdBox(o, mag, scale = { div: 1, real: false }) {
  const box = document.createElement('div');
  box.className = 'col-span-2 rounded-xl bg-tactical-950 border border-gold-500/30 px-3 py-2.5 min-w-0';
  const u = unitShort(o.elevation.unit);
  const y = o.elevation.value;
  const x = -o.windage.value;
  const t = o.elevation.turret;
  const at = mag !== null ? ` bei ${magText(mag)}` : '';
  const f = o.factor || 1;
  const k = scale.div || 1;
  const upTrue = o.full.up / f;
  const rightTrue = o.full.right / f;
  const title = t ? `Turm + Absehen${at}` : `Absehen${at}`;
  const sideOf = (v, word) => (Math.abs(x) >= 0.05 ? ` · ${formatFixed(Math.abs(v))} ${x < 0 ? (word ? 'links' : 'L') : (word ? 'rechts' : 'R')}` : '');
  const markText = `Marke ${formatFixed(y / k)}${scale.real ? ` ${u}` : ''}`;
  const big = t
    ? `${t.clicks < 0 ? '▼' : '▲'} ${Math.abs(t.clicks)} Kl. + ${markText}${sideOf(x / k, false)}`
    : `${markText}${sideOf(x / k, true)}`;
  const strokes = `Strich ${formatFixed(y)}${sideOf(x, false)} auf der Strichplatte`;
  let sub;
  if (t) {
    sub = `Turm ${formatFixed(Math.abs(t.value))} ${unitShort(t.unit)} · ${scale.real ? strokes : `Rest ${formatFixed(y / f)} ${u} im Absehen`} · wahr ${formatFixed(Math.abs(upTrue))} ${u} ${upTrue >= 0 ? 'hoch' : 'tief'}`;
  } else if (scale.real) {
    sub = `${strokes} · ${formatFixed(o.elevation.cm, 0)} cm`;
  } else {
    sub = `wahr ${formatFixed(Math.abs(upTrue))} ${u} ${upTrue >= 0 ? 'hoch' : 'tief'}, ${formatFixed(Math.abs(rightTrue))} ${rightTrue >= 0 ? 'rechts' : 'links'} · ${formatFixed(o.elevation.cm, 0)} cm`;
  }
  box.innerHTML = '<div class="text-[11px] font-bold uppercase tracking-wider text-slate-400"></div>'
    + `<div class="${t ? 'text-[26px]' : 'text-3xl'} font-condensed font-bold text-gold-300 leading-tight"></div>`
    + '<div class="text-xs text-slate-300 leading-snug"></div>';
  const [a, b, c] = box.children;
  a.textContent = title;
  b.textContent = big;
  c.textContent = sub;
  if (o.elevation.bdc) {
    const r = o.elevation.bdc.rest;
    addLine(box, Math.abs(r) < 0.05
      ? `${o.elevation.bdc.name} genau`
      : `${o.elevation.bdc.name}, Ziel ${formatFixed(Math.abs(r))} ${r > 0 ? 'unter' : 'über'} den Punkt`, 'text-xs text-gold-200 pt-0.5');
  }
  box.dataset.mode = o.mode;
  box.dataset.up = String(Math.round(y * 100) / 100);
  box.dataset.right = String(Math.round(o.windage.value * 100) / 100);
  return box;
}

// Haltewert mit Richtung: „▲4,2“ (höher halten) bzw. „R3,3“ (rechts halten), 0 ohne Zeichen
function holdText(v, isSide) {
  if (Math.abs(v) < 0.05) return '0';
  return `${isSide ? (v > 0 ? 'R' : 'L') : (v > 0 ? '▲' : '▼')}${formatFixed(Math.abs(v))}`;
}

// Schild am X für Absehen ohne Skala (VEP-CDR): „4,2 tief · 3,3 L“
export function holdTag(mark) {
  const parts = [];
  if (Math.abs(mark.y) >= 0.05) parts.push(`${formatFixed(Math.abs(mark.y))} ${mark.y > 0 ? 'tief' : 'hoch'}`);
  if (Math.abs(mark.x) >= 0.05) parts.push(`${formatFixed(Math.abs(mark.x))} ${mark.x < 0 ? 'L' : 'R'}`);
  return parts.length ? parts.join(' · ') : 'auf den Punkt';
}

// Ergebnis für Absehen „nur halten“ (Prisma, Entscheidung E1): „X 4,2 MOA tief · 3,3 L“, darunter in cm halten
function holdOnlyBox(o, drawable) {
  const box = document.createElement('div');
  box.className = 'col-span-2 rounded-xl bg-tactical-950 border border-gold-500/30 px-3 py-2.5 min-w-0';
  const u = unitShort(o.elevation.unit);
  const mark = reticleMark(o);
  const parts = [];
  if (Math.abs(mark.y) >= 0.05) parts.push(`${formatFixed(Math.abs(mark.y))} ${u} ${mark.y > 0 ? 'tief' : 'hoch'}`);
  if (Math.abs(mark.x) >= 0.05) parts.push(`${formatFixed(Math.abs(mark.x))}${parts.length ? '' : ` ${u}`} ${mark.x < 0 ? 'L' : 'R'}`);
  const big = parts.length ? `X ${parts.join(' · ')}` : 'X auf den Punkt';
  const e = o.elevation;
  const w = o.windage;
  const cm = [
    Math.abs(e.value) >= 0.05 ? `${formatFixed(e.cm, 0)} cm ${e.value > 0 ? 'höher' : 'tiefer'}` : null,
    Math.abs(w.value) >= 0.05 ? `${formatFixed(w.cm, 0)} cm ${w.value > 0 ? 'rechts' : 'links'}` : null
  ].filter(Boolean);
  const dot = drawable && drawable.reticle && drawable.reticle.dot;
  const sub = ['X aufs Ziel', cm.length ? `≈ ${cm.join(' / ')} halten` : null, dot ? `Punkt = ${formatFixed(dot, 0)} ${u}` : null].filter(Boolean).join(' · ');
  box.innerHTML = '<div class="text-[11px] font-bold uppercase tracking-wider text-slate-400"></div>'
    + '<div class="text-3xl font-condensed font-bold text-gold-300 leading-tight"></div>'
    + '<div class="text-xs text-slate-300 leading-snug"></div>';
  const [a, b, c] = box.children;
  a.textContent = `Absehen${drawable ? ` · ${drawable.name}` : ''}`;
  b.textContent = big;
  c.textContent = sub;
  box.dataset.mode = o.mode;
  box.dataset.up = String(Math.round(e.value * 100) / 100);
  box.dataset.right = String(Math.round(w.value * 100) / 100);
  return box;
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
    big = `▲ ${part.stop.clicks !== null ? part.stop.clicks : formatFixed(part.stop.value)}`;
    sub = `${part.stop.clicks !== null ? 'Klicks hoch' : unitShort(part.unit)} bis zum Anschlag (Zero-Stop) · Rest ${formatFixed(part.stop.rest)} ${unitShort(part.unit)} ≈ ${formatFixed(part.stop.restCm, 0)} cm höher halten`;
  } else if (part.kind === 'turret' && part.clicks !== null) {
    big = zero || part.clicks === 0 ? '0' : `${side ? (part.clicks > 0 ? 'R' : 'L') : (part.clicks > 0 ? '▲' : '▼')} ${Math.abs(part.clicks)}`;
    sub = part.clicks === 0 ? 'Klicks · bleibt auf Null' : `Klicks ${dir} · ${formatFixed(Math.abs(part.value))} ${unitShort(part.unit)} · ${formatFixed(part.cm, 0)} cm`;
  } else if (part.kind === 'turret') {
    big = zero ? '0' : formatFixed(Math.abs(part.value));
    sub = zero ? `${unitShort(part.unit)} · bleibt auf Null` : `${unitShort(part.unit)} ${dir} · ${formatFixed(part.cm, 0)} cm`;
  } else {
    big = zero ? '0' : formatFixed(Math.abs(part.value));
    const holdDir = side ? (part.value >= 0 ? 'rechts' : 'links') : (part.value >= 0 ? 'höher' : 'tiefer');
    sub = zero ? 'Mitte halten' : `${unitShort(part.unit)} ${holdDir} halten · ${formatFixed(part.cm, 0)} cm`;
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
      : `${part.bdc.name}, Ziel ${formatFixed(Math.abs(r))} ${r > 0 ? 'unter' : 'über'} den Punkt`, 'text-xs text-gold-200 pt-0.5');
  }
  box.dataset.mode = mode;
  return box;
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
  byId('balTableHead').textContent = `${comboLabel(combo, refs())} · ${windText(state.windSpeed, state.windClock)} · ${weatherLine(w)}`
    + (state.lookAngleDeg ? ` · Winkel ${formatFixed(state.lookAngleDeg, 0)}°` : '');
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
      const o = holdOutput(r, optic, { mode: 'turret' });
      const up = o.elevation;
      const side = o.windage;
      const clk = (c, isSide) => (c === null ? '–' : c === 0 ? '0' : `${isSide ? (c > 0 ? 'R' : 'L') : (c > 0 ? '▲' : '▼')}${Math.abs(c)}`);
      if (up.stop) stopped = true;
      if (holdOnly) cells = [String(range), holdText(up.value, false), holdText(side.value, true), formatFixed(r.velocity, 0), r.energyJ === null ? '–' : formatFixed(r.energyJ, 0)];
      else cells = [String(range), formatFixed(up.value), up.stop ? `${clk(up.stop.clicks, false)}+` : clk(up.clicks, false), formatFixed(side.value), clk(side.clicks, true), formatFixed(r.velocity, 0), r.energyJ === null ? '–' : formatFixed(r.energyJ, 0)];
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

// Eingabe ändern: merken und neu zeichnen
export function update(change) {
  change();
  saveSoon();
  renderBallisticsView();
}
