import { expect, goHome, openFeature, openSettingsPage, test, visible, masterSummary, openMasterPage } from './helpers.js';
import { LASER_MORE_SESSIONS, LASER_MORE_SHOTS, laserCsv } from './laserCsv.js';

test('Laser Academy: weitere Scheiben werden erkannt, gezeichnet und in den Stammdaten gezeigt', async ({ page }) => {
  // Ohne Funktion: kein Bereich „Laser-Scheiben“ in den Stammdaten
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  await expect(page.locator('#masterRow-laser')).toBeHidden();
  await goHome(page);

  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureLaser');
  await page.locator('#toggleLaser').check({ force: true });
  await page.setInputFiles('#inputLaserCsv', [laserCsv('demo-sessions.csv', LASER_MORE_SESSIONS), laserCsv('demo-shots.csv', LASER_MORE_SHOTS)]);
  await expect(page.locator('#laserImportFiles')).toContainText('2 Sessions');
  await expect(page.locator('#laserNewTargets')).toBeHidden(); // alle Scheiben bekannt
  await page.click('#btnLaserImport');
  await expect(page.locator('#toast')).toContainText('Laser Academy importiert: 1 neu');
  await goHome(page);

  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: '24.11.2026' }).click();
  await visible(page, 'entryLaserSection');
  const sheets = page.locator('#entryLaserWallTargets svg');
  await expect(sheets).toHaveCount(3);
  await expect(sheets.nth(0)).toHaveAttribute('data-laser-target', '96-99');
  await expect(sheets.nth(0)).toHaveAttribute('data-shots', '2');
  await expect(sheets.nth(1)).toHaveAttribute('data-laser-target', '132-135');
  await expect(sheets.nth(1)).toHaveAttribute('data-shots', '2');
  await expect(sheets.nth(2)).toHaveAttribute('data-laser-target', '100-103');
  await expect(sheets.nth(2)).toHaveAttribute('data-shots', '2');
  await expect(sheets.nth(2)).toHaveAttribute('viewBox', '0 0 512 384'); // Querformat
  await expect(page.locator('#entryLaserWallTargets figcaption')).toHaveText(['IPSC-Scheibe', 'Zwei Kreise', 'Symbole']);
  await expect(page.locator('#entryLaserLegend')).toHaveText('6× Treffer1× daneben');
  await expect(page.locator('#entryLaserWallHint')).toBeHidden();

  // Stammdaten → Laser-Scheiben: alle eingebauten Scheiben, nur ansehen
  await goHome(page);
  await page.click('#homeTileMaster');
  await visible(page, 'masterRow-laser');
  await expect(masterSummary(page, 'laser')).toHaveText('27');
  await openMasterPage(page, 'laser');
  await visible(page, 'masterLaser');
  const list = page.locator('#laserTargetList figure');
  await expect(list).toHaveCount(27);
  await expect(list.nth(0)).toHaveAttribute('data-laser-sheet', '4-7');
  await expect(list.nth(0)).toContainText('Ringscheibe');
  await expect(page.locator('#laserTargetList [data-laser-sheet="152-155"]')).toContainText('Silhouette mit Kopfkreis');
  await expect(page.locator('#laserTargetList button')).toHaveCount(0);
});
