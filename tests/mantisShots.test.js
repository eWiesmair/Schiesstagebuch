import { describe, expect, it } from 'vitest';
import {
  MAX_MANTIS_SHOTS, mantisShotColumns, normalizeMantisProblemCode, normalizeMantisShots, readMantisShot
} from '../src/js/core/mantisShots.js';
import { createSensorRun, describeSensorRun } from '../src/js/core/sensor.js';
import { cloneSessionToEditor } from '../src/js/core/model.js';
import { toStoredSession } from '../src/js/core/session.js';
import { buildBackupObject, normalizeImportedSession } from '../src/js/core/backup.js';
import { collectSyncRecords } from '../src/js/core/journal.js';
import { planRemoteApply } from '../src/js/core/cloudSync.js';

// Zeile wie im MantisX-Schuss-Export (Werte erfunden): scharfer Schuss mit Rückstoß-Werten
const LIVE_ROW = {
  'Session ID': '10000900', 'Time Stamp': '2026-11-20 10:00:05+00:00', Score: '91.27', Split: '0.31', Angle: '12.345',
  Problem: 'great shot', 'Recovery Time': '0.284', 'Recoil Angle': '-4.06', 'Recoil Width': '1.234', 'Muzzle Rise': '7.891',
  'Holster-Total Time': ''
};
const NOW = '2026-12-10T12:00:00.000Z';

describe('MantisX-Einzelschüsse lesen', () => {
  it('scharfer Schuss: Score, Fehlerbild, Split, Winkel und Rückstoß-Werte (gerundet)', () => {
    expect(readMantisShot(LIVE_ROW)).toEqual({ s: 91.3, sp: 0.31, a: 12.3, rt: 0.28, ra: -4.1, rw: 1.23, mr: 7.89, p: 'GREAT SHOT' });
  });

  it('leere und unbrauchbare Werte entfallen; Split und Ziehzeit 0 entfallen', () => {
    expect(readMantisShot({ Score: '', Split: '0.00', Angle: 'x', Problem: '<b>', 'Holster-Total Time': '0' })).toEqual({});
    expect(readMantisShot({ Score: '120', Angle: '400' })).toEqual({});
    expect(readMantisShot(null)).toEqual({});
  });

  it('Fehlerbild-Code wie bei den Fehlerbildern je Durchgang', () => {
    expect(normalizeMantisProblemCode(' pushing   forward ')).toBe('PUSHING FORWARD');
    expect(normalizeMantisProblemCode('a<b')).toBe('');
  });
});

describe('Gespeicherte Einzelschüsse', () => {
  it('Normalisierung: ungültige Einträge entfallen, Felder werden geprüft, höchstens MAX_MANTIS_SHOTS', () => {
    expect(normalizeMantisShots([{ s: 80, p: 'HEELING', x: 1 }, null, 'x', [], { s: 'abc', sp: -1, dr: 2.345 }]))
      .toEqual([{ s: 80, p: 'HEELING' }, { dr: 2.35 }]);
    expect(normalizeMantisShots([])).toBeNull();
    expect(normalizeMantisShots('x')).toBeNull();
    expect(normalizeMantisShots(Array.from({ length: MAX_MANTIS_SHOTS + 5 }, () => ({ s: 1 })))).toHaveLength(MAX_MANTIS_SHOTS);
  });

  it('bleiben im Durchgang beim Bearbeiten erhalten; Text des Durchgangs unverändert', () => {
    const shots = [readMantisShot(LIVE_ROW)];
    const run = createSensorRun({ drill: 'Open Training', shots: 1, score: 91.3, mantisId: '10000900', mantisShots: shots });
    expect(run.mantisShots).toEqual(shots);
    expect(createSensorRun(run)).toEqual(run);
    expect(describeSensorRun(run)).toBe('Open Training: 1 Schuss · Score 91,3');
  });

  it('Spalten: nur mit Werten (Score und Fehlerbild immer)', () => {
    expect(mantisShotColumns([{ s: 80 }]).map(c => c.key)).toEqual(['s', 'p']);
    expect(mantisShotColumns([{ s: 80, dr: 2 }, { sp: 1 }]).map(c => c.key)).toEqual(['s', 'p', 'sp', 'dr']);
    expect(mantisShotColumns([readMantisShot(LIVE_ROW)]).map(c => c.label))
      .toEqual(['Score', 'Fehlerbild', 'Split', 'Winkel', 'Erholzeit', 'Rückstoß-Winkel', 'Rückstoß-Breite', 'Mündungshub']);
  });
});

describe('Einzelschüsse in Backup und Cloud-Abgleich', () => {
  const stored = () => {
    const state = cloneSessionToEditor({
      id: 's1', sessionType: 'training', date: '2026-11-20', sensor: 'mantisx', createdAt: NOW, updatedAt: NOW,
      sensorRuns: [{ drill: 'Open Training', shots: 2, score: 85, mantisId: '10000900', mantisShots: [readMantisShot(LIVE_ROW), { s: 78.7, p: 'HEELING' }] }]
    });
    return toStoredSession(state, { id: 's1', createdAt: NOW, updatedAt: NOW });
  };

  it('übersteht einen Backup-Export-Import-Durchlauf unverändert', () => {
    const s = stored();
    expect(s.sensorRuns[0].mantisShots).toHaveLength(2);
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [s] })));
    expect(normalizeImportedSession(backup.sessions[0])).toEqual(s);
  });

  it('Cloud-Abgleich: Eintrag samt Einzelschüssen wird übertragen und übernommen', () => {
    const s = stored();
    const [rec] = collectSyncRecords({ sessions: [s] });
    expect(rec.record.sensorRuns[0].mantisShots).toEqual(s.sensorRuns[0].mantisShots);
    const remote = JSON.parse(JSON.stringify(rec.record));
    const plan = planRemoteApply({ sessions: [], meta: {}, journal: null, trash: [] },
      [{ kind: 'session', id: 's1', updatedAt: NOW, deletedAt: null, record: remote }], NOW);
    expect(plan.sessionPuts).toHaveLength(1);
    expect(cloneSessionToEditor(plan.sessionPuts[0]).sensorRuns[0].mantisShots).toEqual(s.sensorRuns[0].mantisShots);
  });
});
