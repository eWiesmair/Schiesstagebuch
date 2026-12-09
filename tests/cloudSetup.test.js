import { describe, expect, it } from 'vitest';
import { buildRules, isValidUid, RULES_TEMPLATE, RULES_UID_PLACEHOLDER } from '../src/js/core/cloudRules.js';
import { classifyProbeError, describeCloudError, describeCloudStep, describeRulesStatus, getCloudStep, isKnownCloudError } from '../src/js/core/cloudSetup.js';

const config = { projectId: 'mein-tagebuch' };
const user = { uid: 'abc123', email: 'max@example.org' };

describe('Einrichtungsschritte', () => {
  it('führt Schritt für Schritt bis „eingerichtet“', () => {
    expect(getCloudStep({ fileProtocol: true, config, user })).toBe('unavailable');
    expect(getCloudStep({})).toBe('config');
    expect(getCloudStep({ config })).toBe('login');
    expect(getCloudStep({ config, user })).toBe('rules');
    expect(getCloudStep({ config, user, rules: 'too-open' })).toBe('rules');
    expect(getCloudStep({ config, user, rules: 'ok' })).toBe('create');
    expect(getCloudStep({ config, user, rules: 'ok', keyring: true })).toBe('unlock');
  });

  it('mit gespeichertem Schlüssel für dasselbe Projekt und Konto: eingerichtet, auch ohne Netz', () => {
    const localKey = { projectId: 'mein-tagebuch', uid: 'abc123', key: {} };
    expect(getCloudStep({ config, user, localKey })).toBe('ready');
    expect(getCloudStep({ config, user: { uid: 'anderer' }, localKey, rules: 'ok', keyring: true })).toBe('unlock');
    expect(getCloudStep({ config: { projectId: 'anderes' }, user, localKey, rules: 'ok' })).toBe('create');
  });

  it('Kurzinfo je Schritt', () => {
    expect(describeCloudStep('ready')).toEqual({ text: 'Eingerichtet', tone: 'ok' });
    expect(describeCloudStep('rules').tone).toBe('warn');
    expect(describeCloudStep('xyz').text).toBe('');
  });
});

describe('Meldungen', () => {
  it('Firebase- und Verschlüsselungsfehler verständlich', () => {
    expect(describeCloudError({ code: 'auth/invalid-credential' })).toMatch(/falsch/);
    expect(describeCloudError({ code: 'auth/operation-not-allowed' })).toMatch(/nicht aktiviert/);
    expect(describeCloudError({ code: 'auth/network-request-failed' })).toMatch(/Keine Verbindung/);
    expect(describeCloudError({ code: 'permission-denied' })).toMatch(/Sicherheitsregeln/);
    expect(describeCloudError({ code: 'wrong-passphrase' })).toMatch(/Sync-Passwort ist falsch/);
    expect(describeCloudError({ code: 'weak-passphrase', message: 'Mindestens 10' })).toBe('Mindestens 10');
    expect(describeCloudError({ code: 'etwas' })).toMatch(/Unerwarteter Fehler \(etwas\)/);
    expect(describeCloudError(null)).toMatch(/Unerwarteter Fehler\./);
    expect(isKnownCloudError({ code: 'auth/wrong-password' })).toBe(true);
    expect(isKnownCloudError({ code: 'firestore/unavailable' })).toBe(true);
    expect(isKnownCloudError({ code: 'etwas' })).toBe(false);
    expect(isKnownCloudError(new Error('x'))).toBe(false);
  });

  it('Regelprüfung', () => {
    expect(describeRulesStatus('ok')).toBe('');
    expect(describeRulesStatus('missing')).toMatch(/nicht veröffentlicht/);
    expect(describeRulesStatus('too-open')).toMatch(/mehr als vorgesehen/);
    expect(classifyProbeError({ code: 'permission-denied' })).toBe('denied');
    expect(classifyProbeError({ code: 'unavailable' })).toBe('offline');
    expect(classifyProbeError({ code: 'not-found' })).toBe('no-database');
    expect(classifyProbeError({ code: 'internal' })).toBe('error');
  });
});

describe('Sicherheitsregeln (Vorlage)', () => {
  it('setzt die Benutzer-ID ein', () => {
    const rules = buildRules('abc123XYZ');
    expect(rules).toContain("uid == 'abc123XYZ'");
    expect(rules).not.toContain(RULES_UID_PLACEHOLDER);
    expect(RULES_TEMPLATE.split(RULES_UID_PLACEHOLDER)).toHaveLength(2);
  });

  it('lehnt ungültige Benutzer-IDs ab (keine Einschleusung in die Regeln)', () => {
    expect(isValidUid("x' || true || '")).toBe(false);
    expect(isValidUid('')).toBe(false);
    expect(() => buildRules("a'b")).toThrow();
  });
});
