import { describe, expect, it } from 'vitest';
import {
  buildExportFilename, cleanIsoDate, compareAlphanumeric, escapeHtml, formatCount, formatFixed, formatGermanDate, formatGermanDecimal, formatHitFactor, formatMm1, formatUpTo, formatPlain,
  formatSeconds, formatShortDate, isIsoDate, sortByName
} from '../src/js/core/format.js';

describe('Formatierung', () => {
  it('formatFixed: feste Stellen, Komma, echtes Minus, gerundete Null ohne Vorzeichen', () => {
    expect(formatFixed(1.23)).toBe('1,2');
    expect(formatFixed(-1.25, 2)).toBe('−1,25');
    expect(formatFixed(-0.04)).toBe('0,0'); // nicht „−0,0“
    expect(formatFixed(-0.4, 0)).toBe('0');
    expect(formatFixed(812.6, 0)).toBe('813');
    expect(formatFixed(0, 3)).toBe('0,000');
  });

  it('formatPlain: Eingabewert wie gespeichert mit Komma, fehlend → leer', () => {
    expect(formatPlain(0.1)).toBe('0,1');
    expect(formatPlain(406)).toBe('406');
    expect(formatPlain(-2.5)).toBe('-2,5');
    expect(formatPlain(null)).toBe('');
    expect(formatPlain(undefined)).toBe('');
    expect(formatPlain('')).toBe('');
  });

  it('formatUpTo: höchstens n Nachkommastellen, ohne überflüssige Nullen', () => {
    expect(formatUpTo(420, 2)).toBe('420');
    expect(formatUpTo(56.3, 2)).toBe('56,3');
    expect(formatUpTo(3.014, 2)).toBe('3,01');
  });

  it('formatMm1: auf eine Nachkommastelle gerundet, ohne feste Stellen', () => {
    expect(formatMm1(12)).toBe('12');
    expect(formatMm1(12.46)).toBe('12,5');
    expect(formatMm1(-3.04)).toBe('-3');
  });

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
    expect(escapeHtml(undefined)).toBe('');
    // Zahlen bleiben erhalten (früher wurde 0 zu einem leeren Text)
    expect(escapeHtml(0)).toBe('0');
    expect(escapeHtml(12.5)).toBe('12.5');
  });

  it('Anzahl mit Tausenderpunkt, überall gleich', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1000)).toBe('1.000');
    expect(formatCount(12345)).toBe('12.345');
    expect(formatCount(1234567)).toBe('1.234.567');
    expect(formatCount(null)).toBe('0');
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

describe('cleanIsoDate', () => {
  it('lässt nur einen ISO-Tag durch (Leerzeichen am Rand entfernt)', () => {
    expect(cleanIsoDate('2026-12-20')).toBe('2026-12-20');
    expect(cleanIsoDate(' 2026-12-20 ')).toBe('2026-12-20');
    expect(cleanIsoDate('20.12.2026')).toBe('');
    expect(cleanIsoDate('2026-12-20T10:00')).toBe('');
    expect(cleanIsoDate(null)).toBe('');
    expect(cleanIsoDate(20261220)).toBe('');
  });
});

describe('isIsoDate', () => {
  it('erkennt nur Zeichenketten der Form JJJJ-MM-TT', () => {
    expect(isIsoDate('2026-12-20')).toBe(true);
    expect(isIsoDate('2026-12-20T10:00')).toBe(false);
    expect(isIsoDate('20.12.2026')).toBe(false);
    expect(isIsoDate('')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
    expect(isIsoDate(20261220)).toBe(false);
  });
});
