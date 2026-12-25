import { backToList, expect, goHome, openItem, removeItem, saveSession, seedDefaultMasterData, test, visible } from './helpers.js';

test('Fallscheiben: Wertungsmodus anlegen, Treffer/Fehler erfassen, im Tagebuch und in der Ansicht', async ({ page }) => {
  // Stammdaten: neuer Wertungsmodus „Fallscheiben“ – Icon „Fallscheibe“ wird mitgewählt, kein X-Schalter
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'Popper 10m');
  await page.click('[data-profile-mode="plates"]');
  await expect(page.locator('[data-target-type="plate"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#profileFormShowX')).toBeDisabled();
  await expect(page.locator('#profileFormTarget')).toBeDisabled(); // Scheibe nur bei Ringwertung (ausgegraut)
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
  await expect(page.locator('#formatSummary')).toHaveText('2 × 3 = 6 Scheiben');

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

test('Fallscheiben: „Verwendet in“ zählt Einträge auch, wenn der Wertungsmodus neu angelegt wurde', async ({ page }) => {
  await seedDefaultMasterData(page);
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', 'sp_plates');
  await page.click('#tabBtnHits');
  await page.keyboard.press('T');
  await saveSession(page);
  await goHome(page);

  // Modus löschen und mit gleicher Wertung neu anlegen: neue ID, der Eintrag behält die alte
  await page.click('#homeTileMaster');
  if (await page.locator('#masterProfilesBody').isHidden()) await page.click('#masterProfiles .collapse-toggle');
  await removeItem(page, 'profileList', 'Fallscheiben');
  await expect(page.locator('#confirmModal')).toContainText('In 1 Eintrag verwendet');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#profileList')).not.toContainText('Treffer/Fehler');
  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'Fallscheibe neu');
  await page.click('[data-profile-mode="plates"]');
  await page.click('#btnProfileFormSave');
  await backToList(page);

  await openItem(page, 'profileList', 'Fallscheibe neu');
  await expect(page.locator('#itemUsage .collapse-summary')).toHaveText('1 Eintrag');
  await page.click('#itemUsage .collapse-toggle');
  await expect(page.locator('#itemUsageBody')).toHaveText('In 1 Eintrag im Tagebuch');
});
