import { describe, expect, it } from 'vitest';
import {
  buildImportUndo, describeImportUndo, diffRecords, IMPORT_UNDO_DAYS, isImportUndoExpired, planImportUndo, sanitizeImportUndo
} from '../src/js/core/importUndo.js';

const AT = '2026-12-18T20:15:00.000Z';
const s1 = { id: 's1', date: '2026-12-01', note: 'alt' };
const s1new = { id: 's1', date: '2026-12-01', note: 'aus Backup' };
const s2 = { id: 's2', date: '2026-12-10', note: 'neu' };
const w1 = { id: 'w1', name: 'Testwaffe A' };
const w2 = { id: 'w2', name: 'Testwaffe B' };

function sample() {
  const before = { sessions: [s1], meta: { customWeapons: [w1], mantisEnabled: false, shooterProfile: null } };
  const after = { sessions: [s1new, s2], meta: { customWeapons: [w1, w2], mantisEnabled: true, shooterProfile: null } };
  return { before, after, undo: buildImportUndo({ label: 'JSON-Backup', at: AT, before, after }) };
}

describe('diffRecords', () => {
  it('liefert nur geänderte Datensätze mit altem Stand und Fingerabdruck danach', () => {
    const d = diffRecords([s1, w1], [s1new, w1, s2]);
    expect(d.map(x => x.id).sort()).toEqual(['s1', 's2']);
    expect(d.find(x => x.id === 's1').before).toEqual(s1);
    expect(d.find(x => x.id === 's2').before).toBeNull();
    expect(typeof d.find(x => x.id === 's2').after).toBe('string');
  });
});

describe('buildImportUndo', () => {
  it('merkt sich neue und aktualisierte Einträge, Listen je Datensatz und ganze Werte', () => {
    const { undo } = sample();
    expect(undo).toMatchObject({ v: 1, at: AT, label: 'JSON-Backup', added: 1, updated: 1, records: 2 });
    expect(undo.meta.find(m => m.key === 'customWeapons').items.map(i => i.id)).toEqual(['w2']);
    expect(undo.meta.find(m => m.key === 'mantisEnabled')).toMatchObject({ before: false });
    expect(undo.meta.some(m => m.key === 'shooterProfile')).toBe(false);
  });
  it('ohne Änderung kein Schnappschuss', () => {
    const state = { sessions: [s1], meta: { customWeapons: [w1] } };
    expect(buildImportUndo({ label: 'MantisX', before: state, after: state })).toBeNull();
  });
  it('Kopie statt Verweis: spätere Änderungen am Datensatz ändern den Schnappschuss nicht', () => {
    const rec = { id: 's1', note: 'vorher' };
    const undo = buildImportUndo({ label: 'x', before: { sessions: [rec], meta: {} }, after: { sessions: [{ id: 's1', note: 'nachher' }], meta: {} } });
    rec.note = 'verändert';
    expect(undo.sessions[0].before.note).toBe('vorher');
  });
});

describe('planImportUndo', () => {
  it('setzt alles zurück, wenn seit dem Import nichts bearbeitet wurde', () => {
    const { after, undo } = sample();
    const plan = planImportUndo(undo, after);
    expect(plan.sessions.put).toEqual([s1]);
    expect(plan.sessions.trash).toEqual(['s2']);
    expect(plan.meta.customWeapons).toEqual([w1]);
    expect(plan.meta.mantisEnabled).toBe(false);
    expect(plan).toMatchObject({ reverted: 4, kept: 0 });
  });
  it('seit dem Import bearbeitete Datensätze bleiben (4A)', () => {
    const { after, undo } = sample();
    const edited = {
      sessions: [{ ...s1new, note: 'danach bearbeitet' }, s2],
      meta: { ...after.meta, customWeapons: [w1, { ...w2, name: 'Testwaffe B2' }] }
    };
    const plan = planImportUndo(undo, edited);
    expect(plan.sessions.put).toEqual([]);
    expect(plan.sessions.trash).toEqual(['s2']);
    expect(plan.meta.customWeapons).toBeUndefined();
    expect(plan).toMatchObject({ reverted: 2, kept: 2 });
  });
  it('inzwischen gelöschter neuer Eintrag zählt als bearbeitet', () => {
    const { after, undo } = sample();
    const plan = planImportUndo(undo, { ...after, sessions: [s1new] });
    expect(plan.sessions.trash).toEqual([]);
    expect(plan.kept).toBe(1);
  });
  it('andere Datensätze der Liste bleiben unberührt und in ihrer Reihenfolge', () => {
    const before = { sessions: [], meta: { customWeapons: [w1] } };
    const after = { sessions: [], meta: { customWeapons: [w1, w2] } };
    const undo = buildImportUndo({ label: 'Vorlage', at: AT, before, after });
    const w3 = { id: 'w3', name: 'später angelegt' };
    const plan = planImportUndo(undo, { sessions: [], meta: { customWeapons: [w3, w1, w2] } });
    expect(plan.meta.customWeapons).toEqual([w3, w1]);
  });
});

describe('sanitizeImportUndo / Ablauf / Text', () => {
  it('übersteht die Rundreise und verwirft Unbrauchbares', () => {
    const { undo } = sample();
    expect(sanitizeImportUndo(JSON.parse(JSON.stringify(undo)))).toEqual(undo);
    expect(sanitizeImportUndo(null)).toBeNull();
    expect(sanitizeImportUndo({ v: 99, at: AT })).toBeNull();
    expect(sanitizeImportUndo({ v: 1, at: 'kein Datum' })).toBeNull();
    expect(sanitizeImportUndo({ v: 1, at: AT, sessions: [{ id: '', before: null, after: null }, 'x'] }).sessions).toEqual([]);
  });
  it('MantisX/Laser: trashNew false übersteht die Rundreise', () => {
    const { before, after } = sample();
    const undo = buildImportUndo({ label: 'MantisX', at: AT, before, after, trashNew: false });
    expect(sanitizeImportUndo(JSON.parse(JSON.stringify(undo))).trashNew).toBe(false);
    expect(sample().undo.trashNew).toBe(true);
  });
  it(`läuft nach ${IMPORT_UNDO_DAYS} Tagen ab`, () => {
    const { undo } = sample();
    expect(isImportUndoExpired(undo, '2027-01-16T20:00:00.000Z')).toBe(false);
    expect(isImportUndoExpired(undo, '2027-01-18T20:16:00.000Z')).toBe(true);
    expect(isImportUndoExpired(null)).toBe(true);
  });
  it('beschreibt den Import', () => {
    expect(describeImportUndo(sample().undo)).toBe('JSON-Backup · 1 neu, 1 aktualisiert, 2 Stammdaten-Änderungen');
  });
});
