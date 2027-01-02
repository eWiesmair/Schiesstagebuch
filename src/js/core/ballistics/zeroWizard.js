// Fleck-Assistent (Nutzer 2027-01-02, E1–E8 A): vom kurzen Fleck (z. B. 25 m) Schritt für Schritt auf eine weitere
// Entfernung (z. B. 100 m): 1 Höhe drehen, 2 Seite drehen, 3 Kontrollschüsse auf dem kurzen Fleck (Treffer nur im
// Assistenten, nichts gespeichert; liegt die Gruppe daneben: nachdrehen und neue Serie), 4 Türme auf 0 und Fleck umstellen.
// Rechnung wie „Kontrolle nach dem Drehen“ (zeroCheck.js): Fleck-Wetter, ohne Wind.
// Zweiter Weg „Neu einschießen“ (Nutzer 2027-01-02, E1–E7 A): 1 Entfernung, 2 Serien auf die Mitte (bei GEE auf den
// Hochschuss) mit Korrektur in Klicks, bis es sitzt, 3 Türme auf 0 und Fleck bzw. GEE speichern.
import { computeGroupStats } from '../shotPlot.js';
import { isGridTarget } from '../targets.js';
import { checkAim, checkDeviation, clickMradOf } from './zeroCheck.js';

export const WIZARD_STEPS = 4;
/** Treffer je Serie: ab 3 zeigt der Assistent die Lage zum Soll, höchstens 10 (üblich 5). */
export const WIZARD_MIN_SHOTS = 3;
export const WIZARD_MAX_SHOTS = 10;

/** Warum der Assistent nicht startet (oder null): 'combo' (keine Kombination), 'clicks' (ohne Klickwert, Prisma). */
export function wizardBlocker(combo, optic) {
  if (!combo) return 'combo';
  return optic && clickMradOf(optic) !== null ? null : 'clicks';
}

/**
 * Wege des Assistenten (E1 A): 'new' = neu einschießen, 'switch' = vom Fleck auf eine weitere Entfernung umstellen.
 * Ohne Fleck und bei „Auf GEE eingeschossen“ (die GEE bestimmt den Fleck) nur 'new'.
 */
export const wizardModes = (combo) => (combo && !combo.zeroGee && combo.zeroDistanceM > 0 ? ['new', 'switch'] : ['new']);

/** Schritte je Weg. */
export const wizardSteps = (mode) => (mode === 'new' ? ZERO_IN_STEPS : WIZARD_STEPS);
export const ZERO_IN_STEPS = 3;

/**
 * Neu einschießen, Entfernung beim Öffnen: bei GEE die Einschieß-Entfernung (geeCheckM, sonst checkM aus der GEE-Rechnung),
 * sonst der eingetragene Fleck, ohne Fleck 25 m.
 */
export function zeroInStartDistance(combo, geeCheckM = null) {
  if (combo && combo.zeroGee) return combo.geeCheckM || geeCheckM || 100;
  return combo && combo.zeroDistanceM > 0 ? combo.zeroDistanceM : 25;
}

/**
 * Sollpunkt beim Neu-Einschießen auf atM (E3 A): die Mitte; bei GEE (gee = geeInfo mit checkM = atM aus zeroCompare.js)
 * so hoch, wie die GEE auf atM verlangt. Form wie checkAim (dialM = atM, nichts gedreht), dazu gee (m) bzw. null.
 */
export function zeroInAim(atM, gee = null) {
  if (!(atM > 0)) return null;
  if (gee && (gee.checkCm === null || gee.checkCm === undefined)) return null;
  return { atM, dialM: atM, upClicks: 0, rightClicks: 0, upCm: gee ? gee.checkCm : 0, rightCm: 0, gee: gee ? gee.gee : null };
}

/** Was nach dem Einschießen gespeichert wird: die GEE bzw. die Entfernung; null = steht schon so an der Kombination. */
export function zeroInTarget(combo, aim) {
  if (!combo || !aim) return null;
  const m = aim.gee || aim.atM;
  return combo.zeroDistanceM === m ? null : m;
}

/**
 * Ziel-Entfernung beim Öffnen (E8 A): die Entfernung des Rechners; steht sie auf dem Fleck (E7 A), ein Vorschlag:
 * kurzer Fleck (bis 75 m) → 100 m, sonst 300 m (bzw. 100 m bei Fleck 300 m).
 */
export function wizardStartDistance(zeroM, calcM) {
  if (calcM > 0 && calcM !== zeroM) return calcM;
  const guess = zeroM <= 75 ? 100 : 300;
  return guess === zeroM ? 100 : guess;
}

/**
 * Sollpunkt und zu drehende Klicks: setup wie buildSetup, zeroM = Fleck der Kombination, toM = Ziel-Entfernung.
 * Liefert aim (checkAim: { atM, dialM, upClicks, rightClicks, upCm, rightCm }) oder null.
 */
export const wizardAim = (setup, zeroM, toM) => (toM > 0 && toM !== zeroM ? checkAim(setup, { atM: zeroM, dialM: toM }) : null);

/**
 * Lage der aktuellen Serie (shots = [{ x, y }] in mm) zum Soll: null unter WIZARD_MIN_SHOTS Treffern, sonst checkDeviation
 * ({ upCm, rightCm, dialUpCm, dialRightCm, upClicks, rightClicks }) und der mittlere Treffpunkt (mean).
 */
export function wizardDeviation(aim, shots, optic) {
  if (!aim || !shots || shots.length < WIZARD_MIN_SHOTS) return null;
  const g = computeGroupStats(shots);
  const dev = checkDeviation(aim, g, optic);
  return dev ? { ...dev, mean: { x: g.meanX, y: g.meanY } } : null;
}

/** Nachgedreht (E2 A): Klicks der Abweichung zu den bisher nachgedrehten { up, right } dazuzählen. */
export const addFix = (extra, dev) => ({ up: extra.up + (dev ? dev.upClicks : 0), right: extra.right + (dev ? dev.rightClicks : 0) });

/** Insgesamt gedreht (Schritt 4): Klicks aus dem Rechner + nachgedreht. */
export const wizardTotal = (aim, extra) => ({ upClicks: (aim ? aim.upClicks : 0) + extra.up, rightClicks: (aim ? aim.rightClicks : 0) + extra.right });

/**
 * Treffer aus einem Link der KI-Foto-Auswertung (parseShotLink, core/shotLink.js) für den Assistenten (E4 A): höchstens
 * WIZARD_MAX_SHOTS Treffer (cut = weggelassene), die Scheibe mit dem Kürzel des Links (Rasterscheibe zuerst; unknownCode = keine
 * mit diesem Kürzel) und das Kaliber des Links (mm oder null).
 */
export function wizardLinkShots(link, targets = []) {
  const code = link.code || '';
  const target = code ? targets.find(t => t.code === code && isGridTarget(t)) || targets.find(t => t.code === code) || null : null;
  const shots = link.shots.slice(0, WIZARD_MAX_SHOTS);
  return {
    shots,
    series: link.series || null,
    targetId: target ? target.id : null,
    unknownCode: code && !target ? code : '',
    caliberMm: link.caliberMm || null,
    cut: link.shots.length - shots.length + (link.extra || 0)
  };
}
