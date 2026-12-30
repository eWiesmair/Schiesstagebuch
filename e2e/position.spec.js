import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

// Anschlag bei Langwaffen (core/position.js)
test.use({ masterData: 'defaults' });

const chip = (page, id) => page.locator(`#positionButtons [data-position="${id}"]`);
const positionRow = (page) => page.locator('#entryDetails dt', { hasText: 'Anschlag' }).locator('xpath=following-sibling::dd[1]');

async function addWeapon(page, name, type) {
  await page.click('#homeTileMaster');
  await page.click('#btnNewWeapon');
  await visible(page, 'weaponForm');
  await page.fill('#weaponFormName', name);
  await page.click(`#weaponForm [data-weapon-type="${type}"]`);
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponForm')).toBeHidden();
  await goHome(page);
}

test('Anschlag: nur bei Langwaffen, nochmal tippen löscht, steht im Eintrag und trennt die Analyse', async ({ page }) => {
  await addWeapon(page, 'Testbüchse', 'precision');
  await addWeapon(page, 'Testpistole', 'pistol');
  await captureHits(page, ['9', '8']);
  await page.click('#tabBtnSetup');
  await expect(page.locator('#positionWrap')).toBeHidden(); // ohne Waffe
  await page.selectOption('#selectWeapon', { label: 'Testpistole' });
  await expect(page.locator('#positionWrap')).toBeHidden();
  await page.selectOption('#selectWeapon', { label: 'Testbüchse' });
  await visible(page, 'positionWrap');
  await expect(page.locator('#positionButtons button')).toHaveText(['Liegend', 'Sitzend', 'Kniend', 'Stehend']);
  await expect(page.locator('#positionButtons .chip-on')).toHaveCount(0);

  await chip(page, 'sitting').click();
  await expect(chip(page, 'sitting')).toHaveAttribute('aria-pressed', 'true');
  await chip(page, 'sitting').click();
  await expect(page.locator('#positionButtons .chip-on')).toHaveCount(0);
  await chip(page, 'prone').click();
  await page.fill('#inputDistance', '100m');
  await saveSession(page);

  // „Neuer Eintrag“ übernimmt den Anschlag; Wechsel auf stehend = eigener Eintrag
  await page.click('#btnHeaderNewSession');
  await page.keyboard.press('7');
  await page.click('#tabBtnSetup');
  await expect(chip(page, 'prone')).toHaveAttribute('aria-pressed', 'true');
  await chip(page, 'standing').click();
  await saveSession(page);

  await page.reload();
  await visible(page, 'viewHome');
  await page.click('#homeRecentList button');
  await visible(page, 'viewEntry');
  await expect(positionRow(page)).toHaveText('Stehend');
  await goHome(page);
  await page.click('#homeTrendsAll');
  await expect(page.locator('#disciplineList button', { hasText: '100 m · Stehend' })).toHaveCount(1);
  await expect(page.locator('#disciplineList button', { hasText: '100 m · Liegend' })).toHaveCount(1);
});

test('Anschlag: bei DryFire ja, bei IPSC, Weiterbildung und Siegerehrung nein', async ({ page }) => {
  await addWeapon(page, 'Testbüchse', 'ar');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectWeapon', { label: 'Testbüchse' });
  await visible(page, 'positionWrap');
  const type = (id) => page.click(`#sessionTypeButtons [data-session-type="${id}"]`);
  for (const id of ['course', 'ceremony']) {
    await type(id);
    await expect(page.locator('#positionWrap')).toBeHidden();
  }
  await type('dryfire');
  await visible(page, 'positionWrap');
  await type('training');
  await page.selectOption('#selectScoringProfile', 'sp_ipsc');
  await expect(page.locator('#positionWrap')).toBeHidden();
});
