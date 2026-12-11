import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, visible, openCard } from './helpers.js';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const built = () => JSON.parse(fs.readFileSync(path.join(DIST, 'version.json'), 'utf8'));
const PUBLISHED = 'https://ewiesmair.github.io/Schiesstagebuch/version.json';
const dmy = (iso) => iso.slice(0, 10).split('-').reverse().join('.');

async function openAbout(page) {
  await page.click('#homeAboutLink');
  await visible(page, 'viewBackup');
  await visible(page, 'aboutCard');
}

test('Über die App: Version, Stand und Datenformat sichtbar', async ({ page }) => {
  const info = built();
  if (info.date) await expect(page.locator('#homeAboutText')).toHaveText(`Über die App · Stand ${dmy(info.date)}`);
  await openAbout(page);
  await expect(page.locator('#aboutVersion')).toHaveText(info.version);
  if (info.date) await expect(page.locator('#aboutDate')).toHaveText(dmy(info.date));
  if (info.commit) await expect(page.locator('#aboutChange')).toContainText(info.commit.slice(0, 7));
  await expect(page.locator('#aboutDataFormat')).toContainText('Einträge v');
  await expect(page.locator('#aboutEnvironment')).toContainText('lokale Datei');
  await expect(page.locator('#aboutUpdateBadge')).toHaveText('Nicht geprüft');
  await expect(page.locator('#pngAppVersion')).toHaveText(`App-Version ${info.version}`);
});

test('Nach Update suchen: gleiche Version ist aktuell', async ({ page }) => {
  await page.route(PUBLISHED, route => route.fulfill({ json: built() }));
  await openAbout(page);
  await page.click('#btnCheckUpdate');
  await expect(page.locator('#aboutUpdateBadge')).toHaveText('Aktuell');
  await expect(page.locator('#aboutUpdate')).toHaveText('Aktuell');
  await expect(page.locator('#btnApplyUpdate')).toBeHidden();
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
    await openAbout(page);
    await expect(page.locator('#aboutUpdateBadge')).toHaveText('Aktuell');
    await expect(page.locator('#aboutEnvironment')).not.toContainText('lokale Datei');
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
