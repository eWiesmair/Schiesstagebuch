import { describe, expect, it } from 'vitest';
import { sanitizeClubList, sanitizeShooter } from '../src/js/core/people.js';
import {
  buildMonthStrip, buildRecordData, buildRecordHtml, buildRecordTitle, describeRecordFilter, filterRecordSessions,
  listRecordLocations, resolveRecordPeriod, sanitizeRecordOptions, selectedRecordTypes,
  countTermine, mergeRecordOptions, recordTerminKey, summarizeActivity, summarizeRecentRecord, weaponCategory
} from '../src/js/core/record.js';

const ses = (date, extra = {}) => ({
  id: `s_${date}_${extra.location || ''}`, date, createdAt: `${date}T10:00:00Z`,
  weaponName: 'Sportpistole', weaponCaliber: '.22lr', weaponIcon: 'pistol', distance: '25m',
  location: 'Stand A', roundsCount: 2, shotsPerRound: 5, rounds: [['10', '9', '9', '8', '7'], ['10', '10', '', '', '']],
  ...extra
});

describe('Zeitraum', () => {
  it('letzte 12 Monate bis heute', () => {
    expect(resolveRecordPeriod('12m', '2026-12-08')).toEqual({ from: '2025-12-09', to: '2026-12-08' });
    expect(resolveRecordPeriod('12m', '2028-02-29')).toEqual({ from: '2027-03-01', to: '2028-02-29' });
  });

  it('Kalenderjahre', () => {
    expect(resolveRecordPeriod('year', '2026-12-08')).toEqual({ from: '2026-01-01', to: '2026-12-08' });
    expect(resolveRecordPeriod('lastYear', '2026-12-08')).toEqual({ from: '2025-01-01', to: '2025-12-31' });
  });

  it('frei: tauscht vertauschte Daten, füllt Lücken', () => {
    expect(resolveRecordPeriod('custom', '2026-12-08', { from: '2026-05-01', to: '2026-02-01' })).toEqual({ from: '2026-02-01', to: '2026-05-01' });
    expect(resolveRecordPeriod('custom', '2026-12-08', { from: '2026-05-01' })).toEqual({ from: '2026-05-01', to: '2026-12-08' });
  });
});

describe('Kurzüberblick letzte 12 Monate', () => {
  it('zählt Termine und aktive Monate', () => {
    const sessions = [ses('2025-12-08'), ses('2025-12-09'), ses('2026-03-01'), ses('2026-03-20'), ses('2026-12-08'), ses('2026-12-09')];
    expect(summarizeRecentRecord(sessions, '2026-12-08')).toEqual({ from: '2025-12-09', to: '2026-12-08', count: 4, activeMonths: 3, months: 13 });
    expect(summarizeRecentRecord([], '2026-12-08')).toMatchObject({ count: 0, activeMonths: 0 });
  });

  it('Siegerehrungen zählen nicht als Termin, DryFire und Weiterbildung schon', () => {
    const sessions = [
      ses('2026-03-01', { sessionType: 'ceremony' }), ses('2026-04-01', { sessionType: 'dryfire' }),
      ses('2026-05-01', { sessionType: 'course' }), ses('2026-05-02')
    ];
    expect(summarizeRecentRecord(sessions, '2026-12-08')).toMatchObject({ count: 3, activeMonths: 2 });
  });
});

describe('Kennzahlen der Startseite (summarizeActivity)', () => {
  const sessions = [
    ses('2024-05-01'), ses('2025-12-08'), ses('2025-12-20'), ses('2026-03-01'), ses('2026-03-01', { distance: '50m' }),
    ses('2026-03-02', { sessionType: 'ceremony', shotCount: 30 }), ses('2026-12-01', { sessionType: 'course', shotCount: 120 })
  ];
  const activity = summarizeActivity(sessions, '2026-12-08');

  it('letzte 12 Monate und gesamt; Siegerehrung zählt weder als Termin noch bei den Schüssen', () => {
    expect(activity.entries).toMatchObject({ recent: 5, total: 7 });
    expect(activity.shots).toMatchObject({ recent: 3 * 7 + 120, total: 5 * 7 + 120 });
    expect(activity.termine).toMatchObject({ recent: 3, total: 5 }); // gleicher Tag, gleiche Waffe = ein Termin
  });

  it('zwölf Kalendermonate, ältester zuerst; der angebrochene Monat vor einem Jahr hat keinen Balken', () => {
    expect(activity.entries.months).toEqual([0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(activity.termine.months).toEqual([0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    expect(activity.shots.months[11]).toBe(120);
    expect(summarizeActivity([], '2026-12-31').shots).toEqual({ recent: 0, total: 0, months: Array(12).fill(0) });
  });
});

describe('Optionen', () => {
  it('ergänzt Standardwerte und verwirft Unbekanntes', () => {
    const o = sanitizeRecordOptions({ period: 'xyz', excludedTypes: ['ceremony', 'xyz', 'dryfire'], showResults: false, from: 'gestern', excludedClubIds: ['a', 3] });
    expect(o).toMatchObject({ period: '12m', excludedTypes: ['dryfire', 'ceremony'], showResults: false, showSignatureColumn: true, from: '', excludedClubIds: ['a'] });
    expect(selectedRecordTypes(o)).toEqual(['training', 'competition', 'course']);
    expect(sanitizeRecordOptions(null)).toMatchObject({ excludedClubIds: [], excludedTypes: [] });
  });

  it('übernimmt die frühere Art-Auswahl (nur Training / nur Bewerb)', () => {
    expect(selectedRecordTypes(sanitizeRecordOptions({ type: 'competition' }))).toEqual(['competition']);
    expect(selectedRecordTypes(sanitizeRecordOptions({ type: 'training' }))).toEqual(['training']);
    expect(selectedRecordTypes(sanitizeRecordOptions({ type: 'all' }))).toHaveLength(5);
  });
});

describe('Filter', () => {
  const sessions = [
    ses('2026-03-01'), ses('2026-01-15', { location: 'stand a' }), ses('2026-02-01', { location: 'Stand B', sessionType: 'competition' }),
    ses('2025-06-01'), ses('2026-04-01', { location: '' }), { id: 'kaputt', date: 'irgendwann' }
  ];

  it('Zeitraum inklusive Grenzen, chronologisch', () => {
    const list = filterRecordSessions(sessions, { from: '2026-01-15', to: '2026-03-01' });
    expect(list.map(s => s.date)).toEqual(['2026-01-15', '2026-02-01', '2026-03-01']);
  });

  it('Arten frei kombinierbar', () => {
    expect(filterRecordSessions(sessions, { types: ['competition'] }).map(s => s.date)).toEqual(['2026-02-01']);
    expect(filterRecordSessions(sessions, { types: ['training'] })).toHaveLength(4);
    expect(filterRecordSessions(sessions, { types: ['training', 'competition'] })).toHaveLength(5);
    expect(filterRecordSessions(sessions, { types: [] })).toEqual([]);
    const more = [...sessions, ses('2026-02-02', { sessionType: 'ceremony' }), ses('2026-02-03', { sessionType: 'dryfire' })];
    expect(filterRecordSessions(more, { types: ['ceremony', 'dryfire'] }).map(s => s.date)).toEqual(['2026-02-02', '2026-02-03']);
  });

  it('Stände ohne Groß-/Kleinschreibung, auch „ohne Angabe“', () => {
    expect(filterRecordSessions(sessions, { locations: ['Stand A'] })).toHaveLength(3);
    expect(filterRecordSessions(sessions, { locations: [''] }).map(s => s.date)).toEqual(['2026-04-01']);
    expect(filterRecordSessions(sessions, { locations: [] })).toEqual([]);
  });

  it('listet die Stände mit Anzahl, „ohne Angabe“ zuletzt', () => {
    expect(listRecordLocations(sessions)).toEqual([
      { name: 'Stand A', count: 3 }, { name: 'Stand B', count: 1 }, { name: '', count: 2 }
    ]);
  });

  it('beschreibt aktive Filter', () => {
    const all = listRecordLocations(sessions);
    const allTypes = ['training', 'competition', 'dryfire', 'course', 'ceremony'];
    expect(describeRecordFilter({ types: allTypes, locations: all.map(l => l.name) }, all)).toBe('');
    expect(describeRecordFilter({ types: null, locations: null }, all)).toBe('');
    expect(describeRecordFilter({ types: ['training'], locations: ['Stand A'] }, all)).toBe('nur Training · Stand A');
    expect(describeRecordFilter({ types: ['competition', 'ceremony'], locations: ['Stand A', 'Stand B', ''] }, [...all, { name: 'X' }]))
      .toBe('nur Bewerb, Siegerehrung · 3 Schießstände');
  });
});

describe('Inhalt', () => {
  it('Monatsband zählt je Kalendermonat', () => {
    const strip = buildMonthStrip('2025-12-09', '2026-02-10', [ses('2025-12-20'), ses('2026-02-01'), ses('2026-02-02')]);
    expect(strip.map(m => [m.key, m.label, m.count])).toEqual([['2025-12', 'Dez', 1], ['2026-01', 'Jän', 0], ['2026-02', 'Feb', 2]]);
  });

  it('Zeilen, Summen und Waffenübersicht', () => {
    const sessions = [
      ses('2026-01-10'),
      ses('2026-02-07', { sessionType: 'competition', competitionName: 'Pokal', placement: 3, participants: 20, weaponName: 'Büchse', weaponCaliber: '.308', weaponIcon: 'precision' })
    ];
    const data = buildRecordData(sessions, { from: '2026-01-01', to: '2026-02-28' }, {
      ranges: [{ name: 'Stand A', zip: '4020', city: 'Linz' }]
    });
    expect(data.totals).toEqual({
      count: 2, byType: { training: 1, competition: 1, dryfire: 0, course: 0, ceremony: 0 }, ceremonies: 0, shots: 14, activeMonths: 2, months: 2
    });
    expect(data.rows[0]).toMatchObject({ weekday: 'Samstag', location: 'Stand A', locationPlace: '4020 Linz', category: 'Kurzwaffe', shots: 7, result: '63 / 100', format: '2 × 5', distance: '25m' });
    expect(data.rows[1]).toMatchObject({ competition: true, competitionName: 'Pokal', placement: 'Platz 3 von 20', category: 'Langwaffe' });
    expect(data.weapons.map(w => [w.label, w.count, w.shots])).toEqual([['Büchse · .308', 1, 7], ['Sportpistole · .22lr', 1, 7]]);
  });

  it('Waffenübersicht alphanumerisch nach Waffenname, „Ohne Waffe“ zuletzt', () => {
    const w = (weaponName, n = 1) => Array.from({ length: n }, () => ses('2026-01-10', { weaponName, weaponCaliber: '' }));
    const data = buildRecordData([...w('Walther P10', 3), ...w(''), ...w('glock 17'), ...w('Walther P2', 2), ...w('CZ Shadow 2')],
      { from: '2026-01-01', to: '2026-01-31' });
    expect(data.weapons.map(x => x.label)).toEqual(['CZ Shadow 2', 'glock 17', 'Walther P2', 'Walther P10', 'Ohne Waffe']);
  });

  it('Siegerehrung erscheint, zählt aber nicht; DryFire ohne, Weiterbildung mit Schusszahl', () => {
    const sessions = [
      ses('2026-01-10'),
      ses('2026-01-20', { sessionType: 'dryfire', competitionName: 'Ziehen' }),
      ses('2026-02-07', { sessionType: 'course', competitionName: 'Kampfrichterkurs', weaponName: 'Glock 17', weaponCaliber: '9×19', shotCount: 120 }),
      ses('2026-03-01', { sessionType: 'ceremony', competitionName: 'Landescup', placement: 2, participants: 30, awardResult: 1124, shotCount: 240 }),
      ses('2026-03-02', { sessionType: 'ceremony', scoringMode: 'ipsc', awardResult: '5,5' })
    ];
    const data = buildRecordData(sessions, { from: '2026-01-01', to: '2026-03-31' });
    expect(data.totals).toMatchObject({
      count: 3, ceremonies: 2, shots: 127, activeMonths: 2, months: 3,
      byType: { training: 1, competition: 0, dryfire: 1, course: 1, ceremony: 2 }
    });
    expect(data.months.map(m => m.count)).toEqual([2, 1, 0]);
    expect(data.rows[1]).toMatchObject({ typeLabel: 'DryFire', counted: true, shooting: false, shots: 0, result: '', discipline: '', weapon: 'Sportpistole' });
    expect(data.rows[2]).toMatchObject({ typeLabel: 'Weiterbildung', competitionName: 'Kampfrichterkurs', weapon: 'Glock 17', category: 'Kurzwaffe', shots: 120, shotsKnown: true });
    expect(data.rows[1].shotsKnown).toBe(false);
    // Schusszahl der Siegerehrung weder in der Zeile noch in der Summe (sonst doppelt mit den Cup-Runden)
    expect(data.rows[3]).toMatchObject({ typeLabel: 'Siegerehrung', counted: false, result: '1124', placement: 'Platz 2 von 30', shots: 0, shotsKnown: false });
    expect(data.rows[4].result).toBe('HF 5,5000');
    // Distanz: Siegerehrung wie Bewerb (nicht bei IPSC), DryFire/Weiterbildung ohne
    expect(data.rows.map(r => r.distance)).toEqual(['25m', '', '', '25m', '']);
    // Waffenübersicht ohne Siegerehrung; DryFire mit 0 Schuss, Weiterbildung mit Schusszahl
    expect(data.weapons.map(w => [w.label, w.count, w.shots])).toEqual([['Glock 17 · 9×19', 1, 120], ['Sportpistole · .22lr', 2, 7]]);

    const html = buildRecordHtml(data, { showResults: true, showSignatureColumn: false }, {});
    // keine Summenzeile unter der Liste (steht in der Zusammenfassung)
    expect(html).not.toContain('Summe:');
    expect(html).not.toContain('zzgl.');
    expect(html).not.toContain('zählt nicht als Termin');
    expect(html).toContain('<b>Siegerehrung</b>');
    // Zusammenfassung: Termine und Schuss ohne Siegerehrungen/Monate aktiv, Arten als Liste
    expect(html).toContain('<b>3</b><span>Termine</span>');
    expect(html).toContain('<b>127</b><span>Schuss</span>');
    expect(html).toContain('<div class="tn-types"><div><b>1</b>Training</div><div><b>1</b>DryFire</div><div><b>1</b>Weiterbildung</div></div>');
    expect(html).not.toContain('Monate aktiv');
    expect(html).toMatch(/Kampfrichterkurs<\/div><\/td>[\s\S]*?<td class="tn-r tn-nowrap tn-score">120 Schuss<\/td>/);
    // Datum mit ausgeschriebenem Wochentag darunter; Schuss und Ergebnis in einer Spalte
    expect(html).toContain('<td class="tn-nowrap">10.01.2026<div class="tn-sub">Samstag</div></td>');
    expect(html).toContain('<th class="tn-r tn-score">Schuss /<br>Ergebnis</th>');
    expect(html).toContain('<td class="tn-r tn-nowrap tn-score">7 Schuss<div class="tn-sub">63 / 100</div></td>');
    // DryFire (ohne Schuss): leer; Siegerehrung: Ergebnis mit Platz darunter
    expect(html).toMatch(/Ziehen<\/div><\/td>[\s\S]*?<td class="tn-r tn-nowrap tn-score"><\/td>/);
    expect(html).toContain('<td class="tn-r tn-nowrap tn-score">1124<div class="tn-sub">Platz 2 von 30</div></td>');
    // Laufende Nummer nur für gezählte Termine
    expect([...html.matchAll(/<td class="tn-r">(\d+|–)<\/td>\s*<td class="tn-nowrap">/g)].map(m => m[1])).toEqual(['1', '2', '3', '–', '–']);
  });

  it('ohne Ablauf: weder Ablauf noch Ergebnis, Distanz und Schusszahl von Hand bleiben', () => {
    const sessions = [
      ses('2026-01-10', { withFormat: false, shotCount: 50 }),
      ses('2026-01-11', { withFormat: false, scoringMode: 'plates', distance: '15m' }),
      ses('2026-01-12', { sessionType: 'competition', competitionName: 'Pokal', placement: 2, participants: 9, withFormat: false })
    ];
    const data = buildRecordData(sessions, { from: '2026-01-01', to: '2026-01-31' });
    expect(data.rows[0]).toMatchObject({ format: '', result: '', distance: '25m', shots: 50, shotsKnown: true, discipline: 'Ringe 0–10', category: 'Kurzwaffe' });
    expect(data.rows[1]).toMatchObject({ format: '', result: '', distance: '15m', shots: 0, shotsKnown: false });
    expect(data.rows[2]).toMatchObject({ format: '', result: '', placement: 'Platz 2 von 9' });
    expect(data.totals.shots).toBe(50);
    const html = buildRecordHtml(data, { showResults: true, showSignatureColumn: false }, {});
    expect(html).toContain('Ringe 0–10<div class="tn-sub">25m</div>');
    expect(html).toContain('<td class="tn-r tn-nowrap tn-score">50 Schuss</td>');
    expect(html).not.toContain('2 × 5');
    expect(html).toContain('<td class="tn-r tn-nowrap tn-score">Platz 2 von 9</td>');
  });

  it('mehrere Einträge am selben Tag: Bewerb je Name, Training je Waffe', () => {
    const sessions = [
      ses('2026-05-02', { distance: '25m' }),
      ses('2026-05-02', { distance: '50m', scoringMode: 'ipsc' }), // gleiche Waffe, andere Distanz/Disziplin
      ses('2026-05-02', { weaponName: 'Büchse', weaponCaliber: '.308', weaponIcon: 'precision' }), // andere Waffe
      ses('2026-05-02', { sessionType: 'competition', competitionName: 'Pokal' }),
      ses('2026-05-02', { sessionType: 'competition', competitionName: ' pokal ', weaponName: 'Büchse', weaponCaliber: '' }), // gleicher Bewerb
      ses('2026-05-02', { sessionType: 'competition', competitionName: 'Cup' }), // anderer Bewerb
      ses('2026-05-02', { sessionType: 'dryfire' }), // andere Art
      ses('2026-05-02', { sessionType: 'ceremony' }),
      ses('2026-05-03', { distance: '50m' }) // anderer Tag
    ];
    expect(recordTerminKey(sessions[0])).toBe(recordTerminKey(sessions[1]));
    expect(recordTerminKey(sessions[3])).toBe(recordTerminKey(sessions[4]));
    expect(recordTerminKey(sessions[7])).toBeNull();
    // ohne Waffenname: Waffenart entscheidet
    expect(countTermine([ses('2026-05-02', { weaponName: '' }), ses('2026-05-02', { weaponName: '', weaponIcon: 'ar' })])).toBe(2);
    expect(countTermine(sessions)).toBe(6);
    expect(summarizeRecentRecord(sessions, '2026-12-08')).toMatchObject({ count: 6, activeMonths: 1 });

    const data = buildRecordData(sessions, { from: '2026-05-01', to: '2026-05-31' });
    expect(data.totals).toMatchObject({ count: 6, ceremonies: 1, byType: { training: 3, competition: 2, dryfire: 1, course: 0, ceremony: 1 } });
    expect(data.months.map(m => m.count)).toEqual([6]);
    expect(data.rows.map(r => r.nr)).toEqual([1, 1, 2, 3, 3, 4, 5, 0, 6]);
    expect(data.weapons.map(w => [w.label, w.count])).toEqual([['Büchse', 1], ['Büchse · .308', 1], ['Sportpistole · .22lr', 5]]);

    const html = buildRecordHtml(data, { showResults: true, showSignatureColumn: false }, {});
    expect(html).toContain('<b>6</b><span>Termine</span>');
    expect(html).toContain('<div class="tn-types"><div><b>3</b>Training</div><div><b>2</b>Bewerb</div><div><b>1</b>DryFire</div></div>');
    expect([...html.matchAll(/<td class="tn-r( tn-repeat)?">(\d+|–)<\/td>\s*<td class="tn-nowrap">/g)].map(m => `${m[2]}${m[1] ? '*' : ''}`))
      .toEqual(['1', '1*', '2', '3', '3*', '4', '5', '–', '6']);
  });

  it('ohne Treffer: weder 0 Schuss noch „0 / 500“', () => {
    const sessions = [
      ses('2026-04-01', { rounds: [] }),
      ses('2026-04-02', { sessionType: 'course', competitionName: 'Kurs', shotCount: '' }),
      ses('2026-04-03', { sessionType: 'competition', competitionName: 'IPSC-Cup', scoringMode: 'ipsc', rounds: [], manualHitFactor: '5,1234' })
    ];
    const data = buildRecordData(sessions, { from: '2026-04-01', to: '2026-04-30' });
    expect(data.rows[0]).toMatchObject({ shots: 0, result: '' });
    expect(data.rows[2].result).toBe('HF 5,1234'); // Hit Factor von Hand bleibt
    const html = buildRecordHtml(data, { showResults: true, showSignatureColumn: false }, {});
    const list = html.slice(html.indexOf('<table class="tn-list">'));
    expect(list).not.toMatch(/>0 Schuss|0 \/ \d/);
    expect([...html.matchAll(/<td class="tn-r tn-nowrap tn-score">(.*?)<\/td>/g)].map(m => m[1])).toEqual(['', '', 'HF 5,1234']);
  });

  it('Liste: Waffenname und Wörter mit Bindestrich ohne Umbruch', () => {
    const sessions = [ses('2026-04-03', { sessionType: 'competition', competitionName: 'Cup', scoringMode: 'ipsc', rounds: [], manualHitFactor: '5,1234', weaponName: 'CZ SHADOW 2' })];
    const data = buildRecordData(sessions, { from: '2026-04-01', to: '2026-04-30' });
    data.rows[0].discipline = 'IPSC-Production (Minor)';
    const html = buildRecordHtml(data, { showResults: true, showSignatureColumn: false }, {});
    expect(html).toContain('<td><span class="tn-nowrap">CZ SHADOW 2</span><div class="tn-sub">');
    expect(html).toContain('<td><span class="tn-nowrap">IPSC-Production</span> (Minor)<div class="tn-sub">');
  });

  it('Waffenart', () => {
    expect(weaponCategory('pistol')).toBe('Kurzwaffe');
    expect(weaponCategory('ar')).toBe('Langwaffe');
  });
});

describe('Dokument', () => {
  const data = buildRecordData([ses('2026-01-10', { location: 'Stand <A>' })], { from: '2026-01-01', to: '2026-01-31' });
  const shooter = sanitizeShooter({ name: 'Max "M" Muster', birthDate: '1980-05-23' });
  const clubs = sanitizeClubList([{ name: 'SV Eins', memberNo: '1' }, { name: 'SV Zwei' }]);
  const all = { showResults: true, showSignatureColumn: true, showShooterDeclaration: true, showClubConfirmation: true };

  it('enthält alle Teile und maskiert Eingaben', () => {
    const html = buildRecordHtml(data, all, { shooter, clubs, createdIso: '2026-12-08' });
    expect(html).toContain('Trainingsnachweis Sportschießen');
    expect(html).toContain('01.01.2026 – 31.01.2026');
    expect(html).toContain('Max &quot;M&quot; Muster');
    expect(html).toContain('Stand &lt;A&gt;');
    expect(html).not.toContain('Stand <A>');
    expect(html).toContain('Bestätigung Standaufsicht');
    expect(html).toContain('Erklärung des Schützen');
    expect(html).toContain('Bestätigung SV Eins');
    expect(html).toContain('Bestätigung SV Zwei');
    expect(html).toContain('63 / 100');
    // Seitenfuß (CSS-Zeichenkette) ohne Anführungszeichen aus Eingaben
    expect(html).toMatch(/@bottom-left \{ content: "Trainingsnachweis · Max {2}M {2}Muster · 01\.01\.2026 – 31\.01\.2026"/);
  });

  it('ohne Ergebnisse und Unterschriften', () => {
    const html = buildRecordHtml(data, { showResults: false, showSignatureColumn: false, showShooterDeclaration: false, showClubConfirmation: false }, { shooter, clubs });
    expect(html).not.toContain('63 / 100');
    expect(html).toContain('<th class="tn-r tn-score">Schuss</th>');
    expect(html).toContain('<td class="tn-r tn-nowrap tn-score">7 Schuss</td>');
    expect(html).not.toContain('Bestätigung Standaufsicht');
    expect(html).not.toContain('Erklärung des Schützen');
    expect(html).not.toContain('tn-confirms');
  });

  it('Vereinsbestätigung ohne Vereine: allgemeines Feld; ohne Schütze: Leerzeilen', () => {
    const html = buildRecordHtml(data, all, { shooter: null, clubs: [] });
    expect(html).toContain('Bestätigung Verein / Schießstand');
    expect(html).toContain('tn-blank');
  });

  it('Titel = Dateiname der PDF', () => {
    expect(buildRecordTitle(shooter, '2026-01-01', '2026-01-31')).toBe('Trainingsnachweis_Max-M-Muster_2026-01-01_2026-01-31');
    expect(buildRecordTitle(null, '2026-01-01', '2026-01-31')).toBe('Trainingsnachweis_2026-01-01_2026-01-31');
  });
});

describe('mergeRecordOptions (offener Dialog + eingehender Abgleich)', () => {
  const base = sanitizeRecordOptions({ period: '12m', showResults: true, excludedClubIds: [] });

  it('im Dialog unveränderte Optionen übernehmen den eingehenden Stand', () => {
    const incoming = { ...base, showResults: false, excludedClubIds: ['c1'] };
    expect(mergeRecordOptions(base, base, incoming)).toEqual(sanitizeRecordOptions(incoming));
  });

  it('im Dialog geänderte Optionen bleiben, andere kommen aus dem Abgleich', () => {
    const local = { ...base, showSignatureColumn: false };
    const incoming = { ...base, showResults: false, showSignatureColumn: true };
    expect(mergeRecordOptions(base, local, incoming)).toMatchObject({ showResults: false, showSignatureColumn: false });
  });

  it('Zeitraum als Ganzes: eigener Zeitraum bleibt komplett, sonst kommt der eingehende komplett', () => {
    const local = { ...base, period: 'custom', from: '2026-01-01', to: '2026-06-30' };
    const incoming = { ...base, period: 'custom', from: '2025-01-01', to: '2025-12-31' };
    expect(mergeRecordOptions(base, local, incoming)).toMatchObject({ period: 'custom', from: '2026-01-01', to: '2026-06-30' });
    expect(mergeRecordOptions(base, base, incoming)).toMatchObject({ period: 'custom', from: '2025-01-01', to: '2025-12-31' });
  });

  it('ohne eingehende Änderung bleibt der Arbeitsstand', () => {
    const local = { ...base, excludedTypes: ['dryfire'] };
    expect(mergeRecordOptions(base, local, base)).toEqual(sanitizeRecordOptions(local));
  });
});
