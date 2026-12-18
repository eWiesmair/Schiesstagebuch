// Absehen-Katalog (Ballistik): eingebaute Absehen mit Herstellerangaben. Die Optik verweist über reticleId darauf.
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
    id: 'vco1-mil',
    name: 'VCO-1 MIL',
    maker: 'Vector Optics',
    unit: 'mrad',
    focalPlane: 'ffp',
    calibrationMag: null,
    holdMarks: true,
    // Fallpunkte unter der Mitte (Herstellerzeichnung, mil)
    bdc: [
      { label: '4', mrad: 0.7 },
      { label: '5', mrad: 1.63 },
      { label: '6', mrad: 2.76 },
      { label: '7', mrad: 4.25 },
      { label: '8', mrad: 5.56 }
    ],
    horseshoe: 3.5, // Ø des Hufeisens (unten offen)
    centerDot: 0.3, // Leuchtpunkt-Ø
    // Wind-Punkte und Entfernungsmesser: Abstände stehen nicht im Datenblatt → nicht gezeichnet
    note: 'Hufeisen 3,5 mil, Punkt 0,3 mil, Fallpunkte 4–8'
  },
  {
    id: '4a-i',
    name: '4A-I',
    maker: 'Steiner',
    unit: 'mrad',
    focalPlane: 'sfp',
    calibrationMag: null,
    holdMarks: false,
    // Abdeckmaße in cm auf 100 m bei der kleinsten / größten Vergrößerung der Ranger 6 3-18x56
    subtensions: { mags: [3, 18], cm100: { A: [2.5, 0.42], B: [12.0, 2.0], W: [480, 80], D: [2.2, 0.4] } },
    note: 'Jagdabsehen ohne Haltemarken, Leuchtpunkt'
  }
];

export function findReticle(id) {
  return RETICLES.find(r => r.id === id) || null;
}

export function reticleLabel(id) {
  const r = findReticle(id);
  return r ? `${r.name} (${r.maker})` : '';
}
