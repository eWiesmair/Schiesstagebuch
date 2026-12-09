import { describe, expect, it } from 'vitest';
import { decodeConfigToken, encodeConfigToken, parseFirebaseConfig, sanitizeFirebaseConfig } from '../src/js/core/firebaseConfig.js';

const SNIPPET = `// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
const firebaseConfig = {
  apiKey: "AIzaSyD-abcdefghijklmnopqrstuvwxyz012345",
  authDomain: "mein-tagebuch.firebaseapp.com",
  projectId: "mein-tagebuch",
  storageBucket: "mein-tagebuch.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef0123456789abcdef"
};
const app = initializeApp(firebaseConfig);`;

const CONFIG = {
  apiKey: 'AIzaSyD-abcdefghijklmnopqrstuvwxyz012345',
  authDomain: 'mein-tagebuch.firebaseapp.com',
  projectId: 'mein-tagebuch',
  appId: '1:123456789012:web:abcdef0123456789abcdef',
  storageBucket: 'mein-tagebuch.firebasestorage.app',
  messagingSenderId: '123456789012'
};

describe('Firebase-Konfiguration', () => {
  it('liest das Schnipsel aus der Firebase-Konsole (JavaScript)', () => {
    expect(parseFirebaseConfig(SNIPPET)).toEqual({ config: CONFIG, error: '' });
  });

  it('liest JSON und ignoriert unbekannte Felder', () => {
    const { config, error } = parseFirebaseConfig(JSON.stringify({ ...CONFIG, measurementId: 'G-XYZ', evil: '<script>' }));
    expect(error).toBe('');
    expect(config).toEqual(CONFIG);
  });

  it('akzeptiert einfache Anführungszeichen', () => {
    const { config } = parseFirebaseConfig(SNIPPET.replace(/"/g, "'"));
    expect(config).toEqual(CONFIG);
  });

  it('meldet fehlende Pflichtfelder', () => {
    expect(parseFirebaseConfig('').error).toMatch(/einfügen/);
    expect(parseFirebaseConfig('hallo').error).toMatch(/fehlt „apiKey“/);
    const noApp = { ...CONFIG };
    delete noApp.appId;
    expect(sanitizeFirebaseConfig(noApp).error).toMatch(/fehlt „appId“/);
    expect(sanitizeFirebaseConfig(null).config).toBeNull();
  });

  it('meldet ungültige Werte', () => {
    expect(sanitizeFirebaseConfig({ ...CONFIG, projectId: 'Mein Projekt!' }).error).toMatch(/projectId/);
    expect(sanitizeFirebaseConfig({ ...CONFIG, authDomain: 'javascript:alert(1)' }).error).toMatch(/authDomain/);
    expect(sanitizeFirebaseConfig({ ...CONFIG, appId: 'web-app' }).error).toMatch(/appId/);
  });

  it('Geräte-Code: hin und zurück, beschädigt erkannt', () => {
    const token = encodeConfigToken(CONFIG);
    expect(token).toMatch(/^stb1\.[A-Za-z0-9_-]+$/);
    expect(decodeConfigToken(token)).toEqual({ config: CONFIG, error: '' });
    expect(parseFirebaseConfig(token).config).toEqual(CONFIG);
    expect(decodeConfigToken('stb1.###').error).toMatch(/beschädigt/);
    expect(decodeConfigToken('xyz').error).toMatch(/Unbekannt/);
    expect(() => encodeConfigToken({})).toThrow();
  });
});
