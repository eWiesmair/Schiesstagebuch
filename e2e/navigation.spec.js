import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

// Zurück-Taste (Android/Browser) führt zur vorherigen Ansicht statt die App zu verlassen
test('Zurück-Taste: vorherige Ansicht, Logo kürzt den Verlauf', async ({ page }) => {
  await captureHits(page, ['9', 'T', '8']);
  await saveSession(page);
  await page.goBack();
  await visible(page, 'viewHome');

  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  await page.locator('#logbookList > button').first().click();
  await visible(page, 'viewEntry');
  await page.goBack();
  await visible(page, 'viewLogbook');
  await page.goBack();
  await visible(page, 'viewHome');

  // Logo → Startseite: kein Bereich mehr „dahinter“
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  await goHome(page);
  await expect.poll(() => page.evaluate(() => history.state && history.state.stbNav)).toEqual(['home']);
});

test('Zurück-Taste schließt zuerst einen offenen Dialog', async ({ page }) => {
  await captureHits(page, ['9']);
  await page.click('#btnOpenZoom');
  await visible(page, 'zoomModal');
  await page.goBack();
  await expect(page.locator('#zoomModal')).toBeHidden();
  await visible(page, 'viewEditor');
  await page.goBack();
  await visible(page, 'viewHome');
});

test('Zurück-Taste beim Bearbeiten aus der Eintrag-Ansicht', async ({ page }) => {
  await captureHits(page, ['9', '8']);
  await saveSession(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');

  // ungeändert: direkt zurück zum Eintrag
  await page.goBack();
  await visible(page, 'viewEntry');

  // geändert: Rückfrage, „Weiter bearbeiten“ bleibt im Editor
  await page.click('#btnEntryEdit');
  await page.keyboard.press('7');
  await page.goBack();
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmCancel');
  await visible(page, 'viewEditor');
  await page.goBack();
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewEntry');
  await page.goBack();
  await visible(page, 'viewHome');
});
