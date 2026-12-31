// Ballistik-Ansicht: Absehen-Grafik mit X, Vollbild mit Ansichten, Zoom und Gesten. Im Rechner immer der Haltebereich in
// Nacht ohne Knöpfe; Ansicht, Zahlen und Nacht/Tag wählt man im Vollbild „Groß“ (Nutzer 2026-12-29, E3 A).
import { fieldOfView, magRange, opticReticle, viewMags } from '../../core/ballistics/hold.js';
import {
  drawableReticle, markCaption, outsideAdvice, reticleMark, reticleSvg, reticleViews, viewFrame
} from '../../core/ballistics/reticleDraw.js';
import { combinedTurretTag, holdTag, magText, markTag, turretTag } from '../../core/ballistics/text.js';
import { formatFixed } from '../../core/format.js';
import { findCatalogOptic, unitShort } from '../../core/optics.js';
import { byId, setChipOn } from '../dom.js';
import { openRecord } from '../itemPage.js';
import { hideModal, showModal } from '../modal.js';
import { refreshView } from '../router.js';
import { currentCombo, magOf, opticOf, scaleOf, sfpOf, state, update } from './calcState.js';

// Absehen-Grafik: was zuletzt gezeichnet wurde (für das Vollbild) und Zoom/Ausschnitt im Vollbild
let retView = null;
const retZoom = { z: 1, cx: 0, cy: 0 };
const MAX_RET_ZOOM = 8;
// Ansicht im Vollbild je Kombination: 'auto' (Haltebereich bzw. Ausschnitt um das X), VPA-2 'ret' | 'all' | 'mid',
// FFP eine Vergrößerung (Sehfeld wie im Glas); nur für diese Sitzung, nicht gespeichert. Im Rechner immer 'auto'.
const retViews = {};

/* ------------------------------ Absehen-Grafik ------------------------------ */
export function hideReticle() {
  byId('balRetBox').classList.add('hidden');
  byId('balRetMini').innerHTML = '';
  retView = null;
  if (isReticleModalOpen()) closeReticleModal();
}

// FFP mit bekanntem Sehfeld: Ansicht nach Vergrößerung wählbar (Werte bleiben gleich, nur der Ausschnitt ändert sich)
function ffpViews(optic) {
  const cat = findCatalogOptic(optic.catalogId);
  if (fieldOfView(optic, 1, cat) === null) return null;
  return { mags: viewMags(optic), fov: (mag) => fieldOfView(optic, mag, cat) };
}

// Ausschnitt ohne Zoom: FFP-Ansicht = Sehfeld bei der Vergrößerung, sonst viewFrame (VPA-2: Haltebereich usw.)
function frameOf(drawable, ffp, view, focus) {
  if (ffp && view !== 'auto') return { cx: 0, cy: 0, half: ffp.fov(view) / 2, glass: ffp.fov(view) / 2 };
  return viewFrame(drawable, ffp ? 'auto' : view, focus);
}

// Knöpfe der Ansicht (nur Vollbild): VPA-2 Haltebereich/Strichplatte/Gesamt/Mitte, FFP Auto/1×–8×
function renderViewChips() {
  const wrap = byId('balRetModalView');
  const options = !retView ? null
    : retView.ffp ? ['auto', ...retView.ffp.mags].map(v => ({ key: v, label: v === 'auto' ? 'Auto' : magText(v) }))
      : reticleViews(retView.drawable);
  wrap.classList.toggle('hidden', !options);
  wrap.innerHTML = '';
  if (!options) return;
  const row = document.createElement('div');
  row.className = 'flex flex-wrap justify-center gap-1.5';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', retView.ffp ? 'Ansicht nach Vergrößerung' : 'Ansicht');
  options.forEach(({ key, label }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.view = String(key);
    b.className = 'chip min-w-[44px] px-2.5 text-xs';
    setChipOn(b, key === retView.view);
    b.textContent = label;
    row.appendChild(b);
  });
  wrap.appendChild(row);
  if (!retView.ffp) return;
  const note = document.createElement('p');
  note.className = 'text-[11px] text-slate-400 text-center leading-snug pt-1';
  note.textContent = retView.view === 'auto'
    ? 'FFP: Haltewerte gelten bei jeder Vergrößerung. Die Ansicht zeigt nur einen anderen Ausschnitt.'
    : `FFP: Haltewerte gelten bei jeder Vergrößerung. Sehfeld bei ${magText(retView.view)} ≈ ${formatFixed(retView.ffp.fov(retView.view), 0)} ${unitShort(retView.drawable.unit)}.`;
  wrap.appendChild(note);
}

// Zahlen im SFP-Absehen (echte mrad / Aufdruck) und Nacht im Vollbild – gemerkt auf dem Gerät
function renderReticleOpts() {
  const wrap = byId('balRetModalOpts');
  wrap.innerHTML = '';
  if (!retView) return;
  const btn = (key, label, on) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.opt = key;
    b.className = 'chip px-2.5 text-xs';
    setChipOn(b, on);
    b.textContent = label;
    wrap.appendChild(b);
  };
  if (retView.drawable.kind === 'vpa2' && retView.sfp) {
    btn('real', `Zahlen: echte ${unitShort(retView.drawable.unit)}`, state.retLabels === 'real');
    btn('print', 'Zahlen: Aufdruck', state.retLabels === 'print');
  }
  btn('night', 'Nacht', state.retNight);
}

function setReticleView(v) {
  if (!retView) return;
  const view = v === 'auto' || !retView.ffp ? v : Number(v);
  const ok = retView.ffp ? view === 'auto' || retView.ffp.mags.includes(view) : (reticleViews(retView.drawable) || []).some(o => o.key === view);
  if (!ok) return;
  retViews[retView.comboId] = view;
  retZoom.z = 1;
  refreshView('ballistics');
}

function svgOpts(extra) {
  return {
    mark: retView.mark,
    night: state.retNight,
    labels: retView.labels,
    marks: retView.marks,
    ...extra
  };
}

/**
 * Absehen mit X in allen Modi (Entscheidung 2/3): Turm = X in der Mitte mit den Klicks, „ohne Korrektur“ grau;
 * Absehen = X mit „Marke …“; Kombiniert = Kreis in der Mitte mit den Turm-Klicks (Höhe und Seite), X auf dem Strich.
 * Liefert den Hinweis, wenn der Haltepunkt außerhalb der Teilung liegt (sonst null).
 */
export function renderReticle(combo, optic, o) {
  const mag = magOf(combo, optic);
  // Jagdabsehen (4A-I): Abdeckmaße bei der eingestellten Vergrößerung
  const drawable = drawableReticle(optic, mag);
  if (!drawable) { hideReticle(); return null; }
  const hunt = drawable.kind === 'hunt';
  const mark = reticleMark(o);
  const ghost = { x: -o.full.right, y: o.full.up };
  const sfp = sfpOf(optic);
  const grid = drawable.kind === 'grid';
  const ffp = ffpViews(optic);
  const options = ffp ? ['auto', ...ffp.mags] : (reticleViews(drawable) || []).map(v => v.key);
  const wanted = retViews[combo.id];
  const view = wanted !== undefined && options.includes(wanted) ? wanted : 'auto';
  const advice = outsideAdvice(drawable, o, optic);
  const u = unitShort(drawable.unit);
  const scale = scaleOf(optic, o);
  const t = o.elevation.turret;
  let marks;
  let caption;
  if (o.mode === 'turret') {
    marks = { ghost, tag: turretTag(o), line: null };
    caption = markCaption(mark, drawable.unit, { turret: true });
  } else {
    const turned = t ? combinedTurretTag(o) : null;
    marks = {
      // „ohne Korrektur“ nur im Modus Turm: im Modus Kombiniert liegt es dicht am X und verdeckt Marke und Schild
      ghost: null,
      tag: drawable.kind === 'cdr' || hunt ? holdTag(mark) : markTag(mark, scale),
      turretTag: turned,
      // VPA-2: Zahlen stehen rechts der Achse → Schild links, damit es sie nicht verdeckt
      tagSide: drawable.kind === 'vpa2' ? -1 : null,
      outside: Boolean(advice),
      line: 'center'
    };
    caption = markCaption(mark, drawable.unit, { turret: turned, outside: Boolean(advice), scale });
  }
  const focus = o.mode === 'turret' ? ghost : mark;
  const miniFrame = frameOf(drawable, ffp, 'auto', focus);
  const name = `${grid ? `Hilfsraster (${u})` : `Absehen ${drawable.name}`}${sfp || hunt ? ` · ${magText(mag)}` : ''}`;
  retView = {
    comboId: combo.id,
    drawable,
    mark,
    marks,
    focus,
    labels: drawable.kind === 'vpa2' && sfp ? { mode: state.retLabels, factor: o.factor } : null,
    frame: frameOf(drawable, ffp, view, focus),
    label: grid ? 'Hilfsraster – nicht dein Absehen' : '',
    caption,
    title: `${name}${ffp && view !== 'auto' ? ` · Ansicht ${magText(view)}` : ''}${opticReticle(optic).unverified ? ' · ungeprüft' : ''}`,
    sfp,
    magBox: (sfp && o.mode !== 'turret') || hunt,
    ffp,
    view
  };
  byId('balRetBox').classList.remove('hidden');
  byId('balRetName').textContent = name;
  byId('btnBalRetUnverified').classList.toggle('hidden', !opticReticle(optic).unverified);
  // Rechner: Haltebereich in Nacht, unabhängig von der Wahl im Vollbild
  byId('balRetMini').innerHTML = reticleSvg(drawable, svgOpts({
    half: miniFrame.half, cx: miniFrame.cx, cy: miniFrame.cy, glass: miniFrame.glass, id: 'balRetMiniSvg', label: retView.label,
    smallMark: smallMarkOf(drawable, miniFrame.half), night: true
  }));
  byId('balRetCap').textContent = caption;
  if (isReticleModalOpen()) renderReticleModal();
  return advice;
}

// X kleiner, wo das Absehen selbst klein im Bild ist: VEP-CDR, Jagdabsehen weit draußen, FFP-Ansicht mit ganzem Sehfeld
const smallMarkOf = (drawable, half) => drawable.kind === 'cdr' || (drawable.kind === 'hunt' && half > 14);

const isReticleModalOpen = () => !byId('balRetModal').classList.contains('hidden');

function renderReticleModal() {
  if (!retView) return;
  const f = retView.frame;
  if (retZoom.z <= 1) { retZoom.cx = f.cx; retZoom.cy = f.cy; }
  const half = f.half / retZoom.z;
  byId('balRetModalTitle').textContent = retView.title;
  byId('balRetStage').innerHTML = reticleSvg(retView.drawable, svgOpts({
    half, cx: retZoom.cx, cy: retZoom.cy, glass: f.glass, id: 'balRetBigSvg', label: retZoom.z === 1 ? retView.label : '',
    smallMark: ((Boolean(retView.ffp) && retView.view !== 'auto') || smallMarkOf(retView.drawable, half)) && retZoom.z < 3
  }));
  renderViewChips();
  renderReticleOpts();
  byId('balRetModalCap').textContent = retView.caption;
  byId('btnBalRetZoomIn').disabled = retZoom.z >= MAX_RET_ZOOM;
  byId('btnBalRetZoomOut').disabled = retZoom.z <= 1;
  const combo = currentCombo();
  const optic = combo ? opticOf(combo) : null;
  byId('balRetModalMagBox').classList.toggle('hidden', !retView.magBox || !optic);
  if (retView.magBox && optic) {
    const range = magRange(optic);
    const mag = magOf(combo, optic);
    const input = byId('balRetModalMag');
    input.min = String(range.min);
    input.max = String(range.max);
    input.value = String(mag);
    byId('balRetModalMagText').textContent = byId('balMagText').textContent;
  }
}

// Zoom um einen Punkt (Absehen-Einheiten); bei z = 1 wieder auf den Ausschnitt der Ansicht
function zoomReticle(factor, at = null) {
  if (!retView) return;
  const z = Math.min(MAX_RET_ZOOM, Math.max(1, retZoom.z * factor));
  if (at) {
    const k = retZoom.z / z;
    retZoom.cx = at.x - (at.x - retZoom.cx) * k;
    retZoom.cy = at.y - (at.y - retZoom.cy) * k;
  }
  retZoom.z = z;
  clampPan();
  renderReticleModal();
}

// Knöpfe: Ausschnitt auf die Mitte zwischen Absehen-Mitte und X (bzw. „ohne Korrektur“) legen;
// passt beides nicht mehr hinein, auf diesen Punkt
function stepReticleZoom(factor) {
  if (!retView) return;
  retZoom.z = Math.min(MAX_RET_ZOOM, Math.max(1, retZoom.z * factor));
  const half = retView.frame.half / retZoom.z;
  const { x, y } = retView.focus;
  const both = Math.max(Math.abs(x), Math.abs(y)) / 2 + half * 0.25 <= half;
  retZoom.cx = both ? x / 2 : x;
  retZoom.cy = both ? y / 2 : y;
  clampPan();
  renderReticleModal();
}

function resetReticleZoom() {
  retZoom.z = 1;
  clampPan();
  renderReticleModal();
}

function clampPan() {
  if (!retView) return;
  const f = retView.frame;
  if (retZoom.z <= 1) { retZoom.cx = f.cx; retZoom.cy = f.cy; return; }
  const lim = f.half * 1.6;
  retZoom.cx = Math.min(f.cx + lim, Math.max(f.cx - lim, retZoom.cx));
  retZoom.cy = Math.min(f.cy + lim, Math.max(f.cy - lim, retZoom.cy));
}

function openReticleModal() {
  if (!retView) return;
  retZoom.z = 1;
  showModal('balRetModal', { dismiss: closeReticleModal });
  renderReticleModal();
  byId('btnBalRetClose').focus();
}

function closeReticleModal() {
  hideModal('balRetModal');
  byId('balRetStage').innerHTML = '';
}

// Bildschirm-Punkt → Absehen-Einheiten im aktuellen Ausschnitt
function stagePoint(clientX, clientY) {
  const rect = byId('balRetStage').getBoundingClientRect();
  const half = retView.frame.half / retZoom.z;
  return {
    x: retZoom.cx - half + ((clientX - rect.left) / rect.width) * 2 * half,
    y: retZoom.cy - half + ((clientY - rect.top) / rect.height) * 2 * half
  };
}

// Zwei Finger: zoomen; ein Finger/Maus: verschieben; Doppeltipp: ganz zeigen; Mausrad: zoomen
function bindReticleGestures() {
  const stage = byId('balRetStage');
  const pointers = new Map();
  let pinch = null;
  let drag = null;
  let lastTap = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (!retView) return;
    stage.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), z: retZoom.z };
      drag = null;
    } else if (pointers.size === 1) {
      drag = { x: e.clientX, y: e.clientY, cx: retZoom.cx, cy: retZoom.cy };
      const now = Date.now();
      if (now - lastTap < 320) { resetReticleZoom(); lastTap = 0; drag = null; return; }
      lastTap = now;
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!retView || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.dist > 0) zoomReticle((pinch.z * d) / pinch.dist / retZoom.z, stagePoint((a.x + b.x) / 2, (a.y + b.y) / 2));
    } else if (drag && retZoom.z > 1) {
      const rect = stage.getBoundingClientRect();
      const half = retView.frame.half / retZoom.z;
      retZoom.cx = drag.cx - ((e.clientX - drag.x) / rect.width) * 2 * half;
      retZoom.cy = drag.cy - ((e.clientY - drag.y) / rect.height) * 2 * half;
      clampPan();
      renderReticleModal();
    }
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) drag = null;
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('wheel', (e) => {
    if (!retView) return;
    e.preventDefault();
    zoomReticle(e.deltaY < 0 ? 1.25 : 0.8, stagePoint(e.clientX, e.clientY));
  }, { passive: false });
}

export function bindReticleEvents() {
  byId('balRetModalOpts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-opt]');
    if (!b) return;
    update(() => {
      if (b.dataset.opt === 'night') state.retNight = !state.retNight;
      else state.retLabels = b.dataset.opt;
    });
  });
  byId('balRetModalView').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (b) setReticleView(b.dataset.view);
  });
  byId('btnBalRetBig').addEventListener('click', openReticleModal);
  byId('btnBalRetUnverified').addEventListener('click', () => { const optic = opticOf(currentCombo()); if (optic) openRecord('reticle', optic.reticleId); });
  byId('balRetMini').addEventListener('click', openReticleModal);
  byId('btnBalRetClose').addEventListener('click', closeReticleModal);
  byId('btnBalRetZoomIn').addEventListener('click', () => stepReticleZoom(1.5));
  byId('btnBalRetZoomOut').addEventListener('click', () => stepReticleZoom(1 / 1.5));
  bindReticleGestures();
}
