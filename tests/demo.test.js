import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describeAppointment, EVENT_TYPE, upcomingAppointments } from '../src/js/core/appointments.js';
import { extractBackupSessions } from '../src/js/core/backup.js';
import { buildSetup } from '../src/js/core/ballistics/shots.js';
import { SESSION_TYPE_IDS } from '../src/js/core/constants.js';
import { buildDemoData, demoBlockedReason, isDemoFile, resolveDemoDates } from '../src/js/core/demo.js';
import { disciplineTrend, groupByDiscipline } from '../src/js/core/disciplines.js';
import { getWeaponsDueForCleaning } from '../src/js/core/maintenance.js';
import { MASTER_LISTS } from '../src/js/core/masterLists.js';
import { DEFAULT_SCORING_PROFILES } from '../src/js/core/profiles.js';
import { resolveSessionRefs } from '../src/js/core/refs.js';
import { isLaserEntry } from '../src/js/core/sensor.js';
import { isShareFile } from '../src/js/core/share.js';
import { buildCardKey, resolveShortCodes } from '../src/js/core/shortCodes.js';
import { scoreShot } from '../src/js/core/shotPlot.js';
import { defaultTargets, getTargetGeometry } from '../src/js/core/targets.js';

const FILE = JSON.parse(fs.readFileSync(new URL('../public/vorlagen/demo.json', import.meta.url), 'utf8'));
const TODAY = '2026-12-25';
const { sessions, meta } = buildDemoData(FILE, TODAY);

describe('Demo-Datei (public/vorlagen/demo.json, node scripts/demo.mjs)', () => {
  it('wird erkannt und nicht mit Backup oder Stammdaten-Datei verwechselt', () => {
    expect(isDemoFile(FILE)).toBe(true);
    expect(isDemoFile({ kind: 'demo', entries: [] })).toBe(false);
    expect(isDemoFile(null)).toBe(false);
    expect(extractBackupSessions(FILE)).toBeNull();
    expect(isShareFile(FILE)).toBe(false);
  });

  it('enthält alle Einträge unverändert im aktuellen Speicherformat, mit Kennzeichen „demo_“', () => {
    const resolved = resolveDemoDates(FILE, TODAY);
    expect(sessions).toHaveLength(FILE.entries.length);
    expect(new Set(sessions.map(s => s.id)).size).toBe(sessions.length);
    sessions.forEach((s, i) => {
      expect(s.id).toMatch(/^demo_/);
      // fällt ein Feld weg oder ändert sich das Format, ist die Datei veraltet: node scripts/demo.mjs
      expect(s).toMatchObject(resolved.entries[i]);
    });
  });

  it('enthält jede Stammdaten-Art vollständig und schaltet die Zusatzfunktionen ein', () => {
    MASTER_LISTS.forEach(({ key }) => {
      expect(FILE[key].length, key).toBeGreaterThan(0);
      expect(meta[key], key).toHaveLength(FILE[key].length);
    });
    expect(meta.shooterProfile.name).toBe('Demo-Schütze');
    expect(meta).toMatchObject({ mantisEnabled: true, laserEnabled: true, ballisticsEnabled: true, appointmentsEnabled: true });
  });

  it('Kürzel sind vergeben und die Scheibenkarte heißt danach', () => {
    const refs = { weapons: meta.customWeapons, ranges: meta.customRanges, profiles: meta.scoringProfiles, targets: meta.targets, ammo: meta.customAmmo };
    const resolved = resolveShortCodes(meta.shortCodes, refs);
    expect(Object.values(resolved).flatMap(Object.values).every(c => c.stored)).toBe(true);
    meta.targetCards.forEach(card => expect(buildCardKey(card, resolved)).toEqual({ key: card.name, added: [] }));
  });

  it('zeigt von allem etwas: alle Arten, Wertungen, MantisX und Laser Academy', () => {
    expect(new Set(sessions.map(s => s.sessionType))).toEqual(new Set(SESSION_TYPE_IDS));
    expect(new Set(sessions.map(s => s.scoringMode))).toEqual(new Set(['rings', 'ipsc', 'plates', 'group']));
    expect(sessions.some(isLaserEntry)).toBe(true);
    expect(sessions.some(s => s.sensorRuns.some(r => r.mantisShots))).toBe(true);
  });

  it('Termine: verschiedene Arten ab dem Tag des Ladens, alle Titel verständlich, ohne Kalender-Link', () => {
    const refs = { weapons: meta.customWeapons, ranges: meta.customRanges, profiles: meta.scoringProfiles, targets: meta.targets, ammo: meta.customAmmo };
    const { events, ...cache } = buildDemoData(FILE, TODAY, '2026-12-25T10:00:00.000Z').meta.appointmentsCache;
    expect(cache).toEqual({ url: '', fetchedAt: '2026-12-25T10:00:00.000Z', blocked: false });
    expect(meta.calendarSource).toBeUndefined();
    expect(events).toEqual(resolveDemoDates(FILE.appointments, TODAY));
    expect(upcomingAppointments(events, TODAY)).toHaveLength(FILE.appointments.length);
    expect(events.map(e => e.date)).toEqual(events.map(e => e.date).sort()); // sortiert wie aus core/ics.js
    const list = events.map(e => describeAppointment(e, meta.shortCodes, refs));
    expect(list.flatMap(a => [a.problem, a.noteHint, ...(a.noteProblems || [])]).filter(Boolean)).toEqual([]);
    expect(new Set(list.map(a => a.type))).toEqual(new Set(['training', 'competition', 'course', 'ceremony', EVENT_TYPE]));
    expect(list.filter(a => a.type === 'training').every(a => a.card)).toBe(true);
    expect(list.slice(0, 3).map(a => [a.date, a.type])).toEqual([[TODAY, 'training'], ['2026-12-30', 'training'], ['2027-01-06', 'competition']]);
  });

  it('Anleitung „Termine eintragen“: jedes Beispiel passt zu den Demo-Daten und wird ohne Hinweis verstanden', () => {
    const refs = { weapons: meta.customWeapons, ranges: meta.customRanges, profiles: meta.scoringProfiles, targets: meta.targets, ammo: meta.customAmmo };
    const html = fs.readFileSync(new URL('../src/views/help.html', import.meta.url), 'utf8');
    const examples = (kind) => [...html.matchAll(new RegExp(`data-example="${kind}"[^>]*>(.*?)</code>`, 'g'))].map(m => m[1].split('<br>'));
    const read = (title, note = '') => describeAppointment({ id: 'x', date: TODAY, time: '', title, note, location: '' }, meta.shortCodes, refs);
    const titles = examples('title').flat().map(title => read(title));
    expect(titles.map(a => [a.type, a.problem])).toEqual([['competition', ''], ['training', ''], ['course', ''], ['training', '']]);
    const notes = examples('note').map(lines => read('Bewerb - DS - Demo-Vereinscup', lines.join('\n')));
    expect(notes.map(a => [a.noteProblems, a.noteHint])).toEqual(notes.map(() => [[], '']));
    expect(notes.map(a => a.entries.map(e => [e.label, e.weapon?.name, e.distance, e.profile?.name,
      Object.values(e.format || {}).slice(1).join('/')]))).toEqual([
      [['', 'Demo-Pistole', '25m', 'Ringwertung', '3/10']],
      [['', 'Demo-Büchse', '100m', 'Ringwertung', '3/10']],
      [['', 'Demo-Büchse', '100m', 'Ringwertung', '']],
      [['', 'Demo-Pistole', '', 'IPSC Minor', '8/4']],
      [['Bewerb 1', 'Demo-Pistole', '25m', 'Ringwertung', ''], ['Bewerb 2', 'Demo-Pistole', '25m', 'Schnellfeuer', '']],
      [['', 'Demo-Pistole', '25m', undefined, '3/10']],
      [['', undefined, '', undefined, '']]
    ]);
    expect(notes.slice(1, 3).map(a => a.entries[0].stance)).toEqual([{ position: 'prone', supportFront: 'bipod' }, { position: 'sitting', supportFront: 'tripodBag' }]);
    expect(notes[6].noteText).toBe('Nennschluss 1.12.');
  });

  it('Wartung: die Pistole ist zur Reinigung fällig, die Büchse nicht', () => {
    expect(meta.customWeapons.filter(w => w.maintenance).map(w => w.name)).toEqual(['Demo-Büchse', 'Demo-Pistole']);
    expect(getWeaponsDueForCleaning(meta.customWeapons, sessions, TODAY).map(w => w.name)).toEqual(['Demo-Pistole']);
  });

  it('Verweise passen: Einträge zu den Stammdaten, Ringwerte zur Lage, Kombination vollständig', () => {
    const master = { weapons: meta.customWeapons, ammo: meta.customAmmo, ranges: meta.customRanges };
    sessions.forEach(s => expect(resolveSessionRefs(s, master), s.id).toEqual({}));
    const plotted = sessions.filter(s => s.shotPlots.length && s.scoringMode === 'rings');
    expect(plotted.length).toBeGreaterThan(20);
    plotted.forEach(s => {
      const caliber = { '9 mm': 9, '.308 Win': 7.8, '.22 lr': 5.6 }[s.weaponCaliber];
      s.shotPlots.forEach(p => expect(s.rounds[p.r][p.s]).toBe(scoreShot(getTargetGeometry(s.target, s.innerScoring), p.x, p.y, caliber).token));
    });
    const [combo] = meta.customCombos;
    expect(buildSetup(combo, { weapons: meta.customWeapons, optics: meta.customOptics, ammo: meta.customAmmo }).ok).toBe(true);
    expect(combo.dope).toHaveLength(2);
  });

  it('die Analyse zeigt die gezielten Fälle: besser, gewandert, gleich, zu wenige Einträge', () => {
    const verdicts = Object.fromEntries(groupByDiscipline(sessions, meta.customWeapons)
      .map(d => [[d.weaponName, d.title, d.subtitle].join(' · '), disciplineTrend(d).verdict]));
    expect(verdicts).toEqual({
      'Demo-Pistole · 25 m · Präzision 1–10 + X': 'better',
      'Demo-Pistole · 25 m · Schnellfeuer 1–10 + X': 'stable',
      'Demo-Büchse · 100 m · Liegend · Zweibein · Präzision 1–10 + X': 'worse',
      'Demo-Büchse · 100 m · Liegend · Zweibein · MRAD-Raster 26 × 26 cm, Streuung': 'better',
      'Demo-KK-Pistole · 25 m · Präzision 1–10 + X': 'insufficient',
      'Demo-Pistole · 10 m · Fallscheiben': 'better',
      'Demo-Pistole · IPSC · Minor': 'better'
    });
  });
});

describe('Datumswerte der Demo-Daten', () => {
  it('zählt vom Tag des Ladens zurück oder voraus, auch über Monats- und Jahresgrenzen', () => {
    expect(resolveDemoDates({ a: '@-0', b: ['@-25T17:30:00.000Z'], c: '@-12 Tage', n: 3, z: null }, '2027-01-10'))
      .toEqual({ a: '2027-01-10', b: ['2026-12-16T17:30:00.000Z'], c: '@-12 Tage', n: 3, z: null });
    expect(resolveDemoDates('@-1', '2028-03-01')).toBe('2028-02-29');
    expect(resolveDemoDates('@+12', '2026-12-25')).toBe('2027-01-06');
  });

  it('kein Platzhalter bleibt übrig, kein Eintrag liegt in der Zukunft, der neueste Eintrag ist wenige Tage alt', () => {
    expect(JSON.stringify({ sessions, meta })).not.toMatch(/@[+-]/);
    const dates = sessions.map(s => s.date).sort();
    expect(dates.at(-1) < TODAY).toBe(true);
    expect(dates.at(-1) > '2026-12-18').toBe(true);
    expect(dates[0] > '2025-12-25').toBe(true); // alles in den 12 Monaten des Nachweises
  });
});

describe('demoBlockedReason: nur in einer leeren App', () => {
  it('leer bzw. nur mit der Vorlage: möglich', () => {
    expect(demoBlockedReason({})).toBe('');
    expect(demoBlockedReason({ sessions: [], trash: [], shooter: { name: '' }, scoringProfiles: DEFAULT_SCORING_PROFILES, targets: defaultTargets() })).toBe('');
  });

  it('jede Art eigener Daten sperrt', () => {
    const blocked = [
      { cloud: { projectId: 'x' } }, { sessions: [{ id: '1' }] }, { trash: [{ id: '1' }] }, { isDirty: true }, { shooter: { name: 'Ich' } },
      ...MASTER_LISTS.map(({ key }) => ({ [key]: [{ id: 'eigen' }] }))
    ];
    blocked.forEach(data => expect(demoBlockedReason(data), JSON.stringify(data)).not.toBe(''));
  });
});
