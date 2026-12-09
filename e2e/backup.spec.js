import fs from 'node:fs';
import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

const BACKUP_SECTIONS = ['backupData', 'backupJson', 'backupShare', 'backupCloud', 'backupDb', 'backupDbLocal', 'backupDbCloud', 'backupCleanup', 'aboutCard'];

async function openBackup(page) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
}

async function openSection(page, id) {
  await page.locator(`#${id} .master-toggle`).first().click();
  await visible(page, `${id}Body`);
}

test('Backup: JSON-Backup', async ({ page }) => {
  await captureHits(page, ['9', 'T']);
  await saveSession(page);
  await goHome(page);
  await openBackup(page);
  await expect(page.locator('#backupCountSessions')).toHaveText('1');

  await openSection(page, 'backupData');
  await openSection(page, 'backupJson');
  const [json] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  const backup = JSON.parse(fs.readFileSync(await json.path(), 'utf8'));
  expect(backup.sessions).toHaveLength(1);
  await expect(page.locator('#backupSync, #backupCsv, #btnExportCsv')).toHaveCount(0);
});

test('Einstellungen: Titel, Bereiche zugeklappt mit Kurzinfo, auf- und zuklappbar', async ({ page }) => {
  await expect(page.locator('#homeTileBackup')).toContainText('Einstellungen');
  await openBackup(page);
  await expect(page.locator('#headerTitle')).toHaveText('Einstellungen');
  for (const id of BACKUP_SECTIONS) {
    await expect(page.locator(`#${id} .master-toggle`).first()).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(`#${id}Body`)).toBeHidden();
  }
  await expect(page.locator('#backupDb > h2 .master-summary')).toHaveText('0 Einträge');

  // Daten: Unterbereiche JSON-Backup und Stammdaten teilen, unabhängig aufklappbar
  await openSection(page, 'backupData');
  await expect(page.locator('#backupData > h2 .master-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#backupJsonBody')).toBeHidden();
  await expect(page.locator('#backupShareBody')).toBeHidden();
  await openSection(page, 'backupShare');
  await expect(page.locator('#backupJsonBody')).toBeHidden();
  await page.click('#backupData > h2 .master-toggle');
  await expect(page.locator('#backupDataBody')).toBeHidden();

  // Datenbanken: Unterbereiche Lokal und Cloud, unabhängig aufklappbar
  await openSection(page, 'backupDb');
  await expect(page.locator('#backupDb > h2 .master-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#backupDbLocalBody')).toBeHidden();
  await expect(page.locator('#backupDbLocal .master-summary')).toHaveText(/^\d+ Datensätze$/);
  await expect(page.locator('#backupDbCloud .master-summary')).toHaveText('Nicht eingerichtet');
  await openSection(page, 'backupDbLocal');
  await visible(page, 'storageLocation');
  await expect(page.locator('#dbLocalRecords')).toHaveText(/^\d+$/);
  await expect(page.locator('#dbLocalLastSyncRow')).toBeHidden(); // ohne Cloud keine Abgleich-Infos
  await openSection(page, 'backupDbCloud');
  await visible(page, 'dbCloudNotReady');
  await expect(page.locator('#btnCloudCompare')).toBeDisabled();
  await expect(page.locator('#dbCloudTableWrap')).toBeHidden();
  await page.click('#backupDb > h2 .master-toggle');
  await expect(page.locator('#backupDbBody')).toBeHidden();

  // Bereinigung: Papierkorb und Tagebuch leeren in einem Bereich
  await openSection(page, 'backupCleanup');
  await visible(page, 'trashEmpty');
  await visible(page, 'btnWipeDatabase');
});

const metaKeys = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('SchiessTagebuchDB');
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const keys = req.result.transaction('meta').objectStore('meta').getAllKeys();
    keys.onsuccess = () => { req.result.close(); resolve(keys.result); };
    keys.onerror = () => reject(keys.error);
  };
}));

// Reste des entfernten Direkt-Sync (verknüpfte Backup-Datei) werden beim Start gelöscht
test('Start: entfernt Reste des früheren Direkt-Sync', async ({ page }) => {
  await page.evaluate(() => new Promise((resolve, reject) => {
    localStorage.setItem('schiesstagebuch_fsHandleRestorePending', '1');
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('meta', 'readwrite');
      tx.objectStore('meta').put({ key: 'backupFileSync', value: { at: null, error: null } });
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  expect(await metaKeys(page)).toContain('backupFileSync');
  await page.reload();
  await visible(page, 'viewHome');
  await expect.poll(() => metaKeys(page)).not.toContain('backupFileSync');
  expect(await page.evaluate(() => localStorage.getItem('schiesstagebuch_fsHandleRestorePending'))).toBeNull();
});

test('Cloud-Abgleich: als lokale Datei nur Hinweis (Einrichtung über die Webseite)', async ({ page }) => {
  await openBackup(page);
  await expect(page.locator('#backupCloud .master-summary')).toHaveText('Nur über die Webseite');
  await openSection(page, 'backupCloud');
  await visible(page, 'cloudUnavailable');
  for (const id of ['cloudStatus', 'cloudStepConfig', 'cloudStepLogin', 'cloudStepRules', 'cloudStepCreate', 'cloudStepUnlock', 'cloudStepReady']) {
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
});
