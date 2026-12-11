import { describe, expect, it } from 'vitest';
import { buildDeviceLink, isDeviceLink, parseDeviceLink } from '../src/js/core/deviceLink.js';
import { qrSvg } from '../src/js/core/qrCode.js';

const CONFIG = {
  apiKey: 'AIzaSyA1234567890abcdefghijklmnopqrstuv',
  authDomain: 'mein-projekt-12345.firebaseapp.com',
  projectId: 'mein-projekt-12345',
  appId: '1:123456789012:web:abcdef0123456789abcd',
  storageBucket: 'mein-projekt-12345.firebasestorage.app',
  messagingSenderId: '123456789012'
};
const BASE = 'https://beispiel.github.io/Schiesstagebuch/';

describe('Gerätelink', () => {
  it('erkennt Geräte-Links am Kürzel im Teil nach „#“', () => {
    expect(isDeviceLink('#stb1.abc')).toBe(true);
    expect(isDeviceLink('stb1.abc')).toBe(true);
    expect(isDeviceLink('#treffer?x=1')).toBe(false);
    expect(isDeviceLink('')).toBe(false);
    expect(isDeviceLink(undefined)).toBe(false);
  });

  it('Rundreise: Link → Konfiguration (nur Pflichtfelder, ohne Passwort oder Daten)', () => {
    const link = buildDeviceLink(BASE, CONFIG);
    expect(link.startsWith(`${BASE}#stb1.`)).toBe(true);
    expect(link.length).toBeLessThan(400);
    const parsed = parseDeviceLink(link.slice(link.indexOf('#')));
    expect(parsed.error).toBe('');
    expect(parsed.config).toEqual({
      apiKey: CONFIG.apiKey, authDomain: CONFIG.authDomain, projectId: CONFIG.projectId, appId: CONFIG.appId
    });
  });

  it('Adresse: vorhandener Teil nach „#“ und Suchparameter werden nicht übernommen', () => {
    const link = buildDeviceLink(`${BASE}?x=1#alt`, CONFIG);
    expect(link.startsWith(`${BASE}#stb1.`)).toBe(true);
    expect(link.split('#')).toHaveLength(2);
  });

  it('ungültige Konfiguration → Fehler statt Link', () => {
    expect(() => buildDeviceLink(BASE, { ...CONFIG, projectId: 'x' })).toThrow();
    expect(() => buildDeviceLink(BASE, null)).toThrow();
  });

  it('beschädigte oder fremde Codes → verständliche Fehlermeldung', () => {
    expect(parseDeviceLink('#stb1.%%%').config).toBeNull();
    expect(parseDeviceLink('#stb1.%%%').error).toContain('beschädigt');
    expect(parseDeviceLink('#treffer').error).toContain('kein Geräte-Link');
    // gültiges Base64, aber keine Konfiguration
    expect(parseDeviceLink(`#stb1.${btoa('{"a":1}')}`).config).toBeNull();
  });
});

describe('QR-Code (SVG)', () => {
  it('liefert ein SVG mit quadratischer viewBox; Größe = Module + 2 × Ruhezone', () => {
    const { svg, modules } = qrSvg(buildDeviceLink(BASE, CONFIG));
    expect((modules - 17) % 4).toBe(0); // 17 + 4 × Version
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg).toContain(`viewBox="0 0 ${modules + 8} ${modules + 8}"`);
    expect(svg).not.toMatch(/<script|onload|href/i);
  });

  it('gleicher Text → gleicher Code; anderer Text → anderer Code', () => {
    expect(qrSvg('abc').svg).toBe(qrSvg('abc').svg);
    expect(qrSvg('abc').svg).not.toBe(qrSvg('abd').svg);
  });

  it('zu langer Text → Fehler', () => {
    expect(() => qrSvg('x'.repeat(5000))).toThrow();
  });
});
