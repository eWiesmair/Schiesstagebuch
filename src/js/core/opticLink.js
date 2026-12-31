// Optik per Link anlegen (KI-Optikdaten, Nutzer 2026-12-31): Die KI sucht die Herstellerdaten und antwortet mit
//   …/Schiesstagebuch.html#optik?v=1&name=Hersteller%20Modell%203-15x50&ebene=sfp&kalib=10&vmin=3&vmax=15&einheit=mrad&klick=0.1&absehen=NAME
// Aufbau wie der Munitions-Link (core/ammoLink.js): Der Link füllt nur das Formular „Neue Optik“, gespeichert wird erst mit „Speichern“.
// Winkel ohne Einheit werden nie geraten, sondern weggelassen. Das Absehen kommt als Name; kennt die App es (eingebaut in
// core/reticles.js oder eigenes in den Stammdaten), wird es ausgewählt.
import { cleanText } from './format.js';
import { appendRemark, extractHashLink, isHashLink, linkRemark, looseKey, normalizeSource, readHashLink, valueChecker } from './kiLink.js';
import { mradToUnit, parseAngleText, unitMrad } from './optics.js';
import { findReticleByName } from './ownReticles.js';
import { RETICLE_LINK_NAME, RETICLE_LINK_VERSION } from './reticleLink.js';
import { isOwnReticleId, RETICLES } from './reticles.js';
import { toNumberOrNull } from './util.js';

const OPTIC_LINK_NAME = 'optik';
const OPTIC_LINK_VERSION = 1;

/** Winkelfelder in der Einheit der Optik: Feld → [Angabe im Link, kleinster, größter Wert, Bezeichnung] (Grenzen wie core/optics.js: sanitizeOptic) */
const ANGLES = {
  clickValue: ['klick', 0.001, 10, 'Klickwert'],
  travelElevation: ['hoehe', 0, 500, 'Verstellweg Höhe'],
  travelWindage: ['seite', 0, 500, 'Verstellweg Seite'],
  travelAboveZero: ['ueber', 0, 500, 'Verstellweg über Null']
};

export const isOpticLink = (hash) => isHashLink(hash, OPTIC_LINK_NAME);

/** Optik-Link aus eingefügtem Text holen (core/kiLink.js); liefert „#optik?…“ oder ''. */
export const extractOpticLink = (text) => extractHashLink(text, OPTIC_LINK_NAME);

const oneOf = (map) => (s) => { const v = map[s.toLowerCase()]; return v === undefined ? null : v; };
const readPlane = oneOf({ ffp: 'ffp', 1: 'ffp', sfp: 'sfp', 2: 'sfp' });
const readUnit = oneOf({ mrad: 'mrad', mil: 'mrad', mils: 'mrad', moa: 'moa' });
const readBool = oneOf({ ja: true, 1: true, true: true, nein: false, 0: false, false: false });
const readMag = (s) => toNumberOrNull(s.replace(/\s*[x×]$/i, ''), 0.5, 100);
// Einheit, die in einer Winkel-Angabe selbst steht („0.1 mrad“, „1 cm/100 m“), sonst ''
const unitInText = (s) => (/moa/i.test(s) ? 'moa' : /mrad|mil|cm/i.test(s) ? 'mrad' : '');

/**
 * Link-Teil nach „#“ auslesen. Ergebnis: { ok: true, values, dropped: [Bezeichnungen ungültiger Werte], source } oder
 * { ok: false, error }. values: Felder wie core/optics.js; ohne Angabe '' (Texte, Bildebene, Einheit) bzw. null (Zahlen, Ja/Nein).
 */
export function parseOpticLink(hash) {
  const link = readHashLink(hash, { name: OPTIC_LINK_NAME, version: OPTIC_LINK_VERSION, label: 'Optik-Link' });
  if (!link.ok) return link;
  const { params } = link;
  const dropped = [];
  const checked = valueChecker(dropped);
  const orNull = (v) => (v === '' ? null : v);
  const source = normalizeSource(params.get('quelle'));
  const angleTexts = { klick: params.get('klick'), hoehe: params.get('hoehe'), seite: params.get('seite'), ueber: params.get('ueber') };
  const unit = checked(params.get('einheit'), readUnit, 'Einheit') || unitInText(Object.values(angleTexts).join(' '));
  const values = {
    name: cleanText(params.get('name'), 120),
    focalPlane: checked(params.get('ebene'), readPlane, 'Bildebene'),
    calibrationMag: orNull(checked(params.get('kalib'), readMag, 'Kalibriert bei')),
    magMin: orNull(checked(params.get('vmin'), readMag, 'Vergrößerung von')),
    magMax: orNull(checked(params.get('vmax'), readMag, 'Vergrößerung bis')),
    unit,
    turretCaps: orNull(checked(params.get('kappen'), readBool, 'Schutzkappen')),
    zeroStop: orNull(checked(params.get('zerostop'), readBool, 'Zero-Stop')),
    reticleName: cleanText(params.get('absehen'), 60),
    remark: linkRemark(params.get('bem'), source)
  };
  for (const [key, [param, min, max, label]] of Object.entries(ANGLES)) {
    values[key] = orNull(checked(angleTexts[param], (s) => {
      if (!unit && !unitInText(s)) return null;
      const angle = parseAngleText(s, unit || 'mrad');
      return angle && angle.value >= min && angle.value <= max ? angle.value : null;
    }, label));
  }
  if (!values.name) return { ok: false, error: 'Der Optik-Link enthält keinen Namen.' };
  if (values.magMin !== null && values.magMax !== null && values.magMin > values.magMax) [values.magMin, values.magMax] = [values.magMax, values.magMin];
  if (values.travelAboveZero !== null && values.zeroStop === null) values.zeroStop = true;
  if (values.zeroStop !== true) values.travelAboveZero = null;
  if (values.focalPlane === 'ffp') values.calibrationMag = null;
  return { ok: true, values, dropped, source };
}

/* ----------------------------- Absehen und vorhandene Optik ----------------------------- */

/**
 * Eingebautes Absehen zum Namen aus dem Link oder null. Vorsichtig, weil ein falsches Absehen falsche Haltepunkte zeigt:
 * Der Hersteller muss im Namen der Optik stehen, Einheit und Bildebene dürfen nicht widersprechen, „VPA-2“ ohne „MIL“
 * gilt nur mit passender Einheit, und Abdeckmaße (4A-I) gelten nur für das Modell mit diesem Vergrößerungsbereich.
 */
export function matchReticle({ name, reticleName, unit, focalPlane, magMin, magMax }) {
  const key = looseKey(String(reticleName || '').replace(/\([^)]*\)/g, ''));
  if (!key) return null;
  return RETICLES.find(r => {
    if (!looseKey(name).includes(looseKey(r.maker))) return false;
    if ((unit && unit !== r.unit) || (focalPlane && focalPlane !== r.focalPlane)) return false;
    if (r.subtensions && (magMin !== r.subtensions.mags[0] || magMax !== r.subtensions.mags[1])) return false;
    return key === looseKey(r.name) || (unit === r.unit && key === looseKey(r.name.replace(/\s(MIL|MOA)$/, '')));
  }) || null;
}

const nameWords = (name) => [...new Set(String(name || '').toLowerCase().replace(/×/g, 'x').replace(/[–—]/g, '-').split(/[\s()/,]+/).map(looseKey).filter(Boolean))];

/**
 * Vorhandene Optik zum Namen aus dem Link oder null: gleicher Name, sonst die einzige, bei der alle Wörter des kürzeren
 * Namens im längeren stehen („Hersteller Modell 3-15x50“ und „Hersteller Modell 3-15x50 SFP Gen II“, mindestens zwei Wörter).
 * Die App fragt danach immer nach, deshalb darf der Vergleich großzügig sein.
 */
export function findMatchingOptic(list, name) {
  const optics = list || [];
  const exact = optics.find(o => looseKey(o.name) === looseKey(name));
  if (exact) return exact;
  const words = nameWords(name);
  const similar = optics.filter(o => {
    const other = nameWords(o.name);
    const [short, long] = words.length <= other.length ? [words, other] : [other, words];
    return short.length >= 2 && short.every(w => long.includes(w));
  });
  return similar.length === 1 ? similar[0] : null;
}

/** Freier Name für eine zweite gleiche Optik: „Name (2)“ */
export function freeOpticName(list, name) {
  const taken = new Set((list || []).map(o => o.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  let n = 2;
  while (taken.has(`${name} (${n})`.toLowerCase())) n += 1;
  return `${name} (${n})`;
}

const EMPTY_OPTIC = {
  name: '', catalogId: '', focalPlane: 'sfp', calibrationMag: null, magMin: null, magMax: null, unit: 'mrad', clickValue: null, travelElevation: null,
  travelWindage: null, zeroStop: false, travelAboveZero: null, turretCaps: false, reticleId: '', reticleName: '', remark: ''
};
const filled = (v) => v !== null && v !== undefined && v !== '';
const round4 = (v) => Math.round(v * 10000) / 10000;

/**
 * Formularstand aus dem Link: neu (base = null) oder vorhandene Optik mit den Werten der KI. Die KI-Werte gehen vor, leere
 * lassen den vorhandenen Wert; Name und ein bekanntes Absehen der vorhandenen Optik bleiben. Wechselt die Einheit, werden
 * die übrigen Winkel umgerechnet. reticles: eigene Absehen (Stammdaten). Liefert { rec, changed, missing }: changed = Felder mit Werten der KI (neu) bzw. geänderte
 * Felder, 'reticle' für das Absehen; missing = Pflichtauswahl, zu der eine neue Optik nur die Vorgabe hat ('focalPlane', 'unit').
 */
export function mergeOpticValues(base, values, reticles = []) {
  const old = { ...EMPTY_OPTIC, ...base };
  const rec = { ...old, name: base ? old.name : values.name };
  for (const key of ['focalPlane', 'calibrationMag', 'magMin', 'magMax', 'unit', 'turretCaps', 'zeroStop', ...Object.keys(ANGLES)]) {
    if (filled(values[key])) rec[key] = values[key];
    else if (key in ANGLES && filled(old[key]) && values.unit && values.unit !== old.unit) {
      rec[key] = round4(mradToUnit(old[key] * unitMrad(old.unit), values.unit));
    }
  }
  if (rec.focalPlane === 'ffp') rec.calibrationMag = null;
  if (!rec.zeroStop) rec.travelAboveZero = null;
  rec.remark = appendRemark(old.remark, values.remark);
  if (values.reticleName) {
    const reticle = matchReticle({ ...rec, name: `${values.name} ${old.name}`, reticleName: values.reticleName });
    const own = reticle ? null : findReticleByName(reticles, values.reticleName, rec.unit);
    // Verweis auf ein gelöschtes eigenes Absehen zählt nicht als bekannt
    const known = old.reticleId && (!isOwnReticleId(old.reticleId) || reticles.some(r => r.id === old.reticleId));
    if (reticle) Object.assign(rec, { reticleId: reticle.id, reticleName: '' });
    else if (own) Object.assign(rec, { reticleId: own.id, reticleName: own.name });
    else if (!known) Object.assign(rec, { reticleId: '', reticleName: values.reticleName });
  }
  const changed = ['name', 'focalPlane', 'calibrationMag', 'magMin', 'magMax', 'unit', ...Object.keys(ANGLES), 'turretCaps', 'zeroStop', 'remark']
    .filter(key => (base ? rec[key] !== old[key] : filled(values[key])));
  if (rec.reticleId !== old.reticleId || rec.reticleName !== old.reticleName) changed.push('reticle');
  return { rec, changed, missing: base ? [] : ['focalPlane', 'unit'].filter(key => !values[key]) };
}

/* --------------------------------------- KI-Auftrag --------------------------------------- */

/**
 * Auftrag für die KI-App (Einstellungen → Funktionen → KI-Optikdaten): Optik-Link und, mit Maßzeichnung, Absehen-Link
 * (core/reticleLink.js) in einer Antwort. ownReticles: Namen der eigenen Absehen (dafür genügt der Optik-Link).
 */
export function buildOpticInstructions(appUrl, ownReticles = []) {
  return `# Aufgabe
Du legst Zielfernrohre und andere Optiken für mein Schießtagebuch an. Ich nenne dir ein Modell oder schicke das Datenblatt. Du suchst die Daten des Herstellers und antwortest mit einer kurzen Liste und einem Link, der die Optik in der App anlegt. Gibt es eine Maßzeichnung des Absehens, legst du mit einem zweiten Link auch das Absehen an.
Genauigkeit geht vor Vollständigkeit: Erfinde und schätze nie einen Wert. Mit den Werten wird die Turmverstellung berechnet, ein falscher Wert führt zu falschen Treffern. Was du in keiner verlässlichen Quelle findest, lässt du weg und nennst es unter „Nicht gefunden“.

# Was ich dir schicke
- Einen Namen, zum Beispiel „Hersteller Modell 3-15x50 SFP“.
- Oder das Datenblatt, die Anleitung oder ein Foto von Verpackung oder Türmen.
- Oder die Maßzeichnung eines Absehens. Dann genügt der Absehen-Link.
Nenne ich mehrere Optiken, antwortest du je Optik mit eigener Liste und eigenem Link.
Gibt es das Modell in mehreren Ausführungen (Bildebene, Absehen, mrad oder MOA, Baujahr), frag kurz nach und gib noch keinen Link aus.

# Quellen
1. Mein Datenblatt oder meine Anleitung
2. Website, Datenblatt oder Anleitung des Herstellers
3. Händlerseite, die die Herstellerangaben wiedergibt
Keine Foren, keine Testberichte, keine Werte eines ähnlichen Modells.

# Werte
- Name: Hersteller, Modell und Vergrößerung, ohne Klammern, zum Beispiel „Hersteller Modell 3-15x50“.
- Bildebene: ffp (erste Bildebene) oder sfp (zweite Bildebene).
- Kalibriert bei: nur bei sfp. Die Vergrößerung, bei der die Marken des Absehens stimmen. Nimm nicht einfach die höchste an.
- Vergrößerung: von und bis. Bei fester Vergrößerung zweimal derselbe Wert.
- Einheit: Einheit der Türme, mrad (auch MIL) oder moa.
- Klickwert: Verstellung je Klick in dieser Einheit. 1/10 MIL ist 0.1, 1/4 MOA ist 0.25, 1 cm auf 100 m ist 0.1 mrad. Nennt der Hersteller nur Zoll auf 100 Yards, lass den Wert weg.
- Verstellweg Höhe und Seite: der gesamte Weg in derselben Einheit. ±13 mrad sind 26, 170 cm auf 100 m sind 17 mrad.
- Schutzkappen: ja, wenn die Türme unter Kappen liegen, sonst nein.
- Zero-Stop: ja oder nein. Dazu der Weg über Null, nur wenn angegeben.
- Absehen: Name laut Hersteller. Passt eines davon, genau diese Schreibweise: ${RETICLES.map(r => `${r.name} von ${r.maker}`).join(', ')}. In den Link kommt nur der Name ohne Hersteller.${ownReticles.length ? ` Diese Absehen habe ich schon angelegt, dafür genügt der Name: ${ownReticles.join(', ')}.` : ''}

# Absehen
Nur wenn das Absehen keines der oben genannten ist und eine Maßzeichnung vorliegt (von mir oder vom Hersteller veröffentlicht). Ohne Maßzeichnung kein Absehen-Link, schreibe dann „Absehen: keine Maßzeichnung gefunden“.
- Übernimm nur Maße, die in der Zeichnung stehen. Miss nichts aus einem Bild ab und übertrage nichts von einem ähnlichen Absehen.
- Alle Maße in der Einheit des Absehens, gemessen ab der Mitte.
- Strichskala Höhe: Abstand der Striche, wie weit nach unten und oben. Zahlen alle: Abstand der beschrifteten Striche.
- Strichskala Seite: Abstand der Striche und wie weit; Zwischenstriche mit Abstand und ab wo; beginnt die Skala nicht in der Mitte, ab wo.
- Fallpunkte: Querstriche oder Punkte unter der Mitte, mit der Zahl im Glas. Form: 4=1.63;5=2.76 (Zahl im Glas = Tiefe). Ohne Zahl im Glas nur die Tiefe.
- Windpunkte: je Reihe die Tiefe und die Punkte je Seite. Form: 1-2:1-2;3-4:1-3 (in Tiefe 1 und 2 je ein Punkt bei 1 und 2). Unregelmäßige Punkte mit /: 1.63:0.65/1.33.
- Windpunkte: Durchmesser; sind die Punkte bei 2, 4, 6 … größer, auch deren Durchmesser.
- Mittelpunkt (auch Leuchtpunkt, Punkt in der Mitte): Durchmesser. Mitte frei: bis wohin die Linien in der Mitte fehlen.
- Kreis um die Mitte: Durchmesser außen, Strichstärke und Form: voll, luecken (vier Lücken an den Achsen) oder hufeisen (unten offen).
- Balken (dicke Linien außen): ab wo seitlich, unten und oben, Breite; feine Linie bis zu den Balken ja oder nein.
- Geh die Bauteile in dieser Reihenfolge durch: Strichskala Höhe, Strichskala Seite, Fallpunkte, Windpunkte, Mittelpunkt, Kreis, Balken. Ist ein Bauteil im Absehen zu sehen, aber nicht bemaßt, nennst du es mit den fehlenden Maßen unter „Nicht gefunden“, zum Beispiel „Mittelpunkt: Durchmesser“. Dort trägt der Nutzer es von Hand nach.
- Teile ohne Baustein (Entfernungsmesser, großer Ring für 1×) nennst du unter „Nicht übernommen“.

# Antwort
Kurz und immer in dieser Form (Werte nur als Beispiel):

**Hersteller Modell 3-15x50**
Bildebene: SFP, kalibriert bei 10×
Vergrößerung: 3–15×
Klick: 0,1 mrad
Verstellweg: Höhe 26 mrad, Seite 26 mrad
Türme: ohne Schutzkappen, Zero-Stop nein
Absehen: Name des Absehens
Quelle: example.com
Nicht gefunden: –

[Im Schießtagebuch anlegen](LINK)

Danach denselben Link noch einmal als reinen Text in einem Codeblock.

Mit Absehen-Link danach, ebenso kurz:

**Absehen Name des Absehens**
Einheit: mrad
Skala: Höhe alle 1 bis 12 unten, Seite alle 1 bis 10
Windpunkte: Reihen 1–12
Mittelpunkt: Ø 0,15
Kreis: Ø 1,4, vier Lücken
Balken: ab 14
Quelle: example.com
Nicht gefunden: Kreis Strichstärke
Nicht übernommen: Entfernungsmesser

[Absehen im Schießtagebuch anlegen](LINK2)

Und auch diesen Link als reinen Text in einem Codeblock.

# Link
${appUrl}#${OPTIC_LINK_NAME}?v=${OPTIC_LINK_VERSION}&name=NAME&ebene=EBENE&kalib=KALIBRIERT&vmin=VON&vmax=BIS&einheit=EINHEIT&klick=KLICK&hoehe=HOEHE&seite=SEITE&kappen=KAPPEN&zerostop=ZEROSTOP&ueber=UEBERNULL&absehen=ABSEHEN&quelle=QUELLE
- Großbuchstaben durch die Werte ersetzen. Fehlt ein Wert, den Teil samt „&“ weglassen.
- Texte URL-kodieren: Leerzeichen %20, & %26. Keine Klammern im Link.
- Zahlen ohne Einheit, Punkt als Dezimalzeichen.
- ebene: ffp oder sfp. einheit: mrad oder moa. kappen und zerostop: ja oder nein.
- Mit klick, hoehe, seite oder ueber muss auch einheit im Link stehen.
- quelle: nur die Adresse der Website, zum Beispiel example.com.

# Absehen-Link
${appUrl}#${RETICLE_LINK_NAME}?v=${RETICLE_LINK_VERSION}&name=NAME&hersteller=HERSTELLER&einheit=EINHEIT&strich=STRICH&unten=UNTEN&oben=OBEN&zahlen=ZAHLEN&seite=SEITE&seitebis=SEITEBIS&seiteab=SEITEAB&fein=FEIN&feinab=FEINAB&fall=FALLPUNKTE&wind=WINDPUNKTE&wpunkt=WPUNKT&wpunkt2=WPUNKTGERADE&punkt=PUNKT&frei=FREI&kreis=KREIS&kreisstrich=KREISSTRICH&kreisform=KREISFORM&balkenseite=BALKENSEITE&balkenunten=BALKENUNTEN&balkenoben=BALKENOBEN&balkenbreite=BALKENBREITE&linie=LINIE&quelle=QUELLE
- name: genau der Name, der im Optik-Link unter absehen steht. So verbindet die App beide.
- Regeln wie beim Optik-Link: fehlende Werte samt „&“ weglassen, Punkt als Dezimalzeichen, Texte URL-kodieren. einheit ist Pflicht, sobald ein Maß im Link steht.
- wpunkt2: Durchmesser der Windpunkte bei 2, 4, 6 …, nur wenn sie größer sind. frei: Mitte frei bis. linie: ja oder nein.

# Kontrolle
Prüfe vor dem Senden: Jeder Wert im Link steht auch in der Liste, kein Wert ist geschätzt, alle Winkel haben dieselbe Einheit, kein Link hat Leerzeichen, und der Name des Absehens ist in beiden Links gleich.`;
}
