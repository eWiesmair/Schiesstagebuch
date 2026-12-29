// Knopf-Regel (Nutzer 2026-12-29, docs/Entscheidungen.md): Hauptaktion einer Karte golden mit Symbol, alles andere grau ohne Symbol.
import { describe, expect, it } from 'vitest';
import { loadTemplate } from '../scripts/build.mjs';

const template = loadTemplate();
const buttons = (kind) => [...template.matchAll(new RegExp(`<(button|a|label)\\b[^>]*class="[^"]*\\bbtn-${kind}\\b[^"]*"[^>]*>(\\s*<svg)?`, 'g'))]
  .map(m => ({ tag: m[0].match(/id="([^"]+)"/)?.[1] || m[0].slice(0, 80), svg: Boolean(m[2]) }));

describe('Knöpfe', () => {
  it('goldene Knöpfe haben ein Symbol', () => {
    expect(buttons('gold').length).toBeGreaterThan(20);
    expect(buttons('gold').filter(b => !b.svg).map(b => b.tag)).toEqual([]);
  });
  it('graue Knöpfe haben kein Symbol', () => {
    expect(buttons('grey').length).toBeGreaterThan(20);
    expect(buttons('grey').filter(b => b.svg).map(b => b.tag)).toEqual([]);
  });
});
