import { expect, goHome, saveSession, test, visible } from './helpers.js';

// Auszug aus einem echten MantisX-Export (29.10.2026, Uhrzeiten UTC)
const SESSIONS = `Username,demo
Sessions,3
Shots,6
Average Score,73.8

ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count,Notes,Comments,Handedness
35825165,2026-10-29 17:45:38 UTC,0.0,dry practice,pistol,Titan 700 .9mm,Holster-Ziehen-Analyse,2,,,Right
35825101,2026-10-29 17:39:16 UTC,81.4,dry practice,pistol,Titan 700 .9mm,Nur Schießhand,2,,,Right
35657747,2026-10-16 14:54:45 UTC,89.9,live fire,pistol,Titan 700 .9mm,Open Training,2,,,Right
`;
const SHOTS = `Session ID,Date,Time Stamp,Score,Split,Angle,Problem,Recovery Time,Recoil Angle,Recoil Width,Muzzle Rise,Holster-Time to Grip,Holster-Time to Pull,Holster-Time to Horizontal,Holster-Time to Target,Holster-Time to Shot,Holster-Total Time
35825165,2026-10-29 17:45:38+00:00,2026-10-29 17:45:57.573000+00:00,89.1,2.77,58.39,HEELING,,,,,0.49,0.38,0.33,0.21,1.36,2.77
35825165,2026-10-29 17:45:38+00:00,2026-10-29 17:46:09.200000+00:00,77.4,3.53,259.49,PUSHING FORWARD,,,,,0.75,0.0,0.74,0.0,2.04,3.53
35825101,2026-10-29 17:39:16+00:00,2026-10-29 17:39:30.000000+00:00,80.0,0.00,283.12,TIGHTENING GRIP,,,,,,,,,,
35825101,2026-10-29 17:39:16+00:00,2026-10-29 17:40:16.500000+00:00,83.0,46.50,241.91,GREAT SHOT,,,,,,,,,,
35657747,2026-10-16 14:54:45+00:00,2026-10-16 14:55:00.000000+00:00,90.0,0.00,283.12,PUSHING,,,,,,,,,,
35657747,2026-10-16 14:54:45+00:00,2026-10-16 14:56:00.000000+00:00,89.8,60.00,283.12,GREAT SHOT,,,,,,,,,,
`;
const csv = (name, text) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });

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
