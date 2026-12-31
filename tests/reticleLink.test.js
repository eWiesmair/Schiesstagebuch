// KI-Absehen: Absehen-Link lesen, vorhandenes Absehen ergänzen, Auftrag mit beiden Links (core/reticleLink.js). Nur erfundene Absehen,
// die Maße ähneln einem Absehen mit Windpunkten und Lückenkreis (Fall der Nutzerdaten, ohne Herstellernamen).
import { describe, expect, it } from 'vitest';
import { buildOpticInstructions, extractOpticLink, mergeOpticValues, parseOpticLink } from '../src/js/core/opticLink.js';
import { hasReticleDrawing, linkOptics, sanitizeReticle, toCatalogReticle, withReticle } from '../src/js/core/ownReticles.js';
import { builtInByName, extractReticleLink, findMatchingReticle, isReticleLink, mergeReticleValues, parseReticleLink } from '../src/js/core/reticleLink.js';
import { sanitizeOptic } from '../src/js/core/optics.js';
import { ownDrawable, reticlePreviewSvg } from '../src/js/core/ballistics/reticleDraw.js';

const LINK = '#absehen?v=1&name=Test%20RW-2&hersteller=Testwerk&einheit=mil&strich=1&unten=12&zahlen=2&seite=1&seitebis=10&fein=0.5&feinab=4'
  + '&wind=1-2:1-2;3-4:1-3;5-6:1-4;7-10:1-5;11-12:1-6&wpunkt=0.08&wpunkt2=0.15&punkt=0.15&frei=0.5&kreis=1.4&kreisstrich=0.2&kreisform=luecken'
  + '&balkenseite=14&balkenunten=14&balkenbreite=1&linie=ja&quelle=https%3A%2F%2Fwww.example.com%2Fabsehen';
const values = (query) => parseReticleLink(`#absehen?name=X&${query}`);

describe('Absehen-Link lesen', () => {
  it('liest alle Angaben', () => {
    const r = parseReticleLink(LINK);
    expect(r).toMatchObject({ ok: true, dropped: [], source: 'example.com' });
    expect(r.values).toEqual({
      name: 'Test RW-2', maker: 'Testwerk', unit: 'mrad', ringShape: 'cross', postLine: true, source: 'example.com (KI)',
      step: 1, down: 12, labelStep: 2, sideStep: 1, side: 10, sideFine: 0.5, sideFineFrom: 4, windDot: 0.08, windDotEven: 0.15, dot: 0.15, gap: 0.5,
      ring: 1.4, ringWidth: 0.2, postSide: 14, postDown: 14, postWidth: 1,
      windRows: [1, 2].map(drop => ({ drop, dots: [1, 2] })).concat([3, 4].map(drop => ({ drop, dots: [1, 2, 3] })), [5, 6].map(drop => ({ drop, dots: [1, 2, 3, 4] })),
        [7, 8, 9, 10].map(drop => ({ drop, dots: [1, 2, 3, 4, 5] })), [11, 12].map(drop => ({ drop, dots: [1, 2, 3, 4, 5, 6] })))
    });
  });

  it('Fallpunkte, Hufeisen und MOA', () => {
    expect(values('einheit=moa&fall=4=1.63;5=2.76;3.9&kreisform=hufeisen&linie=nein').values)
      .toMatchObject({ unit: 'moa', ringShape: 'open', postLine: false, drops: [{ label: '4', value: 1.63 }, { label: '5', value: 2.76 }, { label: '', value: 3.9 }] });
  });

  it('ungültige Werte werden genannt, Maße ohne Einheit ausgelassen', () => {
    expect(values('einheit=mrad&strich=0&kreis=abc&kreisform=eckig&wind=x').dropped).toEqual(['Kreis: Form', 'Höhe: Strich alle', 'Kreis-Ø', 'Windpunkte']);
    expect(values('strich=1&unten=10')).toMatchObject({ ok: true, values: { name: 'X' }, dropped: ['Maße (Einheit fehlt)'] });
    expect(values('einheit=zoll').dropped).toEqual(['Einheit']);
  });

  it('ohne Namen oder mit neuerer Version: Meldung', () => {
    expect(parseReticleLink('#absehen?v=1&einheit=mrad')).toEqual({ ok: false, error: 'Der Absehen-Link enthält keinen Namen.' });
    expect(parseReticleLink('#absehen?v=9&name=X').ok).toBe(false);
  });

  it('erkennt den Link auch in einer KI-Antwort mit Optik-Link', () => {
    const answer = `**Optik**\n[Im Schießtagebuch anlegen](https://example.org/S.html#optik?v=1&name=O&absehen=Test%20RW-2)\n\n`
      + `[Absehen im Schießtagebuch anlegen](https://example.org/S.html${LINK})`;
    expect(isReticleLink(LINK)).toBe(true);
    expect(extractReticleLink(answer)).toBe(LINK);
    expect(extractOpticLink(answer)).toBe('#optik?v=1&name=O&absehen=Test%20RW-2');
  });
});

describe('Absehen aus dem Link speichern und verbinden', () => {
  const { values: v } = parseReticleLink(LINK);

  it('neu: alle Werte der KI markiert, ungeprüft; ergibt eine Zeichnung', () => {
    const { rec, changed } = mergeReticleValues(null, v);
    expect(changed).toEqual(expect.arrayContaining(['name', 'unit', 'windRows', 'ringShape', 'postLine', 'source']));
    expect(changed).not.toContain('verified');
    const saved = sanitizeReticle({ ...rec, id: 'ret_t' });
    expect(saved).toMatchObject({ verified: false, windRows: { length: 12 }, ringShape: 'cross' });
    expect(hasReticleDrawing(saved)).toBe(true);
    expect(toCatalogReticle(saved)).toMatchObject({ own: saved, unit: 'mrad', holdMarks: true });
    expect(reticlePreviewSvg(ownDrawable(saved), 'x')).toContain('<svg');
  });

  it('vorhanden: Name bleibt, nur Abweichungen markiert, wieder ungeprüft', () => {
    const base = sanitizeReticle({ ...mergeReticleValues(null, v).rec, id: 'ret_t', name: 'test rw-2', verified: true });
    expect(mergeReticleValues(base, v)).toEqual({ rec: base, changed: [] });
    const { rec, changed } = mergeReticleValues(base, { ...v, down: 14 });
    expect(changed).toEqual(['down']);
    expect(rec).toMatchObject({ name: 'test rw-2', down: 14, verified: false });
    expect(findMatchingReticle([base], 'Test RW 2')).toBe(base);
  });

  it('eingebaute Absehen legt der Link nicht an', () => {
    expect(builtInByName('vpa-2')).toMatchObject({ id: expect.any(String) });
    expect(builtInByName('VPA-2 MIL')).toBe(builtInByName('VPA-2'));
    expect(builtInByName('Test RW-2')).toBeNull();
  });

  it('Reihenfolge egal: Optik zuerst oder Absehen zuerst ergibt dieselbe Verknüpfung', () => {
    const reticle = sanitizeReticle({ ...mergeReticleValues(null, v).rec, id: 'ret_t' });
    const optic = parseOpticLink('#optik?v=1&name=Testoptik%201-10x28&ebene=ffp&einheit=mrad&klick=0.1&absehen=Test%20RW-2');
    // Absehen zuerst: der Optik-Link findet es über den Namen
    const first = sanitizeOptic({ ...mergeOpticValues(null, optic.values, [reticle]).rec, id: 'o1' });
    expect(first.reticleId).toBe('ret_t');
    // Optik zuerst: nur der Name steht, das Speichern des Absehens verknüpft
    const before = sanitizeOptic({ ...mergeOpticValues(null, optic.values, []).rec, id: 'o1' });
    expect(before.reticleId).toBe('');
    const { optics, linked } = linkOptics([before], reticle, [reticle]);
    expect(linked).toEqual(['Testoptik 1-10x28']);
    expect(withReticle(optics[0], [reticle]).reticle).toMatchObject({ id: 'ret_t', own: reticle });
  });
});

describe('KI-Auftrag mit Absehen-Link', () => {
  const text = buildOpticInstructions('https://example.org/Schiesstagebuch.html', ['Eigenes A-1']);

  it('Absehen-Link mit allen Angaben, die die App liest', () => {
    const link = text.match(/^https:\/\/example\.org\/Schiesstagebuch\.html(#absehen\?\S+)$/m)[1];
    const keys = [...new URLSearchParams(link.slice('#absehen?'.length)).keys()];
    expect(keys.sort()).toEqual(['v', 'name', 'hersteller', 'einheit', 'strich', 'unten', 'oben', 'zahlen', 'seite', 'seitebis', 'seiteab', 'fein', 'feinab',
      'fall', 'wind', 'wpunkt', 'wpunkt2', 'punkt', 'frei', 'kreis', 'kreisstrich', 'kreisform', 'balkenseite', 'balkenunten', 'balkenoben', 'balkenbreite', 'linie', 'quelle'].sort());
    expect(text).toContain('[Absehen im Schießtagebuch anlegen](LINK2)');
  });

  it('nennt eigene Absehen, verbietet Abmessen und verlangt denselben Namen', () => {
    expect(text).toContain('Eigenes A-1');
    expect(text).toContain('Miss nichts aus einem Bild ab');
    expect(text).toContain('Name des Absehens ist in beiden Links gleich');
    // Bauteile ohne Maß nennt die KI, statt sie still wegzulassen (Nutzer 2026-12-31: Leuchtpunkt fehlte)
    expect(text).toContain('Mittelpunkt (auch Leuchtpunkt');
    expect(text).toMatch(/Ist ein Bauteil im Absehen zu sehen, aber nicht bemaßt, nennst du es mit den fehlenden Maßen unter „Nicht gefunden“/);
    expect(buildOpticInstructions('https://example.org/S.html')).not.toContain('schon angelegt');
  });
});
