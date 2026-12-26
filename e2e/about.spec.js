import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, visible, openCard, startEmpty } from './helpers.js';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const built = () => JSON.parse(fs.readFileSync(path.join(DIST, 'version.json'), 'utf8'));
const PUBLISHED = 'https://ewiesmair.github.io/Schiesstagebuch/version.json';
const dmy = (iso) => iso.slice(0, 10).split('-').reverse().join('.');

async function openAbout(page) {
  await page.click('#homeAboutLink');
  await visible(page, 'viewBackup');
  await visible(page, 'aboutCard');
  // Klapp-Karten starten zugeklappt; Status steht als Pille im Kopf
  await expect(page.locator('#aboutVersionCardBody')).toBeHidden();
  await openCard(page, 'aboutVersionCard');
}

test('Über die App: Version, Stand und Datenformat sichtbar', async ({ page }) => {
  const info = built();
  if (info.date) await expect(page.locator('#homeAboutText')).toHaveText(`Über die App · Stand ${dmy(info.date)}`);
  await openAbout(page);
  await expect(page.locator('#aboutVersion')).toHaveText(info.version);
  if (info.date) await expect(page.locator('#aboutDate')).toHaveText(dmy(info.date));
  if (info.commit) await expect(page.locator('#aboutChange')).toContainText(info.commit.slice(0, 7));
  await expect(page.locator('#aboutVersionSub')).toHaveText(`Stand ${info.date ? dmy(info.date) : 'unbekannt'}`);
  await expect(page.locator('#aboutUpdateBadge')).toHaveText('Nicht geprüft');
  await expect(page.locator('#aboutUpdateBadge')).toBeVisible();
  // Datenformat und Umgebung: je Angabe eine Zeile
  await openCard(page, 'aboutFormatCard');
  for (const id of ['aboutFormatEntries', 'aboutFormatBackup', 'aboutFormatDb']) await expect(page.locator(`#${id}`)).toHaveText(/^v\d+$/);
  await openCard(page, 'aboutEnvCard');
  await expect(page.locator('#aboutBrowser')).not.toBeEmpty();
  await expect(page.locator('#aboutRunMode')).toHaveText('lokale Datei');
  await expect(page.locator('#aboutOfflineRow')).toBeHidden();
  await expect(page.locator('#pngAppVersion')).toHaveText(`App-Version ${info.version}`);
});

test('Urheberrecht, Datenschutz und fremde Bestandteile', async ({ page }) => {
  await openAbout(page);
  await openCard(page, 'aboutLegalCard');
  await expect(page.locator('#aboutLegalCardBody')).toContainText('© 2026 eWiesmair. Alle Rechte vorbehalten.');
  await expect(page.locator('#aboutContactLink')).toHaveAttribute('href', 'https://github.com/eWiesmair/Schiesstagebuch/issues');
  await openCard(page, 'aboutPrivacyCard');
  await expect(page.locator('#aboutPrivacyCardBody')).toContainText('kein Besucherzähler');
  await openCard(page, 'aboutThirdPartyCard');
  await expect(page.locator('#aboutThirdPartyCardBody a', { hasText: 'Open-Meteo.com' })).toHaveAttribute('href', 'https://open-meteo.com/');
  await expect(page.locator('#aboutLicenseTexts')).toBeHidden();
  await page.click('#aboutLicenses summary');
  await expect(page.locator('#aboutLicenseTexts')).toBeVisible();
  await expect(page.locator('#aboutLicenseTexts')).toContainText('SIL OPEN FONT LICENSE');
  // Lange Zeilen (Adressen) dürfen die Seite nicht verbreitern
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('Nach Update suchen: gleiche Version ist aktuell', async ({ page }) => {
  await page.route(PUBLISHED, route => route.fulfill({ json: built() }));
  await openAbout(page);
  await page.click('#btnCheckUpdate');
  await expect(page.locator('#aboutUpdateBadge')).toHaveText('Aktuell');
  await expect(page.locator('#aboutUpdate')).toHaveText('Aktuell');
  await expect(page.locator('#btnApplyUpdate')).toBeHidden();
  await expect(page.locator('#btnCheckUpdate')).toHaveClass(/bg-gold-500/);
  await expect(page.locator('#updateBanner')).toBeHidden();
});

test('Nach Update suchen: neuere Version wird gemeldet (lokale Datei → Webseite)', async ({ page }) => {
  await page.route(PUBLISHED, route => route.fulfill({
    json: { version: '0123456789ab', commit: 'f'.repeat(40), date: '2099-01-02T10:00:00+01:00', pr: '999' }
  }));
  await openAbout(page);
  await page.click('#btnCheckUpdate');
  await expect(page.locator('#aboutUpdateBadge')).toHaveText('Update verfügbar');
  await expect(page.locator('#aboutUpdate')).toHaveText('Neue Version verfügbar (Stand 02.01.2099)');
  await expect(page.locator('#btnApplyUpdate')).toHaveText('Webseite öffnen');
  // Genau ein goldener Hauptknopf: „Webseite öffnen“; „Nach Update suchen“ wird grau ohne Symbol
  await expect(page.locator('#btnApplyUpdate')).toHaveClass(/bg-gold-500/);
  await expect(page.locator('#btnCheckUpdate')).not.toHaveClass(/bg-gold-500/);
  await expect(page.locator('#btnCheckUpdateIcon')).toBeHidden();
  await expect(page.locator('#aboutUpdateHint')).toContainText('lokale Datei');
  await expect(page.locator('#updateBanner')).toBeVisible();
  await expect(page.locator('#updateBannerText')).toContainText('02.01.2099');
  await page.click('#btnUpdateBannerLater');
  await expect(page.locator('#updateBanner')).toBeHidden();
  await page.click('#btnHeaderHome');
  await expect(page.locator('#homeAboutText')).toHaveText('Über die App · Update verfügbar');
});

test('Infos kopieren und App-Version im Backup', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const info = built();
  await openAbout(page);
  await openCard(page, 'aboutEnvCard');
  await page.click('#btnCopyAppInfo');
  await expect(page.locator('#toastInner')).toHaveText('App-Infos kopiert');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain(`Version: ${info.version}`);
  expect(text).toContain('Adresse: lokale Datei');

  await page.click('#btnSettingsBack');
  await page.click('#settingsRow-data');
  await openCard(page, 'backupJson');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  const backup = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  expect(backup.appVersion).toBe(info.version);
});

// Webseite (http): automatische Prüfung beim Start, version.json vom selben Server
test.describe('als Webseite', () => {
  let server, base;
  let published = null; // null = version.json aus dist/
  test.beforeAll(async () => {
    const http = await import('node:http');
    server = http.createServer((req, res) => {
      const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
      if (name === 'version.json' && published) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(published));
        return;
      }
      const file = path.join(DIST, name);
      if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' }[path.extname(file)] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      fs.createReadStream(file).pipe(res);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}/`;
  });
  test.afterAll(() => new Promise(resolve => server.close(resolve)));
  test.afterEach(() => { published = null; });

  test('meldet sich automatisch als aktuell', async ({ page }) => {
    await page.goto(`${base}Schiesstagebuch.html`);
    await startEmpty(page);
    await openAbout(page);
    await expect(page.locator('#aboutUpdateBadge')).toHaveText('Aktuell');
    await openCard(page, 'aboutEnvCard');
    await expect(page.locator('#aboutRunMode')).toHaveText('im Browser');
    await expect(page.locator('#aboutOfflineRow')).toBeVisible();
    await expect(page.locator('#updateBanner')).toBeHidden();
  });

  test('zeigt beim Start den Update-Hinweis mit „Neu laden“', async ({ page }) => {
    published = { version: '0123456789ab', commit: 'f'.repeat(40), date: '2099-01-02T10:00:00+01:00', pr: '999' };
    await page.goto(`${base}Schiesstagebuch.html`);
    await expect(page.locator('#updateBanner')).toBeVisible();
    await expect(page.locator('#updateBannerText')).toHaveText('Neue App-Version verfügbar (Stand 02.01.2099). Neu laden, um sie zu verwenden.');
    await expect(page.locator('#btnUpdateBannerApply')).toHaveText('Neu laden');
    published = null; // „veröffentlicht“ = jetzt die gebaute Version
    await Promise.all([page.waitForEvent('load'), page.click('#btnUpdateBannerApply')]);
    await expect(page.locator('#viewHome')).toBeVisible();
    await expect(page.locator('#updateBanner')).toBeHidden();
  });
});
