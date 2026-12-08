// VORÜBERGEHEND: Eingrenzung Absturz beim Neuladen mit gespeichertem Datei-Handle (CI-Chromium)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const BLANK = '<!doctype html><title>x</title><p id="ok">ok</p>';
base.use({ serviceWorkers: 'block', channel: 'chromium' });

async function setup(page) {
  page.on('crash', () => console.log('DIAG CRASH', base.info().title));
  page.on('console', m => console.log('DIAG console', m.type(), m.text()));
  await page.context().route('https://app.test/**', route => {
    const p = new URL(route.request().url()).pathname.slice(1);
    if (p === 'blank.html') return route.fulfill({ contentType: 'text/html', body: BLANK });
    const file = path.join(DIST, p);
    const isFile = fs.existsSync(file) && fs.statSync(file).isFile();
    return route.fulfill({ path: isFile ? file : path.join(DIST, 'Schiesstagebuch.html') });
  });
  await page.goto('https://app.test/blank.html');
}

const storeHandle = (page) => page.evaluate(async () => {
  const dir = await navigator.storage.getDirectory();
  const h = await dir.getFileHandle('d.json', { create: true });
  return new Promise((resolve, reject) => {
  const req = indexedDB.open('diag', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('kv');
  req.onsuccess = () => { const tx = req.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(h, 'h'); tx.oncomplete = () => resolve('stored'); tx.onerror = () => reject(tx.error); };
  });
});
const readHandle = (page, query) => page.evaluate((query) => new Promise((resolve) => {
  const req = indexedDB.open('diag', 1);
  req.onsuccess = () => { const g = req.result.transaction('kv').objectStore('kv').get('h'); g.onsuccess = async () => { const h = g.result; resolve(`${h && h.name} ${query ? await h.queryPermission({ mode: 'readwrite' }) : ''}`); }; };
}), query);

async function step(name, fn) {
  try { console.log('DIAG', name, await fn()); } catch (e) { console.log('DIAG', name, 'FAIL', String(e).split('\n')[0]); throw e; }
}

base('D1 reload blank ohne Handle', async ({ page }) => {
  await setup(page);
  await step('reload', () => page.reload().then(() => 'ok'));
});
base('D2 Handle speichern, gleiche Seite lesen', async ({ page }) => {
  await setup(page);
  await step('store', () => storeHandle(page));
  await step('read', () => readHandle(page, true));
});
base('D3 Handle speichern, reload, nicht lesen', async ({ page }) => {
  await setup(page);
  await step('store', () => storeHandle(page));
  await step('reload', () => page.reload().then(() => 'ok'));
  await step('eval', () => page.evaluate(() => document.title));
});
base('D4 Handle speichern, reload, lesen', async ({ page }) => {
  await setup(page);
  await step('store', () => storeHandle(page));
  await step('reload', () => page.reload().then(() => 'ok'));
  await step('read', () => readHandle(page, false));
  await step('query', () => readHandle(page, true));
});
base('D5 Handle speichern, neue Seite im selben Kontext, lesen', async ({ page }) => {
  await setup(page);
  await step('store', () => storeHandle(page));
  const p2 = await page.context().newPage();
  p2.on('crash', () => console.log('DIAG CRASH p2'));
  await step('goto', () => p2.goto('https://app.test/blank.html').then(() => 'ok'));
  await step('read', () => readHandle(p2, true));
});
base('D6 App: verknüpfen ohne Schreiben, reload', async ({ page }) => {
  await setup(page);
  await page.goto('https://app.test/Schiesstagebuch.html');
  await step('store', () => storeHandle(page));
  await step('reload-app', () => page.reload().then(() => 'ok'));
  await step('eval', () => page.evaluate(() => document.title));
});
