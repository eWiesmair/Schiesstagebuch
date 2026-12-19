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

// 3.4 (Nutzer, 2026-12-19): Tippen auf den Hintergrund schließt kein Fenster – nur ✕, Abbrechen, Zurück-Taste, Escape
test('Tippen neben ein Fenster schließt es nicht; ✕ schließt und gibt den Fokus zurück', async ({ page }) => {
  await captureHits(page, ['9']);
  await page.click('#btnOpenZoom');
  await visible(page, 'zoomModal');
  await page.locator('#zoomModal').click({ position: { x: 4, y: 4 } });
  await expect(page.locator('#zoomModal')).toBeVisible();
  await page.click('#btnCloseZoom');
  await expect(page.locator('#zoomModal')).toBeHidden();
  await expect(page.locator('#btnOpenZoom')).toBeFocused();

  await page.click('#btnCreatePng');
  await visible(page, 'pngModal');
  await page.locator('#pngModal').click({ position: { x: 4, y: 4 } });
  await expect(page.locator('#pngModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pngModal')).toBeHidden();
});

test('Rückfrage: Tippen daneben schließt nicht; Escape und ✕ wirken wie „Abbrechen“', async ({ page }) => {
  await captureHits(page, ['9']);
  await goHome(page);
  await page.click('#homeTileEditor'); // ungespeicherter Eintrag offen → Rückfrage „Fortsetzen“ / „Verwerfen & neu“
  await visible(page, 'confirmModal');
  await expect(page.locator('#btnConfirmCancel')).toHaveText('Fortsetzen');
  await page.locator('#confirmModal').click({ position: { x: 4, y: 4 } });
  await expect(page.locator('#confirmModal')).toBeVisible();
  await page.keyboard.press('Escape'); // = „Fortsetzen“
  await expect(page.locator('#confirmModal')).toBeHidden();
  await visible(page, 'viewEditor');
  await goHome(page);
  await page.click('#homeTileEditor');
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmClose'); // ✕ = „Fortsetzen“
  await visible(page, 'viewEditor');
});

test('Rückfrage: Zurück-Taste = „Abbrechen“, der Verlauf bleibt stimmig', async ({ page }) => {
  await captureHits(page, ['9', '8']);
  await page.click('#btnClearAll');
  await visible(page, 'confirmModal');
  await page.goBack();
  await expect(page.locator('#confirmModal')).toBeHidden();
  await visible(page, 'viewEditor');
  await page.goBack();
  await visible(page, 'viewHome');
});

// C (Nutzer C1 A / C2 A, 2026-12-19): Fenster auf der Startseite – Zurück schließt es (vorübergehender Verlaufseintrag);
// ohne Fenster verlässt Zurück die App wie bisher
test('Startseite: Zurück schließt erst ein offenes Fenster, ohne Fenster verlässt Zurück die App', async ({ page }) => {
  const nav = () => page.evaluate(() => history.state && history.state.stbNav);
  await captureHits(page, ['9']);
  await goHome(page);
  await expect.poll(nav).toEqual(['home']);

  // Zurück = „Fortsetzen“ (wie ✕/Abbrechen) → Editor; die App bleibt offen
  await page.click('#homeTileEditor');
  await visible(page, 'confirmModal');
  await page.goBack();
  await expect(page.locator('#confirmModal')).toBeHidden();
  await visible(page, 'viewEditor');
  await expect.poll(nav).toEqual(['home', 'editor']);
  await page.goBack();
  await visible(page, 'viewHome');

  // anders geschlossen (Escape bzw. Knopf): kein Eintrag bleibt übrig
  await page.click('#homeTileEditor');
  await visible(page, 'confirmModal');
  await page.keyboard.press('Escape');
  await visible(page, 'viewEditor');
  await expect.poll(nav).toEqual(['home', 'editor']);
  await page.goBack();
  await visible(page, 'viewHome');
  await page.click('#homeTileEditor');
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmCancel');
  await visible(page, 'viewEditor');
  await expect.poll(nav).toEqual(['home', 'editor']);
  await page.goBack();
  await visible(page, 'viewHome');
  await expect.poll(nav).toEqual(['home']);

  // ohne Fenster: Zurück verlässt die App
  const app = page.url();
  await page.goBack();
  await expect.poll(() => page.url()).not.toBe(app);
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
