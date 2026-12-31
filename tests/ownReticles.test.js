import { describe, expect, it } from 'vitest';
import { availableModes, defaultMode, elevationMarks, holdOutput, opticReticle } from '../src/js/core/ballistics/hold.js';
import { drawableReticle, markOutside, outsideAdvice, ownDrawable, reticleExtent, reticlePreviewSvg, reticleSvg, reticleViews, viewFrame } from '../src/js/core/ballistics/reticleDraw.js';
import { mergeOpticValues } from '../src/js/core/opticLink.js';
import { sanitizeOptic } from '../src/js/core/optics.js';
import {
  copyBuiltIn, describeReticle, findReticleByName, formatDrops, formatWindRows, hasReticleDrawing, linkOptics, opticReticleLabel, ownReticleOf, parseDrops, parseWindRows,
  sanitizeReticle, sanitizeReticleList, withReticle
} from '../src/js/core/ownReticles.js';
import { RETICLES } from '../src/js/core/reticles.js';

// Erfundenes Absehen: Höhe nur ganze Striche, Seite ab 4 auch halbe, Windpunkte wie ein Baum
const TREE = sanitizeReticle({
  id: 'ret_tree', name: 'Muster MR-2', maker: 'Beispiel', unit: 'mrad', step: 1, down: 12, sideStep: 1, side: 10, sideFine: 0.5, sideFineFrom: 4, labelStep: 2,
  windRows: parseWindRows('1–2: 1–2; 3–4: 1–3; 11–12: 1–6').rows, windDot: 0.08, windDotEven: 0.15, ring: 1.4, ringWidth: 0.2, ringShape: 'cross', dot: 0.15, gap: 0.5,
  postSide: 14, postDown: 14, postWidth: 1, postLine: true
});
const DROPS = sanitizeReticle({ id: 'ret_drops', name: 'Muster BDC', unit: 'moa', drops: [{ label: '3', value: 2.5 }, { label: '4', value: 5 }] });
const LIST = [TREE, DROPS];
const optic = (more) => sanitizeOptic({ id: 'opt_1', name: 'Testoptik', focalPlane: 'ffp', unit: 'mrad', clickValue: 0.1, ...more });
const count = (svg, tag) => (svg.match(new RegExp(`<${tag} `, 'g')) || []).length;

describe('Eigenes Absehen: Datensatz', () => {
  it('ohne Namen verworfen, Werte außerhalb des Bereichs leer, Listen geordnet und ohne Doppelte', () => {
    expect(sanitizeReticle({ step: 1 })).toBeNull();
    const r = sanitizeReticle({ name: ' A ', unit: 'cm', step: -1, down: '9,5', ringShape: 'x', verified: 'ja', drops: [{ value: 5 }, { value: 2, label: 'drei' }, { value: 5 }, { value: 'x' }], windRows: [{ drop: 3, dots: [2, 1, 2] }, { drop: 1, dots: [] }] });
    expect(r).toMatchObject({ name: 'A', unit: 'mrad', step: null, down: 9.5, ringShape: 'full', verified: false, drops: [{ label: 'drei', value: 2 }, { label: '', value: 5 }], windRows: [{ drop: 3, dots: [1, 2] }] });
    expect(r.id).toMatch(/^ret_/);
    expect(sanitizeReticle(r)).toEqual(r); // stabil
  });

  it('zu viele Striche: Teilung verworfen', () => {
    expect(sanitizeReticle({ name: 'A', step: 0.05, down: 100 }).step).toBeNull();
    expect(sanitizeReticle({ name: 'A', step: 0.2, down: 20 }).step).toBe(0.2);
  });

  it('Liste nach Namen, gleiche Namen nur einmal', () => {
    expect(sanitizeReticleList([{ name: 'B' }, { name: 'a' }, { name: 'b' }]).map(r => r.name)).toEqual(['a', 'B']);
  });

  it('Untertitel', () => {
    expect(describeReticle(TREE)).toBe('mrad · Skala bis 12');
    expect(describeReticle(DROPS)).toBe('MOA · 2 Fallpunkte');
    expect(describeReticle(sanitizeReticle({ name: 'A' }))).toBe('mrad · ohne Maße');
  });
});

describe('Textformen im Formular', () => {
  it('Fallpunkte: „Zahl = Tiefe“ oder nur die Tiefe, hin und zurück', () => {
    const { drops } = parseDrops('4 = 1,63; 5=2.76\n4,25');
    expect(drops).toEqual([{ label: '4', value: 1.63 }, { label: '5', value: 2.76 }, { label: '', value: 4.25 }]);
    expect(formatDrops(drops)).toBe('4 = 1,63; 5 = 2,76; 4,25');
    expect(parseDrops(formatDrops(drops)).drops).toEqual(drops);
    expect(parseDrops('')).toEqual({ drops: [] });
    expect(parseDrops('4 = viel').error).toBe('4 = viel');
    expect(parseDrops('1; 2 = 1').error).toContain('doppelt');
  });

  it('Windpunkte: Bereiche ganzer Zahlen und einzelne Punkte, hin und zurück', () => {
    const { rows } = parseWindRows('1-2: 1–4; 3,5: 0,65/1,33');
    expect(rows).toEqual([{ drop: 1, dots: [1, 2, 3, 4] }, { drop: 2, dots: [1, 2, 3, 4] }, { drop: 3.5, dots: [0.65, 1.33] }]);
    expect(formatWindRows(rows)).toBe('1–2: 1–4; 3,5: 0,65/1,33');
    expect(formatWindRows(TREE.windRows)).toBe('1–2: 1–2; 3–4: 1–3; 11–12: 1–6');
    ['1–2', 'a: 1', '1: 4–2', '1: 1; 1: 2', '1: 1: 2', '1,5–3: 1'].forEach(text => expect(parseWindRows(text).error, text).toBeTruthy());
  });
});

describe('Optik und eigenes Absehen', () => {
  const linked = optic({ reticleId: 'ret_tree', reticleName: 'Muster MR-2' });

  it('Optik behält Verweis und Namen; gelöschtes Absehen → nur der Name', () => {
    expect(linked).toMatchObject({ reticleId: 'ret_tree', reticleName: 'Muster MR-2' });
    expect(optic({ reticleId: 'unbekannt', reticleName: 'X' }).reticleId).toBe('');
    expect(withReticle(linked, LIST).reticle.own).toBe(TREE);
    expect(withReticle(linked, [])).toBe(linked);
    expect(opticReticleLabel(linked, LIST)).toBe('Muster MR-2 (Beispiel)');
    expect(opticReticleLabel(linked, [])).toBe('Muster MR-2');
    expect(opticReticle(withReticle(linked, []))).toMatchObject({ name: 'Muster MR-2', holdMarks: null, unverified: false });
  });

  it('auf zwei Geräten angelegt: andere ID, gleicher Name → trotzdem gefunden', () => {
    expect(ownReticleOf(optic({ reticleId: 'ret_anders', reticleName: 'muster mr2' }), LIST)).toBe(TREE);
    expect(ownReticleOf(optic({ reticleId: 'vpa2' }), LIST)).toBeNull();
  });

  it('nach dem Speichern: Namen nachführen, Optiken mit nur diesem Namen verknüpfen', () => {
    const list = [
      linked, optic({ id: 'opt_2', name: 'Zweite', reticleName: 'MUSTER MR 2' }), optic({ id: 'opt_3', name: 'MOA', unit: 'moa', reticleName: 'Muster MR-2' }),
      optic({ id: 'opt_4', name: 'Katalog', reticleId: 'vpa2' }), optic({ id: 'opt_5', name: 'Anderes', reticleId: 'ret_drops', reticleName: 'Muster MR-2' })
    ];
    const res = linkOptics(list, TREE, LIST);
    expect(res.linked).toEqual(['Zweite']);
    expect(res.optics.map(o => o.reticleId)).toEqual(['ret_tree', 'ret_tree', '', 'vpa2', 'ret_drops']);
    expect(linkOptics(res.optics, TREE, LIST).optics).toBe(res.optics); // nichts zu tun
    expect(linkOptics([linked], { ...TREE, name: 'Neu' }, LIST).optics[0]).toMatchObject({ reticleId: 'ret_tree', reticleName: 'Neu' });
  });

  it('Optik-Link der KI: Name eines eigenen Absehens wird ausgewählt, eingebautes hat Vorrang', () => {
    const values = { name: 'Neue Optik', unit: 'mrad', reticleName: 'muster MR 2' };
    expect(mergeOpticValues(null, values, LIST).rec).toMatchObject({ reticleId: 'ret_tree', reticleName: 'Muster MR-2' });
    expect(mergeOpticValues(null, { ...values, unit: 'moa' }, LIST).rec).toMatchObject({ reticleId: '', reticleName: 'muster MR 2' });
    expect(mergeOpticValues(optic({ reticleId: 'ret_weg', reticleName: 'Weg' }), { reticleName: 'Anderes' }, LIST).rec).toMatchObject({ reticleId: '', reticleName: 'Anderes' });
  });

  it('Name suchen: Einheit muss passen, wenn angegeben', () => {
    expect(findReticleByName(LIST, 'muster-bdc', 'moa')).toBe(DROPS);
    expect(findReticleByName(LIST, 'muster-bdc', 'mrad')).toBeNull();
    expect(findReticleByName(LIST, '')).toBeNull();
  });
});

describe('Rechnen und Zeichnen', () => {
  const o = withReticle(optic({ reticleId: 'ret_tree', reticleName: 'Muster MR-2', turretCaps: true }), LIST);

  it('Haltemarken wie beim eingebauten: Modus, Striche nur dort, wo es sie gibt; ungeprüft gemeldet', () => {
    expect(opticReticle(o)).toMatchObject({ name: 'Muster MR-2', unit: 'mrad', focalPlane: 'ffp', holdMarks: true, unverified: true });
    expect(opticReticle(withReticle(o, [{ ...TREE, verified: true }])).unverified).toBe(false);
    expect(defaultMode(o)).toBe('reticle');
    expect(availableModes(o)).toContain('combined');
    // Höhe nur ganze mrad, obwohl die Seite halbe Striche hat
    expect(elevationMarks(o)).toEqual({ below: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], above: [] });
    const out = holdOutput({ range: 200, upMrad: 2.7, rightMrad: 0 }, o, { mode: 'combined', holdLimit: 6 });
    expect(out.elevation).toMatchObject({ value: 2, turret: { clicks: 7, onMark: true } });
  });

  it('Fallpunkte auch in MOA: Marken und nächster Punkt', () => {
    const moa = withReticle(optic({ unit: 'moa', clickValue: 0.25, reticleId: 'ret_drops', reticleName: 'Muster BDC' }), LIST);
    expect(elevationMarks(moa).below).toEqual([2.5, 5]);
    const out = holdOutput({ range: 200, upMrad: 5 / 3.43775, rightMrad: 0 }, moa, { mode: 'reticle' });
    expect(out.elevation.bdc.name).toBe('Fallpunkt 4');
  });

  it('ohne Maße: Hilfsraster in der Einheit des Absehens, kein Runden', () => {
    const bare = withReticle(optic({ reticleId: 'ret_x', reticleName: 'Leer' }), [sanitizeReticle({ id: 'ret_x', name: 'Leer', unit: 'moa' })]);
    expect(drawableReticle(bare)).toMatchObject({ kind: 'grid', unit: 'moa', name: 'Leer' });
    expect(opticReticle(bare).holdMarks).toBeNull();
    expect(elevationMarks(bare)).toBeNull();
    expect(ownDrawable(sanitizeReticle({ name: 'Leer' }))).toBeNull();
  });

  it('Zeichnung: Windpunkte, Ring mit vier Lücken, Reichweite und Ansichten', () => {
    const d = drawableReticle(o);
    expect(d.kind).toBe('own');
    expect(reticleExtent(d)).toEqual({ up: null, down: 12, side: 10 });
    const svg = reticlePreviewSvg(d, 'x');
    expect(svg).toContain('data-kind="own"');
    // 2 Reihen × 4, 2 × 6, 2 × 12 Punkte und die Mitte
    expect(count(svg, 'circle')).toBeGreaterThanOrEqual(8 + 12 + 24 + 1);
    expect(reticleViews(d).map(v => v.key)).toEqual(['auto', 'all']);
    expect(viewFrame(d, 'all').half).toBeGreaterThan(14);
    expect(viewFrame(d, 'auto', { x: 0, y: 3 }).half).toBeLessThan(viewFrame(d, 'all').half);
  });

  it('Name und Fallpunkt-Zahl aus fremden Daten sind im SVG maskiert', () => {
    const bad = sanitizeReticle({ name: '<b>"x"', drops: [{ label: '<i>', value: 2 }] });
    const svg = reticleSvg(ownDrawable(bad), { half: 5, id: 'x' });
    expect(svg).not.toMatch(/<b>|<i>/);
    expect(svg).toContain('&lt;i&gt;');
  });

  it('Haltepunkt außerhalb: Hinweis auch ohne Vergrößerung und bei Höhe nach oben', () => {
    const d = drawableReticle(o);
    expect(markOutside(d, { x: 0, y: 13 })).toBe(true);
    const out = holdOutput({ range: 900, upMrad: 13, rightMrad: 0 }, o, { mode: 'reticle' });
    expect(outsideAdvice(d, out, o)).toBe('Haltepunkt außerhalb der Teilung – „Kombiniert“ ab 10 Klicks am Turm');
  });
});

describe('Als Kopie bearbeiten', () => {
  it('jedes eingebaute Absehen ergibt einen gültigen, zeichenbaren und ungeprüften Datensatz mit freiem Namen', () => {
    RETICLES.forEach(r => {
      const copy = copyBuiltIn(r.id, []);
      expect(copy, r.id).toMatchObject({ name: `${r.name} (Kopie)`, maker: r.maker, unit: r.unit, verified: false });
      expect(copy.id).toMatch(/^ret_/);
      expect(hasReticleDrawing(copy), r.id).toBe(true);
      expect(copyBuiltIn(r.id, [copy]).name).toBe(`${r.name} (Kopie 2)`);
    });
    expect(copyBuiltIn('fehlt', [])).toBeNull();
  });

  it('die Kopie hält auf denselben Strichen wie das Original', () => {
    ['vpa2', 'vco1-mil'].forEach(id => {
      const copy = copyBuiltIn(id, []);
      const own = withReticle(optic({ reticleId: copy.id }), [copy]);
      expect(elevationMarks(own), id).toEqual(elevationMarks(optic({ reticleId: id })));
    });
  });
});
