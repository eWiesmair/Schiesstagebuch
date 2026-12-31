// KI-Munitionsdaten: Munitions-Link lesen, Schreibweisen der Stammdaten, vorhandene Munition, KI-Auftrag (core/ammoLink.js)
import { describe, expect, it } from 'vitest';
import {
  adoptSpelling, buildAmmoInstructions, extractAmmoLink, findMatchingAmmo, isAmmoLink, knownSpellings, mergeAmmoValues, parseAmmoLink
} from '../src/js/core/ammoLink.js';
import { normalizeSource } from '../src/js/core/kiLink.js';
import { sanitizeAmmoRecord } from '../src/js/core/ammo.js';

const LINK = '#munition?v=1&hersteller=Sellier%20%26%20Bellot&kaliber=9mm%20Luger&typ=FMJ&gr=124&v0=360&einheit=ms&testlauf=150&modell=g1&bc=0.145'
  + '&laenge=15.6&d=9.02&stk=50&artnr=V311702&quelle=https%3A%2F%2Fwww.example.com%2Fdatenblatt';

describe('Munitions-Link lesen', () => {
  it('liest alle Angaben in die Felder des Formulars', () => {
    const link = parseAmmoLink(LINK);
    expect(link).toMatchObject({ ok: true, dropped: [], source: 'example.com' });
    expect(link.values).toMatchObject({
      manufacturer: 'Sellier & Bellot', caliber: '9mm Luger', bulletType: 'FMJ', bulletWeight: '124', velocity: '360', velocityUnit: 'm/s',
      packSize: '50', articleNo: 'V311702', lotNo: '', remark: 'Daten: example.com (KI)',
      ballistics: { dragModel: 'g1', bc: 0.145, bulletLengthMm: 15.6, bulletDiameterMm: 9.02, testBarrelMm: 150, tempCoef: null }
    });
  });

  it('GEE laut Hersteller (gee) kommt in die Ballistik, ungültige fällt weg', () => {
    expect(parseAmmoLink('#munition?v=1&hersteller=X&kaliber=.308%20Win&gee=175').values.ballistics).toMatchObject({ geeM: 175 });
    const bad = parseAmmoLink('#munition?v=1&hersteller=X&kaliber=.308%20Win&gee=5');
    expect(bad.dropped).toEqual(['GEE']);
    expect(bad.values.ballistics).toBeUndefined();
    expect(mergeAmmoValues({ ballistics: { bc: 0.4 } }, { ballistics: { geeM: 175 } }).changed).toContain('ballistics.geeM');
    expect(buildAmmoInstructions('https://example.com/app.html')).toMatch(/&gee=GEE&/);
  });

  it('V0 ohne Einheit gilt in fps; Klasse in üblichen Schreibweisen', () => {
    const link = parseAmmoLink('#munition?v=1&hersteller=SK&kaliber=.22lr&v0=1073&klasse=SV');
    expect(link.values).toMatchObject({ velocity: '1073', velocityUnit: 'fps', velocityClass: 'standard' });
    expect(link.values.ballistics).toBeUndefined();
  });

  it('ungültige Werte fallen weg und werden genannt', () => {
    const link = parseAmmoLink('#munition?v=1&hersteller=X&kaliber=9x19&gr=abc&v0=99999&bc=5&modell=g9&stk=0&klasse=turbo&tk=,8');
    expect(link.ok).toBe(true);
    expect(link.dropped).toEqual(['Gewicht', 'Geschwindigkeit', 'V0', 'Stück / Packung', 'Luftwiderstand', 'BC']);
    expect(link.values.ballistics).toEqual({ dragModel: '', bc: null, bulletLengthMm: null, bulletDiameterMm: null, testBarrelMm: null, tempCoef: 0.8 });
  });

  it('lehnt Links ohne Hersteller und Kaliber und neuere Versionen ab', () => {
    expect(parseAmmoLink('#munition?v=1&gr=124')).toMatchObject({ ok: false });
    expect(parseAmmoLink('#munition?v=2&hersteller=X')).toMatchObject({ ok: false, error: expect.stringContaining('neueren App-Version') });
    expect(parseAmmoLink('#treffer?v=1')).toMatchObject({ ok: false });
  });

  it('Bemerkung und Quelle stehen zusammen, höchstens 160 Zeichen', () => {
    const { values } = parseAmmoLink(`#munition?hersteller=X&bem=${'a'.repeat(200)}&quelle=example.com`);
    expect(values.remark).toHaveLength(160);
    expect(parseAmmoLink('#munition?hersteller=X&bem=Match&quelle=example.com').values.remark).toBe('Match · Daten: example.com (KI)');
  });

  it('Quelle als kurze Adresse', () => {
    expect(normalizeSource('https://www.example.com/de/produkt?id=1')).toBe('example.com');
    expect(normalizeSource('shop.example.org')).toBe('shop.example.org');
    expect(normalizeSource('')).toBe('');
  });

  it('findet den Link in einer KI-Antwort', () => {
    expect(isAmmoLink(LINK)).toBe(true);
    expect(isAmmoLink('#treffer?v=1')).toBe(false);
    const answer = `**Munition**\n[Im Schießtagebuch anlegen](https://example.org/Schiesstagebuch.html${LINK.replace(/&/g, '&amp;')})\n\`\`\`\n…\n\`\`\``;
    expect(extractAmmoLink(answer)).toBe(LINK);
    expect(extractAmmoLink(`https://redirect.example/?q=${encodeURIComponent(`https://x/a.html${LINK}`)}`)).toBe(LINK);
    expect(extractAmmoLink('munition?v=1&hersteller=X.')).toBe('#munition?v=1&hersteller=X');
    expect(extractAmmoLink('nichts')).toBe('');
  });
});

describe('Schreibweisen der Stammdaten', () => {
  const ammo = [sanitizeAmmoRecord({ manufacturer: 'S&B', caliber: '9×19', bulletType: 'FMJ', bulletWeight: '124' })];
  const weapons = [{ calibers: ['.22 lr'] }];

  it('eigene Schreibweisen zuerst, dann die üblichen, ohne Doppelte', () => {
    const known = knownSpellings({ ammo, weapons });
    expect(known.calibers.slice(0, 2)).toEqual(['9×19', '.22 lr']);
    expect(known.calibers).not.toContain('.22lr');
    expect(known.manufacturers[0]).toBe('S&B');
    expect(known.manufacturers.filter(m => m.toLowerCase() === 's&b')).toHaveLength(1);
    expect(known.bulletTypes).toEqual(['FMJ']);
  });

  it('übernimmt Kaliber, Hersteller und Geschosstyp in der eigenen Schreibweise', () => {
    const values = adoptSpelling({ caliber: '9mm Luger', manufacturer: 's & b', bulletType: 'fmj' }, knownSpellings({ ammo, weapons }));
    expect(values).toMatchObject({ caliber: '9×19', manufacturer: 'S&B', bulletType: 'FMJ' });
    expect(adoptSpelling({ caliber: '.308 Win', manufacturer: 'Neu', bulletType: '' }, knownSpellings({ ammo }))).toMatchObject({ caliber: '.308 Win', manufacturer: 'Neu' });
  });
});

describe('Vorhandene Munition', () => {
  const plain = sanitizeAmmoRecord({ id: 'a1', manufacturer: 'S&B', caliber: '9×19', bulletType: 'FMJ', bulletWeight: '124', remark: 'Gut', velocity: '1180' });
  const lot1 = sanitizeAmmoRecord({ id: 'a2', manufacturer: 'SK', caliber: '.22 lr', product: 'Rifle Match', lotNo: '111' });
  const lot2 = sanitizeAmmoRecord({ id: 'a3', manufacturer: 'SK', caliber: '.22 lr', product: 'Rifle Match', lotNo: '222' });
  const lotOnly = sanitizeAmmoRecord({ id: 'a4', manufacturer: 'Geco', caliber: '9×19', bulletType: 'FMJ', bulletWeight: '124', lotNo: '9' });

  it('gleiche Bezeichnung ohne Rücksicht auf Groß-/Kleinschreibung', () => {
    expect(findMatchingAmmo([plain], { manufacturer: 's&b', caliber: '9×19', bulletType: 'fmj', bulletWeight: '124' })).toBe(plain);
    expect(findMatchingAmmo([plain], { manufacturer: 'S&B', caliber: '9×19', bulletType: 'FMJ', bulletWeight: '115' })).toBeNull();
  });

  it('ohne Los im Link: die einzige Munition, die sich nur im Los unterscheidet', () => {
    expect(findMatchingAmmo([lotOnly], { manufacturer: 'Geco', caliber: '9×19', bulletType: 'FMJ', bulletWeight: '124' })).toBe(lotOnly);
    expect(findMatchingAmmo([lot1, lot2], { manufacturer: 'SK', caliber: '.22 lr', product: 'Rifle Match' })).toBeNull();
    expect(findMatchingAmmo([lot1, lot2], { manufacturer: 'SK', caliber: '.22 lr', product: 'Rifle Match', lotNo: '222' })).toBe(lot2);
    expect(findMatchingAmmo([lot1], { manufacturer: 'SK', caliber: '.22 lr', product: 'Rifle Match', lotNo: '333' })).toBeNull();
  });

  it('neu: alle Werte des Links sind markiert', () => {
    const { values } = parseAmmoLink(LINK);
    const { rec, changed } = mergeAmmoValues(null, values);
    expect(rec).toMatchObject({ manufacturer: 'Sellier & Bellot', velocityUnit: 'm/s', lotNo: '', ballistics: { bc: 0.145 } });
    expect(changed).toEqual(['manufacturer', 'caliber', 'bulletType', 'bulletWeight', 'velocity', 'velocityUnit', 'packSize', 'articleNo', 'remark',
      'ballistics.dragModel', 'ballistics.bc', 'ballistics.bulletLengthMm', 'ballistics.bulletDiameterMm', 'ballistics.testBarrelMm']);
    expect(sanitizeAmmoRecord(rec).name).toBe('Sellier & Bellot 9mm Luger 124gr FMJ');
  });

  it('ergänzen: Werte der KI gehen vor, leere behalten den vorhandenen Wert, die Quelle wird angehängt', () => {
    const values = { manufacturer: 'S&B', caliber: '9×19', bulletType: 'FMJ', bulletWeight: '124', velocity: '360', velocityUnit: 'm/s',
      packSize: '50', remark: 'Daten: example.com (KI)', ballistics: { dragModel: 'g1', bc: 0.15, bulletLengthMm: null } };
    const { rec, changed } = mergeAmmoValues({ ...plain, ballistics: { dragModel: 'g1', bc: 0.14, testBarrelMm: 120 } }, values);
    expect(rec).toMatchObject({ velocity: '360', velocityUnit: 'm/s', packSize: '50', remark: 'Gut · Daten: example.com (KI)',
      ballistics: { dragModel: 'g1', bc: 0.15, testBarrelMm: 120 } });
    expect(changed).toEqual(['velocity', 'velocityUnit', 'packSize', 'remark', 'ballistics.bc']);
    // nichts Neues: keine Änderung, Quelle nicht doppelt
    const again = mergeAmmoValues(sanitizeAmmoRecord({ ...plain, ...rec }), values);
    expect(again.changed).toEqual([]);
    expect(again.rec.remark).toBe('Gut · Daten: example.com (KI)');
  });

  it('ohne V0 im Link bleibt die Einheit der vorhandenen Munition', () => {
    const rec = sanitizeAmmoRecord({ manufacturer: 'X', caliber: '9×19', velocity: '360', velocityUnit: 'm/s' });
    expect(mergeAmmoValues(rec, { packSize: '50', velocityUnit: 'fps' })).toMatchObject({ rec: { velocityUnit: 'm/s' }, changed: ['packSize'] });
  });
});

describe('KI-Auftrag', () => {
  const text = buildAmmoInstructions('https://example.org/Schiesstagebuch.html', knownSpellings({ ammo: [sanitizeAmmoRecord({ manufacturer: 'Eigener', caliber: '9×19' })] }));

  it('Aufbau wie die anderen Aufträge, Link mit allen Angaben', () => {
    expect([...text.matchAll(/^# (.+)$/gm)].map(m => m[1])).toEqual(['Aufgabe', 'Was ich dir schicke', 'Quellen', 'Werte', 'Antwort', 'Link', 'Kontrolle']);
    const link = text.match(/^https:\/\/example\.org\/Schiesstagebuch\.html(#munition\?\S+)$/m)[1];
    const names = [...new URLSearchParams(link.slice('#munition?'.length)).keys()];
    expect(names).toEqual(['v', 'hersteller', 'produkt', 'kaliber', 'typ', 'gr', 'klasse', 'v0', 'einheit', 'testlauf', 'modell', 'bc', 'laenge', 'd', 'tk', 'gee',
      'stk', 'artnr', 'los', 'quelle']);
    expect(text).toContain('[Im Schießtagebuch anlegen](LINK)');
  });

  it('enthält die eigenen Schreibweisen und verbietet Schätzungen', () => {
    expect(text).toMatch(/Hersteller: .*Eigener/);
    expect(text).toMatch(/Kaliber: Passt eines davon, genau diese Schreibweise: 9×19/);
    expect(text).toContain('Erfinde und schätze nie einen Wert');
    expect(text).toContain('Nicht gefunden');
  });
});
