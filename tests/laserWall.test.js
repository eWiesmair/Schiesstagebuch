import { describe, expect, it } from 'vitest';
import { LASER_SESSIONS, LASER_SHOTS } from '../e2e/laserCsv.js';
import { getLaserTarget, isKnownLaserTarget, laserTargetSize, listLaserTargets, normalizeLaserTargetId } from '../src/js/core/laser.js';
import { LASER_CATALOG } from '../src/js/core/laserCatalog.js';
import { readLaserSessions } from '../src/js/core/laserImport.js';
import { parseMantisCsv } from '../src/js/core/mantisImport.js';
import { buildLaserWall, classifyLaserShot, classifyLaserShots, getLaserRingFace, getLaserRuns, isOnLaserField } from '../src/js/core/laserWall.js';
import { scoreShot } from '../src/js/core/shotPlot.js';
import { createSensorRun } from '../src/js/core/sensor.js';

const runs = () => readLaserSessions(parseMantisCsv(LASER_SESSIONS).rows, parseMantisCsv(LASER_SHOTS).rows, { timeZone: 'Europe/Vienna' })
  .map(i => createSensorRun(i.run));
const run = (id) => runs().find(r => r.mantisId === `la:${id}`);
const WALL = ['40-43', '28-31', '4-7'];

describe('Laser Academy: Schuss einer Scheibe zuordnen', () => {
  it('erkennt Felder der Formen- und Zahlenscheibe', () => {
    expect(isOnLaserField('40-43', { x: 0.3, y: 0.27 })).toBe(true); // Sechseck bei 139/140 px
    expect(isOnLaserField('28-31', { x: 0.3, y: 0.27 })).toBe(false);
    expect(isOnLaserField('28-31', { x: 201 / 396, y: 55 / 512 })).toBe(true); // Kreis 1
    expect(isOnLaserField('40-43', { x: 0.01, y: 0.99 })).toBe(false); // Rand ohne Feld
    expect(isOnLaserField('4-7', { x: 0.5, y: 0.5 })).toBe(true); // Ringscheibe: bis zum äußersten Ring
    expect(isOnLaserField('4-7', { x: 0.02, y: 0.02 })).toBe(false);
    expect(isOnLaserField('900-903', { x: 0.5, y: 0.5 })).toBe(false); // unbekannt
  });

  it('ordnet Ringtreffer, 1-Punkt-Treffer, Unklares, Fehlschüsse und Nicht-Erkanntes zu', () => {
    expect(classifyLaserShot(WALL, { s: 9, x: 0.5, y: 0.5 })).toEqual({ on: '4-7', kind: 'ring' });
    expect(classifyLaserShot(WALL, { s: 1, x: 0.3, y: 0.27 })).toEqual({ on: '40-43', kind: 'hit' });
    // auf beiden Scheiben ein Feld: näher an der Mitte der Zahl 6 als am Sechseck
    expect(classifyLaserShot(WALL, { s: 1, x: 0.51, y: 0.53 })).toEqual({ on: '28-31', kind: 'hit' });
    expect(classifyLaserShot(WALL, { s: 0, x: 0.9, y: 0.07 })).toEqual({ on: '', kind: 'miss' });
    expect(classifyLaserShot(['4-7'], { s: 0, x: 0.9, y: 0.07 })).toEqual({ on: '4-7', kind: 'miss' });
    expect(classifyLaserShot(WALL, { s: 0 })).toEqual({ on: '', kind: 'unseen' });
    // gespeicherte Zuordnung gilt
    expect(classifyLaserShot(WALL, { t: '28-31', s: 1, x: 0.51, y: 0.53 })).toEqual({ on: '28-31', kind: 'hit' });
    // unbekannte Scheibe kommt für 1 Punkt in Frage, die Ringscheibe nicht
    expect(classifyLaserShot(['4-7', '900-903'], { s: 1, x: 0.2, y: 0.3 })).toEqual({ on: '900-903', kind: 'hit' });
    // bekanntes Feld und unbekannte Scheibe: nicht entscheidbar
    expect(classifyLaserShot(['40-43', '900-903'], { s: 1, x: 0.3, y: 0.27 })).toEqual({ on: '', kind: 'unclear' });
    // Ringtreffer ohne (eindeutige) Ringscheibe
    expect(classifyLaserShot(['40-43'], { s: 8, x: 0.5, y: 0.5 })).toEqual({ on: '', kind: 'unclear' });
  });
});

describe('Laser Academy: überdeckte Felder wie in der Anzeige der Laser Academy', () => {
  // Lage in px des Scheibenbilds (396 × 512) – Fälle, in denen ein Treffer auf Feldern beider Scheiben liegt
  const at = (x, y) => ({ s: 1, x: x / 396, y: y / 512 });
  it.each([
    ['Zahl 1 statt Sechseck 2', at(203, 57), '28-31'],
    ['Zahl 5 statt Sechseck 2', at(68, 269), '28-31'],
    ['Zahl 6 statt Sechseck 1', at(179, 261), '28-31'],
    ['Quadrat 2 statt Zahl 2', at(52, 196), '40-43']
  ])('%s', (_, shot, expected) => {
    expect(isOnLaserField('40-43', shot) && isOnLaserField('28-31', shot)).toBe(true);
    expect(classifyLaserShot(WALL, shot)).toEqual({ on: expected, kind: 'hit' });
  });
});

describe('Laser Academy: Serien auf eine Scheibe', () => {
  const at = (x, y, s = 1) => ({ s, x: x / 396, y: y / 512 });
  // Serie auf die Formenscheibe, Treffer jeweils am linken oberen Rand der Felder (wie in der Laser Academy angezeigt)
  const series = [at(17, 352), at(135, 346), at(235, 342), at(319, 359), at(41, 263)];

  it('rechnet die Lage der Gruppe auf der Ringscheibe heraus', () => {
    // Gruppe 10 px links, 16 px hoch; der 1-Punkt-Treffer liegt genauso verschoben neben Sechseck 2 (Formen) –
    // ohne Verschiebung näher an der Zahl 5
    const ring = [at(188, 238, 9), at(189, 237, 9), at(187, 239, 9)];
    const hit = at(52, 274);
    expect(classifyLaserShots(WALL, [hit])[0].on).toBe('28-31');
    expect(classifyLaserShots(WALL, [...ring, hit])[3].on).toBe('40-43');
  });

  it('Randtreffer in einer Serie bleiben auf der Scheibe der Serie', () => {
    // einzeln läge der 4. Treffer näher an der Zahl 10, der 5. näher an der Zahl 5
    expect(classifyLaserShot(WALL, series[3]).on).toBe('28-31');
    expect(classifyLaserShot(WALL, series[4]).on).toBe('28-31');
    expect(classifyLaserShots(WALL, series).map(c => c.on)).toEqual(['40-43', '40-43', '40-43', '40-43', '40-43']);
  });

  it('Ringtreffer, Fehlschüsse und eindeutige Wechsel bleiben unberührt', () => {
    const shots = [at(198, 254, 10), at(317, 164), at(183, 155), at(0, 0, 0), at(53, 202), { s: 0 }]; // Zahl 4, Zahl 3 (nur Zahlenfeld), Quadrat 2
    expect(classifyLaserShots(WALL, shots)).toEqual([
      { on: '4-7', kind: 'ring' }, { on: '28-31', kind: 'hit' }, { on: '28-31', kind: 'hit' },
      { on: '', kind: 'miss' }, { on: '40-43', kind: 'hit' }, { on: '', kind: 'unseen' }
    ]);
    // mit unbekannter Scheibe: keine Folge, „unklar“ wie einzeln
    expect(classifyLaserShots(['40-43', '28-31', '900-903'], [at(203, 57)])).toEqual([{ on: '', kind: 'unclear' }]);
  });
});

describe('Laser Academy: Ringscheibe als Trefferbild', () => {
  it('passt zur verkleinerten Präzisionsscheibe und wertet Lagen wie die Laser Academy', () => {
    const face = getLaserRingFace();
    expect(face).toMatchObject({ top: 10, rTop: 9.8, step: 9.8, rX: 4.9, blackFrom: 7, innerToken: 'X' });
    // Mitte und Ring 8 (19,6–29,4 mm) – Laserpunkt ohne Durchmesser
    expect(scoreShot(face, 0, 0, 4).token).toBe('X');
    expect(scoreShot(face, 27, 0, 4).token).toBe('8');
  });
});

describe('Laser Academy: Scheibenwand', () => {
  it('liefert nur Durchgänge mit Laser-Schüssen', () => {
    const state = { sensorRuns: [createSensorRun({ drill: 'Hand', shots: 5 }), run(30000002), run(30000003)] };
    expect(getLaserRuns(state).map(r => [r.index, r.label])).toEqual([[1, 'Bullseye 5-Shot'], [2, 'Open Shooting - Multi-Target']]);
    expect(getLaserRuns({})).toEqual([]);
  });

  it('zählt je Art, verteilt Treffer auf die Scheiben und rechnet Ringtreffer in mm', () => {
    const wall = buildLaserWall(getLaserRuns({ sensorRuns: [run(30000002), run(30000003)] }));
    expect(wall.counts).toEqual({ ring: 7, hit: 2, unclear: 0, miss: 1, unseen: 1 });
    // der zweite 1-Punkt-Treffer liegt fast in der Mitte der Zahl 6 – näher als ein Wechsel der Scheibe kostet
    expect(wall.targets.map(t => [t.id, t.name, t.shots.length])).toEqual([
      ['40-43', 'Formenscheibe', 1], ['28-31', 'Zahlenscheibe', 1], ['4-7', 'Ringscheibe', 7]
    ]);
    expect(wall.ring.points).toHaveLength(7);
    expect(wall.ring.points.find(p => p.s === 10)).toEqual({ x: 0, y: 0, s: 10 });
    expect(wall.sequence).toHaveLength(11);
    expect(wall.sequence[0]).toMatchObject({ n: 1, kind: 'ring', d: 7 });
  });

  it('zeigt unbekannte Scheiben mit ihren Schüssen und ohne Ringtreffer kein Trefferbild', () => {
    const wall = buildLaserWall(getLaserRuns({ sensorRuns: [run(30000004)] }));
    expect(wall.targets.map(t => [t.id, t.known, t.shots.length])).toEqual([['4-7', true, 2], ['900-903', false, 1]]);
    const tutorial = buildLaserWall(getLaserRuns({ sensorRuns: [run(30000001)] }));
    expect(tutorial.ring).toBeNull();
    expect(tutorial.counts.unseen).toBe(2);
  });
});

describe('Laser Academy: weitere Scheiben (Katalog)', () => {
  it('kennt alle 27 Scheiben mit Zeichnung, Trefferflächen und Bildgröße', () => {
    const all = listLaserTargets();
    expect(all).toHaveLength(27);
    expect(all.slice(0, 3).map(t => t.id)).toEqual(['4-7', '8-11', '12-15']);
    expect(new Set(all.map(t => t.id)).size).toBe(27);
    LASER_CATALOG.forEach(t => {
      expect(normalizeLaserTargetId(t.id)).toBe(t.id);
      expect(['4-7', '40-43', '28-31']).not.toContain(t.id);
      expect(t.name.length).toBeGreaterThan(3);
      expect(t.draw.length).toBeGreaterThan(0);
      expect(t.zones.length).toBeGreaterThan(0);
      expect(getLaserTarget(t.id).kind).toBe('zones');
      expect(isKnownLaserTarget(t.id)).toBe(true);
    });
    expect(laserTargetSize(getLaserTarget('100-103'))).toEqual({ w: 512, h: 384 }); // Querformat
    expect(laserTargetSize(getLaserTarget('4-7'))).toEqual({ w: 396, h: 512 });
  });

  it('erkennt Trefferflächen (Kreis, Vieleck) und ordnet Treffer bei mehreren Scheiben zu', () => {
    // Zwei Kreise 132-135: großer Kreis um (198, 310)
    expect(isOnLaserField('132-135', { x: 198 / 396, y: 310 / 512 })).toBe(true);
    expect(isOnLaserField('132-135', { x: 0.05, y: 0.05 })).toBe(false);
    // IPSC-Scheibe 96-99: Achteck in der Bildmitte
    expect(isOnLaserField('96-99', { x: 0.5, y: 0.45 })).toBe(true);
    expect(isOnLaserField('96-99', { x: 0.02, y: 0.98 })).toBe(false);
    const L = ['96-99', '132-135'];
    expect(classifyLaserShots(L, [
      { s: 5, x: 0.513, y: 0.35 }, { s: 3, x: 0.5, y: 0.605 }, { s: 1, x: 0.25, y: 0.4 }, { s: 0, x: 0.95, y: 0.05 }
    ])).toEqual([{ on: '96-99', kind: 'hit' }, { on: '132-135', kind: 'hit' }, { on: '96-99', kind: 'hit' }, { on: '', kind: 'miss' }]);
    // Ringscheibe + weitere Scheibe: Ringtreffer nach Lage
    expect(classifyLaserShot(['4-7', '132-135'], { s: 9, x: 0.5, y: 0.496 })).toEqual({ on: '4-7', kind: 'ring' });
    expect(classifyLaserShot(['4-7', '132-135'], { s: 9, x: 200 / 396, y: 135 / 512 })).toEqual({ on: '132-135', kind: 'hit' });
    // eine einzelne Scheibe bekommt den Treffer, auch neben der Fläche
    expect(classifyLaserShot(['100-103'], { s: 1, x: 0.01, y: 0.01 })).toEqual({ on: '100-103', kind: 'hit' });
  });

  it('zeichnet Querformat-Scheiben in ihren eigenen Maßen in die Wand', () => {
    const wall = buildLaserWall([{ run: { laser: { targets: ['100-103'] }, laserShots: [{ t: '100-103', s: 1, x: 0.5, y: 0.5 }] } }]);
    expect(wall.targets).toEqual([{ id: '100-103', known: true, kind: 'zones', name: 'Symbole', w: 512, h: 384, shots: [{ x: 0.5, y: 0.5, kind: 'hit' }] }]);
  });
});
