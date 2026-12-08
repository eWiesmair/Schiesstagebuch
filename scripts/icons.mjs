// Erzeugt die PNG-App-Icons aus public/icons/icon.svg (nur nach Änderung am Icon nötig, Ergebnis wird committet):
//   icon-192.png, icon-512.png, apple-touch-icon.png (180) und icon-maskable-512.png
//   (maskable: Motiv auf 84 % verkleinert, damit es in der runden/abgerundeten Android-Maske vollständig sichtbar bleibt)
//
//   npm run icons

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
if (!svg.includes('<g id="content">')) throw new Error('icon.svg: <g id="content"> fehlt.');
const maskable = svg.replace('<g id="content">', '<g id="content" transform="translate(256 256) scale(0.84) translate(-256 -256)">');

const OUTPUTS = [
  { file: 'icon-512.png', size: 512, source: svg },
  { file: 'icon-192.png', size: 192, source: svg },
  { file: 'apple-touch-icon.png', size: 180, source: svg },
  { file: 'icon-maskable-512.png', size: 512, source: maskable },
];

const browser = await chromium.launch();
try {
  for (const { file, size, source } of OUTPUTS) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const sized = source.replace('width="512" height="512"', `width="${size}" height="${size}"`);
    await page.setContent(`<!DOCTYPE html><style>html,body{margin:0;background:#0D0F13}svg{display:block}</style>${sized}`);
    await page.screenshot({ path: path.join(dir, file), omitBackground: false });
    await page.close();
    console.log(`${file} (${size}×${size})`);
  }
} finally {
  await browser.close();
}
