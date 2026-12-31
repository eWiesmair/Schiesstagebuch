// KI-Optikdaten: Optik-Link lesen, Absehen zuordnen, vorhandene Optik, KI-Auftrag (core/opticLink.js). Nur erfundene Optiken und Katalog-Werte.
import { describe, expect, it } from 'vitest';
import { buildOpticInstructions, extractOpticLink, findMatchingOptic, freeOpticName, isOpticLink, matchReticle, mergeOpticValues, parseOpticLink } from '../src/js/core/opticLink.js';
import { findCatalogOptic, sanitizeOptic } from '../src/js/core/optics.js';

const LINK = '#optik?v=1&name=Testoptik%204-16x44&ebene=sfp&kalib=10&vmin=4&vmax=16&einheit=mrad&klick=0.1&hoehe=26&seite=20&kappen=nein&zerostop=ja&ueber=12.5'
  + '&absehen=TX-1&quelle=https%3A%2F%2Fwww.example.com%2Foptik';
const values = (query) => parseOpticLink(`#optik?name=X&${query}`).values;

describe('Optik-Link lesen', () => {
  it('liest alle Angaben', () => {
    expect(parseOpticLink(LINK)).toEqual({
      ok: true, dropped: [], source: 'example.com',
      values: {
        name: 'Testoptik 4-16x44', focalPlane: 'sfp', calibrationMag: 10, magMin: 4, magMax: 16, unit: 'mrad', clickValue: 0.1, travelElevation: 26, travelWindage: 20,
        zeroStop: true, travelAboveZero: 12.5, turretCaps: false, reticleName: 'TX-1', remark: 'Daten: example.com (KI)'
      }
    });
  });

  it('Einheit: aus der Angabe selbst oder dem Klickwert, sonst keine Winkel (nie geraten)', () => {
    expect(values('klick=1%20cm%2F100%20m&hoehe=170%20cm')).toMatchObject({ unit: 'mrad', clickValue: 0.1, travelElevation: 17 });
    expect(values('klick=1%2F4%20MOA&hoehe=60')).toMatchObject({ unit: 'moa', clickValue: 0.25, travelElevation: 60 });
    expect(values('einheit=MIL&klick=0.1')).toMatchObject({ unit: 'mrad', clickValue: 0.1 });
    const link = parseOpticLink('#optik?name=X&klick=0.25&hoehe=60');
    expect(link.values).toMatchObject({ unit: '', clickValue: null, travelElevation: null });
    expect(link.dropped).toEqual(['Klickwert', 'Verstellweg Höhe']);
  });

  it('ungültige Werte fallen weg und werden genannt', () => {
    const link = parseOpticLink('#optik?name=X&ebene=dritte&kalib=viel&vmin=0&vmax=500&einheit=grad&klick=0.1&kappen=vielleicht&seite=9999%20mrad');
    expect(link.dropped).toEqual(['Einheit', 'Bildebene', 'Kalibriert bei', 'Vergrößerung von', 'Vergrößerung bis', 'Schutzkappen', 'Verstellweg Seite']);
  });

  it('abhängige Angaben: Kalibrierung nur bei SFP, Weg über Null nur mit Zero-Stop, Vergrößerung sortiert', () => {
    expect(values('ebene=ffp&kalib=10')).toMatchObject({ focalPlane: 'ffp', calibrationMag: null });
    expect(values('einheit=mrad&ueber=7.4')).toMatchObject({ zeroStop: true, travelAboveZero: 7.4 });
    expect(values('einheit=mrad&ueber=7.4&zerostop=nein')).toMatchObject({ zeroStop: false, travelAboveZero: null });
    expect(values('vmin=16x&vmax=4x')).toMatchObject({ magMin: 4, magMax: 16 });
  });

  it('ohne Namen, fremder Link, neuere Version: Fehler', () => {
    expect(parseOpticLink('#optik?v=1&ebene=ffp')).toEqual({ ok: false, error: 'Der Optik-Link enthält keinen Namen.' });
    expect(parseOpticLink('#munition?v=1&hersteller=X')).toMatchObject({ ok: false });
    expect(parseOpticLink('#optik?v=2&name=X')).toMatchObject({ ok: false, error: expect.stringContaining('neueren App-Version') });
  });

  it('findet den Link in einer KI-Antwort', () => {
    expect(isOpticLink(LINK)).toBe(true);
    expect(isOpticLink('#munition?v=1')).toBe(false);
    expect(extractOpticLink(`Optik gefunden.\n[Im Schießtagebuch anlegen](https://example.org/Schiesstagebuch.html${LINK.replace(/&/g, '&amp;')})`)).toBe(LINK);
    expect(extractOpticLink('nichts')).toBe('');
  });
});

describe('Absehen zuordnen', () => {
  const paragon = { name: 'Vector Optics Paragon 3-15x50', unit: 'mrad', focalPlane: 'sfp', magMin: 3, magMax: 15 };
  const id = (o) => (matchReticle(o) || { id: null }).id;

  it('bekannter Name, auch ohne „MIL“ bei passender Einheit', () => {
    ['VPA-2 MIL', 'vpa2 mil', 'VPA-2', 'VPA-2 (MIL)'].forEach(reticleName => expect(id({ ...paragon, reticleName }), reticleName).toBe('vpa2'));
    expect(id({ name: 'Steiner Ranger 6 3-18x56', reticleName: '4A-I', unit: 'mrad', focalPlane: 'sfp', magMin: 3, magMax: 18 })).toBe('4a-i');
  });

  it('im Zweifel keines: anderer Hersteller, Einheit, Bildebene oder Vergrößerungsbereich', () => {
    expect(id({ ...paragon, name: 'Testoptik 3-15x50', reticleName: 'VPA-2 MIL' })).toBeNull();
    expect(id({ ...paragon, unit: 'moa', reticleName: 'VPA-2' })).toBeNull();
    expect(id({ ...paragon, reticleName: 'VPA-2 MOA' })).toBeNull();
    expect(id({ ...paragon, unit: '', reticleName: 'VPA-2' })).toBeNull();
    expect(id({ ...paragon, focalPlane: 'ffp', reticleName: 'VPA-2 MIL' })).toBeNull();
    expect(id({ name: 'Steiner Testmodell 2-10x42', reticleName: '4A-I', unit: 'mrad', focalPlane: 'sfp', magMin: 2, magMax: 10 })).toBeNull();
    expect(id({ ...paragon, reticleName: '' })).toBeNull();
  });
});

describe('Vorhandene Optik', () => {
  const list = ['Testoptik Alpha 4-16x44 SFP Gen II', 'Testoptik Beta 1-6x24', 'Zweite 3-9x40'].map((name, i) => sanitizeOptic({ id: `o${i}`, name }));
  const match = (name) => (findMatchingOptic(list, name) || { id: null }).id;

  it('gleicher Name oder alle Wörter des kürzeren Namens', () => {
    expect(match('zweite 3–9×40')).toBe('o2');
    expect(match('Testoptik Alpha 4-16x44')).toBe('o0');
    expect(match('Testoptik Alpha 4-16x50')).toBeNull();
    expect(match('Testoptik')).toBeNull(); // ein Wort genügt nicht
    expect(findMatchingOptic([...list, { id: 'o9', name: 'Testoptik Alpha 4-16x44 FFP' }], 'Testoptik Alpha 4-16x44')).toBeNull(); // mehrere
  });

  it('zweite gleiche Optik bekommt einen freien Namen', () => {
    expect(freeOpticName(list, 'Neu')).toBe('Neu');
    expect(freeOpticName(list, 'zweite 3-9x40')).toBe('zweite 3-9x40 (2)');
    expect(freeOpticName([{ name: 'A' }, { name: 'A (2)' }], 'A')).toBe('A (3)');
  });

  it('neu: Werte der KI sind markiert, Vorgaben ohne Angabe werden genannt', () => {
    const { rec, changed, missing } = mergeOpticValues(null, parseOpticLink(LINK).values);
    expect(rec).toMatchObject({ name: 'Testoptik 4-16x44', reticleId: '', reticleName: 'TX-1', catalogId: '' });
    expect(changed).toEqual(['name', 'focalPlane', 'calibrationMag', 'magMin', 'magMax', 'unit', 'clickValue', 'travelElevation', 'travelWindage', 'travelAboveZero',
      'turretCaps', 'zeroStop', 'remark', 'reticle']);
    expect(missing).toEqual([]);
    expect(mergeOpticValues(null, parseOpticLink('#optik?name=X').values)).toMatchObject({ rec: { focalPlane: 'sfp', unit: 'mrad' }, changed: ['name'], missing: ['focalPlane', 'unit'] });
  });

  it('bekanntes Absehen wird ausgewählt; Ergebnis passt zum Katalog', () => {
    const c = findCatalogOptic('vo-paragon-3-15x50');
    const { rec } = mergeOpticValues(null, parseOpticLink('#optik?name=Vector%20Optics%20Paragon%203-15x50&ebene=sfp&kalib=10&vmin=3&vmax=15&einheit=mrad&klick=0.1&hoehe=26&seite=26&kappen=nein&zerostop=nein&absehen=VPA-2').values);
    expect(sanitizeOptic({ ...rec, id: 'a' })).toEqual(sanitizeOptic({ ...c, catalogId: '', name: 'Vector Optics Paragon 3-15x50', id: 'a' }));
  });

  it('ergänzen: KI-Werte gehen vor, Name, leere Felder und bekanntes Absehen bleiben, ein zweites Mal ändert nichts', () => {
    const base = sanitizeOptic({ ...findCatalogOptic('vo-paragon-3-15x50'), id: 'a', name: 'Meine Paragon', remark: 'Montage 30 mm', travelWindage: 20 });
    const link = parseOpticLink('#optik?name=Vector%20Optics%20Paragon%203-15x50&einheit=mrad&seite=26&absehen=Unbekannt&quelle=example.com').values;
    const { rec, changed } = mergeOpticValues(base, link);
    expect(changed).toEqual(['travelWindage', 'remark']);
    expect(rec).toMatchObject({ id: 'a', catalogId: 'vo-paragon-3-15x50', name: 'Meine Paragon', travelWindage: 26, clickValue: 0.1, reticleId: 'vpa2', reticleName: '', remark: 'Montage 30 mm · Daten: example.com (KI)' });
    expect(mergeOpticValues(sanitizeOptic(rec), link).changed).toEqual([]);
  });

  it('andere Einheit: Winkel, die der Link nicht nennt, werden umgerechnet', () => {
    const base = sanitizeOptic({ id: 'a', name: 'X', unit: 'mrad', clickValue: 0.1, travelElevation: 20 });
    const { rec, changed } = mergeOpticValues(base, parseOpticLink('#optik?name=X&einheit=moa&klick=0.25').values);
    expect(rec).toMatchObject({ unit: 'moa', clickValue: 0.25 });
    expect(rec.travelElevation).toBeCloseTo(68.755, 2);
    expect(changed).toEqual(['unit', 'clickValue', 'travelElevation']);
  });
});

describe('KI-Auftrag', () => {
  const text = buildOpticInstructions('https://example.org/Schiesstagebuch.html');

  it('Aufbau wie die anderen Aufträge, Link mit allen Angaben', () => {
    expect([...text.matchAll(/^# (.+)$/gm)].map(m => m[1])).toEqual(['Aufgabe', 'Was ich dir schicke', 'Quellen', 'Werte', 'Absehen', 'Antwort', 'Link', 'Absehen-Link', 'Kontrolle']);
    const link = text.match(/^https:\/\/example\.org\/Schiesstagebuch\.html(#optik\?\S+)$/m)[1];
    expect([...new URLSearchParams(link.slice('#optik?'.length)).keys()])
      .toEqual(['v', 'name', 'ebene', 'kalib', 'vmin', 'vmax', 'einheit', 'klick', 'hoehe', 'seite', 'kappen', 'zerostop', 'ueber', 'absehen', 'quelle']);
    expect(text).toContain('[Im Schießtagebuch anlegen](LINK)');
  });

  it('nennt die bekannten Absehen und verbietet Schätzungen', () => {
    expect(text).toContain('VPA-2 MIL von Vector Optics');
    expect(text).toContain('Erfinde und schätze nie einen Wert');
    expect(text).toContain('Nicht gefunden');
  });
});
