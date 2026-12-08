// Baut aus src/ die eigenständige Datei Schiesstagebuch.html.
// Alles (JavaScript, CSS, Schriften) wird eingebettet, damit die App ohne
// Internetverbindung funktioniert – z. B. direkt vom Handy-Speicher geöffnet.
//
//   npm run build   -> Schiesstagebuch.html neu schreiben
//   npm run check   -> nur prüfen, ob Schiesstagebuch.html aktuell ist (für CI)

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = (...p) => path.join(root, ...p);
const OUTPUT = r('Schiesstagebuch.html');
const SW_OUTPUT = r('sw.js');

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

async function buildJs() {
  const result = await esbuild.build({
    entryPoints: [r('src', 'js', 'main.js')],
    bundle: true,
    format: 'iife',
    target: 'es2020',
    charset: 'utf8',
    legalComments: 'none',
    write: false,
  });
  return result.outputFiles[0].text.trim();
}

// src/index.html bindet die Ansichten aus src/views/ per <!-- @include views/datei.html --> ein (eigene Zeile).
export function loadTemplate() {
  return fs.readFileSync(r('src', 'index.html'), 'utf8')
    .replace(/^[ \t]*<!-- @include (\S+) -->$/gm, (_, file) => fs.readFileSync(r('src', file), 'utf8').replace(/\n$/, ''));
}

export async function buildHtml() {
  const template = loadTemplate();
  if (template.includes('@include')) throw new Error('Nicht aufgelöstes @include in src/index.html.');
  const css = `${buildFontCss()}\n${buildTailwindCss()}`;
  const js = await buildJs();

  if (/<\/script/i.test(js) || /<\/style/i.test(css)) {
    throw new Error('Eingebetteter Code enthält ein schließendes </script>/</style>-Tag.');
  }
  for (const marker of ['/* @inline-css */', '/* @inline-js */', '__BUILD_VERSION__']) {
    if (template.split(marker).length !== 2) throw new Error(`Platzhalter ${marker} fehlt oder ist doppelt.`);
  }

  const banner = '<!-- Automatisch erzeugt mit "npm run build" aus src/ – bitte nicht direkt bearbeiten. -->\n';
  return template
    .replace('<!DOCTYPE html>\n', () => `<!DOCTYPE html>\n${banner}`)
    .replace('/* @inline-css */', () => `\n${css}\n`)
    .replace('/* @inline-js */', () => `\n${js}\n`);
}

// Version = Prüfsumme der App (vor dem Einsetzen der Version) -> Updates werden erkannt und in der App angezeigt.
export function buildVersion(html) {
  return crypto.createHash('sha256').update(html).digest('hex').slice(0, 12);
}

// Offline-Cache (nur für die GitHub-Seite)
export function buildServiceWorker(version) {
  return fs.readFileSync(r('src', 'sw.template.js'), 'utf8').replace('__VERSION__', version);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const raw = await buildHtml();
  const version = buildVersion(raw);
  const html = raw.replace('__BUILD_VERSION__', version);
  const sw = buildServiceWorker(version);
  const outputs = [[OUTPUT, html, 'Schiesstagebuch.html'], [SW_OUTPUT, sw, 'sw.js']];
  if (process.argv.includes('--check')) {
    const stale = outputs.filter(([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content);
    if (stale.length) {
      console.error(`${stale.map(o => o[2]).join(', ')} nicht aktuell. Bitte "npm run build" ausführen und committen.`);
      process.exit(1);
    }
    console.log('Schiesstagebuch.html und sw.js sind aktuell.');
  } else {
    outputs.forEach(([file, content]) => fs.writeFileSync(file, content));
    console.log(`Schiesstagebuch.html geschrieben (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB), sw.js aktualisiert.`);
  }
}
