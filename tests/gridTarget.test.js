// Rasterscheibe (Nutzer 2027-01-02, Fleck-Assistent E5 A): Stammdaten, Vorlage, Zeichnung, Ausschnitt. Erfundene Testdaten.
import { describe, expect, it } from 'vitest';
import { getViewRadius } from '../src/js/core/shotPlot.js';
import {
  describeTarget, getFaceOf, getGridGeometry, getTargetGeometry, GRID_TARGET_TEMPLATES, isGridTarget, ringTargets, sanitizeTarget, sanitizeTargetList
} from '../src/js/core/targets.js';
import { renderTargetPreview, renderTargetSvg } from '../src/js/ui/targetSvg.js';

const MRAD = GRID_TARGET_TEMPLATES[0];

describe('Stammdaten', () => {
  it('Vorlage MRAD-Raster: 26 × 26 cm, 1 cm, Raute 5,2 cm mit Ring Ø 3 cm', () => {
    const t = sanitizeTarget(MRAD);
    expect(t).toEqual({
      id: 'tg_mrad_grid', kind: 'grid', name: 'MRAD-Raster 26 × 26 cm', code: 'mradraster', halfMm: 90, stepMm: 10, boldEvery: 5,
      diamondMm: 52, diamondInnerMm: 23, ringMm: 30, caliber: 5.6
    });
    expect(isGridTarget(t)).toBe(true);
    expect(describeTarget(t)).toBe('Raster 18 × 18 cm, Rasterweite 10 mm · Raute in der Mitte');
  });

  it('Grenzen und Ersatzwerte; ohne Name keine Scheibe', () => {
    const t = sanitizeTarget({ kind: 'grid', name: 'Eigenes Raster', halfMm: 'x', stepMm: 500, boldEvery: -1, diamondMm: 900, diamondInnerMm: 5000, ringMm: '' });
    expect(t).toMatchObject({ kind: 'grid', code: 'eigenesraster', halfMm: 90, stepMm: 100, boldEvery: 0, diamondMm: 180, diamondInnerMm: 180, ringMm: 0, caliber: 9 });
    expect(t.id).toMatch(/^tg_/);
    expect(sanitizeTarget({ kind: 'grid', name: ' ' })).toBeNull();
    expect(describeTarget(sanitizeTarget({ kind: 'grid', name: 'Ohne', halfMm: 50, stepMm: 5 }))).toBe('Raster 10 × 10 cm, Rasterweite 5 mm');
  });

  it('keine Ringwertung: keine Ring-Geometrie, nicht unter den Ringscheiben', () => {
    const list = sanitizeTargetList([{ id: 'tg_precision', name: 'Präzision', rings: 10, topDiameter: 50, ringWidth: 25 }, MRAD]);
    expect(list).toHaveLength(2);
    expect(getTargetGeometry(list[1])).toBeNull();
    expect(ringTargets(list).map(t => t.id)).toEqual(['tg_precision']);
    expect(getFaceOf(list[0])).toMatchObject({ top: 10 });
    expect(getFaceOf(list[1])).toEqual({ kind: 'grid', id: 'tg_mrad_grid', half: 90, step: 10, bold: 5, diamond: 26, inner: 11.5, ring: 15, caliber: 5.6 });
    expect(getGridGeometry(list[0])).toBeNull();
  });
});

describe('Zeichnung und Ausschnitt', () => {
  const face = getGridGeometry(sanitizeTarget(MRAD));
  it('Ausschnitt auf ganze Felder, mindestens Raute, höchstens bis zum Rahmen', () => {
    expect(getViewRadius(face, [])).toBe(44);
    expect(getViewRadius(face, [{ x: 3, y: 57 }])).toBe(74);
    expect(getViewRadius(face, [{ x: 0, y: 400 }])).toBe(102);
    expect(getViewRadius(face, [], { full: true })).toBe(102);
  });

  it('SVG: Raster, Raute, Zahlen, Sollpunkt', () => {
    const svg = renderTargetSvg(face, { R: 74, aim: { x: 0, y: 60 }, aimLabel: ['Soll (Fleck 100 m)', '6,0 cm hoch'], shots: [{ x: 1, y: 53, kind: 'active' }] });
    expect(svg).toContain('clip-path="url(#gridClip');
    expect(svg).toContain('M0 -26 L26 0 L0 26 L-26 0Z');
    expect(svg).toContain('>9</text>');
    expect(svg).toContain('Soll (Fleck 100 m)');
    expect(renderTargetPreview(sanitizeTarget(MRAD))).toContain('viewBox="-102 -102 204 204"');
  });
});

describe('Rasterscheibe in Wertung, Backup und Stammdaten-Datei', () => {
  const precision = { id: 'tg_precision', name: 'Präzision', code: 'praezision', rings: 10, topDiameter: 50, ringWidth: 25, innerDiameter: 25, blackFrom: 7, caliber: 9 };
  const targets = sanitizeTargetList([precision, MRAD]);

  it('Wertungsmodus und Eintrag nutzen keine Rasterscheibe', async () => {
    const { getProfileTarget } = await import('../src/js/core/profiles.js');
    const { linkSessionTarget } = await import('../src/js/core/scoringSplit.js');
    expect(getProfileTarget({ mode: 'rings', targetId: 'tg_mrad_grid' }, targets)).toBeNull();
    expect(getProfileTarget({ mode: 'rings', targetId: 'tg_precision' }, targets).id).toBe('tg_precision');
    const session = { scoringMode: 'rings', target: { ...targets[0], id: 'tg_mrad_grid' }, innerScoring: 'x', ringMax: 10, schemaVersion: 23 };
    linkSessionTarget(session, targets);
    expect(session.target.id).toBe('tg_precision'); // gleiche Maße wie eine Ringscheibe, nicht die Rasterscheibe
  });

  it('Backup und Stammdaten-Datei: unverändert hin und zurück, Unterschiede lesbar', async () => {
    const { buildBackupObject } = await import('../src/js/core/backup.js');
    const { upgradeScoringFile } = await import('../src/js/core/scoringSplit.js');
    const { describeChanges } = await import('../src/js/core/importPlan.js');
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], targets, sessions: [] })));
    const parsed = upgradeScoringFile(backup, []);
    expect(sanitizeTargetList(parsed.targets)).toEqual(targets);
    const changes = describeChanges(targets[1], { ...targets[1], stepMm: 5 });
    expect(changes).toEqual([{ field: 'stepMm', label: 'Rasterweite (mm)', from: '10', to: '5' }]);
    expect(describeChanges(targets[0], { ...targets[1], id: 'tg_precision' }).find(c => c.field === 'kind'))
      .toMatchObject({ label: 'Art der Scheibe', from: 'Ringe', to: 'Raster' });
  });
});
