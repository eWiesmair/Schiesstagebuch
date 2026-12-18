import fs from 'node:fs';
import { captureHits, expect, goHome, saveSession, openSettingsPage, test, visible } from './helpers.js';

const PAGE_OF = { backupFeatures: 'features', backupData: 'data', backupCloud: 'cloud', backupDb: 'cloud', backupCleanup: 'cleanup', aboutCard: 'about' };

async function openBackup(page) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
}

// Hauptbereiche sind Unterseiten der Einstellungen (Zeile in der Übersicht); Unterbereiche klappen auf der Seite auf.
// Auf Seiten mit mehreren Bereichen (Cloud & Datenbank) starten auch die Hauptbereiche zugeklappt.
async function openSection(page, id) {
  if (PAGE_OF[id]) await openSettingsPage(page, PAGE_OF[id]);
  if (await page.locator(`#${id}Body`).isHidden()) await page.click(`[aria-controls="${id}Body"]`);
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

test('Einstellungen: Übersicht mit Kurzinfo, Unterseiten mit Zurück', async ({ page }) => {
  await expect(page.locator('#homeTileBackup')).toContainText('Einstellungen');
  await openBackup(page);
  await expect(page.locator('#headerTitle')).toHaveText('Einstellungen');
  // Übersicht: nur Zeilen, keine Bereiche
  await visible(page, 'settingsHub');
  await expect(page.locator('#settingsPageHeader')).toBeHidden();
  for (const id of Object.keys(PAGE_OF)) await expect(page.locator(`#${id}`)).toBeHidden();
  await expect(page.locator('#settingsRow-cloud [data-hub-summary]')).toHaveText('Nur über die Webseite');
  await expect(page.locator('#settingsRow-db')).toHaveCount(0); // Datenbanken und Cloud sind eine Seite
  await expect(page.locator('#settingsRow-about [data-hub-summary]')).toHaveText('Nicht geprüft');

  // Sicherung: Klapp-Karten wie bei „Funktionen“ – Backup (mit Erinnerung), Stammdaten, Importieren; alle zugeklappt
  await openSection(page, 'backupData');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Sicherung');
  await expect(page.locator('#settingsHub')).toBeHidden();
  const cards = ['backupJson', 'backupShare', 'backupImport'];
  for (const id of cards) {
    await expect(page.locator(`#${id} .collapse-toggle`)).toBeVisible();
    await expect(page.locator(`#${id}Body`)).toBeHidden();
  }
  await expect(page.locator('#backupJson .collapse-toggle')).toContainText('Backup');
  await expect(page.locator('#backupShare .collapse-toggle')).toContainText('Stammdaten');
  await expect(page.locator('#backupShare .collapse-summary')).toHaveCount(0); // keine Anzahl-Pille an der Stammdaten-Karte
  await openSection(page, 'backupJson');
  await expect(page.locator('#backupLastExport')).toHaveText('Noch keines'); // letztes Backup direkt beim Backup
  await expect(page.locator('#backupJsonBody #toggleBackupReminder')).toHaveCount(1); // Erinnerung gehört zum Backup
  await openSection(page, 'backupImport');
  await expect(page.locator('#backupJsonBody')).toBeVisible(); // unabhängig auf- und zuklappbar
  await page.click('#backupJson .collapse-toggle');
  await expect(page.locator('#backupJsonBody')).toBeHidden();
  await expect(page.locator('#backupData input[type="file"]')).toHaveCount(1); // ein gemeinsamer Import
  await expect(page.locator('#toggleAfterSaveOffer, #afterSaveModal')).toHaveCount(0); // „Nach dem Speichern anbieten“ entfernt
  // Erneut öffnen: wieder alles zugeklappt
  await page.click('#btnSettingsBack');
  await openSection(page, 'backupData');
  for (const id of cards) await expect(page.locator(`#${id}Body`)).toBeHidden();
  await page.click('#btnSettingsBack');
  await visible(page, 'settingsHub');
  await expect(page.locator('#backupData')).toBeHidden();

  // Cloud & Datenbank: Cloud-Abgleich oben, Datenbank dieses Geräts darunter; beide Bereiche und ihre Unterpunkte
  // starten zugeklappt (Kopf wie unter Funktionen: Titel, Untertitel, Kurzinfo, Pfeil rechts)
  await openSettingsPage(page, 'cloud');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Cloud & Datenbank');
  await visible(page, 'backupCloud');
  await visible(page, 'backupDb');
  await expect(page.locator('#backupCloudBody')).toBeHidden();
  await expect(page.locator('#backupDbBody')).toBeHidden();
  await expect(page.locator('#backupCloud > h2 .collapse-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#backupCloud > h2 .collapse-summary')).toHaveText('Nur über die Webseite');
  await page.click('[aria-controls="backupDbBody"]');
  await visible(page, 'backupDbBody');
  await expect(page.locator('#backupCloudBody')).toBeHidden(); // unabhängig aufklappbar
  await page.click('[aria-controls="backupCloudBody"]');
  await visible(page, 'backupCloudBody');
  await expect(page.locator('#backupDb > h2 .collapse-summary')).toBeHidden(); // keine doppelte Anzahl im Kopf
  await expect(page.locator('#cloudMenu')).toBeHidden(); // ohne Projekt: kein Cloud-Stand prüfen, Gerät verbinden …
  await expect(page.locator('#backupDbLocalBody')).toBeHidden();
  await expect(page.locator('#backupDbStorageBody')).toBeHidden();
  await expect(page.locator('#backupDbLocal .collapse-summary')).toHaveText(/^\d+ Datensätze$/);
  await expect(page.locator('#backupDbStorage .collapse-summary')).toHaveText(/^(Geschützt|Nicht geschützt|Unbekannt)$/);
  await page.click('#backupDbLocal .collapse-toggle');
  await visible(page, 'backupCountSessions');
  await page.click('#backupDbStorage .collapse-toggle');
  await visible(page, 'storageLocation');
  await expect(page.locator('#backupLastExport')).toBeHidden(); // letztes Backup steht unter Sicherung
  await page.click('#btnSettingsBack');
  await openSettingsPage(page, 'cloud'); // erneut geöffnet: wieder alles zugeklappt
  await expect(page.locator('#backupDbBody')).toBeHidden();
  await page.click('[aria-controls="backupDbBody"]');
  await expect(page.locator('#backupDbLocalBody')).toBeHidden();
  await page.click('#btnSettingsBack');

  // Bereinigung: Papierkorb und Tagebuch leeren in einem Bereich
  await openSection(page, 'backupCleanup');
  await visible(page, 'trashEmpty');
  await visible(page, 'btnWipeDatabase');
  await expect(page.locator('#cleanupCloud')).toBeHidden(); // Cloud-Daten löschen nur bei eingerichteter Cloud
});

test('Einstellungen: ⓘ öffnet Info-Unterseite, Zurück führt zu Funktionen; Zurück-Taste des Browsers', async ({ page }) => {
  await openBackup(page);
  await openSection(page, 'backupFeatures');
  await openSection(page, 'featureKi');
  await expect(page.locator('#photoInstructionsText')).toBeHidden();
  await page.click('#photoEvalCard [data-settings-page="info-ki"]');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Scheibenfoto mit KI auswerten');
  await visible(page, 'settingsInfoKi');
  await expect(page.locator('#backupFeatures')).toBeHidden();
  await page.click('#btnSettingsBack');
  await visible(page, 'backupFeaturesBody');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Funktionen');
  // Zurück vom ⓘ: die zuvor aufgeklappte Funktion bleibt offen
  await visible(page, 'featureKiBody');
  await expect(page.locator('#featureMantisBody')).toBeHidden();
  // Browser-/Android-Zurück: Funktionen → Übersicht → Startseite
  await page.goBack();
  await visible(page, 'settingsHub');
  await page.goBack();
  await visible(page, 'viewHome');
});

test('Einstellungen → Funktionen: jede Funktion zugeklappt mit Status, nur ein ⓘ je Funktion', async ({ page }) => {
  await openBackup(page);
  await openSection(page, 'backupFeatures');
  await expect(page.locator('#featureMantisBody')).toBeHidden();
  await expect(page.locator('#featureKiBody')).toBeHidden();
  await expect(page.locator('#featureMantis .collapse-summary')).toHaveText('Aus');
  await expect(page.locator('#featureKi .collapse-summary')).toHaveText('Verfügbar');
  await expect(page.locator('#featureMantis [data-settings-page]')).toHaveCount(1);
  await expect(page.locator('#featureKi [data-settings-page]')).toHaveCount(1);

  await openSection(page, 'featureMantis');
  await visible(page, 'mantisImportLocked');
  await expect(page.locator('#mantisImportCard')).toBeHidden();
  await page.locator('#toggleMantis').check({ force: true });
  await visible(page, 'mantisImportCard');
  await expect(page.locator('#mantisImportLocked')).toBeHidden();
  await expect(page.locator('#featureMantis .collapse-summary')).toHaveText('Aktiviert');

  // Erneutes Öffnen der Seite: wieder alles zugeklappt, Status bleibt sichtbar
  await page.click('#btnSettingsBack');
  await expect(page.locator('#settingsRow-features [data-hub-summary]')).toHaveCount(0);
  await openSection(page, 'backupFeatures');
  await expect(page.locator('#featureMantisBody')).toBeHidden();
  await expect(page.locator('#featureMantis .collapse-summary')).toHaveText('Aktiviert');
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

// Reste des entfernten Direkt-Sync (verknüpfte Backup-Datei) und entfernter Einstellungen werden beim Start gelöscht
test('Start: entfernt Reste des früheren Direkt-Sync und von „Nach dem Speichern anbieten“', async ({ page }) => {
  await page.evaluate(() => new Promise((resolve, reject) => {
    localStorage.setItem('schiesstagebuch_fsHandleRestorePending', '1');
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('meta', 'readwrite');
      tx.objectStore('meta').put({ key: 'backupFileSync', value: { at: null, error: null } });
      tx.objectStore('meta').put({ key: 'afterSaveOffer', value: false });
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  expect(await metaKeys(page)).toEqual(expect.arrayContaining(['backupFileSync', 'afterSaveOffer']));
  await page.reload();
  await visible(page, 'viewHome');
  await expect.poll(() => metaKeys(page)).not.toContain('backupFileSync');
  await expect.poll(() => metaKeys(page)).not.toContain('afterSaveOffer');
  expect(await page.evaluate(() => localStorage.getItem('schiesstagebuch_fsHandleRestorePending'))).toBeNull();
});

test('Cloud-Abgleich: als lokale Datei nur Hinweis (Einrichtung über die Webseite)', async ({ page }) => {
  await openBackup(page);
  await expect(page.locator('#backupCloud > h2 .collapse-summary')).toHaveText('Nur über die Webseite');
  await openSection(page, 'backupCloud');
  await visible(page, 'cloudUnavailable');
  for (const id of ['cloudMenu', 'cloudStatus', 'cloudStepConfig', 'cloudStepLogin', 'cloudStepRules', 'cloudStepCreate', 'cloudStepUnlock', 'cloudStepReady']) {
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
});
