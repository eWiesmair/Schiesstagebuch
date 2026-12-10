import { describe, expect, it } from 'vitest';
import {
  buildExportFilename, compareAlphanumeric, escapeHtml, formatGermanDate, formatGermanDecimal, formatHitFactor, formatSeconds, formatShortDate, sortByName
} from '../src/js/core/format.js';

describe('Formatierung', () => {
  it('formatiert Zahlen mit Komma und einer Nachkommastelle', () => {
    expect(formatGermanDecimal(8.85)).toBe('8,8'); // toFixed-Rundung wie bisher
    expect(formatGermanDecimal(44)).toBe('44,0');
    expect(formatGermanDecimal(undefined)).toBe('0,0');
  });

  it('formatiert Datumsangaben', () => {
    expect(formatGermanDate('2026-03-05')).toBe('05. MÄR 2026');
    expect(formatGermanDate('kaputt')).toBe('DATUM WÄHLEN');
    expect(formatShortDate('2026-03-05')).toBe('05.03.2026');
    expect(formatShortDate('')).toBe('–');
  });

  it('formatiert Hit Factor und Zeit', () => {
    expect(formatHitFactor(3.45678)).toBe('3,4568');
    expect(formatHitFactor(null)).toBe('–');
    expect(formatSeconds(18.5)).toBe('18,50');
    expect(formatSeconds('')).toBe('–');
  });

  it('escaped HTML-Sonderzeichen', () => {
    expect(escapeHtml('<b a="1">&</b>')).toBe('&lt;b a=&quot;1&quot;&gt;&amp;&lt;/b&gt;');
    expect(escapeHtml(null)).toBe('');
  });

  it('erzeugt sichere Dateinamen für den PNG-Export', () => {
    expect(buildExportFilename({ date: '2026-11-02', weaponName: 'CZ SHADOW 2 - 9×19', distance: '15m' }))
      .toBe('2026-11-02_CZ-SHADOW-2-9x19_15m.png');
    expect(buildExportFilename({ date: '', weaponName: 'Größe Waffe', distance: '' }))
      .toBe('training_Groesse-Waffe_Distanz.png');
  });

  it('sortiert alphanumerisch (Zahlen natürlich, Groß-/Kleinschreibung egal)', () => {
    expect(['LP 10', 'lp 2', 'Ärmel', 'Anker', 'LP 1'].sort(compareAlphanumeric)).toEqual(['Anker', 'Ärmel', 'LP 1', 'lp 2', 'LP 10']);
    const list = [{ name: 'Stand 10' }, { name: 'stand 9' }, { name: 'Alpen' }];
    expect(sortByName(list).map(x => x.name)).toEqual(['Alpen', 'stand 9', 'Stand 10']);
    expect(list[0].name).toBe('Stand 10'); // Original unverändert
    expect(sortByName(null)).toEqual([]);
  });
});
