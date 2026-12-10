import { expect, goHome, saveSession, test, visible } from './helpers.js';
import { csv, SESSIONS, SHOTS } from './mantisCsv.js';

async function openFeatures(page) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  // Bereich bleibt geöffnet, wenn er schon offen war
  if (await page.locator('#backupFeaturesBody').isHidden()) await page.click('#backupFeatures .master-toggle');
  await visible(page, 'backupFeaturesBody');
}

test('MantisX-CSV-Import: Vorschau mit Waffe, Import, erneuter Import ohne Änderung', async ({ page }) => {
  // Waffe in den Stammdaten (Zuordnung über den Namen)
  await page.click('#homeTileMaster');
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Titan 700');
  await page.click('#btnWeaponFormSave');
  await goHome(page);

  await openFeatures(page);
  await expect(page.locator('#mantisImportCard')).toBeHidden(); // erst mit MantisX
  await page.locator('#toggleMantis').check({ force: true });
  await visible(page, 'mantisImportCard');

  // nur die Schuss-Datei: Session-Datei fehlt
  await page.setInputFiles('#inputMantisCsv', [csv('demo-shots.csv', SHOTS)]);
  await expect(page.locator('#mantisImportHint')).toContainText('sessions.csv fehlt');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();

  await page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS)]);
  await expect(page.locator('#mantisImportFiles')).toContainText('3 Sessions');
  await expect(page.locator('#mantisImportFiles')).toContainText('6 Schüsse');
  const select = page.locator('#mantisImportWeapons select');
  await expect(select).toHaveCount(1);
  await expect(select.locator('option:checked')).toHaveText('Titan 700');
  await expect(page.locator('#mantisImportHint')).toContainText('2 neu');
  const days = page.locator('#mantisImportDays li');
  await expect(days).toHaveCount(2);
  await expect(days.nth(0)).toContainText('29.10.2026 · DryFire · Titan 700 – neu, 2 Durchgänge');
  await expect(days.nth(1)).toContainText('16.10.2026 · Training · Titan 700 – neu, 1 Durchgang');

  await page.click('#btnMantisImport');
  await expect(page.locator('#mantisImportPreview')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');

  // erneut: nichts zu tun
  await page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS), csv('demo-shots.csv', SHOTS)]);
  await expect(page.locator('#mantisImportHint')).toContainText('2 unverändert');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
  await page.click('#btnMantisImportCancel');
  await expect(page.locator('#mantisImportPreview')).toBeHidden();
  await goHome(page);

  // Tagebuch: DryFire mit Ø aus den Einzelschüssen (Session-Score 0,0), Ziehzeit und Fehlerbildern
  await page.click('#homeTileLogbook');
  const card = page.locator('#logbookList > button', { hasText: 'DryFire' });
  await expect(card).toContainText('Ø 82,4');
  await expect(card).toContainText('4 Schuss');
  await card.click();
  await visible(page, 'viewEntry');
  const details = page.locator('#entryDetails');
  await expect(details).toContainText('Titan 700');
  await expect(details).toContainText('Holster-Ziehen-Analyse: 2 Schuss · Score 83,3 · 2,77 s Ziehzeit · Ø 3,15 s');
  await expect(details).toContainText('Ø Ziehzeit');
  await expect(details).toContainText('Fehlerbilder');

  // Editor zeigt die Zusatzwerte je Durchgang
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#sensorRuns [data-role="extra"]').nth(1)).toContainText('MantisX-Import · Ø Ziehzeit 3,15 s');
});

test('MantisX-CSV-Import: nach dem Import geändert, entfernt oder gelöscht → nicht erneut importiert', async ({ page }) => {
  await openFeatures(page);
  await page.locator('#toggleMantis').check({ force: true });
  const importFiles = () => page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS), csv('demo-shots.csv', SHOTS)]);
  await importFiles();
  await expect(page.locator('#mantisImportHint')).toContainText('2 neu');
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');
  await goHome(page);

  // MantisX-Fehler ausbessern: „live fire“ war Trockentraining → Training auf DryFire umstellen
  await page.click('#homeTileLogbook');
  await page.locator('#logbookList > button', { hasText: '16.10.2026' }).click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await page.click('#sessionTypeButtons [data-session-type="dryfire"]');
  await saveSession(page);
  await goHome(page);

  // 29.10.: einen Durchgang entfernen
  await page.click('#homeTileLogbook');
  await page.locator('#logbookList > button', { hasText: '29.10.2026' }).click();
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(2);
  await page.locator('#sensorRuns [data-action="remove"]').first().click();
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(1);
  await saveSession(page);
  await goHome(page);

  await openFeatures(page);
  await importFiles();
  await expect(page.locator('#mantisImportHint')).toContainText('Vorschau: 2 unverändert');
  const days = page.locator('#mantisImportDays li');
  await expect(days.nth(0)).toContainText('29.10.2026 · DryFire – schon importiert (1 entfernt)');
  await expect(days.nth(1)).toContainText('16.10.2026 · DryFire – schon importiert');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
  await page.click('#btnMantisImportCancel');
  await goHome(page);

  // Eintrag löschen und Papierkorb leeren: wird trotzdem nicht erneut angelegt
  await page.click('#homeTileLogbook');
  await page.locator('#logbookList > button', { hasText: '16.10.2026' }).click();
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewLogbook');
  await goHome(page);
  await page.click('#homeTileBackup');
  if (await page.locator('#backupCleanupBody').isHidden()) await page.click('#backupCleanup .master-toggle');
  await page.click('#btnEmptyTrash');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#btnEmptyTrash')).toBeDisabled();
  await goHome(page);
  await openFeatures(page);
  await importFiles();
  await expect(page.locator('#mantisImportHint')).toContainText('Vorschau: 2 unverändert');
  await expect(days.nth(1)).toContainText('16.10.2026 · Training – schon importiert, gelöscht');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
});
