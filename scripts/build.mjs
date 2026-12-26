// Baut die komplette Webseite nach dist/ (wird von GitHub Actions auf GitHub Pages veröffentlicht):
//   dist/Schiesstagebuch.html  eigenständige App – JavaScript, CSS und Schriften eingebettet,
//                              funktioniert ohne Internet, auch direkt als Datei geöffnet
//   dist/sw.js                 Offline-Cache für die installierte App
//   dist/version.json          Version und Stand der veröffentlichten App (Update-Prüfung in der App)
//   dist/…                     unveränderte Dateien aus public/ (Weiterleitung, Manifest, Icons)
//
//   npm run build

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { licenseTexts, packagesOf, unlistedPackages } from './licenses.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = (...p) => path.join(root, ...p);
const DIST = r('dist');

const FONTS = [
  { family: 'Inter', pkg: 'inter', file: 'inter', weights: [400, 500, 600, 700] },
  { family: 'Barlow Condensed', pkg: 'barlow-condensed', file: 'barlow-condensed', weights: [500, 600, 700, 800] },
];

function buildFontCss() {
  return FONTS.flatMap(({ family, pkg, file, weights }) => weights.map(weight => {
    const woff2 = fs.readFileSync(r('node_modules', '@fontsource', pkg, 'files', `${file}-latin-${weight}-normal.woff2`));
    return `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${weight};` +
      `src:url(data:font/woff2;base64,${woff2.toString('base64')}) format('woff2')}`;
  })).join('\n');
}

function buildTailwindCss() {
  const bin = r('node_modules', '.bin', process.platform === 'win32' ? 'tailwindcss.cmd' : 'tailwindcss');
  return execFileSync(bin, ['-c', r('tailwind.config.js'), '-i', r('src', 'styles.css'), '--minify'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

// Das Firebase-Modul (inkl. SDK) wird vorab minifiziert eingebunden; der eigene App-Code bleibt lesbar.
const MINIFIED_MODULES = [r('src', 'js', 'cloud', 'firebase.js')];
const minifyVendorPlugin = (inputs) => ({
  name: 'minify-vendor',
  setup(build) {
    build.onLoad({ filter: /\.js$/ }, async (args) => {
      if (!MINIFIED_MODULES.includes(path.resolve(args.path))) return undefined;
      const result = await esbuild.build({
        entryPoints: [args.path],
        bundle: true,
        format: 'esm',
        target: 'es2020',
        minify: true,
        charset: 'utf8',
        legalComments: 'none',
        write: false,
        metafile: true,
      });
      Object.assign(inputs, result.metafile.inputs);
      return { contents: result.outputFiles[0].text, loader: 'js', resolveDir: path.dirname(args.path) };
    });
  },
});

async function buildJs() {
  const inputs = {}; // alle eingebundenen Dateien, auch die vorab minifizierten
  const result = await esbuild.build({
    entryPoints: [r('src', 'js', 'main.js')],
    bundle: true,
    format: 'iife',
    target: 'es2020',
    charset: 'utf8',
    legalComments: 'none',
    write: false,
    metafile: true,
    plugins: [minifyVendorPlugin(inputs)],
  });
  Object.assign(inputs, result.metafile.inputs);
  const unlisted = unlistedPackages(packagesOf(inputs));
  if (unlisted.length) throw new Error(`Ohne Lizenzeintrag in scripts/licenses.mjs: ${unlisted.join(', ')}`);
  return result.outputFiles[0].text.trim();
}

// src/index.html bindet die Ansichten aus src/views/ per <!-- @include views/datei.html --> ein (eigene Zeile, Pfad ab
// src/); eingebundene Dateien dürfen selbst einbinden (z. B. views/item.html die Formulare aus views/forms/).
const INCLUDE = /^[ \t]*<!-- @include (\S+) -->$/gm;
const MAX_INCLUDE_DEPTH = 5;

function resolveIncludes(text, depth = 0) {
  if (depth > MAX_INCLUDE_DEPTH) throw new Error('@include zu tief verschachtelt (Kreis?).');
  return text.replace(INCLUDE, (_, file) => resolveIncludes(fs.readFileSync(r('src', file), 'utf8').replace(/\n$/, ''), depth + 1));
}

export function loadTemplate() {
  return resolveIncludes(fs.readFileSync(r('src', 'index.html'), 'utf8'));
}

// Platzhalter in src/views/backup.html („Über die App“ → „Fremde Bestandteile“)
const LICENSES_MARKER = '<!-- @licenses -->';
const escapeText = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function buildHtml() {
  const template = loadTemplate();
  if (template.includes('@include')) throw new Error('Nicht aufgelöstes @include in src/index.html.');
  const css = `${buildFontCss()}\n${buildTailwindCss()}`;
  const js = await buildJs();

  if (/<\/script/i.test(js) || /<\/style/i.test(css)) {
    throw new Error('Eingebetteter Code enthält ein schließendes </script>/</style>-Tag.');
  }
  for (const marker of ['/* @inline-css */', '/* @inline-js */', LICENSES_MARKER, ...Object.values(BUILD_MARKERS)]) {
    if (template.split(marker).length !== 2) throw new Error(`Platzhalter ${marker} fehlt oder ist doppelt.`);
  }

  const banner = '<!-- © 2026 eWiesmair. Alle Rechte vorbehalten; Nutzung, Lizenzen und Quellen: „Über die App“ bzw. LICENSE im Repository. -->\n'
    + '<!-- Automatisch erzeugt mit "npm run build" aus src/ – bitte nicht direkt bearbeiten. -->\n';
  return template
    .replace('<!DOCTYPE html>\n', () => `<!DOCTYPE html>\n${banner}`)
    .replace(LICENSES_MARKER, () => escapeText(licenseTexts()))
    .replace('/* @inline-css */', () => `\n${css}\n`)
    .replace('/* @inline-js */', () => `\n${js}\n`);
}

// Platzhalter in src/index.html (<meta name="app-build">), werden nach der Prüfsumme eingesetzt
export const BUILD_MARKERS = { version: '__BUILD_VERSION__', commit: '__BUILD_COMMIT__', date: '__BUILD_DATE__', pr: '__BUILD_PR__' };

function git(...args) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

// Stand der App: letzter Commit (Kennung, Datum) und – bei Merge-Commits aus GitHub – die PR-Nummer.
// Ohne Git (z. B. heruntergeladenes ZIP) bleiben die Angaben leer.
export function readGitInfo() {
  const [commit = '', date = '', subject = ''] = git('log', '-1', '--format=%H%n%cI%n%s').split('\n');
  const pr = (subject.match(/^Merge pull request #(\d+)/) || [])[1] || '';
  return { commit: /^[0-9a-f]{40}$/.test(commit) ? commit : '', date, pr };
}

// Version = Prüfsumme der App (vor dem Einsetzen der Version) -> Updates werden erkannt und in der App angezeigt.
export function buildVersion(html) {
  return crypto.createHash('sha256').update(html).digest('hex').slice(0, 12);
}

// Offline-Cache (nur für die GitHub-Seite)
export function buildServiceWorker(version) {
  return fs.readFileSync(r('src', 'sw.template.js'), 'utf8').replace('__VERSION__', version);
}

const escapeAttr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Baut App, Offline-Cache und version.json im Speicher (ohne Dateien zu schreiben; auch für Tests)
export async function buildAll(gitInfo = readGitInfo()) {
  const raw = await buildHtml();
  const version = buildVersion(raw);
  const info = { version, commit: gitInfo.commit || '', date: gitInfo.date || '', pr: gitInfo.pr || '' };
  let html = raw;
  for (const [key, marker] of Object.entries(BUILD_MARKERS)) html = html.replace(marker, () => escapeAttr(info[key]));
  return { version, html, sw: buildServiceWorker(version), versionJson: `${JSON.stringify(info, null, 2)}\n` };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { version, html, sw, versionJson } = await buildAll();
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.cpSync(r('public'), DIST, { recursive: true });
  fs.writeFileSync(path.join(DIST, 'Schiesstagebuch.html'), html);
  fs.writeFileSync(path.join(DIST, 'sw.js'), sw);
  fs.writeFileSync(path.join(DIST, 'version.json'), versionJson);
  console.log(`dist/ gebaut: Schiesstagebuch.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB), sw.js, version.json, Version ${version}.`);
}
