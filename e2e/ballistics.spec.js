// Ballistik Phase 1: Funktion „Ballistik“, Stammdaten Optiken (Katalog/eigene Eingabe), Laufdaten je Kaliber,
// Ballistik-Angaben der Munition. Nur erfundene Testdaten.
import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

async function enableBallistics(page, on = true) {
  if (await page.locator('#viewHome').isHidden()) await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureBallistics');
  const toggle = page.locator('#toggleBallistics');
  if (on) await toggle.check({ force: true });
  else await toggle.uncheck({ force: true });
  await expect(page.locator('#featureBallistics .master-summary')).toHaveText(on ? 'Aktiviert' : 'Aus');
  await goHome(page);
}

// Gespeicherten Meta-Wert direkt aus der Datenbank lesen (vor dem Neuladen abwarten, bis gespeichert ist)
function readMeta(page, key) {
  return page.evaluate(k => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const get = req.result.transaction('meta').objectStore('meta').get(k);
      get.onsuccess = () => { req.result.close(); resolve(get.result ? get.result.value : null); };
      get.onerror = () => reject(get.error);
    };
  }), key);
}

async function openMaster(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}

async function openSection(page, id) {
  if (await page.locator(`#${id}Body`).isHidden()) await page.click(`#${id} .master-toggle`);
  await visible(page, `${id}Body`);
}

test('Ballistik ist aus: keine Optiken, keine Laufdaten, kein Ballistik-Block', async ({ page }) => {
  await openMaster(page);
  await expect(page.locator('#masterOptics')).toBeHidden();
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormCaliber', '.22 lr');
  await page.click('#btnWeaponAddCaliber');
  await expect(page.locator('#weaponFormBarrels')).toBeHidden();
  await page.click('#btnNewAmmo');
  await expect(page.locator('#ammoFormBallistics')).toBeHidden();
});

test('Optik aus dem Katalog und eigene Eingabe (cm auf 100 m) – bleibt nach Neuladen', async ({ page }) => {
  await enableBallistics(page);
  await openMaster(page);
  await expect(page.locator('#masterOptics')).toBeVisible();
  await page.click('#btnNewOptic');
  await page.selectOption('#opticFormCatalog', 'steiner-ranger6-3-18x56');
  await expect(page.locator('#opticFormName')).toHaveValue('Steiner Ranger 6 3-18x56 (2024)');
  await expect(page.locator('#opticFormPlane')).toHaveValue('sfp');
  await expect(page.locator('#opticFormAboveZero')).toHaveValue('7,4');
  await expect(page.locator('#opticFormReticle')).toHaveValue('4a-i');
  await expect(page.locator('#opticFormReticleNameWrap')).toBeHidden();
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#opticList')).toContainText('SFP · 0,1 mrad/Klick · 3–18× · 4A-I · Zero-Stop');

  // Eigene Eingabe: Klickwert in cm auf 100 m, Absehen ohne Katalog
  await page.click('#btnNewOptic');
  await page.fill('#opticFormName', 'Testoptik 4-16x44');
  await page.selectOption('#opticFormPlane', 'ffp');
  await expect(page.locator('#opticFormCalMagWrap')).toBeHidden();
  await page.fill('#opticFormClick', 'viel');
  await page.fill('#opticFormReticleName', 'Testabsehen');
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#opticFormError')).toContainText('Klickwert');
  await page.fill('#opticFormClick', '1 cm/100 m');
  await page.fill('#opticFormMagMin', '4');
  await page.fill('#opticFormMagMax', '16');
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#opticList')).toContainText('FFP · 0,1 mrad/Klick · 4–16× · Testabsehen');
  await expect(page.locator('#masterOptics .master-summary')).toHaveText('2');
  await expect.poll(async () => ((await readMeta(page, 'customOptics')) || []).length).toBe(2);

  await page.reload();
  await openMaster(page);
  await openSection(page, 'masterOptics');
  await expect(page.locator('#opticList')).toContainText('Testoptik 4-16x44');
  await page.click('button[aria-label="Testoptik 4-16x44 bearbeiten"]');
  await expect(page.locator('#opticFormClick')).toHaveValue('0,1');
  await expect(page.locator('#opticFormReticleName')).toHaveValue('Testabsehen');
});

test('Laufdaten je Kaliber und Ballistik der Munition – bleiben bei ausgeschalteter Funktion erhalten', async ({ page }) => {
  await enableBallistics(page);
  await openMaster(page);
  // Waffe mit Laufdaten (Zoll wird in mm umgerechnet)
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Testbüchse KK');
  await page.fill('#weaponFormCaliber', '.22 lr');
  await page.click('#btnWeaponAddCaliber');
  await expect(page.locator('#weaponFormBarrels')).toBeVisible();
  await page.fill('input[aria-label="Lauflänge .22 lr"]', '18"');
  await page.fill('input[aria-label="Drall .22 lr"]', 'schnell');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponFormError')).toContainText('Drall');
  await page.fill('input[aria-label="Drall .22 lr"]', '1:16');
  await page.click('#btnWeaponFormSave');
  await expect(page.locator('#weaponList')).toContainText('.22 lr (457,2 mm · 1:16″)');

  // Munition mit Ballistik-Angaben
  await openSection(page, 'masterAmmo');
  await page.click('#btnNewAmmo');
  await page.fill('#ammoFormManufacturer', 'Testmarke');
  await page.fill('#ammoFormCaliber', '.22 lr');
  await page.selectOption('#ammoFormDrag', 'g1');
  await page.fill('#ammoFormBc', '5');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoFormError')).toContainText('BC');
  await page.fill('#ammoFormBc', '0,12');
  await page.fill('#ammoFormTempCoef', '0,8');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoList')).toContainText('G1 BC 0,12 · 0,8 m/s je °C');

  // Funktion aus: Angaben ausgeblendet; Bearbeiten und Speichern verliert nichts
  await enableBallistics(page, false);
  await openMaster(page);
  await expect(page.locator('#masterOptics')).toBeHidden();
  await openSection(page, 'masterWeapons');
  await expect(page.locator('#weaponList')).not.toContainText('457,2 mm');
  await page.click('button[aria-label="Testbüchse KK bearbeiten"]');
  await expect(page.locator('#weaponFormBarrels')).toBeHidden();
  await page.fill('#weaponFormName', 'Testbüchse KK 2');
  await page.click('#btnWeaponFormSave');
  await openSection(page, 'masterAmmo');
  await expect(page.locator('#ammoList')).not.toContainText('BC 0,12');
  await page.locator('#ammoList button[aria-label$="bearbeiten"]').first().click();
  await expect(page.locator('#ammoFormBallistics')).toBeHidden();
  await page.fill('#ammoFormRemark', 'Testnotiz');
  await page.click('#btnAmmoFormSave');

  await enableBallistics(page, true);
  await openMaster(page);
  await openSection(page, 'masterWeapons');
  await expect(page.locator('#weaponList')).toContainText('Testbüchse KK 2');
  await expect(page.locator('#weaponList')).toContainText('.22 lr (457,2 mm · 1:16″)');
  await openSection(page, 'masterAmmo');
  await expect(page.locator('#ammoList')).toContainText('G1 BC 0,12');
});
