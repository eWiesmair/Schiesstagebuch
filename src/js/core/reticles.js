// Absehen-Katalog (Ballistik): eingebaute Absehen mit Herstellerangaben. Die Optik verweist über reticleId darauf.
// Phase 1 nutzt Einheit, Bildebene, Kalibrier-Vergrößerung und ob es Haltemarken gibt; die Zeichnung folgt in Phase 2.

export const RETICLES = [
  {
    id: 'scom25',
    name: 'SCOM-25',
    maker: 'Vector Optics',
    unit: 'mrad',
    focalPlane: 'sfp',
    calibrationMag: 10,
    holdMarks: true,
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
