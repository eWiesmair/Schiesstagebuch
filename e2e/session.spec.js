import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

test('Start zeigt den Home-Screen', async ({ page }) => {
  await expect(page.locator('#homeEditorInfo')).toContainText('leerer Maske');
  for (const id of ['homeTileEditor', 'homeTileLogbook', 'homeTileMaster', 'homeTileStats', 'homeTileProof', 'homeTileBackup']) {
    await visible(page, id);
  }
});

test('Training erfassen, speichern und nach Neuladen im Tagebuch öffnen', async ({ page }) => {
  await captureHits(page, ['9', 'T', '8', 'X', '7']);
  await expect(page.locator('#roundsList')).toContainText('R01');
  await saveSession(page);
  await expect(page.locator('#sessionStatusText')).not.toContainText('Neue Aktivität');

  await page.reload();
  await visible(page, 'viewHome');
  await expect(page.locator('#homeLogbookInfo')).toContainText('1 Eintrag');

  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  await expect(page.locator('#logbookList')).toContainText('44');
  await page.locator('#logbookList > *').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('10 Runden × 5 Schuss');

  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
});

test('Tagebuch-Suche filtert die Einträge', async ({ page }) => {
  await captureHits(page, ['9']);
  await saveSession(page);
  await goHome(page);
  await page.click('#homeTileLogbook');
  await expect(page.locator('#logbookList > *')).toHaveCount(1);
  await page.fill('#filterSearch', 'gibt es nicht');
  await expect(page.locator('#logbookList > *')).toHaveCount(0);
  await visible(page, 'logbookEmptyState');
});

test('Analyse zeigt Kennzahlen und Verlauf', async ({ page }) => {
  for (const keys of [['9', '9'], ['T', 'T']]) {
    await captureHits(page, keys);
    await saveSession(page);
    await goHome(page);
  }
  await page.click('#homeTileStats');
  await visible(page, 'viewStats');
  await expect(page.locator('#kpiSessions')).toHaveText('2');
  await expect(page.locator('#trendChartContainer svg')).toBeVisible();
});
