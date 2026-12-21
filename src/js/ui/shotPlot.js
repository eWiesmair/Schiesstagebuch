// Trefferbild-Dialog: Treffer auf der Scheibe setzen, verschieben und prüfen; Import per Link (#treffer?…).
// Der Dialog arbeitet auf einer Kopie (Runden + Lagen) – erst „Übernehmen“ schreibt in den Eintrag.
import { applyProfileToState } from '../core/profiles.js';
import { cloneSessionToEditor, createNewEditorState, getTargetPlan, getTodayIso, pickTemplateFields } from '../core/model.js';
import { getRowLabel, getTileStyle } from '../core/scoring.js';
import { isShootingSession } from '../core/sessionType.js';
import { getShotValueForMode } from '../core/stats.js';
import { PAGES_URL } from '../core/appinfo.js';
import { buildPhotoInstructions, extractShotLink, isShotLink, parseShotLink } from '../core/shotLink.js';
import {
  computeGroupStats, describeGroupAngles, describeOffset, getGroupAngles, getPlotCaliberMm, getPlotFace, getViewRadius, MAX_PLOT_MM,
  isSamePlotValue, normalizeCaliberMm, normalizeShotPlots, scoreShot
} from '../core/shotPlot.js';
import { defaultTargets, findTargetForLink } from '../core/targets.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { hideModal, showModal } from './modal.js';
import { markDirty, saveDraftToLocal } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { switchView } from './router.js';
import { confirmDiscard } from './editorChange.js';
import { renderRoundsUI } from './hits.js';
import { renderCanvas } from './preview.js';
import { applyTileStyle } from './roundsGrid.js';
import { renderTargetSvg } from './targetSvg.js';
import { formatMm1 } from '../core/format.js';

let work = null; // { face, ringMax, rounds, plots: Map('r:s' → {x,y}), manual: Set('r:s'), round, selected, caliber, full, note }
let drag = null;

const key = (r, s) => `${r}:${s}`;

export function isShotPlotOpen() {
  return !byId('shotPlotModal').classList.contains('hidden');
}

export function closeShotPlot() {
  hideModal('shotPlotModal');
  work = null;
  drag = null;
}

function rescore(r, s) {
  const k = key(r, s);
  const p = work.plots.get(k);
  if (!p || work.manual.has(k)) return;
  work.rounds[r][s] = scoreShot(work.face, p.x, p.y, work.caliber).token;
}

/**
 * Dialog öffnen. imported: Ergebnis von parseShotLink (Treffer werden in eine Runde eingesetzt).
 * true, wenn geöffnet (nur bei Ringwertung mit passender Scheibe, siehe getPlotFace).
 */
function openShotPlot({ round = store.activeRound, imported = null } = {}) {
  const face = getPlotFace(store.state);
  if (!face) {
    showToast('Trefferbild nur mit einer Scheibe mit Maßen (Stammdaten → Scheiben, im Wertungsmodus wählen).');
    return false;
  }
  const rounds = store.state.rounds.map(row => [...row]);
  const plots = new Map(normalizeShotPlots(store.state.shotPlots, rounds).map(p => [key(p.r, p.s), { x: p.x, y: p.y }]));
  work = {
    face, ringMax: face.ringMax, rounds, plots, manual: new Set(), round: Math.max(0, Math.min(rounds.length - 1, round)),
    selected: null, caliber: getPlotCaliberMm(store.state), full: false, note: ''
  };
  // Treffer, deren Wert nicht zur Lage passt (Grenzfall von Hand entschieden), bleiben unverändert
  plots.forEach((p, k) => {
    const [r, s] = k.split(':').map(Number);
    if (!isSamePlotValue(face, scoreShot(face, p.x, p.y, work.caliber).token, rounds[r][s])) work.manual.add(k);
  });
  if (imported) applyImport(imported);
  byId('inputPlotCaliber').value = formatMm1(work.caliber);
  showModal('shotPlotModal', { dismiss: closeShotPlot });
  renderShotPlot();
  return true;
}

function applyImport({ shots, ringMax, caliberMm, series, dropped }) {
  if (caliberMm) work.caliber = caliberMm;
  const plan = getTargetPlan(store.state);
  const notes = [];
  if (ringMax && ringMax !== work.ringMax) {
    notes.push(`Wertung bis ${ringMax} aus dem Link nicht übernommen – es gilt „${store.state.target.name}“ (bis ${work.ringMax}).`);
  }
  let r;
  if (series && series <= work.rounds.length) {
    r = series - 1;
  } else {
    r = work.rounds.findIndex(row => row.every(v => !v));
    if (r < 0) r = Math.max(0, Math.min(work.rounds.length - 1, store.activeRound));
    if (series) notes.push(`Serie ${series} gibt es im Ablauf nicht (${work.rounds.length} Runden).`);
  }
  const row = work.rounds[r];
  const label = getRowLabel(plan[r] || { kind: 'round', index: r + 1 }).long;
  if (row.some(Boolean)) notes.push(`${label} hatte schon Treffer – sie werden ersetzt.`);
  if (shots.length > row.length) notes.push(`${shots.length} Treffer erkannt, die Runde hat ${row.length} Schuss – ${shots.length - row.length} nicht übernommen.`);
  else if (shots.length < row.length) notes.push(`${shots.length} von ${row.length} Schuss erkannt.`);
  if (dropped) notes.push(`${dropped} ungültige Angabe(n) im Link übersprungen.`);
  row.forEach((_, s) => { row[s] = ''; work.plots.delete(key(r, s)); work.manual.delete(key(r, s)); });
  shots.slice(0, row.length).forEach((p, s) => {
    work.plots.set(key(r, s), { x: p.x, y: p.y });
    rescore(r, s);
  });
  work.round = r;
  work.note = [`Treffer für ${label} aus dem Link – bitte prüfen, dann „Übernehmen“.`, ...notes].join(' ');
}

function roundShots(r) {
  return [...work.plots].filter(([k]) => Number(k.split(':')[0]) === r).map(([k, p]) => ({ s: Number(k.split(':')[1]), ...p }));
}

function renderShotPlot() {
  if (!work) return;
  const { face, round } = work;
  const plan = getTargetPlan(store.state);
  const row = work.rounds[round];
  const label = getRowLabel(plan[round] || { kind: 'round', index: round + 1 }).long;
  byId('plotRoundLabel').textContent = `${label} (${row.filter(Boolean).length}/${row.length})`;
  byId('btnPlotPrevRound').disabled = round === 0;
  byId('btnPlotNextRound').disabled = round >= work.rounds.length - 1;
  byId('btnPlotPrevRound').classList.toggle('opacity-40', round === 0);
  byId('btnPlotNextRound').classList.toggle('opacity-40', round >= work.rounds.length - 1);
  const note = byId('plotNote');
  note.textContent = work.note;
  note.classList.toggle('hidden', !work.note);

  // Scheibe mit allen Treffern (andere Runden blass)
  const all = [...work.plots].map(([k, p]) => ({ r: Number(k.split(':')[0]), s: Number(k.split(':')[1]), ...p }));
  const current = all.filter(p => p.r === round);
  let borderCount = 0;
  const shots = all.map(p => {
    if (p.r !== round) return { x: p.x, y: p.y, kind: 'other' };
    const sc = scoreShot(face, p.x, p.y, work.caliber);
    const border = Boolean(sc.borderline) && !work.manual.has(key(p.r, p.s));
    if (border) borderCount += 1;
    return { x: p.x, y: p.y, kind: border ? 'border' : 'active', selected: p.s === work.selected, label: String(p.s + 1), slot: p.s };
  });
  const groupNow = computeGroupStats(current);
  const R = getViewRadius(face, all, { full: work.full });
  byId('plotTargetWrap').innerHTML = renderTargetSvg(face, {
    R, shots, caliberMm: work.caliber, mean: groupNow && groupNow.count >= 2 ? { x: groupNow.meanX, y: groupNow.meanY } : null,
    className: 'w-full h-full block'
  });
  byId('btnPlotFull').textContent = work.full ? 'Spiegel' : 'Ganze Scheibe';

  renderSelected();
  renderSlots();

  const sum = row.reduce((a, t) => a + (getShotValueForMode(t, 'rings', '', work.ringMax) || 0), 0);
  const parts = [`${label}: ${sum} Ringe`];
  if (groupNow && groupNow.count >= 2) parts.push(`Treffpunkt ${describeOffset(groupNow.meanX, groupNow.meanY)}`, `Streuung ${Math.round(groupNow.spread)} mm`);
  if (borderCount) parts.push(`⚠ ${borderCount} Grenzfall${borderCount > 1 ? 'fälle' : ''} (gelb) – antippen und Wert wählen`);
  byId('plotStats').textContent = parts.join(' · ');
  // Visierkorrektur und Streuung als Winkel (Distanz des Eintrags, aktuelle Runde)
  const angles = describeGroupAngles(getGroupAngles(store.state, groupNow));
  byId('plotAngles').textContent = angles.join('\n');
  byId('plotAngles').classList.toggle('hidden', !angles.length);
}

function renderSelected() {
  const box = byId('plotSelected');
  const s = work.selected;
  const p = s === null ? null : work.plots.get(key(work.round, s));
  box.classList.toggle('hidden', !p);
  if (!p) return;
  const token = work.rounds[work.round][s];
  const sc = scoreShot(work.face, p.x, p.y, work.caliber);
  const manual = work.manual.has(key(work.round, s));
  const info = [`Schuss ${s + 1}: ${token || '–'}`, `${formatMm1(sc.distance)} mm von der Mitte`];
  if (sc.borderline) info.push(`${formatMm1(sc.borderline.gap)} mm an der Linie ${sc.borderline.options.join('/')}`);
  if (manual) info.push('von Hand gewählt');
  byId('plotSelectedText').textContent = info.join(' · ');
  const opts = byId('plotSelectedOptions');
  opts.innerHTML = '';
  (sc.borderline ? sc.borderline.options : []).forEach(t => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.plotOption = t;
    btn.className = `min-w-[2.5rem] px-2.5 py-1.5 rounded-lg text-sm font-bold font-condensed border ${t === token ? 'bg-gold-500 text-slate-950 border-gold-400' : 'bg-tactical-800 text-slate-100 border-white/15'}`;
    btn.textContent = t;
    btn.addEventListener('click', () => {
      work.rounds[work.round][s] = t;
      work.manual.add(key(work.round, s));
      renderShotPlot();
    });
    opts.appendChild(btn);
  });
}

function renderSlots() {
  const wrap = byId('plotSlots');
  const row = work.rounds[work.round];
  wrap.innerHTML = '';
  wrap.style.gridTemplateColumns = `repeat(${Math.min(row.length, 10)}, minmax(0, 1fr))`;
  row.forEach((token, s) => {
    const hasPlot = work.plots.has(key(work.round, s));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.plotSlot = String(s);
    btn.className = `relative h-8 rounded-lg font-condensed font-bold text-sm flex items-center justify-center ${s === work.selected ? 'ring-2 ring-gold-400' : ''}`;
    const style = getTileStyle(token, 'rings', work.ringMax);
    if (style) {
      applyTileStyle(btn, style);
      btn.textContent = token;
    } else {
      btn.className += ' bg-tactical-950 border border-dashed border-white/15 text-slate-600';
      btn.textContent = '–';
    }
    if (hasPlot) {
      const dot = document.createElement('span');
      dot.className = 'absolute top-0.5 right-1 w-1.5 h-1.5 rounded-full bg-sky-400';
      btn.appendChild(dot);
    }
    btn.title = hasPlot ? `Schuss ${s + 1} (auf der Scheibe)` : `Schuss ${s + 1}`;
    btn.addEventListener('click', () => {
      work.selected = hasPlot && work.selected !== s ? s : null;
      renderShotPlot();
    });
    wrap.appendChild(btn);
  });
}

function toMm(e) {
  const svg = byId('plotTargetWrap').querySelector('svg');
  if (!svg || !svg.getScreenCTM()) return null;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  return { x: Math.round(p.x * 10) / 10, y: Math.round(-p.y * 10) / 10 };
}

// Nächster Treffer der gewählten Runde in Reichweite des Fingers (mm) oder null
function hitTest(p) {
  const R = getViewRadius(work.face, [...work.plots.values()], { full: work.full });
  const tol = Math.max(work.caliber / 2 + 2, R * 0.07);
  let best = null;
  roundShots(work.round).forEach(sh => {
    const d = Math.hypot(sh.x - p.x, sh.y - p.y);
    if (d <= tol && (!best || d < best.d)) best = { s: sh.s, d };
  });
  return best ? best.s : null;
}

function addShot(p) {
  const row = work.rounds[work.round];
  const s = row.findIndex(v => !v);
  if (s < 0) {
    showToast('Die Runde ist voll – erst einen Treffer löschen oder die Runde wechseln.');
    return;
  }
  if (Math.abs(p.x) > MAX_PLOT_MM || Math.abs(p.y) > MAX_PLOT_MM) return;
  work.plots.set(key(work.round, s), p);
  work.manual.delete(key(work.round, s));
  rescore(work.round, s);
  work.selected = s;
  renderShotPlot();
}

function applyShotPlot() {
  if (!work) return;
  const list = [...work.plots].map(([k, p]) => {
    const [r, s] = k.split(':').map(Number);
    return { r, s, x: p.x, y: p.y };
  });
  store.state.rounds = work.rounds;
  store.state.shotPlots = normalizeShotPlots(list, work.rounds);
  store.state.plotCaliberMm = store.state.shotPlots.length ? work.caliber : '';
  const row = work.rounds[work.round];
  const free = row.findIndex(v => !v);
  if (free >= 0) {
    store.activeRound = work.round;
    store.activeShot = free;
  } else {
    const next = work.rounds.findIndex(rw => rw.some(v => !v));
    store.activeRound = next >= 0 ? next : work.round;
    store.activeShot = next >= 0 ? work.rounds[next].findIndex(v => !v) : 0;
  }
  closeShotPlot();
  markDirty();
  renderCanvas();
  renderRoundsUI();
  showToast('Trefferbild übernommen');
}

export function bindShotPlotEvents() {
  byId('btnOpenShotPlot').addEventListener('click', () => openShotPlot());
  byId('btnPlotClose').addEventListener('click', closeShotPlot);
  byId('btnPlotCancel').addEventListener('click', closeShotPlot);
  byId('btnPlotApply').addEventListener('click', applyShotPlot);
  byId('btnPlotPrevRound').addEventListener('click', () => { if (work && work.round > 0) { work.round -= 1; work.selected = null; renderShotPlot(); } });
  byId('btnPlotNextRound').addEventListener('click', () => { if (work && work.round < work.rounds.length - 1) { work.round += 1; work.selected = null; renderShotPlot(); } });
  byId('btnPlotFull').addEventListener('click', () => { if (work) { work.full = !work.full; renderShotPlot(); } });
  byId('btnPlotDelete').addEventListener('click', () => {
    if (!work || work.selected === null) return;
    const k = key(work.round, work.selected);
    work.rounds[work.round][work.selected] = '';
    work.plots.delete(k);
    work.manual.delete(k);
    work.selected = null;
    renderShotPlot();
  });
  const caliberInput = byId('inputPlotCaliber');
  caliberInput.addEventListener('input', () => {
    if (!work || !caliberInput.value.trim()) return;
    work.caliber = normalizeCaliberMm(caliberInput.value);
    work.plots.forEach((_, k) => { const [r, s] = k.split(':').map(Number); rescore(r, s); });
    renderShotPlot();
  });
  caliberInput.addEventListener('blur', () => { if (work) caliberInput.value = formatMm1(work.caliber); });

  // Einstellungen → Funktionen: Auftrag für das Claude-Projekt bzw. den Gemini-Skill
  const textEl = byId('photoInstructionsText');
  const fillText = () => { textEl.value = buildPhotoInstructions(getAppUrl(), store.targets); };
  byId('btnShowPhotoInstructions').addEventListener('click', () => {
    fillText();
    textEl.classList.toggle('hidden');
  });
  byId('btnCopyPhotoInstructions').addEventListener('click', async () => {
    fillText();
    try {
      await navigator.clipboard.writeText(textEl.value);
      showToast('Auftrag kopiert – als Anweisung im Claude-Projekt bzw. Gemini-Skill einfügen');
    } catch {
      textEl.classList.remove('hidden');
      textEl.select();
      showToast('Kopieren nicht erlaubt – Text markieren und kopieren');
    }
  });
  // Rückfallweg: Link bzw. ganze KI-Antwort einfügen
  const linkInput = byId('inputShotLink');
  const openPasted = () => {
    const hash = extractShotLink(linkInput.value);
    if (!hash) return showToast('Kein Treffer-Link gefunden – er enthält „#treffer?…“.');
    linkInput.value = '';
    importShotLink(hash);
  };
  byId('btnOpenShotLink').addEventListener('click', openPasted);
  linkInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); openPasted(); } });

  // Antippen / Ziehen auf der Scheibe
  const wrap = byId('plotTargetWrap');
  wrap.addEventListener('pointerdown', (e) => {
    if (!work) return;
    const p = toMm(e);
    if (!p) return;
    drag = { s: hitTest(p), x: e.clientX, y: e.clientY, moved: false };
    try { wrap.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
    e.preventDefault();
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!work || !drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.moved = true;
    if (drag.s === null) return;
    const p = toMm(e);
    if (!p) return;
    const k = key(work.round, drag.s);
    work.plots.set(k, p);
    work.manual.delete(k);
    rescore(work.round, drag.s);
    work.selected = drag.s;
    renderShotPlot();
  });
  const end = (e) => {
    if (!work || !drag) return;
    const d = drag;
    drag = null;
    if (d.s !== null) {
      if (!d.moved) { work.selected = work.selected === d.s ? null : d.s; renderShotPlot(); }
      return;
    }
    if (!d.moved) {
      const p = toMm(e);
      if (p) addShot(p);
    }
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', () => { drag = null; });
}

// Adresse dieser App für Treffer-Links (als lokale Datei: die veröffentlichte Seite)
function getAppUrl() {
  if (/^https?:$/.test(location.protocol)) return `${location.origin}${location.pathname}`;
  return `${PAGES_URL}Schiesstagebuch.html`;
}

// Knopf „Trefferbild“ in der Wertungs-Zeile des Treffer-Tabs: nur bei passender Scheibe
export function renderShotPlotButton() {
  const face = getPlotFace(store.state);
  byId('btnOpenShotPlot').classList.toggle('hidden', !face || !isShootingSession(store.state) || !store.state.withFormat);
}

// ---------------------------------------------------------------- Import per Link

// Scheibe aus den Stammdaten passend zum Link (Kürzel, Höchstwert) setzen – über einen Wertungsmodus mit
// dieser Scheibe, sonst direkt. Ohne eigene Scheibe dieser Art (z. B. neue App ohne Scheiben) gilt die eingebaute
// Vorlage – sie steckt dann nur im Eintrag, Stammdaten werden nicht angelegt. Sonst bleibt der Eintrag unverändert.
function setTargetForLink(state, code, ringMax) {
  const current = state.scoringMode === 'rings' && state.target && state.target.scaled ? state.target : null;
  const wanted = code || (current && current.code) || 'praezision';
  const preferId = current ? current.id : '';
  const find = (list, prefer = '') => findTargetForLink(list, wanted, ringMax, prefer) || findTargetForLink(list, wanted, null, prefer);
  const target = find(store.targets, preferId) || find(defaultTargets());
  if (!target) return state;
  const profiles = store.scoringProfiles.filter(p => p.mode === 'rings' && p.targetId === target.id);
  const profile = profiles.find(p => p.targetType === 'target') || profiles[0];
  if (profile) return applyProfileToState(state, profile, store.targets);
  return Object.assign(state, cloneSessionToEditor({ ...state, scoringProfileId: '', scoringMode: 'rings', targetType: 'target', target: { ...target } }));
}

// Eintrag für den Import: heutigen Eintrag im Editor fortsetzen, sonst einen neuen mit denselben Einstellungen.
// Scheibe/Wertung aus dem Link nur übernehmen, solange der Eintrag noch keine Treffer hat.
function prepareStateForImport(code, ringMax) {
  const fits = (s) => getPlotFace(s) && (!code || s.target.code === code) && (!ringMax || s.target.ringMax === ringMax);
  const st = store.state;
  const usable = (s) => isShootingSession(s) && s.withFormat && getPlotFace(s);
  if (usable(st) && st.date === getTodayIso()) {
    if (!fits(st) && !st.rounds.some(row => row.some(Boolean))) setTargetForLink(st, code, ringMax);
    return;
  }
  const base = pickTemplateFields(st, { sensor: store.mantisEnabled });
  const next = createNewEditorState({ ...base, date: getTodayIso(), sessionType: isShootingSession(st) ? st.sessionType : 'training', withFormat: true });
  if (!fits(next)) setTargetForLink(next, code, ringMax);
  store.state = next;
  store.isDirty = false;
  store.activeRound = 0;
  store.activeShot = 0;
}

/** Treffer-Link („#treffer?…“) übernehmen: Editor öffnen und Trefferbild mit den Treffern zeigen. */
export function importShotLink(hash) {
  if (!isShotLink(hash)) return false;
  const parsed = parseShotLink(hash);
  if (!parsed.ok) {
    showToast(parsed.error);
    return true;
  }
  if (parsed.code && !store.targets.some(t => t.scaled && t.code === parsed.code)) {
    showToast(`Scheibe „${parsed.code}“ fehlt unter Stammdaten → Scheiben – Treffer kommen auf die Scheibe des Eintrags.`);
    parsed.code = '';
  }
  const run = () => {
    prepareStateForImport(parsed.code, parsed.ringMax);
    saveDraftToLocal();
    store.activeTab = 'hits';
    if (store.activeView !== 'editor') switchView('editor'); // im Editor bleiben, ohne nach oben zu springen
    renderAllEditorUI();
    openShotPlot({ imported: parsed });
  };
  // Treffer passen in den offenen Eintrag (heute, mit Scheibe): ohne Rückfrage dort weiter
  const st = store.state;
  if (isShootingSession(st) && st.withFormat && getPlotFace(st) && st.date === getTodayIso()) { run(); return true; }
  confirmDiscard(run, {
    title: 'Ungespeicherter Eintrag',
    message: 'Im Editor ist noch ein ungespeicherter Eintrag offen, in den die Treffer nicht passen. Verwerfen und einen neuen Eintrag für die Treffer anlegen?',
    okLabel: 'Verwerfen & neu',
    cancelLabel: 'Abbrechen'
  });
  return true;
}
