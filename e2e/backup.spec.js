import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

// Kein Service Worker: Die Sync-Tests laden die App über eine umgeleitete https-Adresse;
// ein dort registrierter Offline-Cache würde das Neuladen übernehmen (Absturz in CI-Chromium).
test.use({ serviceWorkers: 'block' });

const BACKUP_SECTIONS = ['backupJson', 'backupSync', 'backupDb', 'backupCsv', 'backupReset'];

async function openBackup(page) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
}

async function openSection(page, id) {
  await page.click(`#${id} .master-toggle`);
  await visible(page, `${id}Body`);
}

test('Backup: JSON-Backup und CSV-Export', async ({ page }) => {
  await captureHits(page, ['9', 'T']);
  await saveSession(page);
  await goHome(page);
  await openBackup(page);
  await expect(page.locator('#backupCountSessions')).toHaveText('1');

  await openSection(page, 'backupJson');
  const [json] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  const backup = JSON.parse(fs.readFileSync(await json.path(), 'utf8'));
  expect(backup.sessions).toHaveLength(1);

  await openSection(page, 'backupCsv');
  const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportCsv')]);
  expect(csv.suggestedFilename()).toMatch(/\.csv$/);
  expect(fs.readFileSync(await csv.path(), 'utf8').split('\n').length).toBeGreaterThan(1);
});

test('Backup: Titel, Bereiche zugeklappt mit Kurzinfo, auf- und zuklappbar', async ({ page }) => {
  await expect(page.locator('#homeTileBackup')).toContainText('Backup');
  await openBackup(page);
  await expect(page.locator('#headerTitle')).toHaveText('Backup');
  for (const id of BACKUP_SECTIONS) {
    await expect(page.locator(`#${id} .master-toggle`)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(`#${id}Body`)).toBeHidden();
  }
  await expect(page.locator('#backupDb .master-summary')).toHaveText('0 Einträge');

  await openSection(page, 'backupDb');
  await expect(page.locator('#backupDb .master-toggle')).toHaveAttribute('aria-expanded', 'true');
  await visible(page, 'storageLocation');
  await page.click('#backupDb .master-toggle');
  await expect(page.locator('#backupDbBody')).toBeHidden();
});

// Dateiauswahl durch eine Datei im privaten Browser-Speicher (OPFS) ersetzen: echtes
// FileSystemFileHandle, das sich in IndexedDB speichern lässt wie eines aus dem Dialog.
// OPFS braucht einen sicheren Ursprung (nicht file://) → App über eine umgeleitete https-Adresse laden.
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
async function stubSavePicker(page) {
  await page.context().route('https://app.test/**', route => {
    const file = path.join(DIST, new URL(route.request().url()).pathname.slice(1));
    const isFile = fs.existsSync(file) && fs.statSync(file).isFile();
    return route.fulfill({ path: isFile ? file : path.join(DIST, 'Schiesstagebuch.html') });
  });
  await page.goto('https://app.test/Schiesstagebuch.html');
  await visible(page, 'viewHome');
  await page.addInitScript(() => {
    window.showSaveFilePicker = async () => {
      const dir = await navigator.storage.getDirectory();
      return dir.getFileHandle('SchiessTagebuch_Datenbank.json', { create: true });
    };
  });
  await page.reload();
  await visible(page, 'viewHome');
}

const readSyncedFile = (page) => page.evaluate(async () => {
  const dir = await navigator.storage.getDirectory();
  const file = await (await dir.getFileHandle('SchiessTagebuch_Datenbank.json')).getFile();
  return JSON.parse(await file.text());
});

test('Direkt-Sync: Verknüpfung bleibt nach Neustart erhalten und schreibt beim Speichern', async ({ page }) => {
  await stubSavePicker(page);
  await openBackup(page);
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Nicht verknüpft');
  await openSection(page, 'backupSync');
  await page.click('#btnLinkBackupFile');
  await expect(page.locator('#fsSyncBadge')).toHaveText('SchiessTagebuch_Datenbank.json');
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Verknüpft');
  await expect(page.locator('#fsSyncLast')).not.toHaveText('–');
  expect((await readSyncedFile(page)).sessions).toHaveLength(0);

  // Neustart: Verknüpfung kommt aus IndexedDB, Speichern schreibt automatisch in die Datei
  await page.reload();
  await visible(page, 'viewHome');
  await captureHits(page, ['9', 'T']);
  await page.click('#btnSaveSession');
  await visible(page, 'afterSaveModal');
  await expect(page.locator('#afterSaveText')).toContainText('In die verknüpfte Backup-Datei geschrieben');
  await page.click('#btnAfterSaveClose');
  expect((await readSyncedFile(page)).sessions).toHaveLength(1);

  // Verknüpfung lösen
  await goHome(page);
  await openBackup(page);
  await openSection(page, 'backupSync');
  await page.click('#btnUnlinkBackupFile');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#fsSyncBadge')).toHaveText('Nicht verknüpft');
  await page.reload();
  await visible(page, 'viewHome');
  await openBackup(page);
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Nicht verknüpft');
});

test('Direkt-Sync: nach Neustart ohne Freigabe kein stilles Scheitern, „Zugriff erneut erlauben“ hilft', async ({ page }) => {
  await stubSavePicker(page);
  await openBackup(page);
  await openSection(page, 'backupSync');
  await page.click('#btnLinkBackupFile');
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Verknüpft');

  // Wie am Handy nach einem Neustart: Browser verlangt erneute Freigabe
  await page.addInitScript(() => {
    let state = 'prompt';
    FileSystemHandle.prototype.queryPermission = async () => state;
    FileSystemHandle.prototype.requestPermission = async () => { state = 'granted'; return state; };
  });
  await page.reload();
  await visible(page, 'viewHome');
  await captureHits(page, ['9']);
  await page.click('#btnSaveSession');
  await visible(page, 'afterSaveModal');
  await expect(page.locator('#afterSaveText')).toContainText('konnte nicht beschrieben werden');
  await page.click('#btnAfterSaveClose');
  expect((await readSyncedFile(page)).sessions).toHaveLength(0);

  await goHome(page);
  await openBackup(page);
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Zugriff nötig');
  await openSection(page, 'backupSync');
  await page.click('#btnResumeSyncFile');
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Verknüpft');
  expect((await readSyncedFile(page)).sessions).toHaveLength(1);
});

test('Direkt-Sync: Absturz beim Laden der Verknüpfung → beim nächsten Start verworfen', async ({ page }) => {
  await stubSavePicker(page);
  // Zustand nach einem Absturz: Verknüpfung gespeichert, Lade-Markierung noch gesetzt
  await page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    const handle = await dir.getFileHandle('SchiessTagebuch_Datenbank.json', { create: true });
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('SchiessTagebuchDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction('meta', 'readwrite');
        tx.objectStore('meta').put({ key: 'backupFileHandle', value: handle });
        tx.oncomplete = () => { req.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
    localStorage.setItem('schiesstagebuch_fsHandleRestorePending', '1');
  });
  await page.reload();
  await visible(page, 'viewHome');
  await expect(page.locator('#toast')).toContainText('bitte Backup-Datei neu verknüpfen');
  expect(await page.evaluate(() => localStorage.getItem('schiesstagebuch_fsHandleRestorePending'))).toBeNull();
  const stored = await page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onsuccess = () => {
      const get = req.result.transaction('meta').objectStore('meta').get('backupFileHandle');
      get.onsuccess = () => { resolve(get.result ? get.result.value : 'fehlt'); req.result.close(); };
    };
  }));
  expect(stored).toBeNull();
  await openBackup(page);
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Nicht verknüpft');
});

test('Direkt-Sync: Schreibfehler wird angezeigt statt verschwiegen', async ({ page }) => {
  await page.evaluate(() => {
    window.showSaveFilePicker = async () => ({
      name: 'kaputt.json',
      createWritable: async () => { throw new DOMException('Schreiben nicht erlaubt', 'NoModificationAllowedError'); }
    });
  });
  await openBackup(page);
  await openSection(page, 'backupSync');
  await page.click('#btnLinkBackupFile');
  await expect(page.locator('#fsSyncError')).toContainText('nicht beschreibbar');
  await expect(page.locator('#backupSync .master-summary')).toHaveText('⚠ Fehler');
});

test('Direkt-Sync: ohne Browser-Unterstützung erklärender Hinweis', async ({ page }) => {
  await page.evaluate(() => { window.showSaveFilePicker = undefined; });
  await openBackup(page);
  await expect(page.locator('#backupSync .master-summary')).toHaveText('Nicht verfügbar');
  await openSection(page, 'backupSync');
  await visible(page, 'fsSyncUnsupported');
  await expect(page.locator('#fsSyncPanel')).toBeHidden();
});
