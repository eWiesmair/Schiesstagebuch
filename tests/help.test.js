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
import { cardFromKey, readCardKey } from '../src/js/core/shortCodes.js';
import { parseShotLink } from '../src/js/core/shotLink.js';
import { MAX_PLOT_MM, normalizeCaliberMm } from '../src/js/core/shotPlot.js';
import { sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { SHARE_CATEGORIES, isShareFile, planSharedImport } from '../src/js/core/share.js';
import { defaultTargets } from '../src/js/core/targets.js';
import { parseWatchLink } from '../src/js/core/watchLink.js';
import { parseAmmoLink } from '../src/js/core/ammoLink.js';
import { parseOpticLink } from '../src/js/core/opticLink.js';
import { parseReticleLink } from '../src/js/core/reticleLink.js';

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
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const codes = (html) => [...html.matchAll(/<code>([^<]+)<\/code>/g)].map(m => m[1]);

describe('Schnittstellen', () => {
  it('Beispiel-Links liest die App ohne Verlust', () => {
    expect(parseShotLink(example('apiShot'))).toMatchObject({ ok: true, code: 'praezision', caliberMm: 9, series: 2, dropped: 0, shots: { length: 3 } });
    expect(parseWatchLink(example('apiWatch'))).toMatchObject({ ok: true, shots: [24, 12, 32, 19], duration: 42, date: '2026-12-29' });
    expect(parseCardLink(example('apiCard'))).toEqual({ ok: true, code: 'DP-9-DS-25-P10' });
    expect(parseAmmoLink(example('apiAmmo'))).toMatchObject({ ok: true, dropped: [], source: 'example.com',
      values: { caliber: '9×19', velocityUnit: 'm/s', ballistics: { dragModel: 'g1', bc: 0.145, testBarrelMm: 150 } } });
    expect(parseOpticLink(example('apiOptic'))).toMatchObject({ ok: true, dropped: [], source: 'example.com',
      values: { name: 'Hersteller Modell 3-15x50', focalPlane: 'sfp', calibrationMag: 10, unit: 'mrad', clickValue: 0.1, reticleName: 'Mildot' } });
    expect(parseReticleLink(example('apiReticle'))).toMatchObject({ ok: true, dropped: [], source: 'example.com',
      values: { name: 'Muster MR-2', unit: 'mrad', ringShape: 'cross', postLine: true, drops: { length: 2 }, windRows: { length: 4 } } });
    // Kürzel der Demo-Daten: ohne angelegte Karte lesbar
    const demo = JSON.parse(fs.readFileSync(path.join(root, 'public/vorlagen/demo.json'), 'utf8'));
    const refs = { ranges: demo.customRanges, weapons: demo.customWeapons, ammo: demo.customAmmo, profiles: sanitizeScoringProfileList(demo.scoringProfiles), targets: defaultTargets() };
    expect(readCardKey(codes(section('apiKey'))[0], demo.settings.shortCodes, refs)).toMatchObject({
      key: 'DB-308-DS-100-P10', format: '3x10', problems: [],
      card: { name: 'DB-308-DS-100-P10/KH=LI/AV=BP', distance: '100m', weaponId: 'demo_w_308', position: 'prone', supportFront: 'bipod' }
    });
    expect(cardFromKey('DP-9-DS-25-P10', demo.settings.shortCodes, refs)).toMatchObject({ distance: '25m', weaponId: 'demo_w_9mm' });
  });

  it('nennt alle Angaben, die der Code liest', () => {
    const read = (file) => [...new Set([...fs.readFileSync(path.join(root, 'src/js/core', file), 'utf8').matchAll(/params\.get\('(\w+)'\)/g)].map(m => m[1]))].sort();
    expect(terms(section('apiShot')).sort()).toEqual(read('shotLink.js'));
    expect(terms(section('apiWatch')).sort()).toEqual(read('watchLink.js'));
    expect(terms(section('apiCard')).sort()).toEqual(read('cards.js'));
    // Links für Stammdaten: die Version liest die gemeinsame Datei kiLink.js
    ['apiAmmo:ammoLink.js', 'apiOptic:opticLink.js', 'apiReticle:reticleLink.js'].map(t => t.split(':')).forEach(([id, file]) =>
      expect(terms(section(id)).sort()).toEqual([...new Set([...read(file), ...read('kiLink.js')])].sort()));
  });

  it('nennt die Grenzwerte des Codes', () => {
    [`Höchstens ${MAX_ROUNDS * MAX_SHOTS_PER_ROUND} Treffer (${MAX_ROUNDS} Runden × ${MAX_SHOTS_PER_ROUND} Schuss)`, `bis ±${MAX_PLOT_MM}`, `Runde 1 bis ${MAX_ROUNDS}`, `${normalizeCaliberMm(1)} bis ${normalizeCaliberMm(99)}`]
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

  it('Stammdaten-Datei: Beispiel einlesbar, alle Listen und Felder genannt, private Felder nicht', () => {
    const file = JSON.parse(unescape(section('apiShare').match(/<code[^>]*>([^<]+)/)[1]));
    expect(isShareFile(file)).toBe(true);
    const plan = planSharedImport({}, file);
    expect(plan).toMatchObject([{ id: 'ranges', added: 1 }]);
    expect(plan[0].incoming[0]).toMatchObject(file.customRanges[0]);
    const cards = Object.fromEntries([...section('apiShare').matchAll(/<h3>([^<]+)<\/h3>\s*<dl>([\s\S]*?)<\/dl>/g)].map(m => [m[1], terms(m[2])]));
    expect(cards.Aufbau).toEqual(['kind', 'schemaVersion', 'exportedAt', ...SHARE_CATEGORIES.map(c => c.key)]);
    const sample = { name: 'Test', mode: 'rings', manufacturer: 'Test', ballistics: { bc: 0.1 } };
    const names = { ranges: 'Schießstand', ammo: 'Munition', targets: 'Scheibe', profiles: 'Wertungsmodus', clubs: 'Verein' };
    SHARE_CATEGORIES.forEach(c => {
      const fields = Object.keys(c.sanitize([sample])[0]).filter(f => !c.privateFields.includes(f) && !(c.id === 'ammo' && f === 'name')); // Name der Munition ergibt sich
      expect(cards[names[c.id]].slice().sort(), c.label).toEqual(fields.sort());
    });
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
  it('jeder Bereich, jede Funktion und jede Verbindung hat eine Anleitung, jede Zeile führt zu einer vorhandenen Seite', () => {
    const nav = fs.readFileSync(path.join(root, 'src/js/ui/settingsNav.js'), 'utf8');
    const pages = Object.fromEntries([...nav.matchAll(/^ {2}'?([\w-]+)'?: \{ section: '(\w+)'/gm)].map(m => [m[1], m[2]]));
    ['settingsHome', 'featureBallistics', 'featureAppointments', 'featureKi', 'featureAmmoKi', 'featureOpticKi', 'featureMantis', 'featureLaser', 'garminIpsc', 'garminBallistics', 'masterCards',
      'settingsConnections', 'connGithub', 'connCloud', 'settingsGithub', 'backupCloud', 'settingsData', 'settingsRestore', 'backupDevice', 'backupJson', 'settingsShare'].forEach(id => {
      const html = wholeSection(id);
      expect(html, id).toMatch(/data-settings-page="info-/);
    });
    [...template.matchAll(/data-settings-page="([^"]+)"/g)].forEach(([, page]) => expect(template, page).toContain(`<section id="${pages[page]}"`));
  });

  it('Anleitung zum Sichern nennt die Fristen des Codes', () => {
    const read = (file, name) => Number(fs.readFileSync(path.join(root, 'src/js/core', file), 'utf8').match(new RegExp(`${name} = (\\d+)`))[1]);
    const html = section('settingsInfoBackup');
    expect(html).toContain(`nach ${read('storage.js', 'BACKUP_REMINDER_DAYS')} Tagen oder ${read('storage.js', 'BACKUP_REMINDER_ENTRIES')} Änderungen`);
    expect(html).toContain(`seit ${read('storage.js', 'BACKUP_FAILED_DAYS')} Tagen fehlschlägt`);
    expect(html).toContain(`Gelöschte Einträge bleiben ${read('trash.js', 'TRASH_DAYS')} Tage`);
    expect(html).toContain(`Der letzte Import lässt sich ${read('importUndo.js', 'IMPORT_UNDO_DAYS')} Tage lang rückgängig machen`);
  });

  it('nennt nirgends einen KI-Anbieter', () => {
    const files = fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter(f => /\.(js|html)$/.test(f));
    const hits = files.filter(f => /\b(Claude|Gemini|ChatGPT|OpenAI)\b/.test(fs.readFileSync(path.join(root, 'src', f), 'utf8')));
    expect(hits).toEqual([]);
  });

  it('KI-Auftrag heißt auf jeder Seite gleich: Überschrift über der Karte, kein zweiter Titel darin', () => {
    for (const id of ['btnCopyCalendarInstructions', 'btnCopyPhotoInstructions', 'btnCopyAmmoInstructions', 'btnCopyOpticInstructions']) {
      const card = template.slice(template.lastIndexOf('<h3 class="set-group">', template.indexOf(`id="${id}"`)), template.indexOf(`id="${id}"`));
      expect(card, id).toMatch(/^<h3 class="set-group">KI-Auftrag<\/h3>/);
      expect(card, id).not.toContain('set-title');
    }
  });
});
