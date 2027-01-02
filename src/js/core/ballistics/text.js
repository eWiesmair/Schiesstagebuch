// Ballistik: Texte aus den Ergebnissen des Rechners (reine Funktionen, ohne Darstellung): Richtungen, Klicks und
// Haltewerte, die Ergebnis-Kästen, Schilder am X sowie Messpunkte und Abgleich.
import { formatFixed, formatShortDate, plural } from '../format.js';
import { unitShort } from '../optics.js';
import { azimuthText, latitudeText } from './direction.js';
import { dopeSourceLabel } from './entryDope.js';
import { reticleMark } from './reticleDraw.js';

// Werte unter 0,05 stehen als 0,0 da: ohne Richtung anzeigen
const isZero = (v) => Math.abs(v) < 0.05;
const abs = (v, digits = 1) => formatFixed(Math.abs(v), digits);

/* ------------------------------ Formatierer ------------------------------ */
/**
 * Wetter-Tabelle unter „Wetter“ im Rechner (Nutzer 2027-01-02): [Name, Wert] je Zeile. Wind, Temperatur und Luftdruck immer,
 * Luftfeuchte nur gesetzt, Winkel nur ≠ 0, Richtung und Breite nur mit Wert.
 * weather: { tempC, pressureHpa, humidity, humiditySet }
 */
export function weatherRows({ weather: w, windSpeed = 0, windClock = 12, lookAngleDeg = 0, azimuthDeg = null, latitudeDeg = null }) {
  return [
    ['Wind', Number.isFinite(windSpeed) && windSpeed > 0 ? `${formatFixed(windSpeed)} m/s von ${windClock} Uhr` : '0'],
    ['Temperatur', `${formatFixed(w.tempC, 0)} °C`],
    ['Luftdruck', `${formatFixed(w.pressureHpa, 0)} hPa`],
    w.humiditySet ? ['Luftfeuchte', `${formatFixed(w.humidity, 0)} %`] : null,
    lookAngleDeg ? ['Winkel', `${formatFixed(lookAngleDeg, 0)}°`] : null,
    azimuthText(azimuthDeg) ? ['Richtung', azimuthText(azimuthDeg)] : null,
    latitudeText(latitudeDeg) ? ['Breite', latitudeText(latitudeDeg)] : null
  ].filter(Boolean);
}

/** Richtung: Höhe ▲/▼, Seite R/L (0 zählt als ▲ bzw. R – „keine Richtung“ entscheidet der Aufrufer). */
export const dirMark = (v, side = false) => (side ? (v < 0 ? 'L' : 'R') : (v < 0 ? '▼' : '▲'));

/** Klicks mit Richtung: „▲30“, „L2“, 0 ohne Zeichen, ohne Klickwert „–“. */
export function clickText(n, side = false) {
  if (n === null || n === undefined) return '–';
  return n === 0 ? '0' : `${dirMark(n, side)}${Math.abs(n)}`;
}

/** Haltewert mit Richtung: „▲4,2“ (höher halten) bzw. „R3,3“ (rechts halten), 0 ohne Zeichen. */
export const holdText = (v, side = false) => (isZero(v) ? '0' : `${dirMark(v, side)}${abs(v)}`);

/** Zahl mit Vorzeichen: „+0,12“, „−1,0“; gerundete Null ohne Zeichen. */
export const signed = (n, digits = 2) => (Math.abs(n) < 0.5 * 10 ** -digits ? formatFixed(0, digits) : `${n > 0 ? '+' : '−'}${abs(n, digits)}`);

/** Vergrößerung: „10×“, „12,5×“. */
export const magText = (m) => `${formatFixed(m, m % 1 ? 1 : 0)}×`;

/** Grenze „Absehen bis“ im Modus „Kombiniert“: „Strich 6,0“ (Schritt 0,5) bzw. „Strich 20“ (MOA, Schritt 1); 0 = alles am Turm. */
export const holdLimitText = (limit, step = 0.5) => (limit > 0 ? `Strich ${formatFixed(limit, step % 1 ? 1 : 0)}` : '0 – alles am Turm');

/** Nächste Haltemarke (nearestBdc): „Fallpunkt 5 genau“ bzw. „Fallpunkt 5, Ziel 0,3 unter den Punkt“; sonst null. */
export function bdcText(bdc) {
  if (!bdc) return null;
  return isZero(bdc.rest) ? `${bdc.name} genau` : `${bdc.name}, Ziel ${abs(bdc.rest)} ${bdc.rest > 0 ? 'unter' : 'über'} den Punkt`;
}

/* ----------------------------- Schilder am X ----------------------------- */
/** Schild am X für Absehen ohne Skala (VEP-CDR): „4,2 tief · 3,3 L“. */
export function holdTag(mark, unit = '') {
  const parts = [];
  const u = () => (unit && !parts.length ? ` ${unit}` : ''); // Einheit nur am ersten Wert
  if (!isZero(mark.y)) parts.push(`${abs(mark.y)}${u()} ${mark.y > 0 ? 'tief' : 'hoch'}`);
  if (!isZero(mark.x)) parts.push(`${abs(mark.x)}${u()} ${mark.x < 0 ? 'L' : 'R'}`);
  return parts.length ? parts.join(' · ') : 'auf den Punkt';
}

/** Schild am X: „Marke 5,4 · 0,9 L“ (scale: markScale). */
export function markTag(mark, scale) {
  const side = isZero(mark.x) ? '' : ` · ${abs(mark.x / scale.div)} ${mark.x < 0 ? 'L' : 'R'}`;
  return `Marke ${formatFixed(mark.y / scale.div)}${side}`;
}

/** Schild im Modus „Turm“: „Turm ▲ 30 · R 2“; ohne Klickwert als Winkel „Turm 3,0 ▲ · 0,2 R“; am Zero-Stop der Anschlag. */
export function turretTag({ elevation: e, windage }) {
  const part = (p, side) => (p.clicks !== null
    ? `${dirMark(p.clicks, side)} ${Math.abs(p.clicks)}`
    : `${abs(p.value)} ${dirMark(p.value, side)}`);
  return `Turm ${part(e.stop ? { clicks: e.stop.clicks, value: e.stop.value } : e, false)} · ${part(windage, true)}`;
}

/** Schild im Modus „Kombiniert“ (Kreis in der Mitte): „Turm ▲ 4 · R 6“; nichts zu drehen → null. */
export function combinedTurretTag({ elevation: e, windage: w }) {
  const t = e.turret;
  const parts = [
    t && t.clicks ? `${dirMark(t.clicks)} ${Math.abs(t.clicks)}` : null,
    w.clicks !== null && w.clicks !== undefined
      ? (w.clicks ? `${dirMark(w.clicks, true)} ${Math.abs(w.clicks)}` : null)
      : (isZero(w.value) ? null : `${abs(w.value)} ${dirMark(w.value, true)}`)
  ].filter(Boolean);
  return parts.length ? `Turm ${parts.join(' · ')}` : null;
}

/* ---------------------------- Ergebnis-Kästen ---------------------------- */
/** Strecke auf der Scheibe ohne Vorzeichen: „22 cm“, unter 1 cm mit einer Nachkommastelle „0,3 cm“. */
const cmText = (cm) => `${abs(cm, Math.abs(cm) < 0.95 ? 1 : 0)} cm`;

/* Gründe für den Versatz als Liste (Nutzer 2027-01-02, E1–E4 A): je Grund Name, Strecke und Pfeil in Richtung des Treffers
 * (▲ ▼ ◀ ▶ wie am Turm), ohne Versatz „0 cm“ ohne Pfeil. Die Anzeige steht in den Details. */
const CAUSE_DIRS = {
  right: { arrow: '▶', word: 'rechts' }, left: { arrow: '◀', word: 'links' },
  up: { arrow: '▲', word: 'hoch' }, down: { arrow: '▼', word: 'tief' }
};

function causeItem(name, m, pos, neg) {
  if (isZero(m * 100)) return { name, value: '0 cm', dir: null, arrow: '', label: `${name} 0 cm` };
  const dir = m > 0 ? pos : neg;
  const value = cmText(m * 100);
  return { name, value, dir, arrow: CAUSE_DIRS[dir].arrow, label: `${name} ${value} ${CAUSE_DIRS[dir].word}` };
}

/** Eine Gruppe als Satz (Vorlesen, Tests): „Grund Seite: Wind 22 cm links, Drall 2 cm rechts“. */
export const causeText = (group) => `${group.title}: ${group.items.map(i => i.label).join(', ')}`;

/**
 * Warum der Treffer seitlich wandert: { title: 'Grund Seite', items: [{ name: 'Wind', value: '22 cm', dir: 'left', arrow: '◀', label }, …] }
 * mit Wind, Drall und Coriolis (Lage des Treffers, nicht die Korrektur). row: Zeile von computeShots, o: holdOutput. null, wenn
 * seitlich nichts zu korrigieren ist (unter 0,05); heben sich die Gründe auf, bleibt die Gruppe stehen. Ohne Angaben zum Drall
 * bzw. ohne Breitengrad fehlen Drall bzw. Coriolis.
 */
export function sideCauses(row, o) {
  const causes = [['Wind', row.windM], ['Drall', row.spinM], ['Coriolis', row.coriolisRightM]].filter(([, m]) => Number.isFinite(m));
  if (!causes.length || (isZero(o.windage.value) && causes.every(([, m]) => isZero((m / row.range) * 1000)))) return null;
  return { title: 'Grund Seite', items: causes.map(([name, m]) => causeItem(name, m, 'right', 'left')) };
}

/**
 * Warum der Treffer in der Höhe liegt, wo er liegt: { title: 'Grund Höhe', items } mit Flugbahn (Fall gegenüber der
 * Visierlinie, mit Fleck und Montagehöhe), Sprung und Coriolis (Lage des Treffers); zusammen = Treffer ohne Korrektur.
 * Steht immer da (Nutzer 2027-01-02), ohne Angaben fehlen Sprung bzw. Coriolis.
 */
export function heightCauses(row) {
  if (!Number.isFinite(row.dropM)) return null;
  const part = (m) => (Number.isFinite(m) ? m : 0);
  const causes = [['Flugbahn', row.dropM - part(row.jumpM) - part(row.coriolisUpM)], ['Sprung', row.jumpM], ['Coriolis', row.coriolisUpM]]
    .filter(([, m]) => Number.isFinite(m));
  return { title: 'Grund Höhe', items: causes.map(([name, m]) => causeItem(name, m, 'up', 'down')) };
}

// Jeder Kasten: { title, big, sub, bdc } – bdc = Zeile zur Haltemarke oder null

/**
 * Absehen als eine Zeile: „Marke 5,4 · 0,9 links“.
 * Marke = Ablesung an der Skala (SFP bei der eingestellten Vergrößerung mag, sonst null). Unterzeile = wo der Treffer
 * ohne Korrektur läge, also in dieselbe Richtung wie die Marke; „wahr“ (Winkel unabhängig von der Vergrößerung) nur,
 * wenn er von der Marke abweicht. scale (markScale) folgt dem Zahlen-Schalter: „echte mrad“ → Marke in echten mrad,
 * Strich-Ablesung in der Unterzeile.
 */
export function holdBoxText(o, mag = null, scale = { div: 1, real: false }) {
  const u = unitShort(o.elevation.unit);
  const y = o.elevation.value;
  const right = o.windage.value;
  const f = o.factor || 1;
  const k = scale.div || 1;
  const upTrue = o.full.up / f;
  const rightTrue = o.full.right / f;
  // Seite der Marke im Absehen: nach rechts halten → Marke links der Mitte
  const sideOf = (v) => (isZero(right) ? '' : ` · ${abs(v)} ${right > 0 ? 'links' : 'rechts'}`);
  const markText = `Marke ${formatFixed(y / k)}${scale.real ? ` ${u}` : ''}${sideOf(right / k)}`;
  let sub;
  if (scale.real) sub = `Strich ${formatFixed(y)}${isZero(right) ? '' : ` · ${abs(right)} ${right > 0 ? 'L' : 'R'}`} auf der Strichplatte · ${cmText(o.elevation.cm)}`;
  else {
    const miss = [
      isZero(y) ? null : `${cmText(o.elevation.cm)} zu ${y > 0 ? 'tief' : 'hoch'}`,
      isZero(right) ? null : `${cmText(o.windage.cm)} zu weit ${right > 0 ? 'links' : 'rechts'}`
    ].filter(Boolean);
    const angle = f === 1 ? '' : ` · wahr ${abs(upTrue)} ${u} ${upTrue >= 0 ? 'tief' : 'hoch'}${isZero(rightTrue) ? '' : `, ${abs(rightTrue)} ${rightTrue > 0 ? 'links' : 'rechts'}`}`;
    sub = `Ohne Korrektur: ${miss.length ? miss.join(', ') : 'Treffer passt'}${angle}`;
  }
  return {
    title: `Absehen${mag !== null ? ` bei ${magText(mag)}` : ''}`,
    big: markText,
    sub,
    bdc: bdcText(o.elevation.bdc)
  };
}

/* Kombiniert in drei Kästen (Nutzer 2027-01-02): Höhe und Seite am Turm wie im Modus „Turm“, darunter das Absehen
 * wie im Modus „Absehen“, aber nur für den Rest der Höhe (auf einem Strich; Nutzer 2026-12-29). */

/** Gedrehter Anteil der Höhe als Turm-Teil für turretBoxText: { kind, unit, value, clicks, cm }. */
export function combinedTurretPart(o) {
  const t = o.elevation.turret;
  return { kind: 'turret', unit: t.unit, value: t.value, clicks: t.clicks, cm: t.cm };
}

/**
 * Rest der Höhe im Absehen: „Marke 4,0“ (Zahlen: Aufdruck) bzw. „Marke 2,7 mrad“ (echte mrad, darunter „Strich 4,0 auf der
 * Strichplatte“), dazu „40 cm höher halten“; ohne Rest „Mitte“. scale: markScale, wie im Modus „Absehen“.
 */
export function combinedHoldText(o, mag = null, scale = { div: 1, real: false }) {
  const e = o.elevation;
  const u = unitShort(e.unit);
  const f = o.factor || 1;
  const k = scale.div || 1;
  const title = `Absehen${mag !== null ? ` bei ${magText(mag)}` : ''} · Rest der Höhe`;
  if (isZero(e.value)) return { title, big: 'Mitte', sub: 'Höhe ganz am Turm', bdc: null };
  const reading = scale.real ? `Strich ${formatFixed(e.value)} auf der Strichplatte` : (f === 1 ? null : `wahr ${abs(e.value / f)} ${u}`);
  return {
    title,
    big: `Marke ${formatFixed(e.value / k)}${scale.real ? ` ${u}` : ''}`,
    sub: [reading, `${cmText(e.cm)} ${e.value > 0 ? 'höher' : 'tiefer'} halten`].filter(Boolean).join(' · '),
    bdc: bdcText(e.bdc)
  };
}

/** Absehen „nur halten“ (Prisma, Entscheidung E1): „X 4,2 MOA tief · 3,3 L“, darunter in cm halten. */
export function holdOnlyText(o, drawable = null) {
  const { elevation: e, windage: w } = o;
  const u = unitShort(e.unit);
  const cm = [
    isZero(e.value) ? null : `${formatFixed(e.cm, 0)} cm ${e.value > 0 ? 'höher' : 'tiefer'}`,
    isZero(w.value) ? null : `${formatFixed(w.cm, 0)} cm ${w.value > 0 ? 'rechts' : 'links'}`
  ].filter(Boolean);
  const dot = drawable && drawable.reticle && drawable.reticle.dot;
  return {
    title: `Absehen${drawable ? ` · ${drawable.name}` : ''}`,
    big: `X ${holdTag(reticleMark(o), u)}`,
    sub: ['X aufs Ziel', cm.length ? `≈ ${cm.join(' / ')} halten` : null, dot ? `Punkt = ${formatFixed(dot, 0)} ${u}` : null].filter(Boolean).join(' · '),
    bdc: null
  };
}

/**
 * Modus „Turm“, ein Kasten je Höhe und Seite (part = elevation bzw. windage): „▲ 30 Klicks“, darunter (eingeklappt)
 * „hoch · 3,0 mrad · 30 cm“. keep = die Zeile bleibt auch zugeklappt stehen (Zero-Stop: Rest halten).
 */
export function turretBoxText(title, part, side = false) {
  const u = unitShort(part.unit);
  const cm = `${formatFixed(part.cm, 0)} cm`;
  const dir = side ? (part.value >= 0 ? 'rechts' : 'links') : (part.value >= 0 ? 'hoch' : 'tief');
  let big;
  let sub;
  let keep = false;
  if (part.stop) {
    const { clicks, value, rest, restCm } = part.stop;
    big = `▲ ${clicks !== null ? `${clicks} Klicks` : `${formatFixed(value)} ${u}`}`;
    sub = `bis zum Anschlag (Zero-Stop) · Rest ${formatFixed(rest)} ${u} ≈ ${formatFixed(restCm, 0)} cm höher halten`;
    keep = true;
  } else if (part.clicks !== null) {
    big = isZero(part.value) || part.clicks === 0 ? '0 Klicks' : `${dirMark(part.clicks, side)} ${Math.abs(part.clicks)} Klicks`;
    sub = part.clicks === 0 ? 'bleibt auf Null' : `${dir} · ${abs(part.value)} ${u} · ${cm}`;
  } else if (isZero(part.value)) {
    big = `0 ${u}`;
    sub = 'bleibt auf Null';
  } else {
    big = `${abs(part.value)} ${u}`;
    sub = `${dir} · ${cm}`;
  }
  return { title: `${title} · Turm`, big, sub, bdc: null, keep };
}

/**
 * Vergrößerung beim Jagdabsehen ohne Marken (4A-I): wirkt nur auf die Zeichnung. sub = Abdeckmaße in mrad (huntSubtensions).
 * „Balkenspitzen bei 4,0 mrad (40 cm/100 m) · Haltewerte gelten bei jeder Vergrößerung“
 */
export function huntMagText(sub) {
  const tip = sub.gap / 2;
  return `Balkenspitzen bei ${formatFixed(tip)} mrad (${formatFixed(tip * 10, 0)} cm/100 m) · Haltewerte gelten bei jeder Vergrößerung`;
}

/* ------------------------- Messpunkte und Abgleich ------------------------- */
/** Zeile eines Messpunkts: { main, sub }; hasEntry(id) → Tagebuch-Eintrag vorhanden? */
export function dopePointText(p, hasEntry) {
  const turned = p.clicks !== null ? ` (${p.clicks ? dirMark(p.clicks) : ''}${Math.abs(p.clicks)} Kl. gedreht)` : '';
  return {
    main: `${p.distanceM} m · nötig ${formatFixed(p.upMrad, 2)} mrad${turned}`,
    sub: [
      formatShortDate(p.date),
      p.offsetCm ? `Gruppe ${abs(p.offsetCm)} cm ${p.offsetCm > 0 ? 'hoch' : 'tief'}` : '',
      p.tempC !== null ? `${formatFixed(p.tempC, 0)} °C` : '',
      p.pressureHpa !== null ? `${formatFixed(p.pressureHpa, 0)} hPa` : '',
      p.lookAngleDeg ? `Winkel ${formatFixed(p.lookAngleDeg, 0)}°` : '',
      dopeSourceLabel(p, hasEntry),
      p.use === false ? 'nicht verwendet' : ''
    ].filter(Boolean).join(' · ')
  };
}

/** Rechnerwert im Dialog „Treffer bestätigen“ (elevation im Modus „Turm“): „▲ 30 Klicks (3,0 mrad)“. */
export function dopeCalcText(elevation) {
  const angle = `${abs(elevation.value)} ${unitShort(elevation.unit)}`;
  return `${dirMark(elevation.value)} ${elevation.clicks !== null ? `${Math.abs(elevation.clicks)} Klicks (${angle})` : angle}`;
}

export const pointsText = (n) => plural(n, 'Messpunkt', 'Messpunkten');

/** Wert des Abgleichs: „V0 312 m/s“ bzw. „BC 0,102 (× 0,85)“ (ohne Rechen-Grundlage nur „BC × 0,85“). */
export function truingValueText(truing, baseSetup) {
  if (truing.kind !== 'bc') return `V0 ${formatFixed(truing.v0, 0)} m/s`;
  const factor = formatFixed(truing.bcFactor, 2);
  return baseSetup && baseSetup.bc ? `BC ${formatFixed(baseSetup.bc * truing.bcFactor, 3)} (× ${factor})` : `BC × ${factor}`;
}

/** Wert ohne Abgleich: „V0 327 m/s“ bzw. „BC 0,120“. */
export const baseValueText = (kind, baseSetup) => (kind === 'bc' ? `BC ${formatFixed(baseSetup.bc, 3)}` : `V0 ${formatFixed(baseSetup.v0Ref, 0)} m/s`);

/* ------------------------------ Für Uhr kopieren ------------------------------ */
/**
 * Rückmeldung nach „Für Uhr kopieren“ (Ergebnis von buildWatchText): { title, names, skipped }.
 * „Kopiert: 2 Kombinationen · 0,5 KB“, Namen der kopierten, „Nicht dabei: Jagdgewehr: Visierhöhe fehlt“ (skipped leer, wenn alle dabei).
 */
export function watchCopyText({ included, skipped, bytes }) {
  const kb = formatFixed(Math.max(0.1, bytes / 1024), 1);
  const missing = skipped.map(s => `${s.name}: ${s.missing.join(', ')} ${s.missing.length > 1 ? 'fehlen' : 'fehlt'}`).join('; ');
  return {
    title: included.length ? `Kopiert: ${plural(included.length, 'Kombination', 'Kombinationen')} · ${kb} KB` : 'Nichts kopiert: keine Kombination vollständig',
    names: included.join(' · '),
    skipped: missing ? `Nicht dabei: ${missing}` : ''
  };
}

/* ------------------------------ Fleck vergleichen ------------------------------ */
/** Lage zur Visierlinie in cm: „+2,9“, „−10,8“, gerundete Null „0,0“. */
export const signedCmText = (v) => (v === null || v === undefined ? '–' : signed(v, 1));

/**
 * Wo ein Fleck ins Ziel trifft (hitBands): „trifft 10–199 m · höchstens +2,9 cm“, mehrere Bereiche mit „und“,
 * reicht der letzte bis ans Ende der Kurve: „ab 12 m bis über 300 m“.
 */
export function zeroBandText({ bands, open, peak }) {
  const parts = bands.map(([a, b], i) => (open && i === bands.length - 1 ? `ab ${a} m bis über ${b} m` : `${a}–${b} m`));
  const where = parts.length ? `trifft ${parts.join(' und ')}` : 'trifft nirgends';
  return peak === null ? where : `${where} · höchstens ${signedCmText(peak)} cm`;
}

/** Zielgröße: „±5 cm“ und „Ø 10 cm“. */
export const targetText = (tolCm) => ({ tol: `±${formatFixed(tolCm, 0)} cm`, size: `Ø ${formatFixed(tolCm * 2, 0)} cm` });

/* ------------------------------ GEE (Jagd) ------------------------------ */
/**
 * Einschießhilfe (E3 A): „auf 100 m 4,0 cm hoch treffen“, mit Klicks „(▲ 4 Klicks gegenüber Fleck 100 m)“.
 * clicks = null (keine Klicks, z. B. Prisma) lässt die Klammer weg.
 */
export function geeCheckText({ checkM, checkCm }, clicks = null) {
  if (checkCm === null || checkCm === undefined) return '';
  const where = isZero(checkCm) ? 'genau im Haltepunkt treffen' : `${abs(checkCm)} cm ${checkCm > 0 ? 'hoch' : 'tief'} treffen`;
  const turn = clicks ? ` (${dirMark(clicks)} ${plural(Math.abs(clicks), 'Klick', 'Klicks')} gegenüber Fleck ${checkM} m)` : '';
  return `auf ${checkM} m ${where}${turn}`;
}

/** Scheitel und Fleckschuss-Bereich: „höchstens +4,0 cm bei 103 m · Fleckschuss-Bereich ±4 cm: 7–195 m“. */
export function geePeakText({ peakCm, peakAtM, band, riseCm }) {
  const range = band ? ` · Fleckschuss-Bereich ±${formatFixed(riseCm, 0)} cm: ${band[0]}–${band[1]} m` : '';
  return `höchstens ${signedCmText(peakCm)} cm bei ${peakAtM} m${range}`;
}

/** Herstellerangabe (F2 A, G3 A): „Hersteller: 175 m · gerechnet 169 m“ und ab 10 m Unterschied ein Prüfhinweis. */
export function geeMakerText(geeM, makerM, off) {
  if (makerM === null || makerM === undefined) return { text: '', hint: '' };
  return {
    text: `Hersteller: ${makerM} m · gerechnet ${geeM} m`,
    hint: off ? 'Mehr als 10 m Unterschied: BC, V0 und Visierhöhe prüfen. Hersteller rechnen oft mit 5 cm Visierhöhe und ihrem Testlauf.' : ''
  };
}

/** Eingetragener Fleck passt nicht mehr (G4 A): „GEE jetzt 165 m, eingetragen 169 m.“ */
export const geeStaleText = (geeM, zeroM) => `GEE jetzt ${geeM} m, eingetragen ${zeroM ?? '–'} m.`;

/* ------------------------ Kontrolle nach dem Drehen ------------------------ */
// Nutzer 2027-01-01 (F1–F4 A): auf kurzer Entfernung eingeschossen, Klicks für eine weitere Entfernung gedreht,
// mit Kontrollschüssen auf der kurzen Entfernung geprüft. Werte aus core/ballistics/zeroCheck.js.
const cmDir = (cm, side = false) => `${abs(cm)} cm ${side ? (cm < 0 ? 'links' : 'rechts') : (cm < 0 ? 'tief' : 'hoch')}`;
const clicksDir = (n, side = false) => `${dirMark(n, side)} ${plural(Math.abs(n), 'Klick', 'Klicks')}`;


/** Trefferbild (F4 A): „Gedreht für 100 m: ▲ 24 Klicks · Soll auf 25 m 6,0 cm hoch“. */
export function checkAimText(aim) {
  if (!aim) return '';
  const turns = [aim.upClicks ? clicksDir(aim.upClicks) : '', aim.rightClicks ? clicksDir(aim.rightClicks, true) : ''].filter(Boolean);
  const soll = [isZero(aim.upCm) ? '' : cmDir(aim.upCm), isZero(aim.rightCm) ? '' : cmDir(aim.rightCm, true)].filter(Boolean);
  return `Gedreht für ${aim.dialM} m: ${turns.length ? turns.join(', ') : '0 Klicks'} · Soll auf ${aim.atM} m ${soll.length ? soll.join(', ') : 'im Haltepunkt'}`;
}

/**
 * Trefferbild (F3 A): Lage der Gruppe zum Soll und was zu drehen ist:
 * { where: „Gruppe 0,7 cm unter dem Soll → auf 100 m etwa 2,8 cm tief.“, fix: „Nachdrehen: ▲ 3 Klicks.“ }.
 * Unter einem halben Klick Abweichung: „Gruppe im Soll …“ ohne fix.
 */
export function checkDeviationText(dev, aim) {
  if (!dev || !aim) return { where: '', fix: '' };
  const up = dev.upClicks !== 0;
  const right = dev.rightClicks !== 0;
  if (!up && !right) return { where: `Gruppe im Soll (weniger als ein halber Klick daneben) – auf ${aim.dialM} m rechnerisch im Fleck.`, fix: '' };
  const v = `${abs(dev.upCm)} cm ${dev.upCm > 0 ? 'über' : 'unter'}`;
  const s = `${abs(dev.rightCm)} cm ${dev.rightCm > 0 ? 'rechts' : 'links'}`;
  const lies = up && right ? `${v}, ${s} vom Soll` : up ? `${v} dem Soll` : `${s} vom Soll`;
  const far = [up ? cmDir(dev.dialUpCm) : '', right ? cmDir(dev.dialRightCm, true) : ''].filter(Boolean).join(' und ');
  const fix = [up ? clicksDir(dev.upClicks) : '', right ? clicksDir(dev.rightClicks, true) : ''].filter(Boolean).join(' · ');
  return { where: `Gruppe ${lies} → auf ${aim.dialM} m etwa ${far}.`, fix: `Nachdrehen: ${fix}.` };
}

/** Messpunkte beim Umstellen (F2 A): points = Zahl der Messpunkte, die zum alten Fleck gehören; ohne Messpunkte ''. */
export function zeroSwitchDopeText(fromM, points = 0) {
  if (!(points > 0)) return '';
  return `${points === 1 ? 'Der Messpunkt gehört' : `Die ${points} Messpunkte gehören`} zum Fleck ${fromM} m: Der Abgleich nutzt ${points === 1 ? 'ihn' : 'sie'} danach nicht mehr (unter „Messpunkte“ wieder einschaltbar).`;
}

/* ------------------------------ Fleck-Assistent ------------------------------ */
// Nutzer 2027-01-02 (E1–E8 A): Werte aus core/ballistics/zeroWizard.js.

/** Kopfzeile: „Schritt 3 von 4 · Kontrolle auf 25 m“. */
export function wizardStepTitle(step, zeroM) {
  const names = ['Höhe', 'Seite', `Kontrolle auf ${zeroM} m`, 'Fleck umstellen'];
  return `Schritt ${step} von ${names.length} · ${names[step - 1]}`;
}

const TURN_WORDS = { up: 'nach oben', down: 'nach unten', right: 'nach rechts', left: 'nach links' };

/** Turm (Schritt 1 und 2): { big: „▲ 24 Klicks“ | „0 Klicks“, sub: „nach oben“ | „nichts drehen“ }. */
export function wizardTurn(clicks, side = false) {
  if (!clicks) return { big: '0 Klicks', sub: 'nichts drehen' };
  const word = side ? (clicks < 0 ? TURN_WORDS.left : TURN_WORDS.right) : (clicks < 0 ? TURN_WORDS.down : TURN_WORDS.up);
  return { big: clicksDir(clicks, side), sub: word };
}

/** Erklärung unter dem Turm. */
export function wizardTurnHint(clicks, side, toM) {
  const n = Math.abs(clicks);
  if (side) {
    return clicks
      ? `Dreh den Seitenturm ${plural(n, 'Klick', 'Klicks')} ${clicks < 0 ? TURN_WORDS.left : TURN_WORDS.right} (Drall auf ${toM} m, gerechnet ohne Wind).`
      : `Die Seite bleibt, wie sie ist (gerechnet ohne Wind, der Drall auf ${toM} m macht weniger als einen halben Klick aus).`;
  }
  return clicks
    ? `Dreh den Höhenturm ${plural(n, 'Klick', 'Klicks')} ${clicks < 0 ? TURN_WORDS.down : TURN_WORDS.up}. Zähl die Klicks langsam mit.`
    : `Die Höhe bleibt, wie sie ist: Auf ${toM} m liegt der Treffer rechnerisch schon im Fleck.`;
}

/** Sollpunkt: „6,0 cm hoch“, „3,5 cm tief, 0,3 cm links“ bzw. „im Haltepunkt“. */
export function aimOffsetText(aim) {
  if (!aim) return '';
  const parts = [isZero(aim.upCm) ? '' : cmDir(aim.upCm), isZero(aim.rightCm) ? '' : cmDir(aim.rightCm, true)].filter(Boolean);
  return parts.length ? parts.join(', ') : 'im Haltepunkt';
}

/** Schild am Sollpunkt im Trefferbild: [„Soll (Fleck 100 m)“, „6,0 cm hoch“]. */
export const aimLabel = (aim) => (aim ? [`Soll (Fleck ${aim.dialM} m)`, aimOffsetText(aim)] : null);

/** Schritt 3: was zu tun ist (solange weniger als drei Treffer gesetzt sind). */
export const wizardShotHint = (zeroM, count) => `Schieß auf ${zeroM} m auf den Haltepunkt in der Mitte und tippe die Treffer an (${count} gesetzt). Ab 3 Treffern zeigt der Assistent die Lage zum Soll.`;

/**
 * Schritt 4: { up: „▲ 27 Klicks“, side: „Seite: 0 Klicks“, detail: „Höhe: ▲ 24 Klicks aus dem Rechner, ▲ 3 Klicks nachgedreht“ }
 * (detail nur, wenn nachgedreht wurde).
 */
export function wizardTotalText(total, aim, extra) {
  const turns = (n, side) => (n ? clicksDir(n, side) : '0 Klicks');
  const detail = [
    extra.up ? `Höhe: ${turns(aim.upClicks)} aus dem Rechner, ${clicksDir(extra.up)} nachgedreht` : '',
    extra.right ? `Seite: ${turns(aim.rightClicks, true)} aus dem Rechner, ${clicksDir(extra.right, true)} nachgedreht` : ''
  ].filter(Boolean).join(' · ');
  return { up: turns(total.upClicks), side: `Seite: ${turns(total.rightClicks, true)}`, detail };
}

/** Nachgedreht (Schritt 3): „▲ 3 Klicks · L 1 Klick“. */
export const clicksDirText = (up, right) => [up ? clicksDir(up) : '', right ? clicksDir(right, true) : ''].filter(Boolean).join(' · ') || '0 Klicks';

/** Schritt 4: Erklärung vor dem Häkchen. */
export const wizardSwitchText = (toM) => `Setz jetzt beide Türme auf 0 (Zero Re-set), ohne die Einstellung zu verdrehen. Danach rechnet der Rechner ab Fleck ${toM} m.`;

/** Warum der Assistent nicht startet (zeroWizard.js wizardBlocker). */
export const WIZARD_BLOCKED = {
  combo: 'Leg zuerst eine Kombination an (Stammdaten › Kombinationen).',
  clicks: 'Der Fleck-Assistent braucht eine Optik mit Klickwert (Türme zum Drehen).'
};

/* ------------------------- Fleck-Assistent: neu einschießen ------------------------- */
// Nutzer 2027-01-02 (E1–E7 A): Werte aus core/ballistics/zeroWizard.js (zeroInAim, wizardDeviation).

/** Kopfzeile: „Schritt 2 von 3 · Serie auf 25 m“. */
export function zeroInStepTitle(step, atM, gee = false) {
  const names = ['Entfernung', `Serie auf ${atM || '…'} m`, gee ? 'GEE speichern' : 'Fleck speichern'];
  return `Neu einschießen · Schritt ${step} von ${names.length} · ${names[step - 1]}`;
}

/** Schritt 1: was zu tun ist. aim = zeroInAim (null: nicht rechenbar). */
export function zeroInPlanText(aim, atM) {
  if (!(atM > 0)) return 'Bitte gib die Entfernung ein, auf die du einschießt (z. B. 25).';
  if (!aim) return `Für ${atM} m lässt sich die GEE nicht rechnen. Prüf die Munitions- und Optikdaten der Kombination.`;
  const series = 'Schieß dann eine Serie (3–10 Schuss) und markiere die Treffer.';
  if (aim.gee) {
    return `Auf GEE eingeschossen: GEE ${aim.gee} m. Halte auf die Mitte, auf ${atM} m sollen die Treffer ${isZero(aim.upCm) ? 'genau im Haltepunkt' : cmDir(aim.upCm)} sitzen. ${series}`;
  }
  return `Halte auf die Mitte der Scheibe: Dort sollen die Treffer auf ${atM} m sitzen. ${series}`;
}

/** Schild am Sollpunkt: [„Soll (GEE 169 m)“, „4,0 cm hoch“] bzw. [„Soll (Fleck 25 m)“, „im Haltepunkt“]. */
export const zeroInLabel = (aim) => (aim ? [aim.gee ? `Soll (GEE ${aim.gee} m)` : `Soll (Fleck ${aim.atM} m)`, aimOffsetText(aim)] : null);

/**
 * Lage der Serie (E2 A): { where: „Gruppe 1,9 cm unter, 0,9 cm links vom Soll.“, fix: „Drehen: ▲ 7 Klicks · R 4 Klicks.“ };
 * unter einem halben Klick je Richtung: „Sitzt …“ ohne fix.
 */
export function zeroInDeviationText(dev) {
  if (!dev) return { where: '', fix: '' };
  const up = dev.upClicks !== 0;
  const right = dev.rightClicks !== 0;
  if (!up && !right) return { where: 'Sitzt: Die Gruppe liegt weniger als einen halben Klick neben dem Soll.', fix: '' };
  const v = `${abs(dev.upCm)} cm ${dev.upCm > 0 ? 'über' : 'unter'}`;
  const s = `${abs(dev.rightCm)} cm ${dev.rightCm > 0 ? 'rechts' : 'links'}`;
  const lies = up && right ? `${v}, ${s} vom Soll` : up ? `${v} dem Soll` : `${s} vom Soll`;
  return { where: `Gruppe ${lies}.`, fix: `Drehen: ${clicksDirText(dev.upClicks, dev.rightClicks)}.` };
}

/** Schritt 3: { big: „▲ 7 Klicks · R 4 Klicks“ | „nichts gedreht“, detail: „in 2 Serien“ }. */
export function zeroInTotalText(extra, series) {
  const turned = extra.up || extra.right;
  return { big: turned ? clicksDirText(extra.up, extra.right) : 'nichts gedreht', detail: `${plural(series, 'Serie', 'Serien')} geschossen` };
}

/** Link einfügen (E4 A): „Serie 2: 5 Treffer erkannt.“ mit Hinweisen zu fehlender Scheibe und weggelassenen Treffern. */
export function wizardLinkText({ shots, series, unknownCode, cut }) {
  const head = `${series ? `Serie ${series}: ` : ''}${plural(shots.length, 'Treffer', 'Treffer')} erkannt.`;
  const code = unknownCode ? ` Scheibe „${unknownCode}“ fehlt in den Stammdaten: Die Treffer stehen auf der gewählten Scheibe.` : '';
  const more = cut > 0 ? ` Übernommen werden die ersten ${shots.length} (höchstens ${shots.length} je Serie).` : '';
  return `${head}${code}${more}`;
}

/** Schritt 3: Erklärung vor dem Häkchen; saveM = zeroInTarget (null = steht schon so). */
export function zeroInSaveText(aim, saveM) {
  const what = aim.gee ? `GEE ${aim.gee} m` : `Fleck ${aim.atM} m`;
  const then = saveM ? `Danach speichert der Assistent ${what} an der Kombination.` : `${what} steht schon an der Kombination.`;
  return `Setz jetzt beide Türme auf 0 (Zero Re-set), ohne die Einstellung zu verdrehen. ${then}`;
}
