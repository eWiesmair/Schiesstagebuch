// Kontrolle nach dem Drehen (Nutzer 2027-01-01, F1–F4 A): Wer auf kurzer Entfernung eingeschossen hat (z. B. Fleck
// 25 m) und die Klicks für eine weitere Entfernung dreht (z. B. 100 m), prüft mit Kontrollschüssen auf der kurzen
// Entfernung, ob die Treffer so weit wandern wie vorgerechnet. Klicks × Klickwert = Winkel, Winkel × Entfernung = Weg.
import { unitMrad } from '../optics.js';
import { usableClick } from './hold.js';
import { computeShots } from './shots.js';

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
// Winkel (mrad) auf atM in cm: 1 mrad = 1 mm je m
const cmAt = (mrad, atM) => (mrad * atM) / 10;

/** Winkel eines Klicks in mrad oder null (ohne Klickwert, Prisma „nur halten“). */
export function clickMradOf(optic) {
  const click = usableClick(optic);
  return click ? click * unitMrad(optic.unit) : null;
}

/** So weit wandert der Treffer auf atM (cm, + = hoch bzw. rechts), wenn clicks gedreht werden; null ohne Klickwert. */
export function clickShiftCm(clicks, optic, atM) {
  const m = clickMradOf(optic);
  if (m === null || !finite(clicks) || !(atM > 0)) return null;
  return cmAt(clicks * m, atM);
}

/**
 * Kontrollzeile im Rechner (F1 A): nach den gedrehten Klicks { upClicks, rightClicks } trifft die Waffe auf dem Fleck
 * zeroM so weit daneben. Liefert { zeroM, upClicks, rightClicks, upCm, rightCm } oder null (ohne Klickwert, ohne Fleck,
 * nichts gedreht).
 */
export function zeroControl({ upClicks, rightClicks }, optic, zeroM) {
  if (!(zeroM > 0) || clickMradOf(optic) === null) return null;
  const up = finite(upClicks) ? upClicks : 0;
  const right = finite(rightClicks) ? rightClicks : 0;
  if (!up && !right) return null;
  return { zeroM, upClicks: up, rightClicks: right, upCm: clickShiftCm(up, optic, zeroM), rightCm: clickShiftCm(right, optic, zeroM) };
}

/**
 * Sollpunkt der Kontrollschüsse (F3 A, F4 A): auf atM geschossen, nachdem die Klicks für dialM gedreht wurden.
 * Gerechnet wie „Fleck vergleichen“: Fleck-Wetter, ohne Wind, Winkel und Erddrehung. Liefert { atM, dialM, upClicks,
 * rightClicks, upCm, rightCm } (Treffer über bzw. rechts vom Haltepunkt, cm) oder null (ohne Klickwert, Entfernung
 * nicht erreicht).
 */
export function checkAim(setup, { atM, dialM }) {
  const clickMrad = setup && setup.optic ? clickMradOf(setup.optic) : null;
  if (clickMrad === null || !(atM > 0) || !(dialM > 0)) return null;
  const result = computeShots(setup, { ranges: [atM, dialM], weather: setup.zeroWeather });
  const [at, dial] = result.ok ? result.rows : [];
  if (!at || !dial) return null;
  const upClicks = dial.upClicks || 0; // −0 → 0
  const rightClicks = dial.rightClicks || 0;
  return {
    atM,
    dialM,
    upClicks,
    rightClicks,
    upCm: cmAt(upClicks * clickMrad - at.upMrad, atM),
    rightCm: cmAt(rightClicks * clickMrad - at.rightMrad, atM)
  };
}

/**
 * Lage der Gruppe zum Sollpunkt: group = { meanX, meanY } in mm (+ = rechts bzw. hoch). Liefert { upCm, rightCm }
 * (Gruppe über bzw. rechts vom Soll), dasselbe auf dialM (dialUpCm, dialRightCm) und die Klicks zum Nachdrehen
 * (upClicks, rightClicks; + = hoch bzw. rechts) oder null.
 */
export function checkDeviation(aim, group, optic) {
  const clickMrad = clickMradOf(optic);
  if (!aim || !group || clickMrad === null || !finite(group.meanX) || !finite(group.meanY)) return null;
  const upCm = group.meanY / 10 - aim.upCm;
  const rightCm = group.meanX / 10 - aim.rightCm;
  // Winkel der Abweichung (mrad): gleich auf jeder Entfernung, daher auf dialM × dialM/atM
  const upMrad = (upCm * 10) / aim.atM;
  const rightMrad = (rightCm * 10) / aim.atM;
  const clicks = (mrad) => {
    const n = Math.round(-mrad / clickMrad);
    return n === 0 ? 0 : n;
  };
  return {
    upCm,
    rightCm,
    dialUpCm: cmAt(upMrad, aim.dialM),
    dialRightCm: cmAt(rightMrad, aim.dialM),
    upClicks: clicks(upMrad),
    rightClicks: clicks(rightMrad)
  };
}

/** Messpunkte, die der Abgleich nutzt (sie gehören zum bisherigen Fleck). */
export const usedDopeCount = (combo) => ((combo && combo.dope) || []).filter(p => p.use !== false).length;

/**
 * Fleck umstellen (F2 A): neuer Fleck toM; die Messpunkte gelten gegenüber dem alten Fleck und werden für den Abgleich
 * ausgeschaltet (use: false, einzeln wieder einschaltbar). Der Abgleich selbst (wirksame V0 bzw. BC) bleibt.
 */
export function comboWithZero(combo, toM) {
  return { ...combo, zeroDistanceM: toM, dope: ((combo && combo.dope) || []).map(p => ({ ...p, use: false })) };
}
