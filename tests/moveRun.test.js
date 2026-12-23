import { describe, expect, it } from 'vitest';
import { canMoveRunsFrom, listMoveTargets, planMoveSensorRun } from '../src/js/core/moveRun.js';
import { cloneSessionToEditor } from '../src/js/core/model.js';
import { toStoredSession } from '../src/js/core/session.js';
import { summarizeSensor } from '../src/js/core/sensor.js';
import { collectKnownMantisIds } from '../src/js/core/sensorImportPlan.js';

const T0 = '2026-12-01T10:00:00.000Z';
const NOW = '2026-12-11T08:00:00.000Z';

function stored(id, fields) {
  const meta = { id, createdAt: T0, updatedAt: T0 };
  return toStoredSession(cloneSessionToEditor({ ...fields, ...meta }), meta);
}

const run = (drill, shots, score, mantisId) => ({ drill, shots, score, time: '', timeKind: 'duration', ...(mantisId ? { mantisId } : {}) });

const dry = stored('dry', {
  sessionType: 'dryfire', date: '2026-11-11', sensor: 'mantisx',
  sensorRuns: [run('Open Training', 3, 85.3, '10000300'), run('Nur Schießhand', 3, 80.2, '10000200')]
});
const live = stored('live', { sessionType: 'training', date: '2026-11-11', withFormat: false, shotCount: '' });
const liveImported = stored('liveImp', {
  sessionType: 'training', date: '2026-11-12', withFormat: false, sensor: 'mantisx',
  sensorRuns: [run('Speed', 5, 70, '1')], shotCount: 5
});
const course = stored('course', { sessionType: 'course', date: '2026-11-11' });
const comp = stored('comp', { sessionType: 'competition', date: '2026-11-11' });

describe('Durchgang verschieben', () => {
  it('canMoveRunsFrom: nur mit Sensor und eingetragenen Durchgängen', () => {
    expect(canMoveRunsFrom(dry)).toBe(true);
    expect(canMoveRunsFrom(live)).toBe(false);
    expect(canMoveRunsFrom(course)).toBe(false);
    expect(canMoveRunsFrom(null)).toBe(false);
  });

  it('listMoveTargets: nur Training/DryFire, nicht die Quelle, nach Datumsabstand', () => {
    const far = stored('far', { sessionType: 'dryfire', date: '2026-09-01', sensor: 'mantisx', sensorRuns: [run('A', 1, 50)] });
    const list = listMoveTargets([dry, live, liveImported, course, comp, far], dry, 0);
    expect(list.map(t => t.session.id)).toEqual(['live', 'liveImp', 'far']);
    expect(list[1]).toMatchObject({ runs: 1, full: false });
  });

  it('listMoveTargets: Ziel mit 30 Durchgängen bzw. gleicher MantisX-ID ist „voll“', () => {
    const full = stored('full', {
      sessionType: 'dryfire', date: '2026-11-11', sensor: 'mantisx',
      sensorRuns: Array.from({ length: 30 }, (_, i) => run(`D${i}`, 1, 50))
    });
    const dup = stored('dup', { sessionType: 'dryfire', date: '2026-11-10', sensor: 'mantisx', sensorRuns: [run('X', 3, 85.3, '10000300')] });
    const list = listMoveTargets([full, dup], dry, 0);
    expect(list.map(t => [t.session.id, t.full])).toEqual([['full', true], ['dup', true]]);
    expect(listMoveTargets([dup], dry, 1)[0].full).toBe(false);
  });

  it('MantisX und Laser Academy werden nicht vermischt: Ziele nur mit Durchgängen desselben Programms oder leer', () => {
    const laserRun = (drill, id) => ({ ...run(drill, 5, '', `la:${id}`), laserShots: [{ t: '4-7', s: 9, x: 0.5, y: 0.5 }] });
    const laser = stored('laser', { sessionType: 'dryfire', date: '2026-11-11', sensor: 'mantisx', sensorRuns: [laserRun('Bullseye', 1)] });
    const laser2 = stored('laser2', { sessionType: 'dryfire', date: '2026-11-12', sensor: 'mantisx', sensorRuns: [laserRun('Open', 2)] });
    const mixed = stored('mixed', { sessionType: 'dryfire', date: '2026-11-13', sensor: 'mantisx', sensorRuns: [laserRun('Alt', 3), run('Speed', 5, 70)] });
    const all = [dry, live, liveImported, laser, laser2, mixed];
    const ids = (source, i) => listMoveTargets(all, source, i).map(t => t.session.id);
    expect(ids(laser, 0)).toEqual(['live', 'laser2']);
    expect(ids(dry, 0)).toEqual(['live', 'liveImp']);
    expect(planMoveSensorRun(laser, dry, 0, NOW)).toEqual({ ok: false, reason: 'sensor' });
    expect(planMoveSensorRun(dry, laser, 0, NOW)).toEqual({ ok: false, reason: 'sensor' });
    // schon vermischter Eintrag: kein Ziel, lässt sich aber je Durchgang trennen
    expect(ids(mixed, 0)).toEqual(['laser2', 'live', 'laser']);
    expect(ids(mixed, 1)).toEqual(['liveImp', 'dry', 'live']);
    expect(planMoveSensorRun(mixed, laser, 0, NOW)).toMatchObject({ ok: true, source: { sensorRuns: [{ drill: 'Speed' }] } });
  });

  it('planMoveSensorRun: Durchgang wandert ins Training, Sensor gesetzt, Kennzahlen neu', () => {
    const plan = planMoveSensorRun(dry, live, 1, NOW);
    expect(plan.ok).toBe(true);
    expect(plan.source.sensorRuns.map(r => r.mantisId)).toEqual(['10000300']);
    expect(plan.target.sensor).toBe('mantisx');
    expect(plan.target.sensorRuns).toEqual([expect.objectContaining({ drill: 'Nur Schießhand', mantisId: '10000200' })]);
    expect(plan.source.updatedAt).toBe(NOW);
    expect(plan.target.updatedAt).toBe(NOW);
    expect(plan.source.createdAt).toBe(T0);
    // nicht als „entfernt“ gemerkt – liegt jetzt im Ziel
    expect(plan.source.mantisSkipped).toBeUndefined();
    expect(summarizeSensor(plan.source).avgScore).toBe(85.3);
    expect(summarizeSensor(plan.target).avgScore).toBe(80.2);
    // Training ohne Ablauf mit leerer Schusszahl: Summe der Durchgänge übernommen
    expect(plan.target.shotCount).toBe(3);
    const known = collectKnownMantisIds([plan.source, plan.target]);
    expect(known.get('10000200').id).toBe('live');
  });

  it('planMoveSensorRun: Schusszahl von Hand nur nachgeführt, wenn sie der Summe entsprach', () => {
    const plan = planMoveSensorRun(liveImported, dry, 0, NOW);
    expect(plan.ok).toBe(true);
    expect(plan.source.sensorRuns).toEqual([]);
    expect(plan.source.shotCount).toBe(0);
    const manual = stored('manual', { ...liveImported, id: undefined, shotCount: 50 });
    const plan2 = planMoveSensorRun(manual, dry, 0, NOW);
    expect(plan2.source.shotCount).toBe(50);
  });

  it('planMoveSensorRun: im Ziel früher entfernte ID wird nicht mehr als entfernt geführt', () => {
    const target = stored('t', { sessionType: 'dryfire', date: '2026-11-11', sensor: 'mantisx', sensorRuns: [run('B', 1, 60)], mantisSkipped: ['10000300', '99'] });
    const plan = planMoveSensorRun(dry, target, 0, NOW);
    expect(plan.target.mantisSkipped).toEqual(['99']);
  });

  it('planMoveSensorRun: Fehlerfälle', () => {
    expect(planMoveSensorRun(dry, dry, 0, NOW)).toEqual({ ok: false, reason: 'same' });
    expect(planMoveSensorRun(dry, course, 0, NOW)).toEqual({ ok: false, reason: 'type' });
    expect(planMoveSensorRun(dry, comp, 0, NOW)).toEqual({ ok: false, reason: 'type' });
    expect(planMoveSensorRun(dry, live, 5, NOW)).toEqual({ ok: false, reason: 'run' });
    expect(planMoveSensorRun(live, dry, 0, NOW)).toEqual({ ok: false, reason: 'run' });
    const dup = stored('dup', { sessionType: 'dryfire', date: '2026-11-10', sensor: 'mantisx', sensorRuns: [run('X', 3, 85.3, '10000300')] });
    expect(planMoveSensorRun(dry, dup, 0, NOW)).toEqual({ ok: false, reason: 'duplicate' });
  });
});
