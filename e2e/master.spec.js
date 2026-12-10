import { expect, test, visible } from './helpers.js';

async function openMaster(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}

test('Stammdaten: Waffe mit zwei Kalibern anlegen und im Setup auswählen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await visible(page, 'weaponForm');
  await page.fill('#weaponFormName', 'Testpistole');
  for (const caliber of ['9×19', '.22lr']) {
    await page.fill('#weaponFormCaliber', caliber);
    await page.click('#btnWeaponAddCaliber');
  }
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponForm')).toBeHidden();
  await expect(page.locator('#weaponList')).toContainText('Testpistole');

  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  const option = page.locator('#selectWeapon option', { hasText: 'Testpistole' });
  await expect(option).toHaveCount(1);
  await page.selectOption('#selectWeapon', await option.getAttribute('value'));
  await expect(page.locator('#weaponCaliberChips')).toContainText('.22lr');
});

test('Stammdaten: Munition, Schießstand und Wertungsmodus anlegen', async ({ page }) => {
  await openMaster(page);

  await page.click('#btnNewAmmo');
  await page.fill('#ammoFormManufacturer', 'Testhersteller');
  await page.fill('#ammoFormCaliber', '9×19');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoList')).toContainText('Testhersteller');

  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Teststand Nord');
  await page.fill('#rangeFormCity', 'Linz');
  await page.locator('#rangeFormDistances input[type="checkbox"]').first().check();
  await page.click('#btnRangeFormSave');
  await expect(page.locator('#rangeList')).toContainText('Teststand Nord');

  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'Testwertung');
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#profileList')).toContainText('Testwertung');

  await page.reload();
  await page.click('#homeTileMaster');
  for (const [list, text] of [['ammoList', 'Testhersteller'], ['rangeList', 'Teststand Nord'], ['profileList', 'Testwertung']]) {
    await expect(page.locator(`#${list}`)).toContainText(text);
  }
});

test('Stammdaten: Pflichtfeld-Fehler und Abbrechen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.click('#btnWeaponFormSave');
  await visible(page, 'weaponFormError');
  await page.click('#btnWeaponFormCancel');
  await expect(page.locator('#weaponForm')).toBeHidden();
});

test('Stammdaten: Escape schließt das offene Formular', async ({ page }) => {
  await openMaster(page);
  for (const [button, form] of [['btnNewWeapon', 'weaponForm'], ['btnNewRange', 'rangeForm'], ['btnNewProfile', 'profileForm'],
    ['btnNewClub', 'clubForm'], ['btnEditShooter', 'shooterForm'], ['btnNewAmmo', 'ammoForm']]) {
    await page.click(`#${button}`);
    await visible(page, form);
    await page.keyboard.press('Escape');
    await expect(page.locator(`#${form}`)).toBeHidden();
  }
});

test('Stammdaten: Waffe bearbeiten und löschen', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Altname');
  await page.click('[data-weapon-type="precision"]');
  await page.click('#btnWeaponFormSave');

  await page.click('#weaponList button[aria-label="Altname bearbeiten"]');
  await expect(page.locator('#weaponFormName')).toHaveValue('Altname');
  await page.fill('#weaponFormName', 'Neuname');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponList')).toContainText('Neuname');
  await expect(page.locator('#weaponList')).not.toContainText('Altname');

  await page.click('#weaponList button[aria-label="Neuname löschen"]');
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#weaponList')).not.toContainText('Neuname');
});

test('Stammdaten: IPSC-Wertungsmodus mit Öffnungszeiten-Stand', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'IPSC Major Test');
  await page.click('[data-profile-mode="ipsc-major"]');
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#profileList')).toContainText('IPSC Major Test');

  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Stand mit Zeiten');
  const monday = page.locator('#rangeFormHours > *').first();
  await monday.locator('.range-day-cb').check();
  await expect(monday.locator('input[type="time"]').first()).toBeEnabled();
  await monday.locator('input[type="time"]').first().fill('09:00');
  await monday.locator('input[type="time"]').last().fill('18:00');
  await page.click('#btnRangeFormSave');
  await expect(page.locator('#rangeList')).toContainText('09:00');
});

test('Setup: Sprung zu den Stammdaten', async ({ page }) => {
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.locator('[data-goto-master="ranges"]').first().click();
  await visible(page, 'viewMaster');
  await visible(page, 'masterRanges');
});

test('Stammdaten: Bereiche sind zugeklappt und lassen sich auf- und zuklappen', async ({ page }) => {
  await openMaster(page);
  const sections = ['masterWeapons', 'masterAmmo', 'masterProfiles', 'masterShooter', 'masterClubs', 'masterRanges'];
  for (const id of sections) {
    await expect(page.locator(`#${id} .master-toggle`)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(`#${id}Body`)).toBeHidden();
  }
  await expect(page.locator('#masterWeapons .master-summary')).toHaveText('0');
  await expect(page.locator('#masterShooter .master-summary')).toHaveText('leer');

  // Kopf antippen klappt auf und wieder zu
  await page.click('#masterRanges .master-toggle');
  await expect(page.locator('#masterRanges .master-toggle')).toHaveAttribute('aria-expanded', 'true');
  await visible(page, 'rangeList');
  await page.click('#masterRanges .master-toggle');
  await expect(page.locator('#masterRangesBody')).toBeHidden();

  // „+ Neu“ klappt den Bereich automatisch auf; Anzahl im Kopf folgt
  await page.click('#btnNewWeapon');
  await visible(page, 'weaponForm');
  await page.fill('#weaponFormName', 'Klapppistole');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#masterWeapons .master-summary')).toHaveText('1');
  await expect(page.locator('#masterAmmoBody')).toBeHidden();

  // Sprung aus der Aktivität öffnet den passenden Bereich
  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.click('[data-goto-master="ranges"]');
  await visible(page, 'viewMaster');
  await visible(page, 'masterRangesBody');
});

test('Stammdaten: Wertungsmodus Luftpistole setzt Höchstwert 11 und Scheibe', async ({ page }) => {
  await openMaster(page);
  await page.click('#btnNewProfile');
  await page.fill('#profileFormName', 'LP 11 + Mitte');
  await expect(page.locator('#profileFormFaceWrap')).toBeVisible();
  await page.click('[data-target-face="lp"]');
  await expect(page.locator('#profileFormFaceHint')).toContainText('Höchstwert 11');
  await page.click('[data-target-type="wild"]');
  await expect(page.locator('#profileFormFaceWrap')).toBeHidden();
  await page.click('[data-target-type="target"]');
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#profileList')).toContainText('Luftpistole');

  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  const option = page.locator('#selectScoringProfile option', { hasText: 'LP 11 + Mitte' });
  await page.selectOption('#selectScoringProfile', await option.getAttribute('value'));
  await expect(page.locator('#inputRingMax')).toHaveValue('11');
  await expect(page.locator('#profileInfo')).toContainText('Luftpistole');
});
