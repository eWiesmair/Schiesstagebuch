// Erzeugt die Demo-Daten der App (public/vorlagen/demo.json): node scripts/demo.mjs
// Alles erfunden, mit festem Startwert (gleiche Datei bei jedem Lauf). Gezielte Fälle statt reinem Zufall:
// besser / gewandert / gleich / zu wenige Einträge, zwei Munitionen, Training und Bewerb, Streuung auf der Rasterscheibe, Fallscheiben, IPSC,
// DryFire (MantisX, Laser Academy), Ballistik mit Messpunkten, Termine. Datumswerte als „@-<Tage>“ (Tage vor dem Laden)
// bzw. „@+<Tage>“ (danach), siehe core/demo.js. Nach Änderungen an Einträgen/Stammdaten hier nachziehen; tests/demo.test.js prüft die Datei.
import fs from 'node:fs';
import { buildSetup, computeShots } from '../src/js/core/ballistics/shots.js';
import { sanitizeCombo } from '../src/js/core/combos.js';
import { sanitizeAmmoRecord } from '../src/js/core/ammo.js';
import { getLaserTarget, laserTargetSize } from '../src/js/core/laser.js';
import { GROUP_HIT } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { findCatalogOptic, sanitizeOptic } from '../src/js/core/optics.js';
import { parseWindRows, sanitizeReticle } from '../src/js/core/ownReticles.js';
import { DEFAULT_SCORING_PROFILES } from '../src/js/core/profiles.js';
import { MISS_TOKEN, scoreShot } from '../src/js/core/shotPlot.js';
import { defaultTargets, getTargetGeometry, GRID_TARGET_TEMPLATES, sanitizeTarget } from '../src/js/core/targets.js';
import { adoptSuggestions, buildCardKey, resolveShortCodes } from '../src/js/core/shortCodes.js';
import { sanitizeWeapon } from '../src/js/core/weapons.js';

const OUT = new URL('../public/vorlagen/demo.json', import.meta.url);

/* ---------- Zufall mit festem Startwert ---------- */
let seed = 20261225;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
const round = (n, digits = 0) => Number(n.toFixed(digits));
const around = (mid, spread, digits = 0) => round(mid + gauss() * spread, digits);
const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const between = (from, to, i, n) => from + ((to - from) * i) / (n - 1);

/* ---------- Stammdaten ---------- */
const weapons = [
  { id: 'demo_w_9mm', name: 'Demo-Pistole', icon: 'pistol', calibers: ['9 mm'] },
  { id: 'demo_w_kk', name: 'Demo-KK-Pistole', icon: 'pistol', calibers: ['.22 lr'] },
  { id: 'demo_w_308', name: 'Demo-Büchse', icon: 'precision', calibers: ['.308 Win'], barrels: [{ caliber: '.308 Win', lengthMm: 610, twistIn: 11, twistDir: 'right' }] }
].map(sanitizeWeapon);
// Wartung: Pistole fällig (Schuss), Büchse nicht (Datumswerte erst in der App, darum nach dem Prüfen)
const WEAR = {
  demo_w_9mm: {
    cleanAfterShots: 200, cleanAfterMonths: 6, shotsBefore: [{ caliber: '9 mm', shots: 1200 }],
    maintenance: [
      { id: 'demo_m_1', date: '@-50', type: 'cleaning', caliber: '', note: '' }, { id: 'demo_m_2', date: '@-140', type: 'part', caliber: '', note: 'Schlagfeder' }
    ]
  },
  demo_w_308: { cleanAfterMonths: 6, maintenance: [{ id: 'demo_m_3', date: '@-20', type: 'cleaning', caliber: '', note: 'Lauf chemisch gereinigt' }] }
};
const ammo = [
  { id: 'demo_a_124', manufacturer: 'Demo', product: 'Range', caliber: '9 mm', bulletType: 'FMJ', bulletWeight: 124, packSize: 50 },
  { id: 'demo_a_147', manufacturer: 'Demo', product: 'Match', caliber: '9 mm', bulletType: 'FMJ', bulletWeight: 147, packSize: 50 },
  { id: 'demo_a_kk', manufacturer: 'Demo', product: 'Standard', caliber: '.22 lr', bulletType: 'LRN', bulletWeight: 40, packSize: 50 },
  {
    id: 'demo_a_168', manufacturer: 'Demo', product: 'Match', caliber: '.308 Win', bulletType: 'HPBT', bulletWeight: 168, packSize: 20, velocity: 790, velocityUnit: 'ms',
    ballistics: { dragModel: 'g7', bc: 0.22, bulletLengthMm: 31, bulletDiameterMm: 7.82, testBarrelMm: 610, tempCoef: 0.6, geeM: 170 }
  }
].map(sanitizeAmmoRecord);
const optics = [sanitizeOptic({ ...findCatalogOptic('vo-paragon-3-15x50'), id: 'demo_o_1', name: 'Demo-Zielfernrohr 3-15x50' })];
// Eigenes Absehen aus Bausteinen (erfunden), zum Ansehen unter Stammdaten → Absehen
const reticles = [sanitizeReticle({
  id: 'ret_demo_1', name: 'Demo-Absehen D-1', maker: 'Demo', unit: 'mrad', step: 0.5, down: 8, up: 4, labelStep: 2, sideStep: 1, side: 6, sideFine: 0.5,
  windRows: parseWindRows('2: 1–2; 4: 1–3; 6: 1–4').rows, windDot: 0.12, dot: 0.12, gap: 0.3, postSide: 7, postDown: 9, postUp: 5, postWidth: 0.4,
  remark: 'Beispiel, kein echtes Absehen', verified: true
})];
const ranges = [
  {
    id: 'demo_r_1', name: 'Demo-Schießstand', city: 'Musterdorf', country: 'Österreich', distances: ['10m', '25m', '50m', '100m', 'IPSC'],
    openingHours: { mi: { from: '17:00', to: '21:00' }, sa: { from: '09:00', to: '13:00' } }
  }
];
const [P9, KK, B308] = weapons;
const [A124, A147, AKK, A168] = ammo;
const profiles = [
  ...DEFAULT_SCORING_PROFILES,
  { ...DEFAULT_SCORING_PROFILES[0], id: 'demo_sp_duel', name: 'Schnellfeuer', targetId: 'tg_duel' }
];
const targets = [...defaultTargets(), ...GRID_TARGET_TEMPLATES.map(sanitizeTarget)];
const T = Object.fromEntries(targets.map(t => [t.id, t]));

// Kombination: Messpunkte passend zur Rechnung der App (kleine Abweichung wie auf dem Stand)
const comboBase = {
  id: 'demo_k_1', weaponId: B308.id, caliber: '.308 Win', opticId: optics[0].id, ammoId: A168.id, sightHeightMm: 50, zeroDistanceM: 100,
  zeroTempC: 15, zeroPressureHpa: 980
};
function buildCombo() {
  const { ok, missing, setup } = buildSetup(sanitizeCombo(comboBase), { weapons, optics, ammo });
  if (!ok) throw new Error(`Demo-Kombination unvollständig: ${JSON.stringify(missing)}`);
  const weather = { tempC: 12, pressureHpa: 985, humidity: 60 };
  const { rows } = computeShots(setup, { ranges: [200, 300], weather, wind: null, lookAngleDeg: 0 });
  const dope = rows.map((row, i) => {
    const clicks = Math.round((row.upMrad + 0.05) / 0.1);
    return { id: `demo_dp_${i + 1}`, date: '@-21', distanceM: [200, 300][i], upMrad: round(clicks * 0.1, 3), clicks, offsetCm: 0, ...weather, use: true };
  });
  return { ...comboBase, dope };
}

/* ---------- Einträge ---------- */
const profile = (id) => {
  const p = profiles.find(x => x.id === id);
  return {
    ...(p.targetId ? { target: T[p.targetId], innerScoring: p.innerScoring } : {}), scoringProfileId: p.id, scoringMode: p.mode,
    targetType: p.targetType, ipscFactor: p.ipscFactor, sortRoundHitsDesc: p.sortRoundHitsDesc, showXCount: p.showXCount
  };
};
const gun = (w) => ({ weaponId: w.id, weaponName: w.name, weaponCaliber: w.calibers[0], weaponIcon: w.icon });
const shells = (a) => ({ ammoId: a.id, ammo: a.name });
const AT_RANGE = { rangeId: ranges[0].id, location: ranges[0].name };
const cup = (name, placement, participants, competitionReport = '') => ({ sessionType: 'competition', competitionName: name, placement, participants, competitionReport });

const entries = [];
function add(daysAgo, state) {
  const at = `@-${daysAgo}T17:30:00.000Z`;
  entries.push({ ...state, id: `demo_s_${entries.length + 1}`, date: `@-${daysAgo}`, createdAt: at, updatedAt: at });
}

// Ringwertung mit Lage der Treffer: Treffpunkt x/y und Streuung sd in mm (oder radii: feste Abstände zur Mitte, nur die
// Richtung ist zufällig), Ringwerte aus der Lage
function rings(daysAgo, { x = 0, y = 0, sd, radii = null, mode = 'sp_rings', series = 4, bullet, ...base }) {
  const state = createNewEditorState({ ...profile(mode), ...AT_RANGE, roundsCount: series, shotsPerRound: 5, ...base });
  const face = getTargetGeometry(state.target, state.innerScoring);
  const place = (i) => {
    if (!radii) return { x: around(x, sd, 1), y: around(y, sd, 1) };
    const angle = 2 * Math.PI * rnd();
    return { x: round(radii[i] * Math.cos(angle), 1), y: round(radii[i] * Math.sin(angle), 1) };
  };
  const shotPlots = list(series * 5, i => ({ r: Math.floor(i / 5), s: i % 5, ...place(i) }));
  const rounds = list(series, r => shotPlots.filter(p => p.r === r).map(p => scoreShot(face, p.x, p.y, bullet).token));
  add(daysAgo, { ...state, rounds, shotPlots });
}

// Gefühl (1–5) passend zum Verlauf: an starken Tagen besser; Büchse durchgehend normal bis stark, dort ist nur der Treffpunkt gewandert
const FEELING_P9 = [4, 5, 4, 3, 3, 4, 2, 3, 1, 4, 2, 2];
// Pistole 25 m Präzision: wird besser; zwei Munitionen; Training und Bewerb
list(12, i => rings(3 + i * 15, {
  ...gun(P9), ...shells(i % 3 === 2 ? A147 : A124), distance: '25m', bullet: 9, x: -6, y: 5, sd: between(30, 66, i, 12), feeling: FEELING_P9[i],
  ...(i === 1 ? cup('Demo-Vereinsmeisterschaft', 4, 23, 'Ruhiger Beginn, in der letzten Serie zu hastig abgezogen.') : {}),
  ...(i === 6 ? cup('Demo-Herbstpokal', 11, 31) : {})
}));
// Pistole 25 m Schnellfeuer: gleichbleibend mit kleinen Schwankungen
const WOBBLE = [1, 0.88, 1.1, 0.94, 1.08, 0.9, 1.04];
const STEADY = list(20, () => Math.hypot(gauss(), gauss()) * 46);
list(7, i => rings(8 + i * 21, { ...gun(P9), ...shells(A124), distance: '25m', mode: 'demo_sp_duel', bullet: 9, radii: STEADY.map(r => r * WOBBLE[i]) }));
// Büchse 100 m: Streuung gleich, Treffpunkt nach rechts oben gewandert (Visierkorrektur), alle liegend mit Zweibein
list(10, i => rings(5 + i * 17, {
  ...gun(B308), ...shells(A168), distance: '100m', bullet: 7.8, series: 3, sd: 15, x: i < 5 ? 38 : 3, y: i < 5 ? 33 : 2, feeling: 3 + (i % 2), position: 'prone', supportFront: 'bipod', supportRear: i % 2 ? 'none' : 'bag',
  ...(i === 7 ? cup('Demo-Cup Langwaffe', 3, 18) : {})
}));
// KK-Pistole: zu wenige Einträge für eine Einschätzung
list(2, i => rings(30 + i * 12, { ...gun(KK), ...shells(AKK), distance: '25m', bullet: 5.6, sd: 38 }));

// Fallscheiben: Trefferquote steigt
list(6, i => add(12 + i * 24, {
  ...createNewEditorState({ ...profile('sp_plates'), ...AT_RANGE, ...gun(P9), ...shells(A124), distance: '10m', roundsCount: 5, shotsPerRound: 5 }),
  rounds: list(5, () => list(5, () => (rnd() < between(0.92, 0.62, i, 6) ? 'S' : 'M')))
}));

// IPSC: Hit Factor steigt (Zeit sinkt); 8 Papierziele à 2 Treffer, 4 Stahlziele – im Match dazu drei weitere Stages
const paperHit = () => { const n = rnd(); return n < 0.66 ? 'A' : n < 0.94 ? 'C' : n < 0.99 ? 'D' : 'M'; };
const hitRows = (text) => text.split(' ').map(row => [...row]);
const MATCH_STAGES = [
  { name: 'Nur Stahl', steelTargets: 8, rounds: hitRows('S S S S S S S S'), shots: 9, time: 7.94 },
  { name: 'Lange Bahn', paperTargets: 14, steelTargets: 2, rounds: hitRows('AA AA AC AA CC AA AA CA AA AC AA AC AA AA S S'), time: 26.1 },
  { name: 'Tisch', shots: 12, time: 9.87, hand: 'weak' } // nur Schuss und Zeit
];
list(6, i => {
  const stage = {
    name: i === 2 ? 'Türrahmen' : '', paperTargets: 8, hitsPerPaper: 2, steelTargets: 4,
    rounds: [...list(8, () => [paperHit(), paperHit()]), ...list(4, () => ['S'])], time: around(between(17.5, 24, i, 6), 0.6, 2)
  };
  add(10 + i * 27, createNewEditorState({
    ...profile('sp_ipsc'), ...AT_RANGE, ...gun(P9), ...shells(A124), stages: i === 2 ? [stage, ...MATCH_STAGES] : [stage],
    ...(i === 2 ? { ...cup('Demo-IPSC-Match', 9, 42, 'Lange Bahn: zwei Nachladevorgänge.'), matchPercent: 71.4 } : {})
  }));
});

// DryFire mit MantisX
const PROBLEMS = ['GREAT SHOT', 'GREAT SHOT', 'GREAT SHOT', 'PUSHING', 'HEELING', 'TIGHTENING GRIP'];
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
function mantisRun(drill, count, score, draw) {
  const mantisShots = list(count, i => ({
    s: clamp(around(score, 5, 1), 40, 99), p: PROBLEMS[Math.floor(rnd() * PROBLEMS.length)], a: round(rnd() * 360, 1),
    ...(draw ? { dr: Math.max(1, around(draw, 0.15, 2)) } : i ? { sp: Math.max(1, around(6, 1.5, 2)) } : {})
  }));
  const problems = {};
  mantisShots.forEach(s => { problems[s.p] = (problems[s.p] || 0) + 1; });
  const draws = mantisShots.map(s => s.dr).filter(Boolean);
  const mean = (nums) => nums.reduce((a, b) => a + b, 0) / nums.length;
  return {
    drill, shots: count, score: round(mean(mantisShots.map(s => s.s)), 1), problems, mantisShots,
    ...(draw ? { time: Math.min(...draws), timeKind: 'draw', avgTime: round(mean(draws), 2) } : { time: count * 6, timeKind: 'duration' })
  };
}
list(3, i => add(4 + i * 13, createNewEditorState({
  sessionType: 'dryfire', feeling: 4 - (i % 2), competitionName: 'Ziehen und erster Schuss', ...gun(P9), sensor: 'mantisx',
  sensorRuns: [mantisRun('Open Training', 10, 88 - i * 3), mantisRun('Holster-Ziehen-Analyse', 8, 82 - i * 3, 1.7 + i * 0.15)]
})));

// DryFire mit der Laser Academy (Ringscheibe „4-7“): Lage als Anteil des Scheibenbilds, Punkte aus dem Abstand
const RING_FACE = getLaserTarget('4-7');
const FACE_SIZE = laserTargetSize(RING_FACE);
const laserShot = () => {
  const [dx, dy] = [gauss() * 16, gauss() * 16]; // px
  return {
    t: RING_FACE.id, s: Math.max(1, 10 - Math.floor(Math.hypot(dx, dy) / RING_FACE.ringPx)),
    x: round((RING_FACE.cx + dx) / FACE_SIZE.w, 3), y: round((RING_FACE.cy + dy) / FACE_SIZE.h, 3), d: Math.max(1, around(4, 1, 1))
  };
};
list(2, i => add(6 + i * 20, createNewEditorState({
  sessionType: 'dryfire', competitionName: 'Laser Academy', ...gun(P9), sensor: 'mantisx',
  sensorRuns: [{ drill: 'Bullseye 5-Shot', shots: 10, time: 45, timeKind: 'duration', mantisId: `la:${i + 1}`, laser: { targets: ['4-7'], dist: 3 }, laserShots: list(10, laserShot) }]
})));

// Weiterbildung und Siegerehrung
add(60, createNewEditorState({ sessionType: 'course', competitionName: 'Demo-Kurs Erste Hilfe am Schießstand', ...AT_RANGE, competitionReport: 'Vier Stunden mit praktischen Übungen.' }));
add(40, createNewEditorState({
  ...profile('sp_rings'), sessionType: 'ceremony', competitionName: 'Demo-Landescup Gesamtwertung', ...AT_RANGE, ...gun(P9), distance: '25m',
  placement: 5, participants: 38, awardResult: 1068, awardMax: 1200, shotCount: 120
}));

// Büchse 100 m auf der Rasterscheibe (Streuung), liegend mit Zweibein und Sack: wird enger; verschieden viele Schuss je Runde, ein Fehlschuss
list(8, i => {
  const [roundsCount, shotsPerRound] = i % 3 === 2 ? [5, 3] : [3, 5];
  const state = createNewEditorState({
    ...profile('sp_group'), ...AT_RANGE, ...gun(B308), ...shells(A168), distance: '100m', roundsCount, shotsPerRound, feeling: i < 4 ? 4 : 3,
    position: 'prone', supportFront: 'bipod', supportRear: 'bag'
  });
  const sd = between(4.5, 9, i, 8);
  const shotPlots = list(roundsCount * shotsPerRound, n => ({ r: Math.floor(n / shotsPerRound), s: n % shotsPerRound, x: around(4, sd, 1), y: around(7, sd, 1) }))
    .filter(p => !(i === 4 && p.r === 1 && p.s === 4));
  const rounds = list(roundsCount, r => list(shotsPerRound, s => (shotPlots.some(p => p.r === r && p.s === s) ? GROUP_HIT : MISS_TOKEN)));
  add(9 + i * 16, { ...state, rounds, shotPlots });
});

/* ---------- Kürzel und Scheibenkarten ---------- */
const refs = { weapons, ranges, profiles, targets, ammo };
const shortCodes = adoptSuggestions({}, resolveShortCodes({}, refs));
const card = { id: 'demo_t_1', rangeId: ranges[0].id, weaponId: P9.id, caliber: '9 mm', distance: '25m', profileId: 'sp_rings' };
// Büchse mit Anschlag (Zusätze /KH=LI/AV=BP hinter dem Schlüssel, core/keyExtras.js)
const rifleCard = { id: 'demo_t_2', rangeId: ranges[0].id, weaponId: 'demo_w_308', caliber: '.308 Win', distance: '100m', profileId: 'sp_rings', position: 'prone', supportFront: 'bipod' };
// Büchse auf der Rasterscheibe (Streuung)
const gridCard = { id: 'demo_t_3', rangeId: ranges[0].id, weaponId: B308.id, caliber: '.308 Win', distance: '100m', profileId: 'sp_group' };

/* ---------- Termine ---------- */
// Titel wie in Outlook (core/appointments.js), Kürzel von oben; der erste ist am Tag des Ladens und lässt sich gleich starten
const STAND = shortCodes.range[ranges[0].id];
const keyOf = (weapon, caliber, distance) => buildCardKey({ rangeId: ranges[0].id, weaponId: weapon.id, caliber, distance, profileId: 'sp_rings' }, resolveShortCodes(shortCodes, refs), profiles).key;
const appointments = [
  [0, '18:00', `Training - ${keyOf(P9, '9 mm', '25m')}`],
  [5, '17:30', `Training - ${keyOf(B308, '.308 Win', '100m')}`],
  [12, '09:00', `Bewerb - ${STAND} - Demo-Vereinscup`, '/* Nennschluss eine Woche vorher.\nStartgeld 15 €, Gehörschutz mitbringen. */', 'Musterdorf'],
  [19, '19:00', 'Veranstaltung - Vereinsheim - Demo-Vereinsabend'],
  [33, '09:00', `Weiterbildung - ${STAND} - Demo-Kurs Standaufsicht`],
  [47, '08:30', `Bewerb - ${STAND} - Demo-IPSC-Match`, '/* Sechs Stages, mindestens 120 Schuss. */'],
  [75, '', `Bewerb - ${STAND} - Demo-Cup Langwaffe`],
  [82, '18:00', `Siegerehrung - ${STAND} - Demo-Cup Langwaffe`]
].map(([days, time, title, note = '', location = ''], i) => ({ id: `demo_e_${i + 1}`, date: `@+${days}`, time, title, note, location }));

/* ---------- Datei ---------- */
const demo = {
  app: 'SchiessTagebuch', kind: 'demo', schemaVersion: 2,
  settings: { mantisEnabled: true, laserEnabled: true, ballisticsEnabled: true, appointmentsEnabled: true, shortCodes },
  shooterProfile: { name: 'Demo-Schütze', city: 'Musterdorf', country: 'Österreich' },
  customWeapons: weapons.map(w => ({ ...w, ...WEAR[w.id] })), customAmmo: ammo, customOptics: optics, customReticles: reticles,
  customCombos: [buildCombo()], customRanges: ranges,
  clubs: [{ id: 'demo_c_1', name: 'Demo-Schützenverein', memberNo: '0815', city: 'Musterdorf', country: 'Österreich' }],
  authorityLog: [{
    id: 'demo_b_1', date: '@-120', type: 'check', authority: 'Demo-Behörde', subject: 'Überprüfung der Verwahrung', result: 'ok', updatedAt: '@-120T12:00:00.000Z'
  }],
  targetCards: [card, rifleCard, gridCard].map(c => ({ ...c, name: buildCardKey(c, resolveShortCodes(shortCodes, refs), profiles).key })),
  scoringProfiles: profiles, targets, appointments,
  entries
};
// Ein Datensatz je Zeile: Änderungen bleiben im Git lesbar
const lines = Object.entries(demo).map(([key, value]) => `${JSON.stringify(key)}: ${Array.isArray(value)
  ? `[\n${value.map(v => JSON.stringify(v)).join(',\n')}\n]` : JSON.stringify(value)}`);
fs.writeFileSync(OUT, `{\n${lines.join(',\n')}\n}\n`);
console.log(`public/vorlagen/demo.json: ${entries.length} Einträge, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
