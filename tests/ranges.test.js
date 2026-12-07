import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import {
  buildMapsRouteUrl, displayHomepage, findRangeByName, formatRangeAddress, normalizeHomepage, parseDistances,
  phoneHref, sanitizeRange, sanitizeRangeList
} from '../src/js/core/ranges.js';

describe('Schießstände', () => {
  it('bereinigt Felder, ergänzt ID und verwirft leere Namen', () => {
    const r = sanitizeRange({
      name: '  SV  Nord ', street: 'Schützenweg 5', zip: '4020', city: 'Linz', country: 'Österreich',
      homepage: 'www.sv-nord.at', phone: '+43 732 12 34', email: 'info@sv-nord.at',
      openingHours: 'Mi 17–21\r\n\r\n  Sa 9–13 ', distances: '100, 25 m; 50m, 25m'
    });
    expect(r).toMatchObject({
      name: 'SV Nord', homepage: 'https://www.sv-nord.at', openingHours: 'Mi 17–21\nSa 9–13', distances: ['25m', '50m', '100m']
    });
    expect(r.id).toMatch(/^r_/);
    expect(sanitizeRange({ name: ' ' })).toBeNull();
    expect(sanitizeRange('kaputt')).toBeNull();
  });

  it('lässt nur http(s)-Homepages zu', () => {
    expect(normalizeHomepage('http://a.at')).toBe('http://a.at');
    expect(normalizeHomepage('javascript:alert(1)')).toBe('');
    expect(normalizeHomepage('')).toBe('');
    expect(displayHomepage('https://www.a.at/')).toBe('www.a.at');
  });

  it('liest Distanzen ein (Zahl -> "m", ohne Doppelte, sortiert)', () => {
    expect(parseDistances('50, 10m / 300 M; 50m')).toEqual(['10m', '50m', '300m']);
    expect(parseDistances(['25m', 'Kurzwaffe'])).toEqual(['25m', 'Kurzwaffe']);
    expect(parseDistances('')).toEqual([]);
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
