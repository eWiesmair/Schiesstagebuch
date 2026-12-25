// HANDOFF.md bleibt kurz (CLAUDE.md, Abschnitt „Handoff-Protokoll“): nur der aktuelle Stand, Dauerhaftes nach docs/.
// Schlägt dieser Test fehl: Dauerhaftes nach docs/Entscheidungen.md, Offenes nach docs/Offene-Themen.md übertragen und
// ältere Themen streichen – nicht die Grenze anheben.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const MAX_LINES = 80;
const MAX_BYTES = 8 * 1024;

describe('HANDOFF.md', () => {
  const content = readFileSync(new URL('../HANDOFF.md', import.meta.url));

  it(`hat höchstens ${MAX_LINES} Zeilen`, () => {
    expect(content.toString('utf8').trimEnd().split('\n').length).toBeLessThanOrEqual(MAX_LINES);
  });

  it(`ist höchstens ${MAX_BYTES / 1024} KB groß`, () => {
    expect(content.length).toBeLessThanOrEqual(MAX_BYTES);
  });
});
