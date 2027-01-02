// Fleck-Assistent (Nutzer 2027-01-02, E1–E8 A): vom kurzen Fleck (z. B. 25 m) Schritt für Schritt auf eine weitere
// Entfernung (z. B. 100 m): 1 Höhe drehen, 2 Seite drehen, 3 Kontrollschüsse auf dem kurzen Fleck (Treffer nur im
// Assistenten, nichts gespeichert; liegt die Gruppe daneben: nachdrehen und neue Serie), 4 Türme auf 0 und Fleck umstellen.
// Rechnung wie „Kontrolle nach dem Drehen“ (zeroCheck.js): Fleck-Wetter, ohne Wind.
import { computeGroupStats } from '../shotPlot.js';
import { checkAim, checkDeviation, clickMradOf } from './zeroCheck.js';

export const WIZARD_STEPS = 4;
/** Treffer je Serie: ab 3 zeigt der Assistent die Lage zum Soll, höchstens 10 (üblich 5). */
export const WIZARD_MIN_SHOTS = 3;
export const WIZARD_MAX_SHOTS = 10;

/** Warum der Assistent nicht startet (oder null): 'gee' (Fleck = GEE), 'zero' (ohne Fleck), 'clicks' (ohne Klickwert, Prisma). */
export function wizardBlocker(combo, optic) {
  if (!combo) return 'zero';
  if (combo.zeroGee) return 'gee';
  if (!(combo.zeroDistanceM > 0)) return 'zero';
  return optic && clickMradOf(optic) !== null ? null : 'clicks';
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
