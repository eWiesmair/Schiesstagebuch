import { captureHits, expect, goHome, saveSession, test, visible, newItem } from './helpers.js';

// Anschlag bei Langwaffen (core/position.js)
test.use({ masterData: 'defaults' });

const detail = (page, label) => page.locator('#entryDetails dt', { hasText: label }).locator('xpath=following-sibling::dd[1]');

async function addWeapon(page, name, type) {
  await page.click('#homeTileMaster');
  await newItem(page, 'weapons');
  await visible(page, 'weaponForm');
  await page.fill('#weaponFormName', name);
  await page.click(`#weaponForm [data-weapon-type="${type}"]`);
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponForm')).toBeHidden();
  await goHome(page);
}

test('Anschlag & Auflage: nur bei Langwaffen, hinten nur mit Auflage vorne, steht in Liste und Eintrag und trennt die Analyse', async ({ page }) => {
  await addWeapon(page, 'Testbüchse', 'precision');
  await addWeapon(page, 'Testpistole', 'pistol');
  await captureHits(page, ['9', '8']);
  await page.click('#tabBtnSetup');
  await expect(page.locator('#stanceCard')).toBeHidden(); // ohne Waffe
  await page.selectOption('#selectWeapon', { label: 'Testpistole' });
  await expect(page.locator('#stanceCard')).toBeHidden();
  await page.selectOption('#selectWeapon', { label: 'Testbüchse' });
  await visible(page, 'stanceCard');
  await expect(page.locator('#selectPosition')).toHaveValue('');
  await expect(page.locator('#selectSupportFront optgroup')).toHaveCount(4);

  await page.selectOption('#selectPosition', { label: 'Liegend' });
  await expect(page.locator('#supportRearWrap')).toBeHidden();
  await page.selectOption('#selectSupportFront', { label: 'Riemen' });
  await expect(page.locator('#supportRearWrap')).toBeHidden();
  await page.selectOption('#selectSupportFront', { label: 'Zweibein (Bipod)' });
  await page.selectOption('#selectSupportRear', { label: 'Rear Bag / Squeeze Bag' });
  await page.fill('#inputDistance', '100m');
  await saveSession(page);

  // „Neuer Eintrag“ übernimmt alles; Wechsel = eigener Eintrag
  await page.click('#btnHeaderNewSession');
  await page.keyboard.press('7');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#selectPosition')).toHaveValue('prone');
  await expect(page.locator('#selectSupportRear')).toHaveValue('bag');
  await page.selectOption('#selectPosition', { label: 'Stehend' });
  await page.selectOption('#selectSupportFront', { label: 'Dreibein-Zielstock' });
  await page.selectOption('#selectSupportRear', '');
  await page.locator('#inputMovingTarget').check();
  await saveSession(page);

  await page.reload();
  await visible(page, 'viewHome');
  await page.click('#homeRecentAll');
  const rows = page.locator('#logbookList button');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: 'Liegend · Zweibein' })).toHaveCount(1);
  await rows.filter({ hasText: 'Stehend · Dreibeinstock' }).click();
  await visible(page, 'viewEntry');
  await expect(detail(page, 'Körperhaltung')).toHaveText('Stehend');
  await expect(detail(page, 'Auflage vorne')).toHaveText('Dreibein-Zielstock');
  await expect(detail(page, 'Ziel')).toHaveText('Bewegt');
  await expect(page.locator('#entryDetails dt', { hasText: 'Auflage hinten' })).toHaveCount(0);
  await goHome(page);
  await page.click('#homeTrendsAll');
  await expect(page.locator('#disciplineList button', { hasText: '100 m' }).filter({ hasText: 'Stehend · Dreibeinstock · bewegt' })).toHaveCount(1);
  await expect(page.locator('#disciplineList button', { hasText: '100 m' }).filter({ hasText: 'Liegend · Zweibein' })).toHaveCount(1);
});

test('Anschlag & Auflage: bei DryFire ja, bei IPSC, Weiterbildung und Siegerehrung nein', async ({ page }) => {
  await addWeapon(page, 'Testbüchse', 'ar');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectWeapon', { label: 'Testbüchse' });
  await visible(page, 'stanceCard');
  const type = (id) => page.click(`#sessionTypeButtons [data-session-type="${id}"]`);
  for (const id of ['course', 'ceremony']) {
    await type(id);
    await expect(page.locator('#stanceCard')).toBeHidden();
  }
  await type('dryfire');
  await visible(page, 'stanceCard');
  await type('training');
  await page.selectOption('#selectScoringProfile', 'sp_ipsc');
  await expect(page.locator('#stanceCard')).toBeHidden();
});
