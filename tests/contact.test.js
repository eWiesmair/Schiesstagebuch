import { describe, expect, it } from 'vitest';
import { isValidEmail, isValidHomepage } from '../src/js/core/contact.js';

describe('Kontaktfelder prüfen', () => {
  it('E-Mail: leer gilt, sonst name@domain.tld', () => {
    expect(isValidEmail('')).toBe(true);
    expect(isValidEmail('  ')).toBe(true);
    expect(isValidEmail(' max@example.at ')).toBe(true);
    expect(isValidEmail('max@example')).toBe(false);
    expect(isValidEmail('max example.at')).toBe(false);
  });

  it('Homepage: leer gilt, sonst nur http(s) bzw. ohne Schema', () => {
    expect(isValidHomepage('')).toBe(true);
    expect(isValidHomepage('www.verein.at')).toBe(true);
    expect(isValidHomepage('https://verein.at')).toBe(true);
    expect(isValidHomepage('javascript:alert(1)')).toBe(false);
    expect(isValidHomepage('mailto:a@b.at')).toBe(false);
  });
});
