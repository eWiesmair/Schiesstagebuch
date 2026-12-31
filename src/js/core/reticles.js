// Absehen-Katalog (Ballistik): fest eingebaute Absehen mit Herstellerangaben; eigene Absehen: core/ownReticles.js. Die Optik verweist über reticleId darauf.
// Phase 1 nutzt Einheit, Bildebene, Kalibrier-Vergrößerung und ob es Haltemarken gibt; Phase 2 zeichnet Absehen mit
// Haltemarken daraus (core/ballistics/reticleDraw.js).

export const RETICLES = [
  {
    // Paragon 3-15x50 SFP Gen II (Modell SCOM-25), Maße aus der Herstellerzeichnung (mil)
    id: 'vpa2',
    name: 'VPA-2 MIL',
    maker: 'Vector Optics',
    unit: 'mrad',
    focalPlane: 'sfp',
    calibrationMag: 10,
    holdMarks: true,
    // Strichskala ab der Mitte: oben/links/rechts 5, unten 10 (beschriftet 2, 4, 6, 8, 10), Teilung 0,5
    scale: { up: 5, down: 10, left: 5, right: 5, step: 0.5 },
    // Wind-Punktreihen unter der Mitte: Punkte alle 1 mrad bis ±max, Striche dazwischen
    windRows: [
      { drop: 1, max: 1 },
      { drop: 3, max: 2 },
      { drop: 5, max: 3 },
      { drop: 7, max: 4 },
      { drop: 9, max: 5 }
    ],
    centerDot: 0.1, // Leuchtpunkt-Ø
    postsFrom: 6, // dicke Balken (0,5 breit) ab 6 mrad, unten ab 11
    postsBottomFrom: 11,
    postWidth: 0.5,
    note: 'Haltepunkte in mrad, stimmen bei 10×'
  },
  {
    // Constantine 1-8x24 (FFP). Maße aus der Maßzeichnung des Herstellers (mil); Wind-Punkte, Entfernungsmesser,
    // Strichlängen und Fallpunkt 8 aus dem maßstäblichen Herstellerbild gemessen (±0,05 mil). Die Maßzeichnung
    // nennt für Punkt 8 versehentlich ein zweites Mal 5,56 – gemessen sind 7,33.
    id: 'vco1-mil',
    name: 'VCO-1 MIL',
    maker: 'Vector Optics',
    unit: 'mrad',
    focalPlane: 'ffp',
    calibrationMag: null,
    holdMarks: true,
    // Haltemarken unter der Mitte: 0,7 = Querstrich am Stamm-Anfang (ohne Zahl), dann die Fallpunkte 4–8.
    // width = Länge des Querstrichs am Stamm, wind = Wind-Punkte je Seite, labelAt = Abstand der Zahlen
    bdc: [
      { label: '', name: 'Querstrich', mrad: 0.7, width: 1.17, wind: [], labelAt: null },
      { label: '4', mrad: 1.63, width: 0.87, wind: [0.65, 1.33], labelAt: 2.24 },
      { label: '5', mrad: 2.76, width: 0.7, wind: [0.87, 1.74], labelAt: 2.65 },
      { label: '6', mrad: 4.25, width: 0.6, wind: [1.16, 2.32], labelAt: 3.25 },
      { label: '7', mrad: 5.56, width: 0.55, wind: [1.3, 2.62], labelAt: 3.78 },
      { label: '8', mrad: 7.33, width: 0.48, wind: [1.74, 3.2], labelAt: 4.5 }
    ],
    windDot: 0.15, // Ø der Wind-Punkte
    horseshoe: 3.5, // Außen-Ø des Hufeisens (Strich 0,44, unten 120° offen)
    horseshoeStroke: 0.44,
    horseshoeGap: 120,
    centerDot: 0.3, // Leuchtpunkt-Ø
    // Seitenskala ±3 bis ±10: gerade Zahlen ±0,25 (beschriftet 4, 6, 8, 10), ungerade 0,25 nach unten, halbe 0,125
    sideScale: { from: 3, to: 10 },
    // Entfernungsmesser über der Mitte (45 cm Schulterbreite): Balken je Entfernung (y = mil über der Mitte)
    ranging: [
      { label: '3', up: 9.33, width: 1.76, side: 1 },
      { label: '4', up: 8.42, width: 1.48, side: -1 },
      { label: '5', up: 7.87, width: 1.17, side: 1 },
      { label: '6', up: 7.5, width: 0.9, side: -1 }
    ],
    topDash: { up: 5.67, width: 0.61 },
    // 1×-Ring (Leuchtring für 1×): Mittellinie r 33,2, Strich 1,6; Lücken unten 90°, oben je 10° bei ±55° von oben
    ring: { r: 33.2, stroke: 1.6, gaps: [[45, 135], [210, 220], [320, 330]] },
    note: 'Hufeisen 3,5 mil, Punkt 0,3 mil, Fallpunkte 4–8'
  },
  {
    // Paragon 1x18 Prism (SCPS-M10), Maße in MOA aus dem Herstellerbild (Pfeilform vereinfacht): Punkt 2 MOA
    // (Fleck 50/200 yd), Ring Ø 62/68, Pfeile oben/seitlich außen bis 44, seitlich innen bis 24, untere Marke 37,5 (7 yd)
    id: 'vep-cdr',
    name: 'VEP-CDR MOA',
    maker: 'Vector Optics',
    unit: 'moa',
    focalPlane: 'ffp',
    calibrationMag: null,
    holdMarks: true,
    // Im Gebrauch wird nicht verstellt: nur halten (kein Turm/Kombiniert, Tafel ohne Klicks)
    holdOnly: true,
    dot: 2,
    ring: { inner: 62, outer: 68 },
    tipOuter: 44,
    tipInnerSide: 24,
    bottomMark: 37.5,
    note: 'Punkt 2 MOA (Fleck 50/200 yd), Ring Ø 62/68 MOA, untere Marke 7 yd'
  },
  {
    id: '4a-i',
    name: '4A-I',
    maker: 'Steiner',
    unit: 'mrad',
    focalPlane: 'sfp',
    calibrationMag: null,
    holdMarks: false,
    // Ohne Haltemarken, aber frei halten erlaubt (Nutzer 2026-12-29, E4 A): Modus „Absehen“ zeigt das X frei im Absehen
    // in echten mrad (wie beim VEP-CDR), Kombiniert bleibt aus
    freeHold: true,
    // Abdeckmaße in cm auf 100 m bei der kleinsten / größten Vergrößerung der Ranger 6 3-18x56 (Anleitung). Laut Zeichnung
    // im Handbuch: A = feiner Strich, B = dicker Balken, W = Abstand der Balkenspitzen, D = Leuchtpunkt (SFP: ~ 1 / Vergrößerung)
    subtensions: { mags: [3, 18], cm100: { A: [2.5, 0.42], B: [12.0, 2.0], W: [480, 80], D: [2.2, 0.4] } },
    note: 'Jagdabsehen ohne Haltemarken, Leuchtpunkt'
  }
];

// Eigene Absehen (Stammdaten, core/ownReticles.js): IDs mit diesem Anfang, damit eine Optik sie von eingebauten unterscheidet
export const OWN_RETICLE_PREFIX = 'ret_';
export const isOwnReticleId = (id) => typeof id === 'string' && id.startsWith(OWN_RETICLE_PREFIX);

export function findReticle(id) {
  return RETICLES.find(r => r.id === id) || null;
}

export function reticleLabel(id) {
  const r = findReticle(id);
  return r ? `${r.name} (${r.maker})` : '';
}
