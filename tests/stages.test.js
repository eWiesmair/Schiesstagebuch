import { describe, expect, it } from 'vitest';
import { buildBackupObject, extractBackupSessions, normalizeImportedSession } from '../src/js/core/backup.js';
import { describeSessionChanges } from '../src/js/core/backupPlan.js';
import { MAX_STAGES } from '../src/js/core/constants.js';
import { cloneSessionToEditor, createNewEditorState, getShotsFired, pickTemplateFields, renormalizeState } from '../src/js/core/model.js';
import { describeFormat } from '../src/js/core/scoring.js';
import { getSessionSummary, toStoredSession } from '../src/js/core/session.js';
import {
  changeStageTargets, copyStages, countFilledStages, countStages, getPlannedShots, getStages, handLabel, HANDS, normalizeStage, stageLabel, stageView, usesStages
} from '../src/js/core/stages.js';
import { computeStageStatistics, computeStatistics } from '../src/js/core/stats.js';

const match = (stages, over = {}) => createNewEditorState({ scoringMode: 'ipsc', sessionType: 'competition', competitionName: 'Match', stages, ...over });
const HITS = { paperTargets: 2, steelTargets: 1, rounds: [['A', 'A'], ['A', 'C'], ['S']] }; // 5 Schuss, 23 Punkte (Minor)

describe('Stages: welche Einträge, Bezeichnungen', () => {
  it('nur Training und Bewerb mit IPSC haben welche; alle anderen haben das Feld nicht', () => {
    expect(['training', 'competition', 'dryfire', 'course', 'ceremony'].filter(sessionType => usesStages({ sessionType, scoringMode: 'ipsc' })))
      .toEqual(['training', 'competition']);
    expect(createNewEditorState({ scoringMode: 'ipsc' }).stages).toHaveLength(1); // mindestens eine
    [{}, { scoringMode: 'plates' }, { scoringMode: 'ipsc', sessionType: 'ceremony' }].forEach(over => {
      expect(createNewEditorState({ ...over, stages: [HITS] })).not.toHaveProperty('stages');
    });
  });

  it('heißen im Bewerb Stage, im Training Durchgang', () => {
    const list = [normalizeStage({ name: 'Bahn' }), normalizeStage()];
    expect(countStages(match(list))).toBe('2 Stages');
    expect(countStages(match(list, { sessionType: 'training' }))).toBe('2 Durchgänge');
    expect(countStages(match(list.slice(1), { sessionType: 'training' }))).toBe('1 Durchgang');
    expect(list.map((s, i) => stageLabel(match(list), s, i))).toEqual(['Bahn', 'Stage 2']);
    expect(describeFormat(match(list))).toBe('2 Stages');
    expect(describeFormat(match([HITS]))).toBe('2 Papier + 1 Stahl');
  });
});

describe('Stage prüfen', () => {
  it('leert ungültige Angaben und begrenzt Name, Ziele und Anzahl', () => {
    expect(normalizeStage()).toEqual({
      name: '', shots: '', time: '', paperTargets: 0, hitsPerPaper: 2, steelTargets: 0, rounds: [], noShoots: 0, procedurals: 0, hitFactor: ''
    });
    expect(normalizeStage({ name: 'x'.repeat(99), shots: '22', time: '18,537', paperTargets: 99, steelTargets: 99, hitFactor: '5,12345', rounds: 'x' }))
      .toMatchObject({ name: 'x'.repeat(40), shots: 22, time: 18.54, paperTargets: 30, steelTargets: 20, hitFactor: 5.1235 });
    expect(normalizeStage(null)).toEqual(normalizeStage());
    expect(match(Array.from({ length: 50 }, () => ({}))).stages).toHaveLength(MAX_STAGES);
  });

  it('Schüsse laut Zielen, N/A zählt nicht mit; eine eingetragene Zahl gilt überall', () => {
    expect(getPlannedShots(normalizeStage({ paperTargets: 8, steelTargets: 4 }))).toBe(20);
    expect(getPlannedShots(normalizeStage({ ...HITS, rounds: [['A', 'N/A'], ['A', 'C'], ['S']] }))).toBe(4);
    const st = match([{ ...HITS, shots: 9 }, { paperTargets: 3 }, { shots: 12 }]);
    const stats = computeStatistics(st);
    expect(stats.stages.map(s => s.totalShots)).toEqual([9, 6, 12]);
    expect(stats).toMatchObject({ totalShots: 27, scoredShots: 5 });
    expect(getShotsFired(st, stats.totalShots)).toBe(27);
    expect(getSessionSummary(toStoredSession(st, { id: 'a' })).totalShots).toBe(27);
  });
});

describe('Schießhand', () => {
  it('ist freiwillig: ohne oder mit unbekannter Angabe fehlt das Feld ganz (ältere Einträge bleiben im Abgleich unverändert)', () => {
    ['', undefined, null, 'links'].forEach(hand => expect(normalizeStage({ hand })).not.toHaveProperty('hand'));
    HANDS.forEach(({ id, label, short }) => {
      const stage = normalizeStage({ hand: id });
      expect(stage.hand).toBe(id);
      expect([handLabel(stage), handLabel(stage, { short: true })]).toEqual([label, short]);
    });
    expect(handLabel({})).toBe('');
  });

  it('übersteht Speichern, Backup und andere Ziele', () => {
    const stored = toStoredSession(match([{ shots: 6, hand: 'weak' }, { shots: 9 }]), { id: 'a' });
    const file = JSON.parse(JSON.stringify(buildBackupObject({ sessions: [stored], meta: {} })));
    [stored, cloneSessionToEditor(stored), normalizeImportedSession(extractBackupSessions(file)[0])].forEach(s => {
      expect(s.stages.map(stage => stage.hand)).toEqual(['weak', undefined]);
    });
    const other = { ...stored, stages: stored.stages.map(stage => ({ ...stage, hand: 'strong' })) };
    expect(JSON.stringify(describeSessionChanges(stored, other))).toContain('Stages'); // Abgleich-Dialog
    expect(changeStageTargets(normalizeStage({ hand: 'weak' }), { paperTargets: '3' }).stage.hand).toBe('weak');
  });

  it('allein ist kein Ergebnis; „Als Vorlage“ übernimmt sie, „Neuer Eintrag“ nicht', () => {
    const entry = match([{ name: 'Bahn', paperTargets: 2, hand: 'weak' }]);
    expect(countFilledStages(entry)).toBe(0);
    expect(pickTemplateFields(entry).stages).toMatchObject([{ name: 'Bahn', paperTargets: 2, hand: 'weak' }]);
    const [next] = pickTemplateFields(entry, { allStages: false }).stages;
    expect(next).toMatchObject({ name: '', paperTargets: 2 });
    expect(next).not.toHaveProperty('hand');
  });
});

describe('Kennzahlen über mehrere Stages', () => {
  it('summiert Schüsse, Zeit, Punkte und Strafen; Hit Factor nur aus Stages mit Treffern und Zeit', () => {
    const stats = computeStatistics(match([{ ...HITS, time: 5 }, { ...HITS, time: 10, noShoots: 1 }, { shots: 12, time: 9.87 }, HITS]));
    expect(stats).toMatchObject({ totalShots: 27, time: 24.87, totalScore: 23 + 13 + 23, penalties: 10, maxTotal: 75, hitFactorManual: false });
    expect(stats.hitFactor).toBeCloseTo((23 + 13) / 15);
    expect(stats.stages.map(s => s.scored)).toEqual([true, true, false, true]);
  });

  it('Strafen einer Stage senken die Punkte der anderen nicht', () => {
    const stats = computeStatistics(match([{ ...HITS, time: 5, noShoots: 9 }, { ...HITS, time: 5 }]));
    expect(stats.stages.map(s => s.totalScore)).toEqual([0, 23]);
    expect(stats.totalScore).toBe(23);
  });

  it('Hit Factor von Hand: je Stage vor dem berechneten, für den ganzen Bewerb vor allen', () => {
    const stages = [{ ...HITS, time: 5, hitFactor: '4,2' }, { time: 10, hitFactor: '6' }];
    const st = match(stages);
    expect(computeStageStatistics(st, st.stages[0])).toMatchObject({ hitFactor: 4.2, hitFactorManual: true, totalScore: 23 });
    expect(computeStatistics(st).hitFactor).toBeCloseTo((4.2 * 5 + 6 * 10) / 15);
    expect(computeStatistics(match(stages, { manualHitFactor: '7' }))).toMatchObject({ hitFactor: 7, hitFactorManual: true });
    expect(computeStatistics(match([{ hitFactor: '3,5' }]))).toMatchObject({ hitFactor: 3.5, hitFactorManual: true });
  });

  it('ohne Angaben: keine Schüsse, keine Zeit, kein Hit Factor', () => {
    expect(computeStatistics(match())).toMatchObject({ totalShots: 0, time: null, hitFactor: null, totalScore: 0, maxTotal: 0 });
  });
});

describe('Einträge im Format bis 13', () => {
  const old = {
    id: 'alt', schemaVersion: 13, sessionType: 'training', scoringMode: 'ipsc', ipscFactor: 'minor', withFormat: true, date: '2026-05-01',
    paperTargets: 2, hitsPerPaper: 2, steelTargets: 1, roundsCount: 3, shotsPerRound: 2, rounds: [['A', 'A'], ['A', 'C'], ['S']],
    ipscTime: 10, ipscNoShoots: 1, ipscProcedurals: 0
  };

  it('behalten ihre Werte als eine Stage – auch beim Lesen ohne Speichern und aus einem Backup', () => {
    const expected = { totalShots: 5, totalScore: 13, penalties: 10, time: 10, hitFactor: 1.3 };
    [old, cloneSessionToEditor(old), normalizeImportedSession(old, '2026-12-28T10:00:00.000Z')].forEach(s => {
      expect(computeStatistics(s)).toMatchObject(expected);
      expect(getStages(s)).toMatchObject([{ name: '', shots: '', time: 10, paperTargets: 2, steelTargets: 1, noShoots: 1 }]);
    });
  });

  it('die Schusszahl bleibt auch bei unvollständig eingetragenen Treffern gleich', () => {
    const partial = { ...old, rounds: [['A', ''], ['', ''], ['S']] };
    expect(computeStatistics(partial).totalShots).toBe(2);
    expect(cloneSessionToEditor(partial).stages[0].shots).toBe(2);
    expect(computeStatistics({ ...old, rounds: [] }).totalShots).toBe(0);
  });

  it('ohne Ablauf: Zeile „Gesamt“ mit der Schusszahl, Ergebnis bleibt der Hit Factor', () => {
    const st = cloneSessionToEditor({ ...old, sessionType: 'competition', competitionName: 'Cup', withFormat: false, shotCount: 120, awardResult: '5,5', rounds: [] });
    expect(st).toMatchObject({ manualHitFactor: 5.5, stages: [{ name: 'Gesamt', shots: 120, time: '' }] });
    expect(computeStatistics(st)).toMatchObject({ totalShots: 120, hitFactor: 5.5 });
  });

  it('erneutes Prüfen ändert nichts mehr', () => {
    const once = cloneSessionToEditor(old);
    expect(cloneSessionToEditor(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
});

describe('Stages bearbeiten und übernehmen', () => {
  const filled = { ...HITS, name: 'Bahn', time: 5, shots: 7, noShoots: 1, hitFactor: 3 };

  it('Vorlage: alle Stages mit Namen und Zielen, ohne Ergebnis; neuer Eintrag nur die Ziele einer einzelnen', () => {
    const setup = { shots: '', time: '', noShoots: 0, hitFactor: '', paperTargets: 2, steelTargets: 1, rounds: [['', ''], ['', ''], ['']] };
    expect(pickTemplateFields(match([filled, filled])).stages).toMatchObject([{ name: 'Bahn', ...setup }, { name: 'Bahn', ...setup }]);
    expect(pickTemplateFields(match([filled]), { allStages: false }).stages).toMatchObject([{ name: '', ...setup }]);
    expect(copyStages(match([filled, filled]))).toEqual([normalizeStage()]);
  });

  it('andere Ziele: Stahl-Treffer bleiben an ihrem Platz, Wegfallendes wird gezählt', () => {
    const stage = normalizeStage(filled);
    const more = changeStageTargets(stage, { paperTargets: '3' });
    expect(more).toMatchObject({ lost: 0, stage: { paperTargets: 3, time: 5, rounds: [['A', 'A'], ['A', 'C'], ['', ''], ['S']] } });
    expect(changeStageTargets(stage, { paperTargets: '1' })).toMatchObject({ lost: 2, stage: { rounds: [['A', 'A'], ['S']] } });
    expect(changeStageTargets(stage, { paperTargets: '' }).stage).toEqual(stage); // leeres Feld ändert nichts
  });

  it('zählt Stages mit Ergebnis; Name und Ziele allein sind keins', () => {
    expect(countFilledStages(match([filled, { name: 'x', paperTargets: 4 }, { time: 3 }]))).toBe(2);
    expect(countFilledStages(createNewEditorState())).toBe(0);
  });

  it('stageView teilt sich das Trefferraster mit der Stage', () => {
    const st = match([filled, {}]);
    stageView(st, st.stages[0]).rounds[0][0] = 'M';
    expect(st.stages[0].rounds[0]).toEqual(['M', 'A']);
  });

  it('Wechsel der Art auf Siegerehrung entfernt die Stages, zurück beginnt mit einer leeren', () => {
    const st = match([filled, filled], { matchPercent: 71.4 });
    renormalizeState(st, { sessionType: 'ceremony' });
    expect(st).not.toHaveProperty('stages');
    expect(st).not.toHaveProperty('matchPercent');
    expect(renormalizeState(st, { sessionType: 'competition' }).stages).toEqual([normalizeStage()]);
  });
});
