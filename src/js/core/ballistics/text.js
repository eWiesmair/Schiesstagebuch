// Ballistik: Texte aus den Ergebnissen des Rechners (reine Funktionen, ohne Darstellung): Richtungen, Klicks und
// Haltewerte, die Ergebnis-Kästen, Schilder am X sowie Messpunkte und Abgleich.
import { formatFixed, formatShortDate, plural } from '../format.js';
import { unitShort } from '../optics.js';
import { dopeSourceLabel } from './entryDope.js';
import { reticleMark } from './reticleDraw.js';

// Werte unter 0,05 stehen als 0,0 da: ohne Richtung anzeigen
const isZero = (v) => Math.abs(v) < 0.05;
const abs = (v, digits = 1) => formatFixed(Math.abs(v), digits);

/* ------------------------------ Formatierer ------------------------------ */
/** Wind kurz für die zugeklappte Leiste: „Wind 0“ bzw. „Wind 3,0 m/s von 3 Uhr“. */
export const windShortText = (speed, clock) => (Number.isFinite(speed) && speed > 0 ? `Wind ${formatFixed(speed)} m/s von ${clock} Uhr` : 'Wind 0');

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

/** Gedrehter Anteil im Modus „Kombiniert“ (elevation.turret): „▲ 30 Kl.“. */
export const turretClicksText = (t) => `${dirMark(t.clicks)} ${Math.abs(t.clicks)} Kl.`;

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

/* ---------------------------- Ergebnis-Kästen ---------------------------- */
/** Strecke auf der Scheibe ohne Vorzeichen: „22 cm“, unter 1 cm mit einer Nachkommastelle „0,3 cm“. */
const cmText = (cm) => `${abs(cm, Math.abs(cm) < 0.95 ? 1 : 0)} cm`;

/**
 * Warum der Treffer seitlich wandert: „Grund seitlich: Wind 22 cm links, Drall 2 cm rechts, Coriolis 3 cm rechts“ (Lage
 * des Treffers, nicht die Korrektur). row: Zeile von computeShots, o: holdOutput. null, wenn seitlich nichts zu korrigieren
 * ist (unter 0,05); heben sich die Gründe auf, bleibt die Zeile stehen. Ohne Angaben zum Drall bzw. ohne Breitengrad
 * fehlen Drall bzw. Coriolis.
 */
export function sideCauseText(row, o) {
  const causes = [['Wind', row.windM], ['Drall', row.spinM], ['Coriolis', row.coriolisRightM]].filter(([, m]) => Number.isFinite(m));
  if (!causes.length || (isZero(o.windage.value) && causes.every(([, m]) => isZero((m / row.range) * 1000)))) return null;
  const part = ([name, m]) => (isZero(m * 100) ? `${name} 0` : `${name} ${cmText(m * 100)} ${m > 0 ? 'rechts' : 'links'}`);
  return `Grund seitlich: ${causes.map(part).join(', ')}`;
}

/**
 * Was die Höhe außer dem Fall verschiebt: „Grund Höhe: Sprung 5 cm tief, Coriolis 3 cm hoch“ (Lage des Treffers).
 * Nur, wenn beides zusammen mindestens 0,05 mrad ausmacht; sonst bzw. ohne Angaben null.
 */
export function heightCauseText(row) {
  const causes = [['Sprung', row.jumpM], ['Coriolis', row.coriolisUpM]].filter(([, m]) => Number.isFinite(m));
  const total = causes.reduce((sum, [, m]) => sum + Math.abs((m / row.range) * 1000), 0);
  if (!causes.length || total < 0.05) return null;
  const part = ([name, m]) => (isZero(m * 100) ? `${name} 0` : `${name} ${cmText(m * 100)} ${m > 0 ? 'hoch' : 'tief'}`);
  return `Grund Höhe: ${causes.map(part).join(', ')}`;
}

// Jeder Kasten: { title, big, sub, bdc } – bdc = Zeile zur Haltemarke oder null

/**
 * Absehen bzw. Kombiniert als eine Zeile: „Marke 5,4 · 0,9 links“ bzw. „▲ 30 Kl. + Marke 2,1“.
 * Marke = Ablesung an der Skala (SFP bei der eingestellten Vergrößerung mag, sonst null). Unterzeile = wo der Treffer
 * ohne Korrektur läge, also in dieselbe Richtung wie die Marke; „wahr“ (Winkel unabhängig von der Vergrößerung) nur,
 * wenn er von der Marke abweicht. scale (markScale) folgt dem Zahlen-Schalter: „echte mrad“ → Marke in echten mrad,
 * Strich-Ablesung in der Unterzeile.
 */
export function holdBoxText(o, mag = null, scale = { div: 1, real: false }) {
  const u = unitShort(o.elevation.unit);
  const y = o.elevation.value;
  const right = o.windage.value;
  const t = o.elevation.turret;
  const f = o.factor || 1;
  const k = scale.div || 1;
  const upTrue = o.full.up / f;
  const rightTrue = o.full.right / f;
  // Seite der Marke im Absehen: nach rechts halten → Marke links der Mitte
  const sideOf = (v, left, rightWord) => (isZero(right) ? '' : ` · ${abs(v)} ${right > 0 ? left : rightWord}`);
  const markText = `Marke ${formatFixed(y / k)}${scale.real ? ` ${u}` : ''}${t ? sideOf(right / k, 'L', 'R') : sideOf(right / k, 'links', 'rechts')}`;
  const strokes = `Strich ${formatFixed(y)}${sideOf(right, 'L', 'R')} auf der Strichplatte`;
  const trueUp = `wahr ${abs(upTrue)} ${u} ${upTrue >= 0 ? 'hoch' : 'tief'}`;
  let sub;
  if (t) sub = `Turm ${abs(t.value)} ${unitShort(t.unit)} · ${scale.real ? strokes : `Rest ${formatFixed(y / f)} ${u} im Absehen`} · ${trueUp}`;
  else if (scale.real) sub = `${strokes} · ${cmText(o.elevation.cm)}`;
  else {
    const miss = [
      isZero(y) ? null : `${cmText(o.elevation.cm)} zu ${y > 0 ? 'tief' : 'hoch'}`,
      isZero(right) ? null : `${cmText(o.windage.cm)} zu weit ${right > 0 ? 'links' : 'rechts'}`
    ].filter(Boolean);
    const angle = f === 1 ? '' : ` · wahr ${abs(upTrue)} ${u} ${upTrue >= 0 ? 'tief' : 'hoch'}${isZero(rightTrue) ? '' : `, ${abs(rightTrue)} ${rightTrue > 0 ? 'links' : 'rechts'}`}`;
    sub = `Ohne Korrektur: ${miss.length ? miss.join(', ') : 'Treffer passt'}${angle}`;
  }
  return {
    title: `${t ? 'Turm + Absehen' : 'Absehen'}${mag !== null ? ` bei ${magText(mag)}` : ''}`,
    big: t ? `${turretClicksText(t)} + ${markText}` : markText,
    sub,
    bdc: bdcText(o.elevation.bdc)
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
