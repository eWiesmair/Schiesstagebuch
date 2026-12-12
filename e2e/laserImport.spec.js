import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';
import { laserCsv, laserFiles, LASER_SESSIONS, LASER_SHOTS } from './laserCsv.js';
import { csv, SESSIONS } from './mantisCsv.js';

async function openLaser(page) {
  await openSettingsPage(page, 'features');
  await visible(page, 'backupFeaturesBody');
  await openFeature(page, 'featureLaser');
}

test('Laser Academy: eigene Funktion, neue Scheibe gemeldet, Tutorials übersprungen, Import und Eintrag', async ({ page }) => {
  await openLaser(page);
  await expect(page.locator('#featureLaser .master-summary')).toHaveText('Aus');
  await expect(page.locator('#laserImportCard')).toBeHidden(); // erst mit Laser Academy
  await page.locator('#toggleLaser').check({ force: true });
  await visible(page, 'laserImportCard');
  await expect(page.locator('#featureLaser .master-summary')).toHaveText('Aktiviert');
  await expect(page.locator('#mantisImportCard')).toBeHidden(); // MantisX bleibt eigenständig aus

  // MantisX-Datei in der Laser-Karte: abgelehnt mit Hinweis auf die richtige Karte
  await page.setInputFiles('#inputLaserCsv', [csv('mx-sessions.csv', SESSIONS)]);
  await expect(page.locator('#toast')).toContainText('stammt aus MantisX');
  await expect(page.locator('#laserImportPreview')).toBeHidden();

  // nur die Session-Datei: Schuss-Datei fehlt
  await page.setInputFiles('#inputLaserCsv', [laserCsv('demo-sessions.csv', LASER_SESSIONS)]);
  await expect(page.locator('#laserImportHint')).toContainText('shots.csv fehlt');
  await expect(page.locator('#btnLaserImport')).toBeDisabled();

  await page.setInputFiles('#inputLaserCsv', [laserCsv('demo-shots.csv', LASER_SHOTS)]);
  await expect(page.locator('#laserImportFiles')).toContainText('4 Sessions');
  await expect(page.locator('#laserImportFiles')).toContainText('16 Schüsse');
  // neue Scheibe vor dem Import gemeldet, mit Umgang
  await visible(page, 'laserNewTargets');
  await expect(page.locator('#laserNewTargets')).toContainText('Scheibe 12-15: aufgestellt in 1 Session (3 Schüsse)');
  await expect(page.locator('#laserNewTargets')).toContainText('So wird importiert');
  // Tutorials standardmäßig übersprungen
  await expect(page.locator('#laserTutorialsLabel')).toHaveText('Tutorials überspringen (1)');
  await expect(page.locator('#inputLaserSkipTutorials')).toBeChecked();
  await expect(page.locator('#laserImportHint')).toContainText('2 neu');
  await page.locator('#inputLaserSkipTutorials').uncheck({ force: true });
  await expect(page.locator('#laserImportHint')).toContainText('3 neu');
  await page.locator('#inputLaserSkipTutorials').check({ force: true });
  const days = page.locator('#laserImportDays li');
  await expect(days).toHaveCount(2);
  await expect(days.nth(0)).toContainText('22.11.2026 · DryFire – neu, 1 Durchgang');
  await expect(days.nth(1)).toContainText('21.11.2026 · DryFire – neu, 2 Durchgänge');

  await page.click('#btnLaserImport');
  await expect(page.locator('#laserImportPreview')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Laser Academy importiert: 2 neu');

  // erneut: nichts zu tun
  await page.setInputFiles('#inputLaserCsv', laserFiles());
  await expect(page.locator('#laserImportHint')).toContainText('2 unverändert');
  await expect(page.locator('#btnLaserImport')).toBeDisabled();
  await page.click('#btnLaserImportCancel');
  await goHome(page);

  // Tagebuch: DryFire mit Ø Ring aus den Laser-Schüssen
  await page.click('#homeTileLogbook');
  const card = page.locator('#logbookList > button', { hasText: '21.11.2026' });
  await expect(card).toContainText('Ø Ring 9,3');
  await expect(card).toContainText('11 Schuss');
  await expect(card).toContainText('Laser Academy');
  await card.click();
  await visible(page, 'viewEntry');
  const details = page.locator('#entryDetails');
  await expect(details).toContainText('Laser-Punkte');
  await expect(details).toContainText('9,3 (7 Ringtreffer)');
  await expect(details).toContainText('Bullseye 5-Shot: 5 Schuss · 46 Punkte · Ring Ø 9,2 · 60 s Dauer');

  // Editor zeigt die Laser-Zusatzwerte je Durchgang
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#sensorRuns [data-role="extra"]').nth(1))
    .toContainText('Laser-Academy-Import · 21 Punkte · 2 Ringtreffer, Ø 9,5 · 2× Formen/Zahlen · 1× daneben · 1× nicht erkannt · 3 m');
});

test('Laser Academy: Laser-Datei in der MantisX-Karte wird abgelehnt', async ({ page }) => {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureMantis');
  await page.locator('#toggleMantis').check({ force: true });
  await page.setInputFiles('#inputMantisCsv', laserFiles());
  await expect(page.locator('#toast')).toContainText('stammt aus Laser Academy');
  await expect(page.locator('#mantisImportPreview')).toBeHidden();
});
