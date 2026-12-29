import { describe, expect, it } from 'vitest';
import {
  buildDopeCard, dopeCardFilename, dopeCardHtml, layoutDopeCard, renderDopeCardTo
} from '../src/js/core/ballistics/dopeCard.js';
import { OPTIC_CATALOG, sanitizeOptic } from '../src/js/core/optics.js';
import { MOA_PER_MRAD } from '../src/js/core/shotPlot.js';

// Erfundene Optiken und Zeilen (Form wie computeShots)
const MRAD = sanitizeOptic({ id: 'opt_t', name: 'Testoptik', focalPlane: 'ffp', unit: 'mrad', clickValue: 0.1, reticleName: 'Eigenes' });
const MOA = sanitizeOptic({ id: 'opt_m', name: 'Testoptik MOA', focalPlane: 'ffp', unit: 'moa', clickValue: 0.25, reticleName: 'Eigenes' });
const PRISM = sanitizeOptic({ ...OPTIC_CATALOG.find(c => c.catalogId === 'vo-paragon-1x18-prism'), id: 'opt_p' }); // nur halten
const RANGER = sanitizeOptic({ ...OPTIC_CATALOG.find(c => c.catalogId === 'steiner-ranger6-3-18x56'), id: 'opt_r' }); // Zero-Stop 7,4
const row = (range, upMrad, rightMrad, velocity = 700, energyJ = 2000) => ({ range, upMrad, rightMrad, velocity, energyJ });
const DATE = new Date(2026, 11, 18, 9, 30);
const WEATHER = { tempC: 6, pressureHpa: 968.4, humidity: 82, source: 'online', at: '14:30' };

const base = (over = {}) => buildDopeCard({
  title: 'Testbüchse · Testoptik · Testmunition',
  zeroM: 100,
  weather: WEATHER,
  wind: { speed: 4, clock: 3 },
  lookAngleDeg: 0,
  date: DATE,
  optic: MRAD,
  ranges: [100, 200, 300],
  rows: [row(100, 0, 0.4), row(200, 1.23, 0.82), null],
  calm: [row(100, 0, 0.02), row(200, 1.23, 0.05), null],
  perMs: [row(100, 0, 0.12), row(200, 1.23, 0.26), null],
  ...over
});

describe('Schusstafel zum Mitnehmen: Inhalt', () => {
  it('Kopf: Kombination, Fleck, Wetter mit Quelle, Wind, Datum', () => {
    const card = base();
    expect(card.title).toBe('Testbüchse · Testoptik · Testmunition');
    expect(card.meta).toEqual(['Fleck 100 m', '6 °C · 968 hPa · 82 % (Open-Meteo.com 14:30)', 'Wind 4,0 m/s voll von rechts (3 Uhr)', '18.12.2026']);
    expect(base({ weather: { ...WEATHER, humidity: null, source: 'zero' }, wind: { speed: 0, clock: 3 }, lookAngleDeg: -8 }).meta)
      .toEqual(['Fleck 100 m', '6 °C · 968 hPa (Fleck-Wetter)', 'kein Wind', 'Winkel −8°', '18.12.2026']);
    expect(base({ weather: { ...WEATHER, source: 'own' }, zeroM: null }).meta[0]).toBe('6 °C · 968 hPa · 82 %');
    expect(base({ direction: 'Richtung O 92° · 48° N' }).meta.slice(-2)).toEqual(['Richtung O 92° · 48° N', '18.12.2026']);
    expect(base({ trued: 'abgeglichen 08.11.2026 (V0 310 m/s)' }).meta.slice(0, 2)).toEqual(['Fleck 100 m', 'abgeglichen 08.11.2026 (V0 310 m/s)']);
  });

  it('Spalten: m · Höhe Klicks · Höhe mrad · Seite Klicks · je 1 m/s · m/s · J', () => {
    const card = base();
    expect(card.columns).toEqual(['m', 'Höhe Kl.', 'Höhe mrad', 'Seite Kl.', 'je 1 m/s mrad', 'm/s', 'J']);
    expect(card.body[0]).toEqual(['100', '0', '0,0', 'R4', '0,10', '700', '2000']);
    expect(card.body[1]).toEqual(['200', '▲12', '1,2', 'R8', '0,21', '700', '2000']);
    // Entfernung nicht erreicht
    expect(card.body[2]).toEqual(['300', '–', '–', '–', '–', '–', '–']);
    expect(card.stopped).toBe(false);
  });

  it('„je 1 m/s“ zählt nur den Wind (ohne Drall-Abdrift), auch bei Wind von links', () => {
    const card = base({ perMs: [row(100, 0, -0.08), row(200, 1.23, -0.16), null] });
    expect(card.body.map(r => r[4])).toEqual(['0,10', '0,21', '–']);
    expect(base({ calm: null }).body[0][4]).toBe('–');
  });

  it('MOA-Optik: Werte und Spalten in MOA, Klicks mit 1/4 MOA', () => {
    const card = base({ optic: MOA });
    expect(card.columns[2]).toBe('Höhe MOA');
    expect(card.columns[4]).toBe('je 1 m/s MOA');
    expect(card.body[1][1]).toBe(`▲${Math.round((1.23 * MOA_PER_MRAD) / 0.25)}`);
    expect(card.body[1][4]).toBe((0.21 * MOA_PER_MRAD).toFixed(2).replace('.', ','));
    expect(card.foot[0]).toMatch(/^Klick 0,25 MOA/);
  });

  it('Zero-Stop: Anschlag mit „+“ und Hinweis in der Fußzeile', () => {
    const card = base({ optic: RANGER, rows: [row(100, 0, 0), row(200, 9, 0), null] });
    expect(card.body[1][1]).toBe(`▲${Math.round(7.4 / RANGER.clickValue)}+`);
    expect(card.stopped).toBe(true);
    expect(card.foot[1]).toContain('Zero-Stop');
    expect(base().foot[1]).not.toContain('Zero-Stop');
  });

  it('ohne Optik: Winkel in mrad, keine Klicks', () => {
    const card = base({ optic: null });
    expect(card.body[1].slice(0, 4)).toEqual(['200', '–', '1,2', '–']);
    expect(card.foot[0]).toMatch(/^ohne Klickwert/);
  });

  it('Datum und Dateiname', () => {
    expect(dopeCardFilename('Testbüchse · Testoptik 3–15×50', DATE)).toBe('2026-12-18_Schusstafel_Testbuechse-Testoptik-3-15x50.png');
    expect(dopeCardFilename('', DATE)).toBe('2026-12-18_Schusstafel.png');
  });
});

describe('Schusstafel zum Mitnehmen: Druck und Bild', () => {
  it('Druckblatt: Text maskiert, alle Zeilen', () => {
    const html = dopeCardHtml(base({ title: 'Büchse <A&B>' }));
    expect(html).toContain('<h1>Büchse &lt;A&amp;B&gt;</h1>');
    expect(html.match(/<tr>/g)).toHaveLength(4);
    expect(html).toContain('<th>je 1 m/s mrad</th>');
    expect(html).toContain('<td>R8</td>');
  });

  it('Bild: Höhe wächst mit den Zeilen, alle Zellen werden gezeichnet', () => {
    const texts = [];
    const ctx = {
      font: '',
      measureText: (t) => ({ width: String(t).length * 14 }),
      fillRect: () => {},
      fillText: (t) => texts.push(t)
    };
    const small = base();
    const big = base({ ranges: Array.from({ length: 12 }, (_, i) => 100 + i * 50), rows: Array(12).fill(row(100, 1, 0.5)) });
    const a = layoutDopeCard(ctx, small);
    const b = layoutDopeCard(ctx, big);
    expect(a.width).toBe(1080);
    expect(b.height).toBeGreaterThan(a.height + 8 * a.rowH);
    expect(a.colW.reduce((s, w) => s + w, 0)).toBeCloseTo(1080 - 2 * a.pad, 6);
    renderDopeCardTo(ctx, small, a);
    small.body.flat().forEach(t => expect(texts).toContain(t));
    expect(texts).toContain(small.title);
  });
});

describe('Tafel für Absehen „nur halten“ (Prisma, Entscheidung 4A)', () => {
  it('ohne Klick-Spalten: Höhe und Seite in MOA zum Halten mit Richtung', () => {
    const card = base({ optic: PRISM });
    expect(card.columns).toEqual(['m', 'Höhe MOA', 'Seite MOA', 'je 1 m/s MOA', 'm/s', 'J']);
    const k = MOA_PER_MRAD;
    expect(card.body[0]).toEqual(['100', '0', `R${(0.4 * k).toFixed(1).replace('.', ',')}`, ((0.12 - 0.02) * k).toFixed(2).replace('.', ','), '700', '2000']);
    expect(card.body[1][1]).toBe(`▲${(1.23 * k).toFixed(1).replace('.', ',')}`);
    expect(card.body[2]).toEqual(['300', '–', '–', '–', '–', '–']);
    expect(card.foot[0]).toMatch(/^Werte zum Halten \(Absehen\)/);
  });
});
