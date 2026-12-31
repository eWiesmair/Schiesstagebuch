// Stammdaten Absehen (Ballistik, Nutzer 2026-12-31, E1–E5 A): eigene Absehen als Liste, mehrere Optiken können dasselbe
// nutzen. Ein Absehen besteht aus Bausteinen (Strichskala, Fallpunkte, Windpunkte, Kreis, Punkt, Balken); alle Maße in
// der Einheit des Absehens (mrad oder MOA), gemessen ab der Mitte. Bildebene und Kalibrier-Vergrößerung stehen bei der
// Optik, weil sie sich bei gleichem Absehen je Modell unterscheiden. Eingebaute Absehen: core/reticles.js.
// Gezeichnet wird in core/ballistics/reticleDraw.js, gerechnet in core/ballistics/hold.js.
import { cleanText, formatPlain, sortByName } from './format.js';
import { looseKey } from './kiLink.js';
import { findReticle, isOwnReticleId, OWN_RETICLE_PREFIX, RETICLES } from './reticles.js';
import { createId, sanitizeList, toNumberOrNull } from './util.js';

export const RING_SHAPES = [
  { id: 'full', label: 'geschlossen' },
  { id: 'cross', label: 'vier Lücken (oben, unten, seitlich)' },
  { id: 'open', label: 'unten offen (Hufeisen)' }
];
const RING_SHAPE_IDS = RING_SHAPES.map(s => s.id);

/** Größtes Maß ab der Mitte (mrad bzw. MOA) und Höchstzahlen, damit die Zeichnung überschaubar bleibt */
const MAX_POS = 300;
const MAX_STROKES = 200;
const MAX_DROPS = 20;
const MAX_ROWS = 60;
const MAX_DOTS = 30;

/** Zahlenfelder: Feld → [kleinster, größter Wert, Bezeichnung] */
export const RETICLE_NUMBERS = {
  step: [0.05, 50, 'Höhe: Strich alle'],
  down: [0.05, MAX_POS, 'Höhe: unten bis'],
  up: [0.05, MAX_POS, 'Höhe: oben bis'],
  sideStep: [0.05, 50, 'Seite: Strich alle'],
  sideFrom: [0.05, MAX_POS, 'Seite: ab'],
  side: [0.05, MAX_POS, 'Seite: bis'],
  sideFine: [0.05, 50, 'Seite: Zwischenstrich alle'],
  sideFineFrom: [0, MAX_POS, 'Seite: Zwischenstriche ab'],
  labelStep: [0.05, 100, 'Zahlen alle'],
  windDot: [0.01, 5, 'Windpunkt-Ø'],
  windDotEven: [0.01, 5, 'Windpunkt-Ø an geraden Werten'],
  dot: [0.01, 20, 'Punkt-Ø'],
  gap: [0.01, 50, 'Mitte frei'],
  ring: [0.1, 2 * MAX_POS, 'Kreis-Ø'],
  ringWidth: [0.01, 20, 'Kreis-Strichstärke'],
  postSide: [0.1, MAX_POS, 'Balken seitlich ab'],
  postDown: [0.1, MAX_POS, 'Balken unten ab'],
  postUp: [0.1, MAX_POS, 'Balken oben ab'],
  postWidth: [0.01, 20, 'Balkenbreite']
};

const round4 = (v) => Math.round(v * 10000) / 10000;
const isWhole = (v) => Math.abs(v - Math.round(v)) < 1e-9;

/* ------------------------------ Fallpunkte, Windpunkte ------------------------------ */

function cleanDrops(raw) {
  const out = new Map();
  (Array.isArray(raw) ? raw : []).forEach(d => {
    const value = toNumberOrNull(d && d.value, 0.05, MAX_POS);
    if (value !== null && !out.has(value) && out.size < MAX_DROPS) out.set(value, { label: cleanText(d.label, 6), value });
  });
  return [...out.values()].sort((a, b) => a.value - b.value);
}

function cleanRows(raw) {
  const out = new Map();
  (Array.isArray(raw) ? raw : []).forEach(r => {
    const drop = toNumberOrNull(r && r.drop, 0.05, MAX_POS);
    const dots = [...new Set((r && Array.isArray(r.dots) ? r.dots : []).map(v => toNumberOrNull(v, 0.05, MAX_POS)).filter(v => v !== null))];
    if (drop !== null && dots.length && !out.has(drop) && out.size < MAX_ROWS) out.set(drop, { drop, dots: dots.sort((a, b) => a - b).slice(0, MAX_DOTS) });
  });
  return [...out.values()].sort((a, b) => a.drop - b.drop);
}

// Zahl oder Bereich ganzer Zahlen („3“, „1,5“, „1–6“) → Liste; null = ungültig
function readValues(text) {
  const range = text.match(/^(\d+)\s*[-–]\s*(\d+)$/);
  if (range) {
    const [a, b] = [Number(range[1]), Number(range[2])];
    return a >= 1 && b >= a && b <= MAX_POS ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : null;
  }
  const value = toNumberOrNull(text, 0.05, MAX_POS);
  return value === null ? null : [value];
}

const parts = (text, sep) => String(text || '').split(sep).map(s => s.trim()).filter(Boolean);

/** Fallpunkte aus Text: „4 = 1,63; 5 = 2,76“ (Zahl im Glas = Tiefe) oder nur „1,63; 2,76“. { drops } oder { error } */
export function parseDrops(text) {
  const drops = [];
  for (const part of parts(text, /[;\n]/)) {
    const [left, right] = part.includes('=') ? part.split('=').map(s => s.trim()) : ['', part];
    const value = toNumberOrNull(right, 0.05, MAX_POS);
    if (value === null) return { error: part };
    if (drops.some(d => d.value === value)) return { error: `${part} (doppelt)` };
    drops.push({ label: left, value });
  }
  if (drops.length > MAX_DROPS) return { error: `mehr als ${MAX_DROPS} Punkte` };
  return { drops: cleanDrops(drops) };
}

/** Windpunkte aus Text: je Reihe „Tiefe: Punkte je Seite“, z. B. „1–2: 1–2; 3: 0,65/1,33“. { rows } oder { error } */
export function parseWindRows(text) {
  const rows = [];
  for (const part of parts(text, /[;\n]/)) {
    const [left, right, more] = part.split(':').map(s => s.trim());
    const drops = readValues(left || '');
    const dots = parts(right, '/').map(readValues);
    if (!drops || !dots.length || dots.includes(null) || more !== undefined) return { error: part };
    if (drops.some(d => rows.some(r => r.drop === d))) return { error: `${part} (Reihe doppelt)` };
    drops.forEach(drop => rows.push({ drop, dots: dots.flat() }));
  }
  if (rows.length > MAX_ROWS) return { error: `mehr als ${MAX_ROWS} Reihen` };
  return { rows: cleanRows(rows) };
}

export const formatDrops = (drops) => (drops || []).map(d => `${d.label ? `${d.label} = ` : ''}${formatPlain(d.value)}`).join('; ');

// 1, 2, 3, 4 → „1–4“; alles andere einzeln mit „/“
const formatDots = (dots) => (dots.length > 1 && dots.every((v, i) => v === dots[0] + i && isWhole(v))
  ? `${dots[0]}–${dots[dots.length - 1]}` : dots.map(formatPlain).join('/'));

/** Gegenrichtung zu parseWindRows; aufeinanderfolgende ganze Tiefen mit gleichen Punkten zusammengefasst */
export function formatWindRows(rows) {
  const groups = [];
  (rows || []).forEach(({ drop, dots }) => {
    const text = formatDots(dots);
    const last = groups[groups.length - 1];
    if (last && last.text === text && isWhole(drop) && isWhole(last.to) && drop === last.to + 1) last.to = drop;
    else groups.push({ from: drop, to: drop, text });
  });
  return groups.map(g => `${formatPlain(g.from)}${g.to !== g.from ? `–${formatPlain(g.to)}` : ''}: ${g.text}`).join('; ');
}

/* ------------------------------------ Datensatz ------------------------------------ */

export function sanitizeReticle(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = cleanText(raw.name, 60);
  if (!name) return null;
  const n = Object.fromEntries(Object.entries(RETICLE_NUMBERS).map(([key, [min, max]]) => [key, toNumberOrNull(raw[key], min, max)]));
  // zu viele Striche: Teilung verwerfen statt die Zeichnung zu überladen
  if (n.step !== null && Math.max(n.down || 0, n.up || 0) / n.step > MAX_STROKES) n.step = null;
  if (n.sideStep !== null && (n.side || 0) / n.sideStep > MAX_STROKES) n.sideStep = null;
  if (n.sideFine !== null && (n.side || 0) / n.sideFine > MAX_STROKES) n.sideFine = null;
  return {
    id: cleanText(raw.id, 80) || newReticleId(),
    name,
    maker: cleanText(raw.maker, 60),
    unit: raw.unit === 'moa' ? 'moa' : 'mrad',
    ...n,
    drops: cleanDrops(raw.drops),
    windRows: cleanRows(raw.windRows),
    ringShape: RING_SHAPE_IDS.includes(raw.ringShape) ? raw.ringShape : 'full',
    // feine Linie von der Mitte bzw. der Skala bis zu den Balken
    postLine: raw.postLine === true,
    source: cleanText(raw.source, 120),
    remark: cleanText(raw.remark, 160),
    // „Mit der Herstellerzeichnung verglichen“ (E4): ohne zeigt der Rechner „Absehen ungeprüft“
    verified: raw.verified === true
  };
}

export const newReticleId = () => `${OWN_RETICLE_PREFIX}${createId()}`;

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs; nach Namen sortiert
export const sanitizeReticleList = (list) => sortByName(sanitizeList(list, sanitizeReticle, { newId: newReticleId }));

const hasStrokes = (r) => r.step !== null && r.down !== null && r.down >= r.step;
/** Gibt es Maße zum Zeichnen? Ohne sie zeigt der Rechner das Hilfsraster. */
export const hasReticleDrawing = (r) => Boolean(r && (hasStrokes(r) || (r.sideStep !== null && r.side !== null) || (r.step !== null && r.up !== null)
  || r.drops.length || r.windRows.length || r.ring !== null || r.dot !== null || r.postSide !== null || r.postDown !== null || r.postUp !== null));

/**
 * Eigenes Absehen in der Form des Katalogs (core/reticles.js) für Rechner und Zeichnung: scale und bdc wie dort,
 * own = der Datensatz. holdMarks: null = keine Haltemarken bekannt (Haltepunkt nur als Zahl).
 */
export function toCatalogReticle(rec) {
  return {
    id: rec.id,
    name: rec.name,
    maker: rec.maker,
    unit: rec.unit,
    calibrationMag: null,
    holdMarks: hasStrokes(rec) || rec.drops.length ? true : null,
    scale: hasStrokes(rec) ? { up: rec.up || 0, down: rec.down, step: rec.step } : null,
    bdc: rec.drops.length ? rec.drops.map(d => ({ label: d.label, name: d.label ? '' : 'Fallpunkt', mrad: d.value })) : null,
    own: rec
  };
}

/**
 * Eigenes Absehen einer Optik: über die ID, sonst über den Namen (dasselbe Absehen auf zwei Geräten angelegt: nach
 * dem Abgleich bleibt je Name nur ein Datensatz). null = eingebaut, gelöscht oder nur ein Name.
 */
export function ownReticleOf(optic, reticles) {
  if (!optic || !isOwnReticleId(optic.reticleId)) return null;
  return (reticles || []).find(r => r.id === optic.reticleId) || findReticleByName(reticles, optic.reticleName);
}

/** Optik mit ihrem eigenen Absehen (optic.reticle) für Rechner und Zeichnung; sonst unverändert. */
export function withReticle(optic, reticles) {
  const rec = ownReticleOf(optic, reticles);
  return rec ? { ...optic, reticle: toCatalogReticle(rec) } : optic;
}

/* ------------------------------- Zuordnung zur Optik ------------------------------- */

/** Eigenes Absehen zum Namen (Groß-/Kleinschreibung und Satzzeichen egal) mit passender Einheit oder null */
export function findReticleByName(reticles, name, unit = '') {
  const key = looseKey(name);
  return (key && (reticles || []).find(r => looseKey(r.name) === key && (!unit || r.unit === unit))) || null;
}

/**
 * Optiken nach dem Speichern eines Absehens nachführen: Verknüpfte bekommen den aktuellen Namen (er bleibt stehen, wenn
 * das Absehen gelöscht wird); Optiken, die bisher nur diesen Namen haben, werden damit verknüpft (gleiche Einheit).
 * Liefert { optics, linked: [Namen der neu verknüpften] }; optics ist dieselbe Liste, wenn sich nichts ändert.
 */
export function linkOptics(optics, rec, reticles) {
  const known = new Set((reticles || []).map(r => r.id));
  const linked = [];
  let changed = false;
  const next = (optics || []).map(o => {
    if (o.reticleId === rec.id) {
      if (o.reticleName === rec.name) return o;
      changed = true;
      return { ...o, reticleName: rec.name };
    }
    if (findReticle(o.reticleId) || known.has(o.reticleId) || o.unit !== rec.unit || looseKey(o.reticleName) !== looseKey(rec.name)) return o;
    changed = true;
    linked.push(o.name);
    return { ...o, reticleId: rec.id, reticleName: rec.name };
  });
  return { optics: changed ? next : optics, linked };
}

/** Name des Absehens einer Optik (eingebaut, eigenes oder nur der Name) */
export function opticReticleLabel(optic, reticles) {
  const r = findReticle(optic.reticleId) || (reticles || []).find(x => x.id === optic.reticleId) || ownReticleOf(optic, reticles);
  return r ? [r.name, r.maker ? `(${r.maker})` : ''].filter(Boolean).join(' ') : optic.reticleName || '';
}

/* --------------------------------- Anzeige und Kopie --------------------------------- */

const unitText = (unit) => (unit === 'moa' ? 'MOA' : 'mrad');

/** Untertitel für Listen: „mrad · Skala bis 12 · 6 Fallpunkte“ */
export function describeReticle(r) {
  return [
    unitText(r.unit),
    hasStrokes(r) ? `Skala bis ${formatPlain(r.down)}` : '',
    r.drops.length ? `${r.drops.length} ${r.drops.length === 1 ? 'Fallpunkt' : 'Fallpunkte'}` : '',
    hasReticleDrawing(r) ? '' : 'ohne Maße'
  ].filter(Boolean).join(' · ');
}

const EMPTY = { drops: [], windRows: [], ringShape: 'full', postLine: false, source: '', remark: '', verified: false };
const BUILT_IN_PARTS = {
  vpa2: (r) => ({
    step: r.scale.step, down: r.scale.down, up: r.scale.up, sideStep: r.scale.step, side: r.scale.left, labelStep: 2,
    windRows: r.windRows.map(({ drop, max }) => ({ drop, dots: Array.from({ length: max }, (_, i) => i + 1) })), windDot: 0.1,
    dot: r.centerDot, gap: 0.25, postSide: r.postsFrom, postUp: r.postsFrom, postDown: r.postsBottomFrom, postWidth: r.postWidth
  }),
  'vco1-mil': (r) => ({
    sideStep: 1, sideFrom: r.sideScale.from, side: r.sideScale.to, sideFine: 0.5, labelStep: 2,
    drops: r.bdc.map(b => ({ label: b.label, value: b.mrad })), windRows: r.bdc.map(b => ({ drop: b.mrad, dots: b.wind })), windDot: r.windDot,
    dot: r.centerDot, ring: r.horseshoe, ringWidth: r.horseshoeStroke, ringShape: 'open'
  }),
  'vep-cdr': (r) => ({ dot: r.dot, ring: r.ring.outer, ringWidth: (r.ring.outer - r.ring.inner) / 2, ringShape: 'cross' }),
  // Abdeckmaße gelten bei der kleinsten Vergrößerung der Ranger 6 (cm auf 100 m → mrad)
  '4a-i': (r) => {
    const { B, W, D } = r.subtensions.cm100;
    const tip = round4(W[0] / 20);
    return { remark: 'Abdeckmaße gelten bei 3×', dot: round4(D[0] / 10), postSide: tip, postDown: tip, postWidth: round4(B[0] / 10), postLine: true };
  }
};

/** „Als Kopie bearbeiten“ (E5): Maße eines eingebauten Absehens als neuer Datensatz; was die Bausteine nicht können, fehlt. */
export function copyBuiltIn(id, reticles) {
  const r = RETICLES.find(x => x.id === id);
  if (!r) return null;
  const taken = new Set((reticles || []).map(x => x.name.toLowerCase()));
  let name = `${r.name} (Kopie)`;
  for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `${r.name} (Kopie ${n})`;
  return sanitizeReticle({ ...EMPTY, ...BUILT_IN_PARTS[id](r), id: newReticleId(), name, maker: r.maker, unit: r.unit });
}
