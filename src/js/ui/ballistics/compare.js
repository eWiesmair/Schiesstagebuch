// Unterseite „Fleck vergleichen“ (ballistics:fleck, Nutzer 2026-12-31): dieselbe Kombination mit bis zu drei
// Fleck-Entfernungen – Kurve zur Visierlinie, „trifft von … bis“ für eine Zielgröße, Trefferbild auf einer Entfernung, Tabelle.
// Nur ansehen (E5 A), nichts wird gemerkt (E6 B): Jedes Öffnen startet mit der Kombination und der Entfernung aus dem
// Rechner (E8, E9 A), dem Vorschlag und ±5 cm. Eine andere Kombination oder Entfernung hier ändert den Rechner nicht.
// Kombination „Auf GEE eingeschossen“: oben die GEE für die Zielgröße, Start ±4 cm (E1 A); passt der Fleck nicht mehr,
// der Hinweis mit „Übernehmen“ (ui/ballistics/gee.js). Rechnen und Texte: core/ballistics/zeroCompare.js und text.js.
import { buildSetup } from '../../core/ballistics/shots.js';
import { usableClick } from '../../core/ballistics/hold.js';
import { geeCheckText, geeMakerText, geePeakText, signedCmText, targetText, zeroBandText } from '../../core/ballistics/text.js';
import {
  cleanZero, COMPARE_MAX, compareRange, compareTableRanges, GEE_RISE_CM, geeInfo, geeMakerOff, hitBands, suggestZeros, TARGET_RANGE,
  zeroChoices, zeroCurves
} from '../../core/ballistics/zeroCompare.js';
import { resolveCombo } from '../../core/combos.js';
import { formatFixed } from '../../core/format.js';
import { store } from '../../store.js';
import { comboRefs } from '../comboStore.js';
import { byId, setChipOn } from '../dom.js';
import { combos, currentCombo, distanceOf } from './calcState.js';
import { adoptGee, renderGeeStale } from './gee.js';

// Farben je Fleck (für dunklen Grund geprüft, auch bei Farbschwäche unterscheidbar): der eigene Fleck orange,
// weitere der Reihe nach blau und türkis. Die Farbe bleibt am Fleck, auch wenn ein anderer entfernt wird.
const OWN_COLOR = '#e76624';
const COLORS = ['#338ced', '#00a888'];
const DIST_MIN = 5;
const DIST_MAX = 1000;

let cmp = { comboId: null, zeros: [], tol: TARGET_RANGE.start, dist: 100, adding: false };

const comboById = (id) => store.customCombos.find(c => c.id === id) || null;
const zeroOf = (combo) => cleanZero(combo && combo.zeroDistanceM);
// Zielgröße beim Öffnen: auf GEE eingeschossen ±4 cm (Jägerregel), sonst ±5 cm
const tolStart = (combo) => (combo && combo.zeroGee ? GEE_RISE_CM : TARGET_RANGE.start);

function suggestionFor(combo) {
  const own = zeroOf(combo);
  let i = 0;
  return suggestZeros(own).map(zero => ({ zero, color: zero === own ? OWN_COLOR : COLORS[i++] }));
}

/** Seite öffnen: Kombination und Entfernung aus dem Rechner, Vorschlag, ±5 cm (nichts gemerkt). */
export function startCompare() {
  const combo = currentCombo();
  cmp = {
    comboId: combo ? combo.id : null,
    zeros: suggestionFor(combo),
    tol: tolStart(combo),
    dist: combo ? distanceOf(combo) : 100,
    adding: false
  };
}

function freeColor() {
  const used = cmp.zeros.map(z => z.color);
  return COLORS.find(c => !used.includes(c)) || COLORS[0];
}

function addZero(m) {
  const zero = cleanZero(m);
  if (zero === null || cmp.zeros.length >= COMPARE_MAX || cmp.zeros.some(z => z.zero === zero)) return;
  cmp.zeros = [...cmp.zeros, { zero, color: freeColor() }].sort((a, b) => a.zero - b.zero);
  cmp.adding = false;
}

/* ------------------------------- Darstellung ------------------------------- */
export function renderCompare() {
  const combo = comboById(cmp.comboId) || currentCombo();
  if (combo && combo.id !== cmp.comboId) { cmp.comboId = combo.id; cmp.zeros = suggestionFor(combo); cmp.tol = tolStart(combo); }
  const sel = byId('balCmpCombo');
  sel.innerHTML = '';
  combos().forEach(({ c, label }) => sel.append(new Option(label, c.id)));
  if (combo) sel.value = combo.id;
  const own = zeroOf(combo);
  byId('balCmpComboNote').textContent = own !== null ? `Fleck der Kombination: ${own} m. Eine andere Wahl hier ändert den Rechner nicht.` : '';

  const built = combo ? buildSetup(combo, comboRefs()) : { ok: false, missing: ['Kombination'] };
  const missing = byId('balCmpMissing');
  missing.classList.toggle('hidden', built.ok);
  byId('balCmpBody').classList.toggle('hidden', !built.ok);
  if (!built.ok) {
    missing.textContent = `Für die Rechnung fehlt: ${built.missing.join(', ')}.`;
    return;
  }
  renderGeeBox(combo, built.setup);
  const max = compareRange(own, cmp.zeros.map(z => z.zero), cmp.dist);
  cmp.dist = Math.min(max, Math.max(DIST_MIN, cmp.dist));
  const curves = zeroCurves(built.setup, cmp.zeros.map(z => z.zero), max)
    .map((c, i) => ({ ...c, color: cmp.zeros[i].color, own: c.zero === own }));
  const ok = curves.filter(c => c.ok);
  renderChips(combo);
  renderCurve(ok, max);
  renderBands(curves);
  renderHits(ok);
  renderTable(ok, compareTableRanges(own, max));
  byId('balCmpNotes').textContent = [
    built.truing ? 'Mit dem Abgleich aus deinen Messpunkten gerechnet.' : '',
    `Wetter vom Fleck: ${formatFixed(built.setup.zeroWeather.tempC, 0)} °C · ${formatFixed(built.setup.zeroWeather.pressureHpa, 0)} hPa. Ohne Wind, Winkel, Drall und Erddrehung.`,
    'Den Fleck änderst du wie bisher an der Kombination. Danach neu einschießen.'
  ].filter(Boolean).join(' ');
}

// GEE für die gewählte Zielgröße (E1 A); die Suche rechnet viele Flugbahnen, daher je Kombination und Zielgröße gemerkt
let geeCache = null;
function geeFor(combo, setup) {
  const key = { combo, tol: cmp.tol, weapons: store.customWeapons, optics: store.customOptics, ammo: store.customAmmo, reticles: store.customReticles };
  if (geeCache && Object.keys(key).every(k => geeCache.key[k] === key[k])) return geeCache.value;
  const value = geeInfo(setup, { riseCm: cmp.tol, checkM: combo.geeCheckM });
  geeCache = { key, value };
  return value;
}

function renderGeeBox(combo, setup) {
  const box = byId('balCmpGee');
  const on = Boolean(combo && combo.zeroGee);
  box.classList.toggle('hidden', !on);
  renderGeeStale(byId('balCmpGeeStale'), on ? combo : null);
  if (!on) return;
  const info = geeFor(combo, setup);
  const lines = byId('balCmpGeeLines');
  lines.innerHTML = '';
  byId('balCmpGeeTitle').textContent = `GEE für ${targetText(cmp.tol).tol}`;
  byId('balCmpGeeValue').textContent = info ? `${info.gee} m` : '–';
  const add = (text, cls = '') => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    lines.appendChild(p);
  };
  if (!info) { add('Für diese Zielgröße gibt es keine GEE.'); return; }
  const r = resolveCombo(combo, comboRefs());
  add(geePeakText(info).replace(/^h/, 'H'));
  add(`Einschießen: ${geeCheckText(info, usableClick(r.optic) ? info.checkClicks : null)}`);
  add(info.gee === combo.zeroDistanceM ? 'Das ist dein Fleck.' : `Dein Fleck: ${combo.zeroDistanceM} m${cmp.tol === GEE_RISE_CM ? '' : ` (GEE für ${GEE_RISE_CM} cm)`}`);
  const makerM = r.ammo && r.ammo.ballistics ? r.ammo.ballistics.geeM ?? null : null;
  if (cmp.tol === GEE_RISE_CM) {
    const maker = geeMakerText(info.gee, makerM, geeMakerOff(info.gee, makerM));
    if (maker.text) add(maker.text);
    if (maker.hint) add(maker.hint, 'text-amber-300');
  }
}

function renderChips(combo) {
  const wrap = byId('balCmpChips');
  wrap.innerHTML = '';
  cmp.zeros.forEach(z => {
    const own = z.zero === zeroOf(combo);
    const chip = document.createElement('span');
    chip.className = `inline-flex items-center gap-1.5 min-h-[36px] rounded-full border ${own ? 'border-gold-500/60' : 'border-white/15'} pl-2.5 ${own ? 'pr-3' : 'pr-1'} text-sm font-semibold text-white`;
    chip.dataset.zero = String(z.zero);
    chip.innerHTML = `<i class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${z.color}"></i><span></span>`;
    chip.children[1].textContent = `${z.zero} m`;
    if (own) {
      const tag = document.createElement('small');
      tag.className = 'text-[11px] font-medium text-gold-300';
      tag.textContent = combo.zeroGee ? 'dein Fleck · GEE' : 'dein Fleck';
      chip.appendChild(tag);
    } else {
      const x = document.createElement('button');
      x.type = 'button';
      x.dataset.remove = String(z.zero);
      x.className = 'w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/15 text-xs text-slate-200 active:scale-95';
      x.setAttribute('aria-label', `${z.zero} m entfernen`);
      x.textContent = '✕';
      chip.appendChild(x);
    }
    wrap.appendChild(chip);
  });
  const add = document.createElement('button');
  add.type = 'button';
  add.id = 'btnBalCmpAdd';
  add.disabled = cmp.zeros.length >= COMPARE_MAX;
  add.className = 'min-h-[36px] px-3 rounded-full border border-dashed border-gold-500/50 text-sm font-semibold text-gold-300 active:scale-95 disabled:opacity-35';
  add.textContent = '+ Fleck';
  add.setAttribute('aria-expanded', String(cmp.adding));
  wrap.appendChild(add);

  byId('balCmpAdd').classList.toggle('hidden', !cmp.adding || add.disabled);
  const choices = byId('balCmpChoices');
  choices.innerHTML = '';
  zeroChoices(zeroOf(combo)).forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.add = String(m);
    b.className = 'chip !min-h-[40px] min-w-[56px] text-sm';
    b.disabled = cmp.zeros.some(z => z.zero === m);
    setChipOn(b, false);
    b.textContent = `${m} m`;
    choices.appendChild(b);
  });
}

// Kurve: x 0 … max m, y in cm (Visierlinie = 0, Zielband ±tol); unten abgeschnitten, damit die Nähe der Linie lesbar bleibt
const CURVE = { w: 360, h: 220, l: 34, r: 10, t: 22, b: 26 };
const xOf = (d, max) => CURVE.l + (d / max) * (CURVE.w - CURVE.l - CURVE.r);

function curveScale(curves, max) {
  const near = Math.round(max * 0.8);
  const lows = curves.map(c => Math.min(...c.cm.slice(0, near + 1).filter(v => v !== null)));
  const highs = curves.map(c => Math.max(...c.cm.filter(v => v !== null)));
  const ymin = Math.max(-60, Math.min(-10, Math.floor(Math.min(...lows, 0) / 10) * 10));
  const ymax = Math.max(10, Math.ceil((Math.max(...highs, 0) + 2) / 10) * 10);
  return { ymin, ymax, y: (v) => CURVE.t + ((ymax - Math.max(ymin - 4, Math.min(ymax, v))) / (ymax - ymin)) * (CURVE.h - CURVE.t - CURVE.b) };
}

function renderCurve(curves, max) {
  const svg = byId('balCmpCurve');
  if (!curves.length) { svg.innerHTML = ''; return; }
  const { l, r, t, b, w, h } = CURVE;
  const { ymin, ymax, y } = curveScale(curves, max);
  const x = (d) => xOf(d, max);
  const tol = cmp.tol;
  let s = `<rect x="${l}" y="${y(tol)}" width="${w - l - r}" height="${y(-tol) - y(tol)}" fill="rgba(216,180,110,0.12)"/>`;
  const yStep = ymax - ymin > 60 ? 20 : 10;
  for (let v = ymin; v <= ymax; v += yStep) {
    s += `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,${v === 0 ? 0 : 0.07})"/>`
      + `<text x="${l - 5}" y="${y(v) + 3.5}" text-anchor="end" font-size="10" fill="#94a3b8">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}</text>`;
  }
  const xStep = max > 600 ? 200 : max > 300 ? 100 : max > 200 ? 50 : 25;
  for (let d = 0; d <= max; d += xStep) {
    s += `<line x1="${x(d)}" x2="${x(d)}" y1="${t}" y2="${h - b}" stroke="rgba(255,255,255,0.05)"/>`
      + `<text x="${x(d)}" y="${h - b + 14}" text-anchor="middle" font-size="10" fill="#94a3b8">${d}</text>`;
  }
  s += `<text x="${l - 5}" y="11" text-anchor="end" font-size="10" fill="#94a3b8">cm</text>`
    + `<text x="${w - r}" y="${h - 1}" text-anchor="end" font-size="10" fill="#94a3b8">m</text>`
    + `<line x1="${l}" x2="${w - r}" y1="${y(0)}" y2="${y(0)}" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="5 4"/>`
    + `<text x="${w - r - 2}" y="${y(0) - 4}" text-anchor="end" font-size="9.5" fill="#fca5a5">Visierlinie</text>`
    + `<text x="${l + 4}" y="${y(tol) - 3}" font-size="9.5" fill="#D8B46E">Ziel ±${tol} cm</text>`
    + `<line x1="${x(cmp.dist)}" x2="${x(cmp.dist)}" y1="${t}" y2="${h - b}" stroke="rgba(255,255,255,0.4)" stroke-dasharray="2 3"/>`;
  // eigener Fleck zuletzt (oben), etwas dicker
  [...curves].sort((a, c) => Number(a.own) - Number(c.own)).forEach(c => {
    const pts = [];
    c.cm.forEach((v, d) => { if (v !== null && v >= ymin - 4) pts.push(`${x(d).toFixed(1)},${y(v).toFixed(1)}`); });
    s += `<polyline data-curve="${c.zero}" points="${pts.join(' ')}" fill="none" stroke="${c.color}" stroke-width="${c.own ? 2.6 : 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (c.zero <= max) s += `<circle cx="${x(c.zero)}" cy="${y(0)}" r="4" fill="${c.color}" stroke="#0D0F13" stroke-width="2"/>`;
  });
  s += `<rect data-pick="" x="${l}" y="${t}" width="${w - l - r}" height="${h - t - b}" fill="transparent" style="cursor:crosshair"/>`;
  svg.innerHTML = s;
  svg.dataset.max = String(max);
}

function dot(color) {
  const i = document.createElement('i');
  i.className = 'w-2.5 h-2.5 rounded-full shrink-0 translate-y-[1px]';
  i.style.background = color;
  return i;
}

function legendRow(parent, c, text, tag = 'li') {
  const row = document.createElement(tag);
  row.className = 'flex items-baseline gap-2';
  row.dataset.zero = String(c.zero);
  const name = document.createElement('b');
  name.className = 'w-12 shrink-0 text-white';
  name.textContent = `${c.zero} m`;
  const t = document.createElement('span');
  t.className = 'text-slate-300 min-w-0';
  t.textContent = text;
  row.append(dot(c.color), name, t);
  parent.appendChild(row);
  return row;
}

function renderBands(curves) {
  const { tol, size } = targetText(cmp.tol);
  byId('balCmpTol').textContent = tol;
  byId('balCmpTolSize').textContent = `(${size})`;
  byId('btnBalCmpTolMinus').disabled = cmp.tol <= TARGET_RANGE.min;
  byId('btnBalCmpTolPlus').disabled = cmp.tol >= TARGET_RANGE.max;
  const list = byId('balCmpBands');
  list.innerHTML = '';
  curves.forEach(c => legendRow(list, c, c.ok ? zeroBandText(hitBands(c.cm, cmp.tol)) : 'Das Geschoss erreicht diesen Fleck nicht.'));
}

// Trefferbild: Ringe alle 5 bzw. 10 cm, Zielkreis gold, Treffer nebeneinander auf ihrer Höhe
function renderHits(curves) {
  byId('balCmpDist').textContent = `${cmp.dist} m`;
  byId('btnBalCmpDistMinus').disabled = cmp.dist <= DIST_MIN;
  byId('btnBalCmpDistPlus').disabled = cmp.dist >= DIST_MAX;
  const vals = curves.map(c => c.cm[cmp.dist] ?? null);
  const span = Math.max(15, cmp.tol, ...vals.filter(v => v !== null).map(Math.abs)) * 1.15;
  const c0 = 85;
  const sc = 78 / span;
  const ring = span > 60 ? 20 : span > 30 ? 10 : 5;
  let s = '<rect width="170" height="170" rx="12" fill="#e5e7eb"/>';
  for (let r = ring; r * sc < 84; r += ring) s += `<circle cx="${c0}" cy="${c0}" r="${(r * sc).toFixed(1)}" fill="none" stroke="#9ca3af" stroke-width="0.8"/>`;
  s += `<circle cx="${c0}" cy="${c0}" r="${(cmp.tol * sc).toFixed(1)}" fill="rgba(216,180,110,0.28)" stroke="#a87f32" stroke-width="1" stroke-dasharray="3 2"/>`
    + `<line x1="${c0}" x2="${c0}" y1="4" y2="166" stroke="#9ca3af" stroke-width="0.6"/><line x1="4" x2="166" y1="${c0}" y2="${c0}" stroke="#9ca3af" stroke-width="0.6"/>`
    + `<circle cx="${c0}" cy="${c0}" r="5" fill="none" stroke="#ef4444" stroke-width="1.5"/><circle cx="${c0}" cy="${c0}" r="1.4" fill="#ef4444"/>`;
  const offsets = [[0], [-8, 8], [-14, 0, 14]][Math.max(0, curves.length - 1)] || [];
  curves.forEach((c, i) => {
    if (vals[i] === null) return;
    const cy = Math.max(7, Math.min(163, c0 - vals[i] * sc));
    s += `<circle cx="${c0 + offsets[i]}" cy="${cy.toFixed(1)}" r="6.5" fill="${c.color}" stroke="#fff" stroke-width="2"/>`;
  });
  byId('balCmpTarget').innerHTML = s;
  const legend = byId('balCmpHits');
  legend.innerHTML = '';
  curves.forEach((c, i) => {
    const v = vals[i];
    legendRow(legend, c, v === null ? 'nicht erreicht' : `${signedCmText(v)} cm${Math.abs(v) <= cmp.tol ? ' · im Ziel' : ''}`, 'div');
  });
  const note = document.createElement('p');
  note.className = 'text-[11px] text-slate-400 pt-1';
  note.textContent = `Ringe alle ${ring} cm, gold = Ziel.`;
  legend.appendChild(note);
}

function renderTable(curves, ranges) {
  const head = byId('balCmpHead');
  const body = byId('balCmpRows');
  head.innerHTML = '';
  body.innerHTML = '';
  const tr = document.createElement('tr');
  tr.className = 'text-slate-400';
  tr.innerHTML = '<th class="px-1 py-1.5 text-left font-semibold">Entf.</th>';
  curves.forEach(c => {
    const th = document.createElement('th');
    th.className = 'px-1 py-1.5 text-right font-semibold whitespace-nowrap';
    th.style.color = c.color;
    th.textContent = `${c.zero} m`;
    tr.appendChild(th);
  });
  head.appendChild(tr);
  ranges.forEach(d => {
    const row = document.createElement('tr');
    row.dataset.range = String(d);
    row.tabIndex = 0;
    row.className = `cursor-pointer border-t border-white/[0.06] hover:bg-white/[0.03] ${d === cmp.dist ? 'bg-gold-500/10' : ''}`;
    if (d === cmp.dist) row.setAttribute('aria-current', 'true');
    const first = document.createElement('td');
    first.className = 'px-1 py-1.5 text-left text-slate-400 whitespace-nowrap';
    first.textContent = `${d} m`;
    row.appendChild(first);
    curves.forEach(c => {
      const v = c.cm[d] ?? null;
      const td = document.createElement('td');
      const inside = v !== null && Math.abs(v) <= cmp.tol;
      td.className = `px-1 py-1.5 text-right whitespace-nowrap ${inside ? 'text-slate-100' : 'text-slate-500'}${c.own ? ' font-bold' : ''}`;
      td.textContent = signedCmText(v);
      row.appendChild(td);
    });
    body.appendChild(row);
  });
}

/* -------------------------------- Bedienung -------------------------------- */
function setDist(m) {
  cmp.dist = Math.min(DIST_MAX, Math.max(DIST_MIN, Math.round(m)));
  renderCompare();
}

// Schritt der Entfernung: 5 m bis 200 m, sonst 10 m
const distStep = () => (cmp.dist < 200 ? 5 : 10);

export function bindCompareEvents() {
  byId('balCmpCombo').addEventListener('change', (e) => {
    const combo = comboById(e.target.value);
    if (!combo) return;
    cmp.comboId = combo.id;
    cmp.zeros = suggestionFor(combo);
    cmp.tol = tolStart(combo);
    cmp.adding = false;
    renderCompare();
  });
  byId('balCmpGeeStale').querySelector('[data-gee-adopt]').addEventListener('click', () => {
    const combo = comboById(cmp.comboId);
    if (combo) adoptGee(combo, () => { cmp.zeros = suggestionFor(comboById(cmp.comboId)); renderCompare(); });
  });
  byId('balCmpChips').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      cmp.zeros = cmp.zeros.filter(z => z.zero !== Number(rm.dataset.remove));
      renderCompare();
      return;
    }
    if (e.target.closest('#btnBalCmpAdd')) {
      cmp.adding = !cmp.adding;
      renderCompare();
      if (cmp.adding) byId('balCmpChoices').querySelector('button:not(:disabled)')?.focus();
    }
  });
  byId('balCmpChoices').addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (b && !b.disabled) { addZero(Number(b.dataset.add)); renderCompare(); }
  });
  const addOwn = () => {
    const input = byId('balCmpOwn');
    addZero(String(input.value).replace(',', '.'));
    input.value = '';
    renderCompare();
  };
  byId('btnBalCmpOwn').addEventListener('click', addOwn);
  byId('balCmpOwn').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addOwn(); }
  });
  byId('btnBalCmpAddClose').addEventListener('click', () => { cmp.adding = false; renderCompare(); });
  byId('btnBalCmpTolMinus').addEventListener('click', () => { cmp.tol = Math.max(TARGET_RANGE.min, cmp.tol - 1); renderCompare(); });
  byId('btnBalCmpTolPlus').addEventListener('click', () => { cmp.tol = Math.min(TARGET_RANGE.max, cmp.tol + 1); renderCompare(); });
  byId('btnBalCmpDistMinus').addEventListener('click', () => setDist(cmp.dist - distStep()));
  byId('btnBalCmpDistPlus').addEventListener('click', () => setDist(cmp.dist + distStep()));
  byId('balCmpCurve').addEventListener('click', (e) => {
    const svg = byId('balCmpCurve');
    if (!e.target.closest('[data-pick], polyline')) return;
    const box = svg.getBoundingClientRect();
    const max = Number(svg.dataset.max) || 300;
    const vx = ((e.clientX - box.left) / box.width) * CURVE.w;
    const d = ((vx - CURVE.l) / (CURVE.w - CURVE.l - CURVE.r)) * max;
    setDist(Math.min(max, Math.round(d / 5) * 5));
  });
  const pickRow = (e) => {
    const r = e.target.closest('[data-range]');
    if (r) setDist(Number(r.dataset.range));
  };
  byId('balCmpRows').addEventListener('click', pickRow);
  byId('balCmpRows').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickRow(e); }
  });
}
