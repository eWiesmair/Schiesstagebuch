// Lizenztexte der eingebetteten fremden Bestandteile (App: „Über die App“ → „Fremde Bestandteile“).
// Der Build entfernt die Lizenz-Kommentare aus dem Code (legalComments: 'none'), deshalb stehen die Texte gesammelt in der Seite.
// Neue Bibliothek oder Schrift: hier eintragen und eine Zeile in src/views/backup.html ergänzen – sonst bricht der Build bzw. tests/licenses.test.js ab.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n').trim();
const fromPackage = (pkg, file) => read('node_modules', pkg, file);
// Eigene Kopie, weil diese Pakete ihren Lizenztext nicht mitliefern
const fromRepo = (file) => read('scripts', 'licenses', file);

// Die Schrift-Pakete nennen je Schnitt denselben Vermerk; einmal je Schrift genügt, der OFL-Text ist für beide gleich
const oflText = () => {
  const text = fromPackage('@fontsource/inter', 'LICENSE');
  return text.slice(text.indexOf('This Font Software is licensed'));
};

/** name/license: wie in der App angezeigt; packages: npm-Pakete, die der Eintrag abdeckt („@firebase/*“ = alle darunter) */
export const THIRD_PARTY = [
  {
    name: 'Inter, Barlow Condensed',
    license: 'OFL 1.1',
    packages: ['@fontsource/inter', '@fontsource/barlow-condensed'],
    text: () => [
      'Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)',
      'Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)',
      '',
      oflText()
    ].join('\n')
  },
  {
    name: 'Firebase',
    license: 'Apache 2.0',
    packages: ['firebase', '@firebase/*'],
    text: () => `Copyright 2017–2026 Google LLC\n\n${fromRepo('Apache-2.0.txt')}`
  },
  { name: 'idb', license: 'ISC', packages: ['idb'], text: () => fromPackage('idb', 'LICENSE') },
  { name: 'tslib', license: '0BSD', packages: ['tslib'], text: () => fromPackage('tslib', 'LICENSE.txt') },
  { name: 'qrcode-generator', license: 'MIT', packages: ['qrcode-generator'], text: () => fromRepo('MIT-qrcode-generator.txt') },
  { name: 'Tailwind CSS', license: 'MIT', packages: ['tailwindcss'], text: () => fromPackage('tailwindcss', 'LICENSE') },
];

/** npm-Paketnamen aus den Eingabedateien eines esbuild-Metafiles */
export function packagesOf(inputs) {
  const names = Object.keys(inputs).map(file => file.match(/.*node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean);
  return [...new Set(names)].sort();
}

const covers = (pattern, name) => (pattern.endsWith('/*') ? name.startsWith(pattern.slice(0, -1)) : pattern === name);

/** Eingebettete Pakete ohne Eintrag in THIRD_PARTY */
export const unlistedPackages = (names) =>
  names.filter(name => !THIRD_PARTY.some(t => t.packages.some(p => covers(p, name))));

/** Alle Lizenztexte hintereinander, je mit Überschrift */
export const licenseTexts = () =>
  THIRD_PARTY.map(t => `===== ${t.name} (${t.license}) =====\n\n${t.text()}`).join('\n\n\n');
