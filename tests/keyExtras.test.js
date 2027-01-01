import { describe, expect, it } from 'vitest';
import {
  canonicalExtras, checkStance, describeStanceExtras, formatExtras, isExtrasOnly, KEY_EXTRAS, listKeyExtras, readExtras, splitKeyExtras,
  stanceFits, stanceOf, tidyExtras
} from '../src/js/core/keyExtras.js';
import { FRONT_SUPPORT_GROUPS, POSITIONS, REAR_SUPPORTS } from '../src/js/core/position.js';

const read = (word) => readExtras(splitKeyExtras(word).extras);

describe('Zusätze am Schlüssel', () => {
  it('feste Kürzel: jede Körperhaltung und Auflage hat genau eins, ohne Doppelte', () => {
    const ids = (field) => KEY_EXTRAS.find(x => x.field === field).values.map(v => v.id).sort();
    expect(ids('position')).toEqual(POSITIONS.map(p => p.id).sort());
    expect(ids('supportFront')).toEqual(FRONT_SUPPORT_GROUPS.flatMap(g => g.items).map(x => x.id).sort());
    expect(ids('supportRear')).toEqual(REAR_SUPPORTS.map(x => x.id).sort());
    KEY_EXTRAS.filter(x => x.values).forEach(x => expect(new Set(x.values.map(v => v.code)).size).toBe(x.values.length));
    expect(listKeyExtras().map(x => x.key)).toEqual(['AB', 'KH', 'AV', 'AH', 'BZ']);
    expect(listKeyExtras().find(x => x.key === 'AV').values.find(v => v.code === 'BP').text).toBe('Zweibein (Bipod)');
  });

  it('teilen: Schlüssel davor, Zusätze dahinter; allein ohne Schlüssel', () => {
    expect(splitKeyExtras('DB-308-DS-100-P10/AB=3x10/KH=LI')).toEqual({ base: 'DB-308-DS-100-P10', extras: [{ key: 'AB', value: '3x10' }, { key: 'KH', value: 'LI' }] });
    expect(splitKeyExtras('DB-308-DS-100-P10')).toEqual({ base: 'DB-308-DS-100-P10', extras: [] });
    expect(splitKeyExtras('KH=LI/AV=BP')).toEqual({ base: '', extras: [{ key: 'KH', value: 'LI' }, { key: 'AV', value: 'BP' }] });
    expect(splitKeyExtras('X/Y').extras).toEqual([{ key: '', value: 'Y' }]);
    expect(['KH=LI', '/AV=BP', 'KH=LI/AV=BP'].map(isExtrasOnly)).toEqual([true, true, true]);
    expect(['DB-1/KH=LI', 'XX=1', '1/2', ''].map(isExtrasOnly)).toEqual([false, false, false, false]);
  });

  it('Schreibweise vereinheitlichen: Leerzeichen und fehlender Trenner', () => {
    expect(tidyExtras('DB-308-DS-100-P10 / kh = li /AV= bp')).toBe('DB-308-DS-100-P10/KH=li/AV=bp'); // Werte bleiben, wie sie sind
    expect(tidyExtras('DB-308-DS-100-P10KH=LI')).toBe('DB-308-DS-100-P10/KH=LI');
    expect(tidyExtras('Nennschluss 1/12')).toBe('Nennschluss 1/12'); // andere Schrägstriche bleiben
  });

  it('lesen: Werte wie am Foto (O/0, I/1), Groß/klein egal; Unbekanntes und Doppeltes nennen (F5 A)', () => {
    expect(read('X/AB=3x10/KH=l1/AV=bp/AH=RB/BZ=J')).toEqual({
      values: { format: '3x10', position: 'prone', supportFront: 'bipod', supportRear: 'bag', movingTarget: true }, problems: []
    });
    expect(read('X/AV=Z1/AH=Z4').values).toEqual({ supportFront: 'stick1', supportRear: 'stick4' });
    expect(read('X/KH=XX/QQ=1/KH=SI/KH=LI/AB=/7').problems).toEqual([
      'Körperhaltung „XX“ unbekannt (KH=LI, SI, KN, HO, ST, RL)', 'Zusatz „QQ=1“ unbekannt', 'Zusatz „KH“ doppelt, es gilt der erste',
      'Zusatz „KH“ doppelt, es gilt der erste', 'Ablauf (AB) ohne Wert', 'Zusatz „7“ unbekannt'
    ]);
    expect(read('X/KH=XX/KH=SI').values).toEqual({}); // der erste gilt, auch wenn er falsch ist
  });

  it('prüfen: nur Langwaffe, nicht IPSC, Auflage hinten nur mit Auflage vorne', () => {
    const rifle = { longGun: true, ipsc: false };
    expect(checkStance({ position: 'prone', supportFront: 'bipod', supportRear: 'bag' }, rifle)).toEqual({
      stance: { position: 'prone', supportFront: 'bipod', supportRear: 'bag' }, problems: []
    });
    expect(checkStance({ position: 'prone' }, { longGun: false, ipsc: false })).toEqual({ stance: {}, problems: ['Anschlag (KH) nur bei Langwaffen'] });
    expect(checkStance({ position: 'prone', movingTarget: true }, { longGun: true, ipsc: true }).problems).toEqual(['Anschlag (KH, BZ) nur bei Langwaffen, nicht bei IPSC']);
    expect(checkStance({ supportFront: 'sling', supportRear: 'bag' }, rifle)).toEqual({
      stance: { supportFront: 'sling' }, problems: ['Auflage hinten (AH) nur mit Auflage vorne (nicht bei Frei oder Riemen)']
    });
    expect(checkStance({ format: '3x10' }, { longGun: false })).toEqual({ stance: {}, problems: [] });
  });

  it('schreiben in fester Reihenfolge, lesen und wieder schreiben ergibt dasselbe', () => {
    const values = { movingTarget: true, supportRear: 'monopod', supportFront: 'tripodBag', position: 'sitting', format: '3x10' };
    expect(formatExtras(values)).toBe('/AB=3x10/KH=SI/AV=SS/AH=MP/BZ=J');
    expect(read(`X${formatExtras(values)}`).values).toEqual(values);
    expect(formatExtras({})).toBe('');
    expect(formatExtras({ position: 'unbekannt', movingTarget: false })).toBe('');
    expect(canonicalExtras('DB-1/AV=BP/QQ=1/KH=LI')).toBe('DB-1/KH=LI/AV=BP/QQ=1');
  });

  it('Anschlag eines Datensatzes: nur Gültiges; Karte ohne Anschlag passt zu jedem (F2 A)', () => {
    expect(stanceOf({ position: 'prone', supportFront: 'free', supportRear: 'bag', movingTarget: 'ja', x: 1 })).toEqual({ position: 'prone', supportFront: 'free' });
    expect(stanceOf(null)).toEqual({});
    expect(stanceFits({}, { position: 'prone' })).toBe(true);
    expect(stanceFits({ position: 'prone' }, { position: 'prone', supportFront: 'bipod' })).toBe(true);
    expect(stanceFits({ position: 'prone', supportFront: 'bipod' }, { position: 'prone' })).toBe(false);
    expect(stanceFits({ movingTarget: true }, {})).toBe(false);
  });

  it('Zeilen für die Karte: Kürzel und Klartext in Kurzform', () => {
    expect(describeStanceExtras({ supportFront: 'bipod', position: 'prone', movingTarget: true })).toEqual([
      { code: 'KH=LI', text: 'Liegend' }, { code: 'AV=BP', text: 'Zweibein' }, { code: 'BZ=J', text: 'Bewegtes Ziel' }
    ]);
    expect(describeStanceExtras({})).toEqual([]);
  });
});
