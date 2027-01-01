import fs from 'node:fs';
import { captureHits, expect, expectButtonRule, expectDbCounts, goHome, saveSession, featureRow, featureStatus, openCard, openFeature, openSettingsPage, test, visible } from './helpers.js';

// Bereich → Seite der Einstellungen
const PAGE_OF = {
  backupFeatures: 'features', settingsData: 'data', settingsRestore: 'restore', backupTrash: 'trash', backupDevice: 'device',
  backupCloud: 'cloud', settingsGithub: 'github', backupJson: 'file', settingsShare: 'share',
  settingsConnections: 'connections', connGithub: 'conn-github', connCloud: 'conn-cloud', aboutCard: 'about', settingsAnalysis: 'analysis'
};

async function openBackup(page) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
}

// Bereiche sind Unterseiten der Einstellungen, jede Funktion eine Unterseite von „Funktionen“
async function openSection(page, id) {
  if (PAGE_OF[id]) { await openSettingsPage(page, PAGE_OF[id]); await visible(page, id); return; }
  if (id.startsWith('backupDb')) await openCard(page, id); // Klapp-Karte auf „Dieses Gerät“
  else await openFeature(page, id);
}

test('Backup: JSON-Backup', async ({ page }) => {
  await captureHits(page, ['9', 'T']);
  await saveSession(page);
  await goHome(page);
  await openBackup(page);
  await expectDbCounts(page, { Sessions: '1' });

  await openSection(page, 'backupJson');
  await expect(page.locator('#backupLastExport')).toHaveText('Keines vorhanden');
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
  await expect(page.locator('#settingsHub [data-settings-page]')).toHaveCount(6); // Funktionen, Startseite, Analyse, Daten & Sicherung, Verbindungen, Über die App
  await expect(page.locator('#settingsRow-connections [data-hub-summary]')).toBeHidden(); // nichts verbunden
  await expect(page.locator('#settingsRow-about [data-hub-summary]')).toHaveText('Nicht geprüft');

  // Daten & Sicherung: Zustand mit einem Knopf, darunter Speicherorte, Datenverwaltung (Wiederherstellen, Teilen, Vorlage), Erinnerung
  await openSection(page, 'settingsData');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Daten & Sicherung');
  await expect(page.locator('#settingsHub')).toBeHidden();
  await expect(page.locator('#dataStatusTitle')).toHaveText('Keine Daten zu sichern');
  await visible(page, 'btnSaveAll');
  await expect(page.locator('#settingsData h3')).toHaveText(['Speicherorte', 'Datenverwaltung', 'Erinnerung', 'Hilfe']);
  await expect(page.locator('#settingsRow-device [data-hub-summary]')).toHaveText(/^(Geschützt|Nicht geschützt|Unbekannt)$/);
  await expect(page.locator('#settingsRow-cloud [data-hub-summary]')).toHaveText('Nur über die Webseite');
  await expect(page.locator('#settingsRow-github [data-hub-summary]')).toHaveText('Aus');
  for (const key of ['restore', 'share', 'file', 'template']) await visible(page, `settingsRow-${key}`);
  await expect(page.locator('#settingsRow-device .set-sub')).toHaveText('0 Einträge und alle Stammdaten');
  await expect(page.locator('#toggleBackupReminder')).toBeChecked();

  // Jede Seite zeigt genau einen Bereich
  for (const [id, key] of Object.entries(PAGE_OF)) {
    await openSettingsPage(page, key);
    for (const other of Object.keys(PAGE_OF)) await expect(page.locator(`#${other}`)).toBeVisible({ visible: other === id });
  }

  // Dieses Gerät: Gespeicherte Daten und Speicher zugeklappt, Tagebuch leeren darunter
  await openSection(page, 'backupDevice');
  await expect(page.locator('#backupDbLocal .collapse-summary')).toHaveText(/^\d+ Datensätze$/);
  await openSection(page, 'backupDbLocal');
  await visible(page, 'backupCountSessions');
  await expect(page.locator('#backupDbStorageBody')).toBeHidden(); // unabhängig aufklappbar
  await openSection(page, 'backupDbStorage');
  await visible(page, 'storageLocation');
  await visible(page, 'btnWipeDatabase');
  await openSection(page, 'backupDevice'); // erneut geöffnet: wieder alles zugeklappt
  await expect(page.locator('#backupDbLocalBody')).toBeHidden();

  // Papierkorb liegt unter „Wiederherstellen“, Zurück führt Schritt für Schritt hinaus
  await openSection(page, 'backupTrash');
  await visible(page, 'trashEmpty');
  await page.click('#btnSettingsBack');
  await visible(page, 'settingsRestore');
  await expect(page.locator('#viewBackup input[type="file"][accept*="json"]')).toHaveCount(1); // ein gemeinsamer Import
  await page.click('#btnSettingsBack');
  await visible(page, 'settingsData');
  await page.click('#btnSettingsBack');
  await visible(page, 'settingsHub');
});

test('Datei wählen: jeder Knopf öffnet denselben Import', async ({ page }) => {
  const file = { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ sessions: [{ id: 'x1', date: '2026-05-01', rounds: [['9']] }] })) };
  await openBackup(page);
  for (const [key, button] of [['restore', 'label:has(#inputImportJson)'], ['share', '#backupImport [data-choose-file]']]) {
    await openSettingsPage(page, key);
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click(button)]);
    await chooser.setFiles(file);
    await visible(page, 'sharedImportModal');
    await page.click('#btnSharedImportCancel');
    await expect(page.locator('#sharedImportModal')).toBeHidden();
  }
});

test('Einstellungen: Anleitung einer Funktion, Zurück führt Schritt für Schritt; Zurück-Taste des Browsers', async ({ page }) => {
  await openBackup(page);
  await openSection(page, 'backupFeatures');
  await openSection(page, 'featureKi');
  await expect(page.locator('#settingsPageTitle')).toHaveText('KI-Trefferauswertung');
  await expect(page.locator('#backupFeatures')).toBeHidden();
  await expect(page.locator('#photoInstructionsText')).toBeHidden();
  await page.click('#featureKi [data-settings-page="info-ki"]');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Anleitung: KI-Trefferauswertung');
  await visible(page, 'settingsInfoKi');
  await page.click('#btnSettingsBack');
  await visible(page, 'featureKi');
  // Browser-/Android-Zurück: Funktion → Funktionen → Übersicht → Startseite
  await page.goBack();
  await visible(page, 'backupFeatures');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Funktionen');
  await page.goBack();
  await visible(page, 'settingsHub');
  await page.goBack();
  await visible(page, 'viewHome');
});

test('Einstellungen → Funktionen: Liste mit „An“/„Aus“, jede Funktion auf eigener Seite mit gleichem Aufbau', async ({ page }) => {
  await openBackup(page);
  await openSection(page, 'backupFeatures');
  await expect(page.locator('#backupFeatures h3')).toHaveText(['Allgemein', 'Mantis DryFire', 'Garmin']);
  await expect(page.locator('#backupFeatures [data-hub-summary]')).toHaveText(['Aus', 'Aus', 'Aus', 'Aus']);
  await expect(featureStatus(page, 'featureKi')).toHaveCount(0); // ohne Schalter kein Status
  await expect(featureStatus(page, 'featureAmmoKi')).toHaveCount(0);
  for (const id of ['featureOpticKi', 'garminBallistics']) await expect(featureRow(page, id)).toBeHidden(); // nur mit der Funktion Ballistik

  await openSection(page, 'featureMantis');
  await expect(page.locator('#settingsPageTitle')).toHaveText('MantisX');
  await expect(page.locator('#mantisImportCard')).toBeHidden();
  await visible(page, 'featureMantis'); // Anleitung auch vor dem Einschalten
  await expect(page.locator('#featureMantis [data-settings-page="info-mantis"]')).toBeVisible();
  await page.locator('#toggleMantis').check({ force: true });
  await visible(page, 'mantisImportCard');

  await page.click('#btnSettingsBack');
  await expect(featureStatus(page, 'featureMantis')).toHaveText('An');
  await expect(featureStatus(page, 'featureLaser')).toHaveText('Aus');

  // Jede Seite: genau ihr Bereich, höchstens ein goldener Knopf je Karte, nichts breiter als der Bildschirm
  for (const id of ['featureBallistics', 'featureAppointments', 'featureKi', 'featureAmmoKi', 'featureMantis', 'featureLaser', 'garminIpsc']) {
    await openSection(page, id);
    await expect(page.locator('#settingsPages > section:visible')).toHaveCount(1);
    await expectButtonRule(page, id);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.click('#btnSettingsBack');
    await visible(page, 'backupFeatures');
  }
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
  await openSection(page, 'backupCloud');
  await expect(page.locator('#cloudSetupTitle')).toHaveText('Nicht verfügbar');
  await expect(page.locator('#btnCloudSetup')).toBeHidden();
  await expect(page.locator('#cloudStepReady')).toBeHidden();
  await expect(page.locator('#cleanupCloud')).toBeHidden(); // Cloud-Daten löschen nur bei eingerichteter Cloud
  await openSection(page, 'connCloud');
  await visible(page, 'cloudUnavailable');
  for (const id of ['cloudIntro', 'cloudConnected', 'cloudUses', 'cloudMenu', 'cloudStatus', 'cloudStepConfig', 'cloudStepLogin', 'cloudStepRules', 'cloudStepCreate', 'cloudStepUnlock']) {
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
});
