// Hilfeseiten (src/views/help.html): Beispiele, Grenzwerte und Spalten müssen zum Code passen; KI-Funktionen heißen nur „KI“ (Nutzer 2026-12-29).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadTemplate } from '../scripts/build.mjs';
import { buildWatchText, parseWatchText } from '../src/js/core/ballistics/watchExport.js';
import { parseCardLink } from '../src/js/core/cards.js';
import { MAX_ROUNDS, MAX_SHOTS_PER_ROUND, MAX_STAGES } from '../src/js/core/constants.js';
import { parseMantisCsv } from '../src/js/core/sensorCsv.js';
import { cardFromKey, splitKeyFormat } from '../src/js/core/shortCodes.js';
import { parseShotLink } from '../src/js/core/shotLink.js';
import { MAX_PLOT_MM, normalizeCaliberMm } from '../src/js/core/shotPlot.js';
import { sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { defaultTargets } from '../src/js/core/targets.js';
import { parseWatchLink } from '../src/js/core/watchLink.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const help = fs.readFileSync(path.join(root, 'src/views/help.html'), 'utf8');
const template = loadTemplate();
const section = (id) => help.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`))[0];
// Abschnitt samt Unterabschnitten (Klapp-Punkte)
const wholeSection = (id) => {
  const rest = template.slice(template.indexOf(`<section id="${id}"`));
  let depth = 0;
  for (const m of rest.matchAll(/<section\b|<\/section>/g)) {
    depth += m[0] === '</section>' ? -1 : 1;
    if (!depth) return rest.slice(0, m.index);
  }
  return rest;
};
const example = (id) => section(id).match(/data-app-link="([^"]+)"/)[1].replace(/&amp;/g, '&');
const terms = (html) => [...html.matchAll(/<dt>([^<]+)<\/dt>/g)].map(m => m[1]);
const codes = (html) => [...html.matchAll(/<code>([^<]+)<\/code>/g)].map(m => m[1]);

describe('Schnittstellen', () => {
  it('Beispiel-Links liest die App ohne Verlust', () => {
    expect(parseShotLink(example('apiShot'))).toMatchObject({ ok: true, code: 'praezision', caliberMm: 9, series: 2, dropped: 0, shots: { length: 3 } });
    expect(parseWatchLink(example('apiWatch'))).toMatchObject({ ok: true, shots: [24, 12, 32, 19], duration: 42, date: '2026-12-29' });
    expect(parseCardLink(example('apiCard'))).toEqual({ ok: true, code: 'DP-9-DS-25-P10' });
    // Kürzel der Demo-Daten: ohne angelegte Karte lesbar
    const demo = JSON.parse(fs.readFileSync(path.join(root, 'public/vorlagen/demo.json'), 'utf8'));
    const refs = { ranges: demo.customRanges, weapons: demo.customWeapons, ammo: demo.customAmmo, profiles: sanitizeScoringProfileList(demo.scoringProfiles), targets: defaultTargets() };
    expect(splitKeyFormat(codes(section('apiKey'))[0], demo.settings.shortCodes, refs)).toEqual({ key: 'DP-9-DS-25-P10', format: '3x10' });
    expect(cardFromKey('DP-9-DS-25-P10', demo.settings.shortCodes, refs)).toMatchObject({ distance: '25m', weaponId: 'demo_w_9mm' });
  });

  it('nennt alle Angaben, die der Code liest', () => {
    const read = (file) => [...new Set([...fs.readFileSync(path.join(root, 'src/js/core', file), 'utf8').matchAll(/params\.get\('(\w+)'\)/g)].map(m => m[1]))].sort();
    expect(terms(section('apiShot')).sort()).toEqual(read('shotLink.js'));
    expect(terms(section('apiWatch')).sort()).toEqual(read('watchLink.js'));
    expect(terms(section('apiCard')).sort()).toEqual(read('cards.js'));
  });

  it('nennt die Grenzwerte des Codes', () => {
    [`Höchstens ${MAX_SHOTS_PER_ROUND} Treffer`, `bis ±${MAX_PLOT_MM}`, `Runde 1 bis ${MAX_ROUNDS}`, `${normalizeCaliberMm(1)} bis ${normalizeCaliberMm(99)}`]
      .forEach(t => expect(section('apiShot')).toContain(t));
    expect(section('apiWatch')).toContain(`höchstens ${MAX_STAGES} Stages`);
  });

  it('STB1: ein Eintrag je Wert, in der Reihenfolge des Textes', () => {
    const refs = {
      weapons: [{ id: 'w', name: 'Test', calibers: ['.22 lr'], barrels: [] }],
      optics: [{ id: 'o', name: 'Optik', unit: 'mrad', clickValue: 0.1, focalPlane: 'ffp' }],
      ammo: [{ id: 'a', name: 'Test 40gr', caliber: '.22 lr', bulletWeight: '40', velocity: '327', velocityUnit: 'm/s', ballistics: { dragModel: 'kk', bc: 0.12 } }]
    };
    const combo = { id: 'c', name: 'Test', weaponId: 'w', caliber: '.22 lr', opticId: 'o', ammoId: 'a', sightHeightMm: 55, zeroDistanceM: 50, zeroTempC: 8, zeroPressureHpa: 978 };
    const { text } = buildWatchText([combo], refs, { date: '2026-12-29' });
    expect(parseWatchText(text)).toMatchObject({ date: '2026-12-29', combos: { length: 1 } });
    const values = text.split('|')[1].split(';');
    expect(terms(section('apiStb1'))).toEqual(values.map((_, i) => String(i)));
    expect(section('apiStb1')).toContain(`${values.length} Werte je Kombination`);
  });

  it('CSV: Mit genau diesen Spalten erkennt der Import die Dateien', () => {
    const heads = codes(section('apiCsv')).map(t => t.replace(/, /g, ','));
    expect(heads.map(h => { const { kind, source } = parseMantisCsv(h); return `${source} ${kind}`; }))
      .toEqual(['mantisx sessions', 'mantisx shots', 'laser sessions', 'laser shots']);
    heads.forEach(h => h.split(',').forEach((col, i, all) => { // ohne eine der Spalten nicht mehr als dieselbe Datei
      expect(parseMantisCsv(all.filter((_, k) => k !== i).join(',')), `${h} ohne ${col}`).toBeNull();
    }));
  });
});

describe('Hilfe an jeder Funktion', () => {
  it('jede Funktion und jede Verbindung hat eine Anleitung, jede Zeile führt zu einer vorhandenen Seite', () => {
    const nav = fs.readFileSync(path.join(root, 'src/js/ui/settingsNav.js'), 'utf8');
    const pages = Object.fromEntries([...nav.matchAll(/^ {2}'?([\w-]+)'?: \{ section: '(\w+)'/gm)].map(m => [m[1], m[2]]));
    ['featureBallistics', 'featureAppointments', 'featureKi', 'featureMantis', 'featureLaser', 'garminIpsc', 'garminBallistics', 'masterCards',
      'settingsConnections', 'connGithub', 'connCloud', 'settingsGithub', 'backupCloud'].forEach(id => {
      const html = wholeSection(id);
      expect(html, id).toMatch(/data-settings-page="info-/);
    });
    [...template.matchAll(/data-settings-page="([^"]+)"/g)].forEach(([, page]) => expect(template, page).toContain(`<section id="${pages[page]}"`));
  });

  it('nennt nirgends einen KI-Anbieter', () => {
    const files = fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter(f => /\.(js|html)$/.test(f));
    const hits = files.filter(f => /\b(Claude|Gemini|ChatGPT|OpenAI)\b/.test(fs.readFileSync(path.join(root, 'src', f), 'utf8')));
    expect(hits).toEqual([]);
  });
});
