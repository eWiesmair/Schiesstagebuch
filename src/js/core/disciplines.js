// Analyse je Disziplin: Einträge mit gleicher Waffe, gleichem Kaliber, gleicher Distanz, Scheibe und gleichem Anschlag (Körperhaltung, Auflage vorne, bewegtes Ziel) gehören zusammen und
// werden nie mit anderen gemischt (Nutzer 2026-12-25). Streuung (Rasterscheibe, Nutzer 2027-01-02, E5 A): mittlerer Abstand zum Treffpunkt der Runde, kleiner = besser. Die Disziplin ergibt sich aus dem Eintrag, nichts wird gespeichert.
// Fallscheiben: Waffe + Kaliber + Distanz + Anschlag · Anschlag nur bei Langwaffen, ohne Angabe eine eigene Disziplin (Nutzer 2026-12-30) · IPSC: Waffe + Kaliber + Faktor (keine Distanz).
// Innenzone als X bzw. als eigene Zahl (Einstellungen → Analyse, core/analysisOptions.js; Nutzer 2027-01-01): Die Trefferlage zählt immer aus beiden
// Wertungen derselben Scheibe; auf Wunsch auch alles andere, dann in einer Disziplin mit umgerechneten Ringen (X ↔ höchster Ring + 1).
import { DEFAULT_ANALYSIS_OPTIONS } from './analysisOptions.js';
import { normalizeCaliber } from './ammo.js';
import { feelingLabel, getFeeling } from './feeling.js';
import { formatFixed, formatHitFactor, formatPercent, formatUpTo, plural } from './format.js';
import { describeStance, getStance, rearSupportLabel } from './position.js';
import { normalizeScoringMode } from './scoring.js';
import { chronological, getSessionSummary, summaryAvgPerShot } from './session.js';
import { getSessionType, isShootingSession } from './sessionType.js';
import {
  computeGroupCenter, describeOffset, describeSightCorrection, getPlotCaliberMm, getSightCorrection, normalizeShotPlots, parseDistance, scoreShot
} from './shotPlot.js';
import { averageRadius, measureRounds } from './spread.js';
import { getShotValueForMode } from './stats.js';
import { resolveSessionScoring } from './scoringSplit.js';
import { describeScoredTarget, describeScoring, getGridGeometry, getTargetGeometry, gridTargetOrDefault, resolveScoring } from './targets.js';
import { analyzeTrend, TREND_MIN_ENTRIES } from './trend.js';
import { getActiveCaliber } from './weapons.js';

/*
 * Kennzahl je Wertungsart: value = Wert eines Eintrags (null = keiner), weight = Gewicht im Mittel (Schusszahl),
 * stable = Unterschied zum früheren Mittel, der noch als „gleich“ gilt (Ringe: 1,5 % vom Höchstwert, Trefferquote: 1,5 %-Punkte,
 * Hit Factor: 5 %, weil jede Übung anders ist, Streuung: 10 % wie beim Vergleich der Trefferlage), lowerIsBetter = kleiner ist besser, onStrongDays = Satz zum Unterschied zwischen starken und schwachen Tagen.
 */
const METRICS = {
  rings: {
    label: 'Ø Ringe', minSpan: 0.4, axis: (v) => formatUpTo(v, 2), format: (v) => formatFixed(v, 2), short: (v) => `Ø ${formatFixed(v, 1)}`,
    value: (st) => (st.totalShots > 0 ? summaryAvgPerShot(st) : null), weight: (st) => st.totalShots, stable: (d) => d.ringMax * 0.015,
    onStrongDays: (diff, more) => `An starken Tagen schießt du ${formatFixed(diff, 1)} Ringe je Schuss ${more ? 'mehr' : 'weniger'} als an schwachen.`
  },
  plates: {
    label: 'Trefferquote', minSpan: 5, axis: (v) => `${formatUpTo(v, 1)} %`, format: (v) => `${formatFixed(v, 1)} %`, short: formatPercent,
    value: (st) => (st.totalShots > 0 ? st.performancePct : null), weight: (st) => st.totalShots, stable: () => 1.5,
    onStrongDays: (diff, more) => `An starken Tagen ist deine Trefferquote ${formatFixed(diff, 1)} Prozentpunkte ${more ? 'höher' : 'niedriger'} als an schwachen.`
  },
  ipsc: {
    label: 'Hit Factor', minSpan: 1, axis: (v) => formatUpTo(v, 2), format: formatHitFactor, short: (v) => formatFixed(v, 2),
    value: (st) => st.hitFactor, weight: () => 1, stable: (d, previous) => previous * 0.05,
    onStrongDays: (diff, more) => `An starken Tagen ist dein Hit Factor um ${formatFixed(diff, 2)} ${more ? 'höher' : 'niedriger'} als an schwachen.`
  },
  group: {
    label: 'Ø Abstand', minSpan: 2, axis: (v) => `${formatUpTo(v, 1)} mm`, format: (v) => `${formatFixed(v, 1)} mm`, short: (v) => `${formatFixed(v, 1)} mm`,
    stable: (d, previous) => previous * 0.1, lowerIsBetter: true,
    onStrongDays: (diff, more) => `An starken Tagen ist der Ø Abstand ${formatFixed(diff, 1)} mm ${more ? 'größer' : 'kleiner'} als an schwachen.`
  }
};

/** Kennzahl der Disziplin: { label, format, short, axis (Achsentext), minSpan (kleinste Spanne im Diagramm), lowerIsBetter } */
export const getMetric = (discipline) => METRICS[discipline.mode];

// Distanz: „25m“, „25 m“ und „25“ sind gleich; Unlesbares bleibt als Text, leer = ohne Distanz
function distanceOf(session) {
  const raw = String(session.distance || '').trim();
  const dist = parseDistance(raw);
  return dist ? { key: String(Math.round(dist.meters * 10)), label: dist.label } : { key: raw.toLowerCase(), label: raw || 'ohne Distanz' };
}

// Merkmale eines Eintrags: Schlüssel der Waffe und der Disziplin samt Beschriftungen. plotKey: Einträge mit gemeinsamer Trefferlage
// (gleiche Disziplin bis auf die Wertung der Innenzone). own: Punkte des Eintrags, innerScoring/ringMax: Punkte der Disziplin.
function identify(session, weapons, { innerZone }) {
  const mode = normalizeScoringMode(session.scoringMode);
  const name = String(session.weaponName || '').trim();
  const caliber = getActiveCaliber(weapons, session);
  const weaponKey = `${session.weaponId || name.toLowerCase()}|${normalizeCaliber(caliber)}`;
  const base = {
    mode, weaponKey, weapon: [name || 'Ohne Waffe', caliber].filter(Boolean).join(' · '), weaponName: name || 'Ohne Waffe', target: null, innerScoring: '', ringMax: 0, own: null
  };
  if (mode === 'ipsc') {
    const factor = session.ipscFactor === 'major' ? 'Major' : 'Minor';
    const key = `${weaponKey}|ipsc|${factor}`;
    return { ...base, key, plotKey: key, title: 'IPSC', heading: 'IPSC', stance: '', subtitle: factor };
  }
  const dist = distanceOf(session);
  const { position, supportFront, movingTarget } = getStance(session);
  const stance = [describeStance(session), movingTarget ? 'bewegt' : ''].filter(Boolean).join(' · ');
  const names = { heading: dist.label, stance, title: [dist.label, stance].filter(Boolean).join(' · ') };
  // ohne Angabe bleibt der Schlüssel wie früher
  const end = [position, supportFront && `auf:${supportFront}`, movingTarget && 'bewegt'].filter(Boolean).map(k => `|${k}`).join('');
  if (mode === 'plates') {
    const key = `${weaponKey}|plates|${dist.key}${end}`;
    return { ...base, ...names, key, plotKey: key, subtitle: 'Fallscheiben' };
  }
  if (mode === 'group') {
    const target = gridTargetOrDefault(session.target);
    const key = `${weaponKey}|group|${dist.key}|${target.id}${end}`;
    return { ...base, ...names, target, key, plotKey: key, subtitle: `${target.name}, Streuung` };
  }
  const own = resolveSessionScoring(session);
  const { target } = own;
  const both = Boolean(target && target.innerDiameter > 0); // Innenzone als X oder als eigene Zahl möglich
  const merged = both && innerZone !== 'plot';
  const scoring = merged ? resolveScoring(target, { innerScoring: innerZone }) : own;
  const wild = session.targetType === 'wild';
  const sheet = describeScoredTarget(target, scoring);
  // ohne Zusammenlegen bleibt der Schlüssel wie früher
  const head = `${weaponKey}|rings|${dist.key}|${target ? target.id : ''}`;
  const tail = `${wild ? '|wild' : ''}${end}`;
  return {
    ...base, ...names, target, own, innerScoring: scoring.innerScoring, ringMax: scoring.ringMax,
    key: `${head}|${merged ? 'innen' : own.ringMax}${tail}`, plotKey: `${head}|${both ? 'innen' : own.ringMax}${tail}`,
    subtitle: wild ? `${sheet} (Wild)` : sheet
  };
}

// Innenzone eines Eintrags in der Wertung der Disziplin: X ↔ eigene Zahl (höchster Ring + 1); sonst unverändert
function tokenMapper(discipline, own) {
  if (discipline.mode !== 'rings' || !own || !discipline.target || own.innerScoring === discipline.innerScoring) return (t) => t;
  const top = String(discipline.target.rings + 1);
  return discipline.innerScoring === 'plus' ? (t) => (t === 'X' ? top : t) : (t) => (t === top ? 'X' : t);
}

// Ø Ringe je Schuss eines Eintrags in der Wertung der Disziplin (jedes X einen Ring mehr bzw. jede eigene Zahl der Innenzone einen weniger)
function convertedAvg(discipline, session, own, stats) {
  if (own.innerScoring === 'x') return (stats.hitPoints + stats.xCount) / stats.totalShots;
  const top = String(discipline.target.rings + 1);
  const tops = (session.rounds || []).reduce((a, row) => a + row.filter(t => t === top).length, 0);
  return (stats.hitPoints - tops) / stats.totalShots;
}

function toItem(discipline, session) {
  const metric = METRICS[discipline.mode];
  const stats = getSessionSummary(session);
  if (discipline.mode === 'group') {
    const rounds = measureRounds(session);
    return { session, shots: stats.totalShots, value: averageRadius(rounds), weight: rounds.reduce((a, r) => a + r.hits, 0), own: null, rounds };
  }
  const converted = discipline.mode === 'rings' && discipline.own && discipline.own.innerScoring !== discipline.innerScoring;
  const value = converted && stats.totalShots > 0 ? convertedAvg(discipline, session, discipline.own, stats) : metric.value(stats);
  return { session, shots: stats.totalShots, value, weight: metric.weight(stats), own: discipline.own };
}

// „1–10 + X“: andere Wertung der Innenzone unter den Einträgen der Disziplin ('' = keine)
function otherScoringOf(discipline) {
  const other = discipline.items.find(i => i.own && i.own.innerScoring !== discipline.innerScoring);
  return other ? describeScoring(discipline.target, other.own) : '';
}

function finishDiscipline({ own, ...discipline }, pool) {
  const otherScoring = otherScoringOf(discipline);
  return { ...discipline, otherScoring, converted: otherScoring && `inkl. ${otherScoring}, umgerechnet`, pool };
}

/**
 * Einträge (Training und Bewerb mit Ablauf) nach Disziplin, zuletzt geschossene zuerst. weapons: Stammdaten (für Kaliber).
 * options: Einstellung analysisOptions (core/analysisOptions.js).
 * [{ key, mode, weaponKey, weapon („Glock 17 · 9 mm“), weaponName, title („25 m“, „100 m · Liegend · Zweibein“ bzw. „IPSC“), subtitle (Scheibe mit Punkten), target (null = ohne Scheibe), innerScoring, ringMax,
 *    heading („100 m“ bzw. „IPSC“) und stance („Liegend · Zweibein · bewegt“ oder '') – Titel in Teilen für die Übersicht, otherScoring („1–10 + X“ oder ''),
 *    converted („inkl. 1–10 + X, umgerechnet“ oder ''), items: [{ session, shots, value, weight, own, rounds (nur Streuung: measureRounds) }] (älteste zuerst),
 *    pool: Einträge mit gemeinsamer Trefferlage (auch die anderer Wertung der Innenzone), älteste zuerst }] – Beschriftung und Maße vom neuesten Eintrag.
 */
export function groupByDiscipline(sessions, weapons = [], options = DEFAULT_ANALYSIS_OPTIONS) {
  const map = new Map();
  const pools = new Map();
  (sessions || []).filter(isShootingSession).sort(chronological).forEach(s => {
    const id = identify(s, weapons, options || DEFAULT_ANALYSIS_OPTIONS);
    const items = map.get(id.key)?.items || [];
    const item = toItem(id, s);
    items.push(item);
    map.set(id.key, { ...id, items });
    if (!pools.has(id.plotKey)) pools.set(id.plotKey, []);
    pools.get(id.plotKey).push(item);
  });
  const last = (d) => d.items[d.items.length - 1].session;
  return [...map.values()]
    .map(d => finishDiscipline(d, pools.get(d.plotKey)))
    .sort((a, b) => chronological(last(b), last(a)));
}

/** Auswahl „Waffe + Kaliber“ der Übersicht (wie die Überschriften), alphabetisch: [[weaponKey, „Glock 17 · 9 mm“]] */
export function weaponOptions(disciplines) {
  const byKey = new Map();
  disciplines.forEach(d => { if (!byKey.has(d.weaponKey)) byKey.set(d.weaponKey, d.weapon); });
  return [...byKey].sort((a, b) => a[1].localeCompare(b[1], 'de'));
}

/** Nur Einträge dieser Art ('training' | 'competition'; leer = alle) */
export const filterDiscipline = (discipline, type) => {
  if (!type) return discipline;
  const keep = (list) => list.filter(i => getSessionType(i.session) === type);
  return { ...discipline, items: keep(discipline.items), pool: discipline.pool && keep(discipline.pool) };
};

/** Einträge mit Wert (Treffer bzw. bei IPSC Zeit), älteste zuerst */
export const measuredItems = (discipline) => discipline.items.filter(i => i.value !== null);

/** Entwicklung der Disziplin (analyzeTrend); recent/previous: die verglichenen Einträge (ohne Vergleich: alle bzw. keine). */
export function disciplineTrend(discipline) {
  const items = measuredItems(discipline);
  const { stable, lowerIsBetter } = METRICS[discipline.mode];
  const trend = analyzeTrend(items, (previous) => stable(discipline, previous), { lowerIsBetter });
  const n = trend.blockSize;
  return { ...trend, recent: n ? items.slice(-n) : items, previous: n ? items.slice(-2 * n, -n) : [] };
}

/** Für die Startseite: zuletzt geschossene Disziplinen mit Einschätzung (genug Einträge), höchstens max: [{ discipline, trend }] */
export function recentTrends(sessions, weapons = [], max = 3, options = DEFAULT_ANALYSIS_OPTIONS) {
  const out = [];
  if (max < 1) return out;
  for (const discipline of groupByDiscipline(sessions, weapons, options)) {
    const trend = disciplineTrend(discipline);
    if (trend.verdict !== 'insufficient') out.push({ discipline, trend });
    if (out.length === max) break;
  }
  return out;
}

/** Größter möglicher Wert der Kennzahl */
export const maxValue = (discipline) => ({ rings: discipline.ringMax, plates: 100 }[discipline.mode] || Infinity);

/** Mittel der Kennzahl über Einträge (nach Schusszahl gewichtet) oder null */
export function averageValue(items) {
  const weight = items.reduce((a, i) => a + i.weight, 0);
  return weight > 0 ? items.reduce((a, i) => a + i.value * i.weight, 0) / weight : null;
}

/** Streuung: durchschnittlicher Streukreis aller Runden der Einträge in mm oder null */
export function averageSpread(items) {
  const spreads = items.flatMap(i => (i.rounds || []).map(r => r.spread));
  return spreads.length ? spreads.reduce((a, v) => a + v, 0) / spreads.length : null;
}

/* ------------------------------ Trefferlage ------------------------------ */

const sameFace = (a, b) => Boolean(a) && ['rings', 'topDiameter', 'ringWidth', 'innerDiameter'].every(k => a[k] === b[k]);

// Treffer mit Lage genau dieser Einträge (collectPlot ohne die Einträge der anderen Wertung der Innenzone)
function plotOf(discipline, items) {
  const grid = discipline.mode === 'group';
  const face = grid ? getGridGeometry(discipline.target) : discipline.mode === 'rings' ? getTargetGeometry(discipline.target, discipline.innerScoring) : null;
  if (!face) return null;
  const groups = [];
  const points = [];
  const others = { points: 0, label: '' };
  items.forEach(({ session }) => {
    if (!session.shotPlots || !session.shotPlots.length) return;
    const scoring = grid ? null : resolveSessionScoring(session); // Raster: Die Lage gilt ab der Mitte, geänderte Maße der Scheibe stören nicht
    if (scoring && !sameFace(scoring.target, discipline.target)) return;
    const caliberMm = getPlotCaliberMm(session);
    const own = normalizeShotPlots(session.shotPlots, session.rounds).map(({ x, y }) => ({ x, y, caliberMm }));
    if (!own.length) return;
    points.push(...own);
    groups.push(computeGroupCenter(own));
    if (scoring && scoring.innerScoring !== discipline.innerScoring) {
      others.points += own.length;
      others.label = describeScoring(discipline.target, scoring);
    }
  });
  return { face, points, groups, entries: groups.length, shots: items.reduce((a, i) => a + i.shots, 0), center: computeGroupCenter(points), others };
}

// Ausgewählte Einträge der Disziplin samt denen der anderen Wertung der Innenzone aus demselben Zeitraum: ab dem ersten gewählten
// (beginnt die Auswahl beim ältesten Eintrag: ohne Grenze) bis vor den nächsten nicht gewählten Eintrag der Disziplin (sonst bis heute)
function withPool(discipline, items) {
  const pool = (discipline.pool || []).filter(i => i.value !== null);
  const own = measuredItems(discipline);
  const first = own.indexOf(items[0]);
  const last = own.indexOf(items[items.length - 1]);
  if (!items.length || pool.length <= own.length || first < 0 || last < 0) return items;
  const from = first > 0 ? items[0].session : null;
  const next = own[last + 1] ? own[last + 1].session : null;
  return pool.filter(i => (!from || chronological(i.session, from) >= 0) && (!next || chronological(i.session, next) < 0));
}

/**
 * Treffer mit Lage aus mehreren Einträgen (mm ab Mitte): { face, points: [{ x, y, caliberMm }], groups (je Eintrag ein Treffpunkt),
 * entries (Einträge mit Lage), shots (alle Treffer), others: { points, label } (Treffer aus Einträgen mit anderer Wertung der Innenzone,
 * etwa „1–11“) } – null ohne Scheibenmaße. Einträge mit anderen Maßen bleiben außen vor. Einträge derselben Scheibe mit der anderen
 * Wertung der Innenzone aus demselben Zeitraum zählen mit (die Lage hängt nicht von der Wertung ab).
 */
export const collectPlot = (discipline, items) => plotOf(discipline, withPool(discipline, items));

// Aussagen zur Lage erst ab so vielen Treffern mit Lage
export const MIN_PLOT_SHOTS = 15;
const SIGNIFICANT = 2.5; // so viele Standardfehler muss ein Unterschied der Lage betragen (Zufall: rund 4 %)

/**
 * Unsicherheit des mittleren Treffpunkts je Richtung (Varianz): aus der Streuung der Treffer und – weil Tage verschieden
 * ausfallen – aus dem Unterschied der Einträge untereinander; der größere Wert gilt.
 */
function centerVariance({ center, groups }) {
  const sigma = center.meanRadius / Math.sqrt(Math.PI / 2);
  const byShots = sigma ** 2 / center.count;
  const n = groups.length;
  if (n < 2) return byShots;
  const mx = groups.reduce((a, g) => a + g.meanX, 0) / n;
  const my = groups.reduce((a, g) => a + g.meanY, 0) / n;
  const between = groups.reduce((a, g) => a + (g.meanX - mx) ** 2 + (g.meanY - my) ** 2, 0) / (2 * (n - 1));
  return Math.max(byShots, between / n);
}

const enough = (plot) => Boolean(plot && plot.center && plot.center.count >= MIN_PLOT_SHOTS);

/** Treffpunkt gewandert? { distance (mm), moved } oder null (zu wenige Treffer) */
export function compareCenters(before, now) {
  if (!enough(before) || !enough(now)) return null;
  const distance = Math.hypot(now.center.meanX - before.center.meanX, now.center.meanY - before.center.meanY);
  return { distance, moved: distance > SIGNIFICANT * Math.sqrt(centerVariance(before) + centerVariance(now)) };
}

/** Streuung (mittlerer Abstand) im Vergleich: 'tighter' | 'same' | 'wider' oder null. Gleich: unter 10 % bzw. im Bereich des Zufalls. */
export function compareSpread(before, now) {
  if (!enough(before) || !enough(now) || !before.center.meanRadius) return null;
  const limit = Math.max(0.1, 2 * 0.52 * Math.sqrt(1 / before.center.count + 1 / now.center.count));
  const change = now.center.meanRadius / before.center.meanRadius - 1;
  return change <= -limit ? 'tighter' : change >= limit ? 'wider' : 'same';
}

// Liegt der Treffpunkt neben der Mitte (mehr als der Zufall erklärt)?
const isOffCenter = (plot) => enough(plot)
  && Math.hypot(plot.center.meanX, plot.center.meanY) > SIGNIFICANT * Math.sqrt(centerVariance(plot));

/**
 * Was der verschobene Treffpunkt kostet: Ringe je Schuss, die dieselben Treffer mit Treffpunkt in der Mitte mehr brächten.
 * null bei zu wenigen Treffern, ohne Ringe (Streuung) oder wenn die Abweichung von der Mitte Zufall sein kann.
 */
export function centeringGain(plot, ringMax) {
  if (!isOffCenter(plot) || plot.face.kind === 'grid') return null;
  const { center, face, points } = plot;
  const sum = (dx, dy) => points.reduce((a, p) => a + getShotValueForMode(scoreShot(face, p.x - dx, p.y - dy, p.caliberMm).token, 'rings', '', ringMax), 0);
  return (sum(center.meanX, center.meanY) - sum(0, 0)) / points.length;
}

/* ------------------------------ Serien und Munition ------------------------------ */

/** Ø je Serie (Ringe, Trefferquote bzw. Ø Abstand): [{ index (ab 1), value }] – nur Serien, die in mindestens der Hälfte der Einträge vorkommen. */
export function seriesAverages(discipline, items) {
  if (discipline.mode === 'ipsc') return [];
  const series = [];
  const add = (r, sum, weight) => {
    const s = series[r] || (series[r] = { sum: 0, weight: 0, entries: 0 });
    s.sum += sum;
    s.weight += weight;
    s.entries += 1;
  };
  items.forEach(({ session, own, rounds }) => {
    if (discipline.mode === 'group') return rounds.forEach(({ r, radius, hits }) => add(r, radius * hits, hits));
    const token = tokenMapper(discipline, own);
    (session.rounds || []).forEach((row, r) => {
      const values = row.map(t => getShotValueForMode(token(t), discipline.mode, '', discipline.ringMax)).filter(v => v !== null);
      if (!values.length) return;
      add(r, values.reduce((a, v) => a + v, 0), values.length);
    });
  });
  const factor = discipline.mode === 'plates' ? 100 : 1;
  return series
    .map((s, r) => ({ index: r + 1, value: (s.sum / s.weight) * factor, entries: s.entries }))
    .filter(s => s.entries * 2 >= items.length)
    .map(({ index, value }) => ({ index, value }));
}

// Einträge mit Wert nach einem Merkmal zusammenfassen: [{ name, shots, value, meanRadius (mm oder null), avgSpread }], meiste Schuss zuerst.
// avgSpread: durchschnittlicher Streukreis, nur bei der Wertung Streuung (der Abstand ist dort schon value).
// Die Streuung zählt auch die Einträge der anderen Wertung der Innenzone mit diesem Merkmal.
function compareGroups(discipline, keyOf, nameOf) {
  const byKey = (list) => {
    const map = new Map();
    list.forEach(item => {
      const key = keyOf(item.session);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    });
    return map;
  };
  const pooled = byKey((discipline.pool || []).filter(i => i.value !== null));
  return [...byKey(measuredItems(discipline))].map(([key, items]) => {
    const plot = plotOf(discipline, pooled.get(key) || items);
    return {
      name: nameOf(items[items.length - 1].session) || 'ohne Angabe',
      shots: items.reduce((a, i) => a + i.shots, 0),
      value: averageValue(items),
      meanRadius: enough(plot) ? plot.center.meanRadius : null,
      avgSpread: averageSpread(items)
    };
  }).sort((a, b) => b.shots - a.shots);
}

/** Munition im Vergleich (Zeilen wie compareGroups) */
export function compareAmmo(discipline) {
  const name = (s) => String(s.ammo || '').trim();
  return compareGroups(discipline, (s) => s.ammoId || name(s).toLowerCase(), name);
}

/** Auflage hinten im Vergleich (Langwaffen, Nutzer 2026-12-31: trennt die Disziplinen nicht) */
export const compareRearSupport = (discipline) => compareGroups(discipline, (s) => getStance(s).supportRear || '', (s) => rearSupportLabel(getStance(s).supportRear));

/* ------------------------------ Gefühl ------------------------------ */

const MIN_FEELING_ENTRIES = 3; // so viele Einträge mit Gefühl braucht jede Seite eines Vergleichs in Worten
const withFeeling = (items) => items.filter(i => getFeeling(i.session));

/**
 * Kennzahl je Gefühl: { rows: [{ feeling, label, count, value }] (stark zuerst, nur vorkommende), text } –
 * text vergleicht starke (4, 5) mit schwachen (1, 2) Einträgen, bei zu wenigen sagt er, was fehlt. Zusammenhang, keine Ursache.
 */
export function compareFeelings(discipline) {
  const metric = METRICS[discipline.mode];
  const items = withFeeling(measuredItems(discipline));
  const rows = [5, 4, 3, 2, 1].map(feeling => {
    const own = items.filter(i => getFeeling(i.session) === feeling);
    return { feeling, label: feelingLabel(feeling), count: own.length, value: averageValue(own) };
  }).filter(r => r.count);
  const strong = items.filter(i => getFeeling(i.session) >= 4);
  const weak = items.filter(i => getFeeling(i.session) <= 2);
  if (Math.min(strong.length, weak.length) < MIN_FEELING_ENTRIES) {
    return { rows, text: `Vergleich in Worten ab ${MIN_FEELING_ENTRIES} starken und ${MIN_FEELING_ENTRIES} schwachen Einträgen.` };
  }
  const diff = averageValue(strong) - averageValue(weak);
  return {
    rows,
    text: Math.abs(diff) <= metric.stable(discipline, averageValue(weak))
      ? 'An starken und schwachen Tagen schießt du etwa gleich gut.' : metric.onStrongDays(Math.abs(diff), diff > 0)
  };
}

// „Du hast dich zuletzt besser gefühlt als davor.“ – '' ohne Vergleich oder mit zu wenigen Angaben; „gleich“: unter einer halben Stufe
function describeFeelingTrend(trend) {
  const [before, now] = [trend.previous, trend.recent].map(items => withFeeling(items).map(i => getFeeling(i.session)));
  if (Math.min(before.length, now.length) < MIN_FEELING_ENTRIES) return '';
  const mean = (list) => list.reduce((a, v) => a + v, 0) / list.length;
  const change = mean(now) - mean(before);
  if (Math.abs(change) < 0.5) return 'Dein Gefühl war zuletzt etwa gleich wie davor.';
  return `Du hast dich zuletzt ${change > 0 ? 'besser' : 'schlechter'} gefühlt als davor.`;
}

/* ------------------------------ Texte ------------------------------ */

export const VERDICTS = {
  better: { short: '▲ besser', title: '▲ Du wirst besser' },
  stable: { short: '● gleich', title: '● Stabil' },
  worse: { short: '▼ schwächer', title: '▼ Zuletzt schwächer' }
};

/** Kurzes Urteil: „▲ besser“ bzw. „noch 2 Einträge“ bis zur ersten Einschätzung */
export function shortVerdict(trend) {
  if (trend.verdict !== 'insufficient') return VERDICTS[trend.verdict].short;
  return `noch ${plural(TREND_MIN_ENTRIES - trend.count, 'Eintrag', 'Einträge')}`;
}

const mm = (v) => `${Math.round(v)} mm`;

/**
 * Auswertung in Worten: { title, lines } – Ergebnis, Streuung, Treffpunkt, was mittig gesetzt möglich wäre, Visier (Langwaffen), Gefühl.
 * trend: disciplineTrend(discipline).
 */
export function describeDiscipline(discipline, trend) {
  const metric = METRICS[discipline.mode];
  const title = trend.verdict === 'insufficient'
    ? `Einschätzung ab ${TREND_MIN_ENTRIES} Einträgen (aktuell ${trend.count})`
    : `${VERDICTS[trend.verdict].title}: ${metric.label} ${metric.format(trend.previousAvg)} → ${metric.format(trend.recentAvg)}`;
  return { title, lines: [...describePlot(discipline, trend), describeFeelingTrend(trend)].filter(Boolean) };
}

// Sätze zur Trefferlage (oder was dafür fehlt)
function describePlot(discipline, trend) {
  const lines = [];
  const now = collectPlot(discipline, trend.recent);
  if (!enough(now)) {
    if (now && trend.count) {
      lines.push(now.center
        ? `Für eine Aussage zur Trefferlage sind erforderlich: ${MIN_PLOT_SHOTS} Treffer mit Lage (aktuell ${now.center.count}).`
        : 'Ohne Trefferbild ist keine Aussage zur Trefferlage möglich.');
    }
    return lines;
  }
  const before = collectPlot(discipline, trend.previous);
  const spread = discipline.mode === 'group' ? null : compareSpread(before, now); // dort steht die Streuung schon im Urteil
  if (spread) {
    const range = `(${mm(before.center.meanRadius)} → ${mm(now.center.meanRadius)})`;
    lines.push({ tighter: `Die Streuung ist kleiner geworden ${range}.`, wider: `Die Streuung ist größer geworden ${range}.`, same: `Die Streuung ist etwa gleich ${range}.` }[spread]);
  }
  const shift = compareCenters(before, now);
  const offset = describeOffset(now.center.meanX, now.center.meanY);
  lines.push(shift && shift.moved
    ? `Dein Treffpunkt ist ${mm(shift.distance)} gewandert und liegt jetzt ${offset}.`
    : `Dein Treffpunkt liegt ${offset}${shift ? ', keine klare Veränderung zu davor' : ''}.`);
  const gain = centeringGain(now, discipline.ringMax);
  if (gain !== null && gain >= 0.1) lines.push(`Bei mittiger Trefferlage wären es ${formatFixed(gain * 10, 1)} Ringe mehr auf 10 Schuss.`);
  const latest = trend.recent[trend.recent.length - 1].session;
  const correction = isOffCenter(now) ? getSightCorrection(latest, now.center) : null;
  if (correction) lines.push(describeSightCorrection(correction));
  return lines;
}
