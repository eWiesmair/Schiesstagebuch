import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import {
  buildMapsRouteUrl, DEFAULT_RANGE_COUNTRY, describeOpeningInfo, displayHomepage, findRangeByName, formatOpeningHours, formatRangeAddress,
  getRangeMeterDistances, normalizeHomepage, normalizeTime, phoneHref, RANGE_COUNTRIES, sanitizeCountry,
  sanitizeDistances, sanitizeOpeningHours, sanitizeRange, sanitizeRangeList
} from '../src/js/core/ranges.js';

describe('Schießstände', () => {
  it('bereinigt Felder, ergänzt ID und verwirft leere Namen', () => {
    const r = sanitizeRange({
      name: '  SV  Nord ', street: 'Schützenweg 5', zip: '4020', city: 'Linz', country: 'deutschland',
      homepage: 'www.sv-nord.at', phone: '+43 732 12 34', email: 'info@sv-nord.at',
      openingHours: { mi: { from: '17:00', to: '21:00' }, sa: { from: '9:00', to: '13:00' } },
      openingNote: ' Sommerpause  im August ', distances: ['100m', '25m', 'IPSC'], closedOnHolidays: 1
    });
    expect(r).toMatchObject({
      name: 'SV Nord', homepage: 'https://www.sv-nord.at', country: 'Deutschland', openingNote: 'Sommerpause im August',
      closedOnHolidays: true, appointmentOnly: false,
      openingHours: { mi: { from: '17:00', to: '21:00' }, sa: { from: '09:00', to: '13:00' } },
      distances: ['25m', '100m', 'IPSC']
    });
    expect(r.id).toMatch(/^r_/);
    expect(sanitizeRange({ name: ' ' })).toBeNull();
    expect(sanitizeRange('kaputt')).toBeNull();
  });

  it('verwirft alte Freitext-Öffnungszeiten', () => {
    expect(sanitizeRange({ name: 'Alt', openingHours: 'Mi 17–21' }).openingHours).toEqual({});
  });

  it('lässt nur http(s)-Homepages zu', () => {
    expect(normalizeHomepage('http://a.at')).toBe('http://a.at');
    expect(normalizeHomepage('javascript:alert(1)')).toBe('');
    expect(normalizeHomepage('')).toBe('');
    expect(displayHomepage('https://www.a.at/')).toBe('www.a.at');
  });

  it('wählt das Land aus der Liste, Standard Österreich', () => {
    expect(RANGE_COUNTRIES[0]).toBe('Österreich');
    expect(DEFAULT_RANGE_COUNTRY).toBe('Österreich');
    expect(sanitizeCountry('Schweiz')).toBe('Schweiz');
    expect(sanitizeCountry('Frankreich')).toBe('Österreich');
    expect(sanitizeCountry('')).toBe('Österreich');
  });

  it('nimmt nur Distanzen der festen Auswahl (25m–300m, IPSC) in fester Reihenfolge', () => {
    expect(sanitizeDistances(['ipsc', '300', '50 m', '10m', '50m', 'Kurzwaffe'])).toEqual(['50m', '300m', 'IPSC']);
    expect(sanitizeDistances('100m, 25m')).toEqual(['25m', '100m']);
    expect(sanitizeDistances(null)).toEqual([]);
    const r = sanitizeRange({ name: 'X', distances: ['IPSC', '200m'] });
    expect(getRangeMeterDistances(r)).toEqual(['200m']);
    expect(getRangeMeterDistances(null)).toEqual([]);
  });

  it('prüft Uhrzeiten und Öffnungstage', () => {
    expect(normalizeTime('9:30')).toBe('09:30');
    expect(normalizeTime('24:00')).toBe('');
    expect(normalizeTime('abc')).toBe('');
    expect(sanitizeOpeningHours({ mo: { from: '8:00', to: 'x' }, xx: { from: '1:00' }, di: 'ja' })).toEqual({ mo: { from: '08:00', to: '' } });
    expect(sanitizeOpeningHours([])).toEqual({});
  });

  it('beschreibt Öffnungszeiten samt Feiertag, Voranmeldung und Hinweis', () => {
    const r = sanitizeRange({
      name: 'X', openingHours: { mi: { from: '17:00', to: '21:00' } }, closedOnHolidays: true, appointmentOnly: true, openingNote: 'Sommerpause'
    });
    expect(describeOpeningInfo(r)).toBe('Mi 17:00–21:00 • an Feiertagen geschlossen • nur nach Voranmeldung • Sommerpause');
    expect(describeOpeningInfo(sanitizeRange({ name: 'Y', appointmentOnly: 'ja' }))).toBe('nur nach Voranmeldung');
    expect(describeOpeningInfo(sanitizeRange({ name: 'Z' }))).toBe('');
    expect(describeOpeningInfo(null)).toBe('');
  });

  it('fasst Öffnungszeiten zusammen', () => {
    const t = { from: '09:00', to: '18:00' };
    expect(formatOpeningHours({ mo: t, di: t, mi: t, do: t, fr: t, sa: { from: '09:00', to: '13:00' } }))
      .toBe('Mo–Fr 09:00–18:00, Sa 09:00–13:00');
    expect(formatOpeningHours({ mi: { from: '17:00', to: '21:00' }, do: { from: '17:00', to: '21:00' }, so: { from: '', to: '' } }))
      .toBe('Mi, Do 17:00–21:00, So');
    expect(formatOpeningHours({ mo: t, mi: t })).toBe('Mo 09:00–18:00, Mi 09:00–18:00');
    expect(formatOpeningHours({})).toBe('');
  });

  it('baut Telefon-Links', () => {
    expect(phoneHref('+43 (732) 12-34')).toBe('tel:+437321234');
    expect(phoneHref('keine')).toBe('');
  });

  it('entfernt doppelte Namen und sortiert', () => {
    const list = sanitizeRangeList([{ name: 'Zentrum', id: 'a' }, { name: 'Alpen', id: 'a' }, { name: 'zentrum' }]);
    expect(list.map(r => r.name)).toEqual(['Alpen', 'Zentrum']);
    expect(new Set(list.map(r => r.id)).size).toBe(2);
    expect(findRangeByName(list, ' alpen ').name).toBe('Alpen');
    expect(findRangeByName(list, '')).toBeNull();
  });

  it('formatiert die Adresse und baut die Google-Maps-Route', () => {
    const r = sanitizeRange({ name: 'SV Nord', street: 'Schützenweg 5', zip: '4020', city: 'Linz', country: 'Österreich' });
    expect(formatRangeAddress(r)).toBe('Schützenweg 5, 4020 Linz, Österreich');
    expect(buildMapsRouteUrl(r)).toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Schützenweg 5, 4020 Linz, Österreich')}`);
    // ohne Straße: Name + Ort, ganz ohne Adresse: nur der Name
    expect(decodeURIComponent(buildMapsRouteUrl(sanitizeRange({ name: 'SV Nord', city: 'Linz' })))).toContain('destination=SV Nord, Linz');
    expect(decodeURIComponent(buildMapsRouteUrl(sanitizeRange({ name: 'SV Nord' })))).toContain('destination=SV Nord');
    expect(buildMapsRouteUrl(null)).toBe('');
  });

  it('ist Teil des JSON-Backups', () => {
    const ranges = sanitizeRangeList([{ name: 'SV Nord' }]);
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], customRanges: ranges, sessions: [] }).customRanges).toEqual(ranges);
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }).customRanges).toEqual([]);
  });
});
