import fs from 'node:fs';
import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

test('Daten: JSON-Backup und CSV-Export', async ({ page }) => {
  await captureHits(page, ['9', 'T']);
  await saveSession(page);
  await goHome(page);
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await expect(page.locator('#backupCountSessions')).toHaveText('1');

  const [json] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  const backup = JSON.parse(fs.readFileSync(await json.path(), 'utf8'));
  expect(backup.sessions).toHaveLength(1);

  const [csv] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportCsv')]);
  expect(csv.suggestedFilename()).toMatch(/\.csv$/);
  expect(fs.readFileSync(await csv.path(), 'utf8').split('\n').length).toBeGreaterThan(1);
});
