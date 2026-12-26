import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildAll, loadTemplate } from '../scripts/build.mjs';
import { licenseTexts, packagesOf, THIRD_PARTY, unlistedPackages } from '../scripts/licenses.mjs';

const template = loadTemplate();
const rootFile = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

describe('Fremde Bestandteile', () => {
  it('Paketnamen aus Dateipfaden, auch mit @scope und verschachtelt', () => {
    expect(packagesOf({
      'src/js/main.js': {},
      'node_modules/idb/build/index.js': {},
      'node_modules/@firebase/app/dist/index.js': {},
      'node_modules/firebase/node_modules/tslib/tslib.es6.js': {}
    })).toEqual(['@firebase/app', 'idb', 'tslib']);
  });

  it('meldet Pakete ohne Lizenzeintrag', () => {
    expect(unlistedPackages(['firebase', '@firebase/auth', 'idb'])).toEqual([]);
    expect(unlistedPackages(['idb', 'neues-paket', '@firebasex/auth'])).toEqual(['neues-paket', '@firebasex/auth']);
  });

  it('jeder Eintrag hat einen Lizenztext mit Urheber und eine Zeile in „Über die App“', () => {
    for (const { name, license, text } of THIRD_PARTY) {
      expect(text(), name).toMatch(/Copyright/i);
      expect(text().length, name).toBeGreaterThan(400);
      const row = new RegExp(`>${name}</span>\\s*<span[^>]*>${license}</span>`);
      expect(template, name).toMatch(row);
    }
  });

  it('alle eingebetteten Schriften sind eingetragen', () => {
    const fonts = Object.keys(JSON.parse(rootFile('package.json')).devDependencies).filter(n => n.startsWith('@fontsource/'));
    expect(fonts.length).toBeGreaterThan(0);
    expect(unlistedPackages(fonts)).toEqual([]);
  });
});

describe('Hinweise in der gebauten Seite', () => {
  let html;
  beforeAll(async () => ({ html } = await buildAll({})), 60_000);

  it('enthält alle Lizenztexte und den Urheberrechtsvermerk', () => {
    expect(html).not.toContain('@licenses');
    const pre = html.match(/<pre id="aboutLicenseTexts"[^>]*>([\s\S]*?)<\/pre>/)[1];
    const decoded = pre.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    expect(decoded).toBe(licenseTexts());
    expect(html.slice(0, 300)).toContain('© 2026 eWiesmair. Alle Rechte vorbehalten');
  });

  it('App, LICENSE und README nennen denselben Vermerk', () => {
    for (const text of [template, rootFile('LICENSE'), rootFile('README.md')]) {
      expect(text).toContain('© 2026 eWiesmair. Alle Rechte vorbehalten.');
    }
  });
});
