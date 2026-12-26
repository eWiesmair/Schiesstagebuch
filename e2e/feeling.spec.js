import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

test.use({ masterData: 'defaults' });

const face = (page, n) => page.locator(`#feelingButtons [data-feeling="${n}"]`);
const feelingRow = (page) => page.locator('#entryDetails dt', { hasText: 'Gefühl' }).locator('xpath=following-sibling::dd[1]');
const openNewest = async (page) => {
  await page.click('#homeRecentList button');
  await visible(page, 'viewEntry');
};

test('Training: Karte unter den Treffern, nochmal tippen löscht, Eintrag zeigt das Gefühl, Vorlage übernimmt es nicht', async ({ page }) => {
  await captureHits(page, ['9', '8']);
  await visible(page, 'feelingCard');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#feelingCard')).toBeHidden();
  await page.click('#tabBtnHits');
  await expect(page.locator('#feelingButtons .chip-on')).toHaveCount(0);
  await face(page, 2).click();
  await expect(face(page, 2)).toHaveAttribute('aria-pressed', 'true');
  await face(page, 2).click();
  await expect(page.locator('#feelingButtons .chip-on')).toHaveCount(0);
  await face(page, 4).click();
  await page.keyboard.press('7'); // Tastatur trägt weiter Treffer ein
  await saveSession(page);
  await page.reload();
  await visible(page, 'viewHome');
  await openNewest(page);
  await expect(feelingRow(page)).toHaveText('Stark');
  await expect(feelingRow(page).locator('svg')).toBeVisible();
  await expect(page.locator('#entryRoundsSummary')).toContainText('3 Schuss');

  await page.click('#btnEntryEdit');
  await page.click('#tabBtnHits');
  await expect(face(page, 4)).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btnEditorBack');
  await page.click('#btnEntryTemplate');
  await visible(page, 'feelingCard');
  await expect(page.locator('#feelingButtons .chip-on')).toHaveCount(0);
});

test('Ohne Treffer steht die Karte im Setup: DryFire und ohne Ablauf ja, Weiterbildung und Siegerehrung nein', async ({ page }) => {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  const type = (id) => page.click(`#sessionTypeButtons [data-session-type="${id}"]`);
  await expect(page.locator('#feelingCard')).toBeHidden(); // Training: im Reiter „Treffer“
  await page.locator('#inputWithFormat').uncheck({ force: true });
  await visible(page, 'feelingCard');
  for (const id of ['course', 'ceremony']) {
    await type(id);
    await expect(page.locator('#feelingCard')).toBeHidden();
  }
  await type('dryfire');
  await visible(page, 'feelingCard');
  await face(page, 5).click();
  await saveSession(page);
  await goHome(page);
  await openNewest(page);
  await expect(feelingRow(page)).toHaveText('Sehr stark');
});
