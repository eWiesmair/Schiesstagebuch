import { expect, goHome, saveSession, test, visible } from './helpers.js';

test('Fallscheiben: Wertungsmodus anlegen, Treffer/Fehler erfassen, im Tagebuch und in der Ansicht', async ({ page }) => {
  // Stammdaten: neuer Wertungsmodus „Fallscheiben“ – Icon „Fallscheibe“ wird mitgewählt, kein X-Schalter
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'Popper 10m');
  await page.click('[data-profile-mode="plates"]');
  await expect(page.locator('[data-target-type="plate"]')).toHaveClass(/border-gold-400/);
  await expect(page.locator('#profileFormShowXWrap')).toBeHidden();
  await expect(page.locator('#profileFormTargetWrap')).toBeHidden(); // Scheibe nur bei Ringwertung
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#profileList')).toContainText('Popper 10m');
  await expect(page.locator('#profileList')).toContainText('Fallscheiben (Treffer/Fehler) • Fallscheibe');

  // Setup: Modus wählen, Ablauf 2 Runden × 3 Scheiben, kein Höchstwert
  await goHome(page);
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  const option = page.locator('#selectScoringProfile option', { hasText: 'Popper 10m' });
  await page.selectOption('#selectScoringProfile', await option.getAttribute('value'));
  await expect(page.locator('#sessionTargetInfo')).toBeHidden();
  await expect(page.locator('#shotsPerRoundLabel')).toHaveText('Scheiben / Runde');
  await page.fill('#inputRoundsCount', '2');
  await page.locator('#inputRoundsCount').blur();
  await page.fill('#inputShotsPerRound', '3');
  await page.locator('#inputShotsPerRound').blur();
  await expect(page.locator('#formatSummary')).toHaveText('2 Runden × 3 Fallscheiben = 6 Scheiben');

  // Treffer: nur S und M, per Klick und Tastatur (T = Treffer, 0 = Fehler)
  await page.click('#tabBtnHits');
  await expect(page.locator('#keypadGrid button')).toHaveCount(2);
  await page.locator('#keypadGrid button', { hasText: 'S' }).click();
  await page.locator('#keypadGrid button', { hasText: 'M' }).click();
  await page.keyboard.press('T');
  await page.keyboard.press('0');
  await page.keyboard.press('A'); // ungültig, nichts passiert
  await expect(page.locator('#uiRoundRow_0')).toContainText('2');
  await expect(page.locator('#activeSlotLabel')).toContainText('Runde 02 • Scheibe 2 / 3');
  await saveSession(page);

  await goHome(page);
  await page.click('#homeTileLogbook');
  const card = page.locator('#logbookList > *').first();
  await expect(card).toContainText('2 / 6');
  await expect(card).toContainText('50 %');
  await card.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('2 Runden × 3 Fallscheiben');
  await expect(page.locator('#entryDetails')).toContainText('Trefferquote');
  await expect(page.locator('#entryRoundsSummary')).toContainText('4 Scheiben gewertet');
});
