// Ballistik Phase 1: Funktion „Ballistik“, Stammdaten Optiken (Katalog/eigene Eingabe), Laufdaten je Kaliber,
// Ballistik-Angaben der Munition. Nur erfundene Testdaten.
import fs from 'node:fs';
import { backToList, editItem, expect, featureRow, featureStatus, goHome, openFeature, openSettingsPage, saveSession, removeItem, seedDefaultMasterData, test, visible, newItem, masterSummary, openMasterPage } from './helpers.js';

async function enableBallistics(page, on = true) {
  if (await page.locator('#viewHome').isHidden()) await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureBallistics');
  const toggle = page.locator('#toggleBallistics');
  if (on) await toggle.check({ force: true });
  else await toggle.uncheck({ force: true });
  await page.click('#btnSettingsBack');
  await expect(featureStatus(page, 'featureBallistics')).toHaveText(on ? 'An' : 'Aus');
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

// Wetter-Tabelle der zugeklappten Leiste als „Name Wert“ je Zeile
const weatherSummary = (page) => page.locator('#balWeatherSummary > div').evaluateAll(rows => rows.map(r => `${r.children[0].textContent} ${r.children[1].textContent}`));

async function openMaster(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}

test('Ballistik ist aus: keine Optiken, keine Laufdaten, kein Ballistik-Block', async ({ page }) => {
  await openMaster(page);
  await expect(page.locator('#masterRow-optics')).toBeHidden();
  await newItem(page, 'weapons');
  await page.fill('#weaponFormCaliber', '.22 lr');
  await page.click('#btnWeaponAddCaliber');
  await expect(page.locator('#weaponFormBarrels')).toBeHidden();
  await page.click('#btnWeaponFormCancel'); // geändert: Rückfrage
  await page.click('#btnConfirmOk');
  await visible(page, 'viewMaster');
  await newItem(page, 'ammo');
  await expect(page.locator('#ammoFormBallistics')).toBeHidden();
});

test('Escape schließt das Optik- und das Kombinationsformular', async ({ page }) => {
  await enableBallistics(page);
  await openMaster(page);
  await newItem(page, 'optics');
  await visible(page, 'opticForm');
  await page.keyboard.press('Escape');
  await expect(page.locator('#opticForm')).toBeHidden();
  await openMasterPage(page, 'combos');
  await newItem(page, 'combos');
  await visible(page, 'comboForm');
  await page.keyboard.press('Escape');
  await expect(page.locator('#comboForm')).toBeHidden();
});

test('Optik aus dem Katalog und eigene Eingabe (cm auf 100 m) – bleibt nach Neuladen', async ({ page }) => {
  await enableBallistics(page);
  await openMaster(page);
  await expect(page.locator('#masterRow-optics')).toBeVisible();
  await newItem(page, 'optics');
  await page.selectOption('#opticFormCatalog', 'steiner-ranger6-3-18x56');
  await expect(page.locator('#opticFormName')).toHaveValue('Steiner Ranger 6 3-18x56 (2024)');
  await expect(page.locator('#opticFormPlane')).toHaveValue('sfp');
  await expect(page.locator('#opticFormAboveZero')).toHaveValue('7,4');
  await expect(page.locator('#opticFormReticle')).toHaveValue('4a-i');
  // Abhängige Felder bleiben stehen und werden nur ausgegraut (Formular springt nicht)
  await expect(page.locator('#opticFormReticleNameWrap')).toHaveClass(/field-off/);
  await expect(page.locator('#opticFormReticleName')).toBeDisabled();
  await expect(page.locator('#opticFormCalMag')).toBeEnabled();
  // Vorschau für gezeichnete Katalog-Absehen: 4A-I nach Abdeckmaßen, VPA-2
  await expect(page.locator('#opticFormReticlePreview svg[data-kind="hunt"]')).toBeVisible();
  await page.selectOption('#opticFormReticle', 'vpa2');
  await expect(page.locator('#opticFormReticlePreview svg[data-kind="vpa2"]')).toBeVisible();
  await page.selectOption('#opticFormReticle', '4a-i');
  await expect(page.locator('#opticFormReticlePreview svg[data-kind="hunt"]')).toBeVisible();
  await page.click('#btnOpticFormSave');
  await backToList(page);
  await expect(page.locator('#opticList')).toContainText('SFP · 0,1 mrad/Klick · 3–18× · 4A-I · Zero-Stop');

  // Eigene Eingabe: Klickwert in cm auf 100 m, Absehen ohne Katalog
  await newItem(page, 'optics');
  await page.fill('#opticFormName', 'Testoptik 4-16x44');
  await page.selectOption('#opticFormPlane', 'ffp');
  await expect(page.locator('#opticFormCalMagWrap')).toBeVisible();
  await expect(page.locator('#opticFormCalMag')).toBeDisabled();
  await expect(page.locator('#opticFormCalMagHint')).toHaveText('nur bei SFP');
  await expect(page.locator('#opticFormReticleName')).toBeEnabled();
  await page.fill('#opticFormClick', 'viel');
  await page.fill('#opticFormReticleName', 'Testabsehen');
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#opticFormError')).toContainText('Klickwert');
  await page.fill('#opticFormClick', '1 cm/100 m');
  await page.fill('#opticFormMagMin', '4');
  await page.fill('#opticFormMagMax', '16');
  await page.click('#btnOpticFormSave');
  await backToList(page);
  await expect(page.locator('#opticList')).toContainText('FFP · 0,1 mrad/Klick · 4–16× · Testabsehen');
  await expect(masterSummary(page, 'optics')).toHaveText('2');
  await expect.poll(async () => ((await readMeta(page, 'customOptics')) || []).length).toBe(2);

  await page.reload();
  await openMaster(page);
  await openMasterPage(page, 'optics');
  await expect(page.locator('#opticList')).toContainText('Testoptik 4-16x44');
  await editItem(page, 'opticList', 'Testoptik 4-16x44');
  await expect(page.locator('#opticFormClick')).toHaveValue('0,1');
  await expect(page.locator('#opticFormReticleName')).toHaveValue('Testabsehen');
});

test('Laufdaten je Kaliber und Ballistik der Munition – bleiben bei ausgeschalteter Funktion erhalten', async ({ page }) => {
  await enableBallistics(page);
  await openMaster(page);
  // Waffe mit Laufdaten (Zoll wird in mm umgerechnet)
  await newItem(page, 'weapons');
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
  await backToList(page);
  await expect(page.locator('#weaponList')).toContainText('.22 lr (457,2 mm · 1:16″)');

  // Munition mit Ballistik-Angaben
  await openMasterPage(page, 'ammo');
  await newItem(page, 'ammo');
  await page.fill('#ammoFormManufacturer', 'Testmarke');
  await page.fill('#ammoFormCaliber', '.22 lr');
  await page.selectOption('#ammoFormDrag', 'g1');
  await page.fill('#ammoFormBc', '5');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoFormError')).toContainText('BC');
  await page.fill('#ammoFormBc', '0,12');
  await page.fill('#ammoFormTempCoef', '0,8');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await expect(page.locator('#ammoList')).toContainText('G1 BC 0,12 · 0,8 m/s je °C');

  // Funktion aus: Angaben ausgeblendet; Bearbeiten und Speichern verliert nichts
  await enableBallistics(page, false);
  await openMaster(page);
  await expect(page.locator('#masterRow-optics')).toBeHidden();
  await openMasterPage(page, 'weapons');
  await expect(page.locator('#weaponList')).not.toContainText('457,2 mm');
  await editItem(page, 'weaponList', 'Testbüchse KK');
  await expect(page.locator('#weaponFormBarrels')).toBeHidden();
  await page.fill('#weaponFormName', 'Testbüchse KK 2');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await openMasterPage(page, 'ammo');
  await expect(page.locator('#ammoList')).not.toContainText('BC 0,12');
  await page.locator('#ammoList > button').first().click();
  await page.click('#btnItemEdit');
  await expect(page.locator('#ammoFormBallistics')).toBeHidden();
  await page.fill('#ammoFormRemark', 'Testnotiz');
  await page.click('#btnAmmoFormSave');
  await backToList(page);

  await enableBallistics(page, true);
  await openMaster(page);
  await openMasterPage(page, 'weapons');
  await expect(page.locator('#weaponList')).toContainText('Testbüchse KK 2');
  await expect(page.locator('#weaponList')).toContainText('.22 lr (457,2 mm · 1:16″)');
  await openMasterPage(page, 'ammo');
  await expect(page.locator('#ammoList')).toContainText('G1 BC 0,12');
});

test('Kombination: Auswahl nach Kaliber, Kontrolltabelle, Löschhinweis – bleibt nach Neuladen', async ({ page }) => {
  await enableBallistics(page);
  await openMaster(page);
  await expect(page.locator('#masterRow-combos')).toBeVisible();
  // Stammdaten: Waffe mit Laufdaten, Optik aus dem Katalog, Munition mit V0 und BC
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'Testbüchse KK');
  await page.fill('#weaponFormCaliber', '.22 lr');
  await page.click('#btnWeaponAddCaliber');
  await page.fill('input[aria-label="Lauflänge .22 lr"]', '457');
  await page.fill('input[aria-label="Drall .22 lr"]', '1:16');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await openMasterPage(page, 'optics');
  await newItem(page, 'optics');
  await page.selectOption('#opticFormCatalog', 'vo-paragon-3-15x50');
  await page.click('#btnOpticFormSave');
  await backToList(page);
  await openMasterPage(page, 'ammo');
  await newItem(page, 'ammo');
  await page.fill('#ammoFormManufacturer', 'Testmarke');
  await page.fill('#ammoFormCaliber', '.22 lr');
  if (await page.locator('#ammoFormVelocity').isHidden()) await page.click('#ammoFormDetails summary');
  await page.fill('#ammoFormWeight', '40');
  await page.fill('#ammoFormVelocity', '327');
  await page.selectOption('#ammoFormVelocityUnit', 'm/s');
  await page.selectOption('#ammoFormDrag', 'kk');
  await page.fill('#ammoFormBc', '0,12');
  await page.fill('#ammoFormTestBarrel', '610');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await expect(page.locator('#ammoList')).toContainText('Testmarke');

  // Kombination: Kontrolle zeigt fehlende Angaben, dann die Tabelle
  await openMasterPage(page, 'combos');
  await newItem(page, 'combos');
  await expect(page.locator('#comboFormCaliber')).toHaveValue('.22 lr');
  await expect(page.locator('#comboFormAmmo option')).toHaveCount(1);
  await expect(page.locator('#comboCheckBody')).toContainText('fehlt: Visierhöhe, Fleck-Entfernung');
  await page.fill('#comboFormSightHeight', '55');
  await page.fill('#comboFormZero', '50');
  const check = page.locator('#comboCheckBody');
  await expect(check.locator('tbody tr')).toHaveCount(3);
  await expect(check.locator('tbody tr').nth(1)).toContainText('50 m');
  // Fleck-Zeile: Höhe 0 ohne Vorzeichen (gemeinsames Zahlenformat, nie „−0,0“)
  await expect(check.locator('tbody tr').nth(1).locator('td').nth(1)).toHaveText('0,0');
  await expect(check).not.toContainText('−0,0');
  await expect(check.locator('tbody tr').nth(2)).toContainText('↑');
  await expect(check).toContainText('V0 möglichst messen');
  await expect(check).toContainText('KK-Modell rechnet wie G1');
  // gemessene V0: Hinweis zum kurzen Lauf entfällt; ungültige Eingabe wird gemeldet
  await page.fill('#comboFormV0', 'schnell');
  await page.click('#btnComboFormSave');
  await expect(page.locator('#comboFormError')).toContainText('V0');
  await page.fill('#comboFormV0', '1050 fps');
  await expect(check).not.toContainText('V0 möglichst messen');
  await page.click('#btnComboFormSave');
  // Detailseite: alle Angaben lesbar
  const facts = page.locator('#itemFacts');
  for (const t of ['.22 lr', '55 mm', '50 m', '320 m/s']) await expect(facts).toContainText(t);
  await backToList(page);
  const list = page.locator('#comboList');
  await expect(list).toContainText('Testbüchse KK');
  await expect(list).toContainText('Gen II (SCOM-25) · Testmarke');
  await expect(masterSummary(page, 'combos')).toHaveText('1');

  // Optik und Waffe einer Kombination lassen sich nicht löschen (Hinweis nennt die Kombination)
  await openMasterPage(page, 'optics');
  await page.locator('#opticList > button').first().click();
  // Detailseite: „Verwendet in“ zugeklappt, zeigt aufgeklappt die Kombination
  await expect(page.locator('#itemUsage .collapse-summary')).toHaveText('1 Kombination');
  await expect(page.locator('#itemUsageBody')).toBeHidden();
  await page.click('#itemUsage .collapse-toggle');
  await expect(page.locator('#itemUsageBody')).toContainText('Testbüchse KK');
  await page.click('#btnItemDelete');
  await expect(page.locator('#toastInner')).toContainText('wird noch verwendet: Kombination „Testbüchse KK');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(page.locator('#itemDetail')).toBeVisible();
  await backToList(page);
  await openMasterPage(page, 'weapons');
  await removeItem(page, 'weaponList', 'Testbüchse KK');
  await expect(page.locator('#toastInner')).toContainText('„Testbüchse KK“ wird noch verwendet: Kombination');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await backToList(page);

  await expect.poll(async () => ((await readMeta(page, 'customCombos')) || []).length).toBe(1);
  await page.reload();
  await openMaster(page);
  await openMasterPage(page, 'combos');
  await page.locator('#comboList > button').first().click();
  await expect(page.locator('#itemFacts')).toContainText('320 m/s');
  await page.click('#btnItemEdit');
  await expect(page.locator('#comboFormV0')).toHaveValue('320');
  await expect(page.locator('#comboCheckBody tbody tr')).toHaveCount(3);

  // Funktion aus → Karte ausgeblendet
  await enableBallistics(page, false);
  await openMaster(page);
  await expect(page.locator('#masterRow-combos')).toBeHidden();
});

// Stammdaten für eine KK-Kombination über die Oberfläche anlegen (Paragon aus dem Katalog, erfundene Munition)
async function createKkCombo(page, { bullet = false, zero = '50' } = {}) {
  if (await page.locator('#viewMaster').isHidden()) await openMaster(page);
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'Testbüchse KK');
  await page.fill('#weaponFormCaliber', '.22 lr');
  await page.click('#btnWeaponAddCaliber');
  await page.fill('input[aria-label="Lauflänge .22 lr"]', '457');
  await page.fill('input[aria-label="Drall .22 lr"]', '1:16');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await openMasterPage(page, 'optics');
  await newItem(page, 'optics');
  await page.selectOption('#opticFormCatalog', 'vo-paragon-3-15x50');
  await page.click('#btnOpticFormSave');
  await backToList(page);
  await openMasterPage(page, 'ammo');
  await newItem(page, 'ammo');
  await page.fill('#ammoFormManufacturer', 'Testmarke');
  await page.fill('#ammoFormCaliber', '.22 lr');
  if (await page.locator('#ammoFormVelocity').isHidden()) await page.click('#ammoFormDetails summary');
  await page.fill('#ammoFormWeight', '40');
  await page.fill('#ammoFormVelocity', '327');
  await page.selectOption('#ammoFormVelocityUnit', 'm/s');
  await page.selectOption('#ammoFormDrag', 'kk');
  await page.fill('#ammoFormBc', '0,12');
  if (bullet) {
    await page.fill('#ammoFormBulletLength', '12,6');
    await page.fill('#ammoFormBulletDiameter', '5,7');
  }
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await openMasterPage(page, 'combos');
  await newItem(page, 'combos');
  await page.fill('#comboFormSightHeight', '55');
  await page.fill('#comboFormZero', zero);
  await page.click('#btnComboFormSave');
  await backToList(page);
  await expect(masterSummary(page, 'combos')).toHaveText('1');
}

// Zahl im Ergebnis: Turm-Kasten (große Zahl) bzw. Absehen-Zeile (Ablesung der Höhe aus data-up)
// Leiste „Wind, Wetter, Winkel, Erddrehung“ aufklappen (bleibt offen, wenn sie es schon ist)
async function openExtras(page) {
  if (!(await page.locator('#balWeather').evaluate(d => d.open))) await page.click('#balWeather summary');
}

async function outNumber(page, i) {
  const box = page.locator('#balOut > div').nth(i);
  const up = await box.getAttribute('data-up');
  if (up !== null) return Math.abs(Number(up));
  return Number((await box.locator('[data-big]').innerText()).replace(/[^\d,]/g, '').replace(',', '.'));
}

test('Ballistik-Rechner: Kachel, Turm/Absehen mit SFP, Wind als Uhrzeit, Schusstafel – Eingaben bleiben auf dem Gerät', async ({ page }) => {
  await expect(page.locator('#homeTileBallistics')).toBeHidden();
  await expect(page.locator('#homeRecentAll')).toBeVisible();
  // ohne Ballistik: Erfassen über die ganze Breite (so breit wie die Blöcke darunter)
  const width = async id => (await page.locator(id).boundingBox()).width;
  expect(Math.abs(await width('#homeTileEditor') - await width('#homeRecentList'))).toBeLessThan(4);
  await enableBallistics(page);
  // Ballistik-Kachel steht neben Erfassen, Tagebuch bleibt darunter
  await expect(page.locator('#homeRecentAll')).toBeVisible();
  await expect(page.locator('#homeRecentList')).toContainText('Noch keine Einträge');
  const [editorBox, ballisticsBox] = [await page.locator('#homeTileEditor').boundingBox(), await page.locator('#homeTileBallistics').boundingBox()];
  expect(Math.abs(editorBox.y - ballisticsBox.y)).toBeLessThan(2);
  await page.click('#homeRecentAll');
  await visible(page, 'viewLogbook');
  await goHome(page);
  // ohne Kombination führt die Kachel zu den Kombinationen
  await expect(page.locator('#homeBallisticsInfo')).toHaveText('Kombination anlegen');
  await page.click('#homeTileBallistics');
  await visible(page, 'viewMaster');
  await expect(page.locator('#masterCombos')).toBeVisible();

  await createKkCombo(page);
  await goHome(page);
  await expect(page.locator('#homeBallisticsInfo')).toContainText('Testbüchse KK');
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');

  // Fleck 50 m: Start 100 m, Raster 25–200 m; offene Türme → Turm
  await expect(page.locator('#balDistance')).toHaveValue('100');
  await expect(page.locator('#balTableBody tr')).toHaveCount(8);
  await expect(page.locator('#balTableBody tr[aria-current="true"]')).toHaveAttribute('data-range', '100');
  await expect(page.locator('#balMode [data-mode="turret"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balOut')).toContainText('Höhe · Turm');
  await expect(page.locator('#balOut > div').first()).toContainText('▲');
  await expect(page.locator('#balWeatherOrigin')).toHaveText('· Fleck');
  await expect.poll(() => weatherSummary(page)).toEqual(['Wind 0', 'Temperatur 15 °C', 'Luftdruck 1013 hPa']);
  // kompakt: keine Überschrift und keine Entfernungs-Schnellwahl, Wind & Co. zugeklappt in einer Zeile, Ergebnis gleich darunter
  await expect(page.locator('#balCalc h2')).toHaveCount(0);
  await expect(page.locator('#balDistChips')).toHaveCount(0);
  await expect(page.locator('#balWeatherSummary [data-row="Wind"] dd')).toHaveText('0');
  await expect(page.locator('#balWindSpeed')).toBeHidden();
  await expect(page.locator('#balWeather')).toHaveClass(/border-white\/10/);
  await expect(page.locator('#balOut')).toBeInViewport();

  // Wind 3 m/s von 9 Uhr (links) → Korrektur nach links
  await openExtras(page);
  for (let i = 0; i < 6; i++) await page.click('#btnBalWindPlus');
  await page.click('#balClock [data-clock="9"]');
  await expect(page.locator('#balWindText')).toHaveText('3,0 m/s voll von links (9 Uhr)');
  await expect(page.locator('#balWeatherSummary [data-row="Wind"] dd')).toHaveText('3,0 m/s von 9 Uhr');
  await expect(page.locator('#balWeatherSummary [data-row="Wind"] dd')).toHaveClass(/text-gold-300/);
  await expect(page.locator('#balWeather')).toHaveClass(/border-gold-500\/50/);
  await expect(page.locator('#balOut > div').nth(1)).toContainText('L ');

  // Absehen (SFP): bei 10× stimmt das Absehen, bei 5× halbe Ablesung
  await page.click('#balMode [data-mode="reticle"]');
  await expect(page.locator('#balMagText')).toHaveText('10× – Absehen stimmt');
  const at10 = await outNumber(page, 0);
  await page.click('#balMagChips [data-mag="5"]');
  await expect(page.locator('#balMagText')).toHaveText('5×');
  const at5 = await outNumber(page, 0);
  expect(Math.abs(at5 - at10 / 2)).toBeLessThanOrEqual(0.1);

  // Schusstafel: Zeile übernimmt die Entfernung, Raster änderbar
  await page.locator('#balTableBody tr[data-range="150"]').click();
  await expect(page.locator('#balDistance')).toHaveValue('150');
  await page.fill('#balGridStep', '50');
  await page.press('#balGridStep', 'Enter');
  await expect(page.locator('#balTableBody tr')).toHaveCount(4);
  await openExtras(page);
  await page.fill('#balTemp', '-10');
  await page.press('#balTemp', 'Enter');
  await expect(page.locator('#balWeatherSummary [data-row="Temperatur"] dd')).toHaveText('−10 °C');
  await expect(page.locator('#balWeatherOrigin')).toHaveText('');

  // gemerkt nur auf diesem Gerät
  await expect.poll(async () => ((await readMeta(page, 'ballisticsCalc')) || {}).tempC).toBe(-10);
  await page.reload();
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await expect(page.locator('#balDistance')).toHaveValue('150');
  await expect(page.locator('#balMode [data-mode="reticle"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balMagText')).toHaveText('5×');
  await expect(page.locator('#balTableBody tr')).toHaveCount(4);
  // Wind und Winkel beginnen bei jedem App-Start bei 0 (12 Uhr), die Leiste ist zu
  await expect(page.locator('#balWindText')).toHaveText('kein Wind');
  await expect(page.locator('#balWeatherSummary [data-row="Wind"] dd')).toHaveText('0');
  await expect(page.locator('#balWeather')).not.toHaveAttribute('open', '');

  // Zurück-Taste → Startseite; Funktion aus → Kachel weg, Erfassen wieder über die ganze Breite
  await page.goBack();
  await visible(page, 'viewHome');
  await enableBallistics(page, false);
  await expect(page.locator('#homeTileBallistics')).toBeHidden();
  await expect(page.locator('#homeRecentAll')).toBeVisible();
  await expect(page.locator('#homeTileEditor')).toHaveAttribute('data-wide', '');
});

// Nutzer 2027-01-02: am Handy Absehen ohne Scrollen (Wetter darunter, Name und „Groß“ unter dem Bild, Entfernung in einer
// Zeile), Abstand unter dem App-Kopf bei Startseite und Ballistik wie bei Erfassen; am PC zwei Spalten wie bisher
test('Ballistik am Handy ohne Scrollen: Absehen vor dem Wetter, Entfernung in einer Zeile, Abstand unter dem Kopf wie Erfassen', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  const box = async (sel) => page.locator(sel).first().boundingBox();
  const gapBelowHeader = async (view) => page.evaluate((id) => {
    const first = [...document.getElementById(id).children].find(el => el.offsetParent !== null);
    return Math.round(first.getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom);
  }, view);
  await goHome(page);
  // App-Symbol so groß wie das Cloud-Symbol
  expect((await box('#btnHeaderHome > div')).height).toBe(32);
  const homeGap = await gapBelowHeader('viewHome');
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  const balGap = await gapBelowHeader('viewBallistics');
  await goHome(page);
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  const editGap = await gapBelowHeader('viewEditor');
  expect(homeGap).toBe(editGap);
  expect(balGap).toBe(editGap);

  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  const label = await box('label[for="balDistance"]');
  const input = await box('#balDistance');
  const mode = await box('#balMode button');
  // Entfernung: Beschriftung und Feld in einer Zeile, so hoch wie die Knöpfe Turm/Absehen/Kombiniert
  expect(Math.abs((label.y + label.height / 2) - (input.y + input.height / 2))).toBeLessThan(2);
  expect(Math.round(input.height)).toBe(Math.round(mode.height));
  // „+“ bleibt in der Karte, auch auf schmalen Handys (360 px)
  const plusRight = async () => { const b = await box('#btnBalDistPlus'); return b.x + b.width; };
  const calcRight = async () => { const b = await box('#balCalc'); return b.x + b.width; };
  expect(await plusRight()).toBeLessThan(await calcRight());
  if (page.viewportSize().width < 1024) {
    await page.setViewportSize({ width: 360, height: 740 });
    await expect.poll(async () => (await plusRight()) < (await calcRight())).toBe(true);
    expect((await box('#balDistance')).width).toBeGreaterThan(56);
    await page.setViewportSize({ width: 412, height: 839 });
  }
  const mini = await box('#balRetMini');
  const big = await box('#btnBalRetBig');
  const weather = await box('#balWeather');
  const wide = page.viewportSize().width >= 1024;
  if (wide) {
    // PC: Wetter rechts bei den Eingaben
    expect(weather.x).toBeGreaterThan(mini.x + mini.width);
  } else {
    expect(big.y).toBeGreaterThan(mini.y + mini.height - 1);
    expect(weather.y).toBeGreaterThan(big.y + big.height);
    // ganzes Absehen auf dem ersten Bildschirm
    expect(mini.y + mini.height).toBeLessThanOrEqual(page.viewportSize().height);
    // SFP im Modus Absehen: Wetter erst unter der Vergrößerung, damit Absehen und Vergrößerung beisammen bleiben (E4 A)
    await page.click('#balMode [data-mode="reticle"]');
    await expect(page.locator('#balMagBox')).toBeVisible();
    const mag = await box('#balMagBox');
    expect((await box('#balWeather')).y).toBeGreaterThan(mag.y + mag.height);
    expect(mag.y).toBeGreaterThan((await box('#balRetMini')).y);
  }
});

test('Absehen-Grafik: X an der richtigen Stelle, Vollbild mit Zoom, Zurück schließt nur das Vollbild', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');

  // Turm: X in der Mitte mit den Klicks, grau „ohne Korrektur“ an der Stelle, die man sonst halten müsste
  await expect(page.locator('#balRetBox')).toBeVisible();
  await expect(page.locator('#balRetMini [data-mark="x"]')).toHaveAttribute('data-y', '0');
  await expect(page.locator('#balRetMini [data-tag^="Turm ▲"]')).toHaveCount(1);
  await expect(page.locator('#balRetMini [data-ghost="x"]')).toHaveCount(1);
  // Zeile unter dem Absehen entfallen (Nutzer 2027-01-02, E2/E6)
  await expect(page.locator('#balRetCap, #balRetModalCap')).toHaveCount(0);

  // ohne Wind und ohne Angaben zum Drall: kein Versatz zur Seite, also kein Grund dort; die Höhe nennt immer die Flugbahn
  await expect(page.locator('#balOut > div').nth(1).locator('[data-causes]')).toHaveCount(0);
  await expect(page.locator('#balOut > div').nth(0).locator('[data-cause="Flugbahn"]')).toHaveText(/^Flugbahn\d+ cm▼$/);

  // Wind von links (9 Uhr) → nach links halten → X rechts der Mitte; Fall auf 100 m → X unter der Mitte
  await openExtras(page);
  for (let i = 0; i < 6; i++) await page.click('#btnBalWindPlus');
  await page.click('#balClock [data-clock="9"]');
  // Turm: Grund im Kasten „Seite“ als Liste mit Pfeil (Lage des Treffers), die Höhe im eigenen Kasten
  const sideBox = page.locator('#balOut > div').nth(1);
  await expect(sideBox.locator('[data-causes]')).toHaveAttribute('data-causes', 'Grund Seite');
  await expect(sideBox.locator('[data-cause="Wind"]')).toHaveAttribute('data-dir', 'right');
  await expect(sideBox.locator('[data-cause="Wind"]')).toHaveText(/^Wind\d+ cm▶$/);
  await expect(sideBox.locator('[role="group"]')).toHaveAttribute('aria-label', /^Grund Seite: Wind \d+ cm rechts$/);
  await expect(page.locator('#balOut > div').nth(0).locator('[data-causes]')).toHaveAttribute('data-causes', 'Grund Höhe');
  await page.click('#balMode [data-mode="reticle"]');
  // Treffer ohne Korrektur liegt auf derselben Seite wie die Marke
  await expect(page.locator('#balOut > div')).toContainText(/Marke \d+,\d · \d+,\d rechts\s*Ohne Korrektur: \d+ cm zu tief, \d+ cm zu weit rechts\s*Grund HöheFlugbahn\d+ cm▼Grund SeiteWind\d+ cm▶$/);
  await expect(page.locator('#balOut [data-causes]')).toHaveAttribute('data-causes', 'Grund Höhe · Grund Seite');
  // Details zugeklappt (große Zeile bleibt), Pfeil ▾ bzw. Tippen auf den Kasten klappt auf und wieder zu
  const details = page.locator('#balOut [data-detail]');
  await expect(details.first()).toBeHidden();
  await expect(page.locator('#balOut [data-big]')).toBeVisible();
  await expect(page.locator('#balOut [data-details-toggle]')).toHaveText('▾');
  await page.click('#balOut [data-details-toggle]');
  await expect(details).toHaveCount(2);
  await expect(details.nth(0)).toBeVisible();
  await expect(details.nth(1)).toBeVisible();
  await expect(page.locator('#balOut [data-details-toggle]')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#balOut [data-details-toggle]')).toHaveText('▴');
  await page.click('#balOut [data-big]');
  await expect(details.first()).toBeHidden();
  // Absehen immer sichtbar, im Rechner Haltebereich in Nacht und ohne Knöpfe (die gibt es nur im Vollbild)
  await expect(page.locator('#balRetBox')).toBeVisible();
  await expect(page.locator('#balRetMini svg')).toHaveAttribute('data-night', 'true');
  await expect(page.locator('#balRetBox [data-view], #balRetBox [data-opt]')).toHaveCount(0);
  await expect(page.locator('#balRetName')).toHaveText('Absehen VPA-2 MIL · 10×');
  const mark = page.locator('#balRetMini [data-mark="x"]');
  const at10 = { x: Number(await mark.getAttribute('data-x')), y: Number(await mark.getAttribute('data-y')) };
  expect(at10.x).toBeGreaterThan(0);
  expect(at10.y).toBeGreaterThan(0);
  expect(Math.abs(at10.y - await outNumber(page, 0))).toBeLessThanOrEqual(0.06);
  await expect(page.locator('#balRetMini [data-tag^="Marke"]')).toHaveAttribute('data-tag', /^Marke \d+,\d · \d+,\d R$/);

  // SFP: bei 5× halbe Ablesung
  await page.click('#balMagChips [data-mag="5"]');
  await expect(page.locator('#balRetName')).toHaveText('Absehen VPA-2 MIL · 5×');
  await expect.poll(async () => Number(await mark.getAttribute('data-y'))).toBeCloseTo(at10.y / 2, 1);

  // Kombiniert (Nutzer 2026-12-29): Höhe im Absehen auf einem Strich (0,5er-Teilung) bis Strich 6, Rest und Seite am Turm → X mittig
  await page.click('#balMode [data-mode="combined"]');
  await expect(page.locator('#balHoldBox')).toBeVisible();
  await expect(page.locator('#balHoldLimitText')).toHaveText('Strich 6,0');
  await expect.poll(async () => Number(await mark.getAttribute('data-x'))).toBe(0);
  const onMark = Number(await mark.getAttribute('data-y'));
  expect(Math.abs(onMark * 2 - Math.round(onMark * 2))).toBeLessThan(0.01);
  await expect(page.locator('#balRetMini [data-tag^="Turm"]')).toHaveCount(1);
  // „Wind je 1 m/s“ nicht mehr im Kasten (Nutzer 2027-01-02, E2 B: steht in der Schusstafel)
  await expect(page.locator('#balOut')).not.toContainText('Wind je 1 m/s');

  // Vollbild: Zoom, Vergrößerung, Zurück-Taste schließt nur das Vollbild
  await page.click('#balMode [data-mode="reticle"]');
  await page.click('#btnBalRetBig');
  await expect(page.locator('#balRetModal')).toBeVisible();
  await expect(page.locator('#btnBalRetZoomOut')).toBeDisabled();
  const half = async () => Number(await page.locator('#balRetStage svg').getAttribute('data-half'));
  const full = await half();
  await page.click('#btnBalRetZoomIn');
  await expect.poll(half).toBeLessThan(full);
  await expect(page.locator('#balRetStage [data-mark="x"]')).toHaveCount(1);
  await page.locator('#balRetModalMag').fill('10');
  await expect(page.locator('#balRetModalTitle')).toHaveText('Absehen VPA-2 MIL · 10×');
  await expect(page.locator('#balMagText')).toHaveText('10× – Absehen stimmt');
  await page.goBack();
  await expect(page.locator('#balRetModal')).toBeHidden();
  await expect(page.locator('#viewBallistics')).toBeVisible();

  // Escape schließt ebenfalls
  await page.click('#balRetMini');
  await expect(page.locator('#balRetModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#balRetModal')).toBeHidden();
});

test('VPA-2 wie Vorlage: Kombiniert auf dem Strich mit Grenze, Schnellwahl, echte mrad, Ansichten, außerhalb der Teilung', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await page.fill('#balDistance', '150');
  await page.press('#balDistance', 'Enter');
  await page.click('#balMode [data-mode="reticle"]');

  // Vergrößerung: Schnellwahl aus dem Bereich der Optik, ±0,5, „1 Strich = …“, SFP-Tabelle
  await expect(page.locator('#balMagChips [data-mag]')).toHaveText(['3×', '4×', '5×', '6×', '8×', '10×Kal.', '12×', '15×']);
  await page.click('#balMagChips [data-mag="5"]');
  await expect(page.locator('#balMagText')).toHaveText('5×');
  await expect(page.locator('#balMagFacts')).toContainText('2,00 mrad');
  await expect(page.locator('#btnBalMagPlus')).toBeHidden(); // Feinstellung und SFP-Tabelle eingeklappt
  await page.click('#balMagFine summary');
  await page.click('#btnBalMagPlus');
  await expect(page.locator('#balMagText')).toHaveText('5,5×');
  await page.click('#balSfpBody th[data-mag="6"]');
  await expect(page.locator('#balMagText')).toHaveText('6×');
  await expect(page.locator('#balRetName')).toHaveText('Absehen VPA-2 MIL · 6×');
  // echte mrad an den Strichen (1 Strich = 1,67 bei 6×), Umschalter auf Aufdruck
  await expect(page.locator('#balRetMini text', { hasText: /^1,67$/ })).toHaveCount(4);
  // Beschriftung folgt den Zahlen: Marke in echten mrad (Ablesung ÷ 0,6), Strich-Ablesung dazu
  const reading = Number(await page.locator('#balRetMini [data-mark="x"]').getAttribute('data-y'));
  const realText = String((reading / 0.6).toFixed(1)).replace('.', ',');
  await expect(page.locator('#balOut > div').first()).toContainText(`Marke ${realText} mrad`);
  await expect(page.locator('#balOut > div').first()).toContainText(`Strich ${String(reading.toFixed(1)).replace('.', ',')}`);
  await expect(page.locator('#balRetMini [data-tag^="Marke"]')).toHaveAttribute('data-tag', new RegExp(`^Marke ${realText}`));
  // Zahlen-Schalter im Vollbild, gilt auch für den Rechner (ändert die Marke)
  await page.click('#btnBalRetBig');
  await page.click('#balRetModalOpts [data-opt="print"]');
  await page.keyboard.press('Escape');
  await expect(page.locator('#balRetMini [data-tag^="Marke"]')).toHaveAttribute('data-tag', new RegExp(`^Marke ${String(reading.toFixed(1)).replace('.', ',')}`));
  await expect(page.locator('#balRetMini text', { hasText: /^1,67$/ })).toHaveCount(0);
  await expect(page.locator('#balRetMini text', { hasText: /^10$/ })).toHaveCount(1);
  // Ergebniszeile und Schild am X nennen die Marke
  const hold = await outNumber(page, 0);
  await expect(page.locator('#balOut > div').first()).toContainText(`Marke ${String(hold.toFixed(1)).replace('.', ',')}`);
  await expect(page.locator('#balRetMini [data-tag^="Marke"]')).toHaveCount(1);

  // Kombiniert: auf dem Strich darunter (bei 6× Ablesung ≈ 3,1 → Strich 3,0), Rest ▲ am Turm, Kreis mit Klicks in der Mitte,
  // kein „ohne Korrektur“ (läge dicht am X); Grenze „Absehen bis“ je Kombination
  await page.click('#balMode [data-mode="combined"]');
  await expect(page.locator('#balHoldLimitText')).toHaveText('Strich 6,0');
  const xMark = page.locator('#balRetMini [data-mark="x"]');
  const held = Number(await xMark.getAttribute('data-y'));
  expect(held).toBe(Math.floor(hold * 2) / 2);
  // drei Kästen: Höhe und Seite am Turm wie bei „Turm“, darunter der Rest der Höhe im Absehen (Nutzer 2027-01-02)
  await expect(page.locator('#balOut > div')).toHaveCount(3);
  await expect(page.locator('#balOut > div').nth(0).locator('[data-big]')).toHaveText(/^▲ \d+ Klicks$/);
  await expect(page.locator('#balOut > div').nth(1)).toContainText('Seite · Turm');
  await expect(page.locator('#balOut > div').nth(1)).not.toContainText('Wind je 1 m/s');
  await expect(page.locator('#balOut > div').nth(2)).toContainText('Rest der Höhe');
  await expect(page.locator('#balOut > div').nth(2).locator('[data-big]')).toHaveText(`Marke ${String(held.toFixed(1)).replace('.', ',')}`);
  // Pfeil in allen drei Kästen; einer klappt alle (E1 B)
  await expect(page.locator('#balOut [data-details-toggle]')).toHaveCount(3);
  await page.locator('#balOut [data-details-toggle]').first().click();
  await expect(page.locator('#balOut [data-details-toggle]').nth(2)).toHaveText('▴');
  await expect(page.locator('#balOut > div').nth(0).locator('[data-causes]')).toBeVisible();
  await page.locator('#balOut [data-details-toggle]').nth(2).click();
  await expect(page.locator('#balOut [data-detail]').first()).toBeHidden();
  await expect(page.locator('#balRetMini [data-turret="center"]')).toHaveCount(1);
  await expect(page.locator('#balRetMini [data-tag^="Turm ▲"]')).toHaveCount(1);
  await expect(page.locator('#balRetMini [data-ghost="x"]')).toHaveCount(0);
  await page.click('#btnBalHoldLimitMinus');
  await expect(page.locator('#balHoldLimitText')).toHaveText('Strich 5,5');
  await page.locator('#balHoldLimit').fill('2');
  await expect(page.locator('#balHoldLimitText')).toHaveText('Strich 2,0');
  await expect(xMark).toHaveAttribute('data-y', '2');
  // Ansichten nur im Vollbild: Haltebereich (ganzer Baum), Gesamt, Mitte; der Rechner bleibt beim Haltebereich
  const mini = page.locator('#balRetMini svg');
  const miniHalf = await mini.getAttribute('data-half');
  const stage = page.locator('#balRetStage svg');
  await page.click('#btnBalRetBig');
  await expect(page.locator('#balRetModalView [data-view]')).toHaveText(['Haltebereich', 'Strichplatte', 'Gesamt', 'Mitte']);
  await page.click('#balRetModalView [data-view="all"]');
  await expect(stage).toHaveAttribute('data-half', '12.6');
  await page.click('#balRetModalView [data-view="mid"]');
  await expect(stage).toHaveAttribute('data-half', '3.2');
  await expect(mini).toHaveAttribute('data-half', miniHalf);
  await page.click('#balRetModalView [data-view="auto"]');
  // Nacht ist Standard; Tag gilt nur im Vollbild
  await expect(stage).toHaveAttribute('data-night', 'true');
  await page.click('#balRetModalOpts [data-opt="night"]');
  await expect(stage).toHaveAttribute('data-night', 'false');
  await expect(mini).toHaveAttribute('data-night', 'true');
  await page.keyboard.press('Escape');

  // außerhalb der Teilung: 200 m bei 15× im Absehen → rote Zeile mit Lösung
  await page.click('#balMode [data-mode="reticle"]');
  await page.fill('#balDistance', '200');
  await page.press('#balDistance', 'Enter');
  await page.click('#balMagChips [data-mag="15"]');
  await expect(page.locator('#balWarn')).toContainText(/Haltepunkt außerhalb der Teilung – passt bis \d+(,5)?× · oder „Kombiniert“ ab \d+ Klicks am Turm/);
  await expect(page.locator('#balRetMini [data-mark="x"]')).toHaveCount(1);

  // gemerkt auf dem Gerät: Grenze „Absehen bis“, Zahlen, Nacht
  await expect.poll(async () => {
    const m = (await readMeta(page, 'ballisticsCalc')) || {};
    return [Object.values(m.holdLimits || {})[0], m.retLabels, m.retNight];
  }).toEqual([2, 'print', false]);
});

// AR-Kombination mit der Constantine aus dem Katalog (FFP, VCO-1), erfundene .223-Munition
async function createArCombo(page, opticId = 'vo-constantine-1-8x24') {
  if (await page.locator('#viewMaster').isHidden()) await openMaster(page);
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'Test AR');
  await page.fill('#weaponFormCaliber', '.223 Rem');
  await page.click('#btnWeaponAddCaliber');
  await page.fill('input[aria-label="Lauflänge .223 Rem"]', '406');
  await page.fill('input[aria-label="Drall .223 Rem"]', '1:8');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await openMasterPage(page, 'optics');
  await newItem(page, 'optics');
  await page.selectOption('#opticFormCatalog', opticId);
  await page.click('#btnOpticFormSave');
  await backToList(page);
  await openMasterPage(page, 'ammo');
  await newItem(page, 'ammo');
  await page.fill('#ammoFormManufacturer', 'Testmarke');
  await page.fill('#ammoFormCaliber', '.223 Rem');
  if (await page.locator('#ammoFormVelocity').isHidden()) await page.click('#ammoFormDetails summary');
  await page.fill('#ammoFormWeight', '55');
  await page.fill('#ammoFormVelocity', '960');
  await page.selectOption('#ammoFormVelocityUnit', 'm/s');
  await page.selectOption('#ammoFormDrag', 'g1');
  await page.fill('#ammoFormBc', '0,25');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await openMasterPage(page, 'combos');
  await newItem(page, 'combos');
  await page.fill('#comboFormSightHeight', '65');
  await page.fill('#comboFormZero', '100');
  await page.click('#btnComboFormSave');
  await backToList(page);
  await expect(masterSummary(page, 'combos')).toHaveText('1');
}

test('Prisma 1x18 mit VEP-CDR: nur Absehen mit X, keine Klicks, Tafel zum Halten', async ({ page }) => {
  await enableBallistics(page);
  await createArCombo(page, 'vo-paragon-1x18-prism');
  await expect(page.locator('#masterOptics')).toContainText('FFP · 1 MOA/Klick · 1× · VEP-CDR MOA');
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  // keine Wahl Turm/Absehen/Kombiniert, keine Vergrößerung, keine Klicks
  await expect(page.locator('#balMode')).toBeHidden();
  await expect(page.locator('#balMagBox')).toBeHidden();
  await expect(page.locator('#balClickBox')).toBeHidden();
  await page.fill('#balDistance', '300');
  await page.press('#balDistance', 'Enter');
  const box = page.locator('#balOut > div').first();
  await expect(box).toHaveAttribute('data-mode', 'reticle');
  await expect(box).toContainText(/^Absehen · VEP-CDR MOA/);
  await expect(box.locator('[data-big]')).toHaveText(/^X \d+,\d MOA tief/);
  await expect(box).toContainText('X aufs Ziel · ≈');
  await expect(box).toContainText('Punkt = 2 MOA');
  await expect(box).not.toContainText('Kl.');
  // Grafik: ganzes Absehen (Ring) im Bild, X darin, Schild ohne „Marke“
  await expect(page.locator('#balRetName')).toHaveText('Absehen VEP-CDR MOA');
  await expect(page.locator('#balRetBox [data-view]')).toHaveCount(0);
  expect(Number(await page.locator('#balRetMini svg').getAttribute('data-half'))).toBeGreaterThanOrEqual(48);
  const mark = page.locator('#balRetMini [data-mark="x"]');
  expect(Math.abs(Number(await mark.getAttribute('data-y')) - await outNumber(page, 0))).toBeLessThanOrEqual(0.06);
  await expect(page.locator('#balRetMini [data-tag$="tief"]')).toHaveCount(1);
  // Tafel ohne Klick-Spalten, Höhe zum Halten mit ▲
  await expect(page.locator('#balTableHeadRow th')).toHaveText(['m', 'Höhe MOA', 'Seite MOA', 'm/s', 'J']);
  await expect(page.locator('#balTableBody tr[data-range="300"] td').nth(1)).toHaveText(/^▲\d+,\d$/);
  // Treffer bestätigen: auch hier keine Klicks – Korrektur in MOA, vorbelegt mit der Rechnung
  await page.click('#btnBalDopeAdd');
  await expect(page.locator('#balDopeCalc')).toHaveText(/^Rechner: ▲ \d+,\d MOA$/);
  await expect(page.locator('#balDopeUnit')).toBeHidden();
  await expect(page.locator('#balDopeValueName')).toHaveText('Korrektur in MOA (gedreht + gehalten)');
  await expect(page.locator('#balDopeValue')).toHaveValue(/^\d+,\d$/);
  await expect(page.locator('#balDopeNeed')).not.toContainText('Klicks');
  await page.click('#btnBalDopeSave');
  await expect(page.locator('#balDopeList li')).toHaveCount(1);
  await expect(page.locator('#balDopeList li')).not.toContainText('Kl.');
  // Fleck-Assistent braucht Türme zum Drehen
  await page.click('#btnBalWizard');
  await expect(page.locator('#toast')).toContainText('Der Fleck-Assistent braucht eine Optik mit Klickwert');
  await expect(page.locator('#zeroWizardModal')).toBeHidden();
});

test('VCO-1 (FFP): Fallpunkte nach Herstellerzeichnung, komplettes Absehen, Ansicht nach Vergrößerung', async ({ page }) => {
  await enableBallistics(page);
  await createArCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  // Kappen + Haltemarken → Absehen; FFP → kein Vergrößerungsregler, aber Ansicht wählbar
  await expect(page.locator('#balMode [data-mode="reticle"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balMagBox')).toBeHidden();
  await page.fill('#balDistance', '500');
  await page.press('#balDistance', 'Enter');
  const hold = await outNumber(page, 0);
  // Fallpunkt-Name passt zur Herstellerzeichnung (4 = 1,63 · 5 = 2,76 · 6 = 4,25 · 7 = 5,56 · 8 = 7,33)
  const marks = [['4', 1.63], ['5', 2.76], ['6', 4.25], ['7', 5.56], ['8', 7.33]];
  const near = marks.reduce((a, b) => (Math.abs(b[1] - hold) < Math.abs(a[1] - hold) ? b : a));
  await expect(page.locator('#balOut > div').first()).toContainText(`Fallpunkt ${near[0]}`);

  await expect(page.locator('#balRetName')).toHaveText('Absehen VCO-1 MIL');
  // Absehen komplett: Wind-Punkte der Reihe 6 bei 4,25
  await expect(page.locator('#balRetMini circle[cy="4.25"]')).toHaveCount(4);
  const mini = page.locator('#balRetMini svg');
  const auto = Number(await mini.getAttribute('data-half'));
  const markY = await page.locator('#balRetMini [data-mark="x"]').getAttribute('data-y');

  // Ansicht nach Vergrößerung nur im Vollbild
  await page.click('#btnBalRetBig');
  const chips = page.locator('#balRetModalView [data-view]');
  await expect(chips).toHaveText(['Auto', '1×', '2×', '4×', '6×', '8×']);
  await expect(page.locator('#balRetModalView [data-view="auto"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balRetModalView')).toContainText('FFP: Haltewerte gelten bei jeder Vergrößerung');
  const stage = page.locator('#balRetStage svg');
  await expect(stage).toHaveAttribute('data-half', String(auto));

  // Ansicht 8×: Sehfeld ≈ 45 mil, Werte und X bleiben gleich; der Rechner bleibt bei „Auto“
  await page.click('#balRetModalView [data-view="8"]');
  await expect(page.locator('#balRetModalTitle')).toHaveText('Absehen VCO-1 MIL · Ansicht 8×');
  await expect(stage).toHaveAttribute('data-half', '22.5');
  await expect(page.locator('#balRetModalView')).toContainText('Sehfeld bei 8× ≈ 45 mrad');
  await expect(page.locator('#balRetStage [data-mark="x"]')).toHaveAttribute('data-y', markY);
  await expect(page.locator('#balRetName')).toHaveText('Absehen VCO-1 MIL');
  await expect(mini).toHaveAttribute('data-half', String(auto));
  expect(await outNumber(page, 0)).toBe(hold);

  // 1× zeigt das ganze Sehfeld, Zoom geht weiter
  await page.click('#balRetModalView [data-view="1"]');
  await expect(stage).toHaveAttribute('data-half', '180');
  await page.click('#btnBalRetZoomIn');
  await expect.poll(async () => Number(await stage.getAttribute('data-half'))).toBeLessThan(180);
  await page.click('#balRetModalView [data-view="auto"]');
  await expect(stage).toHaveAttribute('data-half', String(auto));
  await expect(page.locator('#balRetModalTitle')).toHaveText('Absehen VCO-1 MIL');
  await page.keyboard.press('Escape');
  await expect(page.locator('#balRetModal')).toBeHidden();
});

test('Steiner 4A-I: Absehen nach Abdeckmaßen, „ohne Korrektur“ bei Turm, frei halten bei Absehen, Vergrößerung nur für die Zeichnung', async ({ page }) => {
  await enableBallistics(page);
  await createArCombo(page, 'steiner-ranger6-3-18x56');
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await page.fill('#balDistance', '300');
  await page.press('#balDistance', 'Enter');
  // Turm (Standard): Kombiniert gesperrt, Absehen wählbar
  await expect(page.locator('#balMode [data-mode="turret"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balMode [data-mode="reticle"]')).toBeEnabled();
  await expect(page.locator('#balMode [data-mode="combined"]')).toBeDisabled();
  await expect(page.locator('#balOut [data-big]').first()).toHaveText(/^▲ \d+ Klicks$/);
  // Grafik mit grauem „ohne Korrektur“ unter der Mitte; Vergrößerung 3–18×, Start 18×
  await expect(page.locator('#balRetName')).toHaveText('Absehen 4A-I · 18×');
  await expect(page.locator('#balRetMini svg')).toHaveAttribute('data-kind', 'hunt');
  const ghost = page.locator('#balRetMini [data-ghost="x"]');
  await expect(ghost).toHaveCount(1);
  const up = Number(await ghost.getAttribute('data-y'));
  expect(up).toBeGreaterThan(0.5);
  await expect(page.locator('#balMagChips [data-mag]')).toHaveText(['3×', '4×', '5×', '6×', '8×', '10×', '12×', '15×', '16×', '18×']);
  await expect(page.locator('#balMagFacts')).toHaveText('Balkenspitzen bei 4,0 mrad (40 cm/100 m) · Haltewerte gelten bei jeder Vergrößerung');
  await expect(page.locator('#balMagFine')).toBeHidden();
  // kleinere Vergrößerung: Balken weiter draußen, größerer Ausschnitt, Werte gleich
  const half18 = Number(await page.locator('#balRetMini svg').getAttribute('data-half'));
  await page.click('#balMagChips [data-mag="6"]');
  await expect(page.locator('#balMagFacts')).toContainText('Balkenspitzen bei 12,0 mrad');
  await expect.poll(async () => Number(await page.locator('#balRetMini svg').getAttribute('data-half'))).toBeGreaterThan(half18);
  await expect(ghost).toHaveAttribute('data-y', String(up));
  // Absehen: X frei unter der Mitte (so weit hält man über das Ziel), ohne Hinweis zur Kalibrier-Vergrößerung
  await page.click('#balMode [data-mode="reticle"]');
  const box = page.locator('#balOut > div').first();
  await expect(box.locator('[data-big]')).toHaveText(/^X \d+,\d mrad tief/);
  await expect(page.locator('#balRetMini [data-mark="x"]')).toHaveAttribute('data-y', String(up));
  await expect(page.locator('#balWarn')).not.toContainText('Kalibrier');
  await expect(page.locator('#balMagBox')).toBeVisible();
});

test('Wetter per Knopf: Hinweis beim ersten Mal, Standort gerundet, Werte übernehmen, Fehler ohne Änderung', async ({ page, context }) => {
  // Erfundene Antwort von Open-Meteo; der Test geht nicht ins Netz
  const asked = [];
  await page.route('https://api.open-meteo.com/**', async (route) => {
    asked.push(route.request().url());
    const body = asked.length === 1
      ? { current: { time: '2026-05-01T14:30', temperature_2m: 6.1, relative_humidity_2m: 82, surface_pressure: 968.4, wind_speed_10m: 4.2, wind_direction_10m: 250, wind_gusts_10m: 7.8 } }
      : { current: {} };
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
  });
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await openExtras(page);
  await expect(page.locator('#balWeatherSource')).toContainText('Fleck-Wetter');
  const before = await page.locator('#balTableBody').innerText();

  // ohne Standort-Freigabe: Hinweis, dann Fehlertext, Felder bleiben
  await openExtras(page);
  await page.click('#btnBalFetchWeather');
  await expect(page.locator('#balWxTitle')).toHaveText('Wetter online abrufen?');
  await expect(page.locator('#balWxBody')).toContainText('etwa 1 km gerundet');
  await page.click('#btnBalWxOk');
  await expect(page.locator('#balWxTitle')).toHaveText('Kein Wetter');
  await expect(page.locator('#balWxBody')).toContainText('Standort nicht freigegeben');
  await page.click('#btnBalWxCancel');
  await expect(page.locator('#balWxModal')).toBeHidden();
  expect(asked).toHaveLength(0);
  await expect(page.locator('#balTemp')).toHaveValue('15');

  // mit Freigabe: kein zweiter Hinweis, Abfrage mit gerundetem Standort
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 47.512345, longitude: 13.246789 });
  await openExtras(page);
  await page.click('#btnBalFetchWeather');
  await expect(page.locator('#balWxTitle')).toHaveText('Wetter um 14:30 Uhr');
  expect(asked).toHaveLength(1);
  expect(asked[0]).toContain('latitude=47.51&longitude=13.25');
  await expect(page.locator('#balWxBody')).toContainText('968 hPa');
  await expect(page.locator('#balWxBody')).toContainText('4,2 m/s aus WSW (250°)');
  await expect(page.locator('#balWxBody')).toContainText('Breitengrad 48° N wird für die Erddrehung übernommen.');
  await expect(page.locator('#balWxTakeClockWrap')).toBeHidden(); // ohne Schussrichtung keine Uhrzeit
  await expect(page.locator('#balWxBody dt', { hasText: 'Böen' }).locator('xpath=following-sibling::dd[1]')).toHaveText('7,8 m/s');
  await page.check('#balWxTakeWind');
  await page.click('#btnBalWxOk');
  await expect(page.locator('#balWxModal')).toBeHidden();
  await expect(page.locator('#balTemp')).toHaveValue('6');
  await expect(page.locator('#balPressure')).toHaveValue('968');
  await expect(page.locator('#balHumidity')).toHaveValue('82');
  await expect(page.locator('#balWindSpeed')).toHaveValue('4,0');
  await expect(page.locator('#balWeatherOrigin')).toHaveText('· online 14:30');
  await expect.poll(() => weatherSummary(page)).toEqual(['Wind 4,0 m/s von 12 Uhr', 'Temperatur 6 °C', 'Luftdruck 968 hPa', 'Luftfeuchte 82 %', 'Breite 48° N']);
  await expect(page.locator('#balWeatherSource')).toContainText('Wetter von 14:30 Uhr (~1 km)');
  await expect(page.locator('#balWeatherCredit a')).toHaveAttribute('href', 'https://open-meteo.com/');
  await expect(page.locator('#balWeatherCredit')).toBeVisible();
  // kälter, dünnere Luft, mehr Wind → andere Schusstafel
  await expect.poll(() => page.locator('#balTableBody').innerText()).not.toBe(before);

  // gemerkt nur auf dem Gerät, ohne Standort
  await expect.poll(async () => ((await readMeta(page, 'ballisticsCalc')) || {}).humidity).toBe(82);
  const saved = await readMeta(page, 'ballisticsCalc');
  expect(saved).toMatchObject({ tempC: 6.1, pressureHpa: 968, weatherAt: '2026-05-01T14:30', weatherConsent: true, latitudeDeg: 48 });
  expect(JSON.stringify(saved)).not.toMatch(/47\.5|13\.2/);

  // unbrauchbare Antwort: Fehlertext, Werte bleiben; Zurück-Taste schließt den Dialog
  await openExtras(page);
  await page.click('#btnBalFetchWeather');
  await expect(page.locator('#balWxBody')).toContainText('ungültig');
  await page.goBack();
  await expect(page.locator('#balWxModal')).toBeHidden();
  await expect(page.locator('#viewBallistics')).toBeVisible();
  await expect(page.locator('#balTemp')).toHaveValue('6');

  // eigene Eingabe ersetzt den Online-Stand; Fleck-Wetter setzt alles zurück
  await openExtras(page);
  await page.fill('#balHumidity', '40');
  await page.press('#balHumidity', 'Enter');
  await expect(page.locator('#balWeatherSource')).toHaveText('Eigene Eingabe.');
  await expect(page.locator('#balWeatherCredit')).toBeHidden();
  await openExtras(page);
  await page.click('#btnBalZeroWeather');
  await expect(page.locator('#balWeatherOrigin')).toHaveText('· Fleck');
  await expect.poll(async () => (await weatherSummary(page)).slice(1)).toEqual(['Temperatur 15 °C', 'Luftdruck 1013 hPa', 'Breite 48° N']);
  await expect(page.locator('#balHumidity')).toHaveValue('0');
});

// Kompass des Handys nachstellen: Orientierungs-Ereignisse (Chrome: „deviceorientationabsolute“ mit absolute = true)
async function compassEvent(page, alpha, { beta = 3, gamma = -2 } = {}) {
  await page.evaluate(([a, b, g]) => {
    ['deviceorientationabsolute', 'deviceorientation'].forEach(type => {
      window.dispatchEvent(new DeviceOrientationEvent(type, { alpha: a, beta: b, gamma: g, absolute: true }));
    });
  }, [alpha, beta, gamma]);
}

test('Erddrehung und Sprung: Schussrichtung von Hand und mit dem Kompass, Breitengrad vom Standort, Windrichtung vom Wetterdienst', async ({ page, context }) => {
  await page.route('https://api.open-meteo.com/**', route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify({ current: { time: '2026-05-01T14:30', temperature_2m: 15, relative_humidity_2m: 50, surface_pressure: 1000, wind_speed_10m: 3, wind_direction_10m: 180, wind_gusts_10m: 5 } })
  }));
  await enableBallistics(page);
  await createKkCombo(page, { bullet: true });
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await page.fill('#balDistance', '200');
  await page.press('#balDistance', 'Enter');
  await openExtras(page);
  await page.fill('#balWindSpeed', '3');
  await page.press('#balWindSpeed', 'Enter');
  await page.click('#balClock [data-clock="3"]');
  // ohne Breitengrad: kein Coriolis, aber der Sprung bei Seitenwind (Rechtsdrall, Wind von rechts → tiefer)
  await expect(page.locator('#balOut [data-cause="Sprung"]')).toHaveAttribute('data-dir', 'down');
  await expect(page.locator('#balOut [data-cause="Sprung"]')).toContainText('▼');
  await expect(page.locator('#balOut')).not.toContainText('Coriolis');
  await expect(page.locator('#balNotes')).toContainText('Sprung bei Seitenwind für KK');
  const before = await page.locator('#balTableBody').innerText();

  // Breitengrad vom Standort: ganze Grad, nichts wird gesendet
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 47.6123, longitude: 13.2468 });
  await openExtras(page);
  await page.click('#btnBalLatHere');
  await expect(page.locator('#balLatitude')).toHaveValue('48');
  await expect(page.locator('#balLatHemi [data-hemi="N"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balWeatherSummary [data-row="Breite"] dd')).toHaveText('48° N');
  await expect(page.locator('#balOut')).toContainText('Coriolis');
  await expect(page.locator('#balNotes')).toContainText('Erddrehung ohne Schussrichtung');

  // Schussrichtung von Hand: Schnellwahl und Grad-Feld
  await openExtras(page);
  await page.click('#balAzChips [data-azimuth="90"]');
  await expect(page.locator('#balAzimuth')).toHaveValue('90');
  await expect(page.locator('#balAzChips [data-azimuth="90"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#balWeatherSummary [data-row="Richtung"] dd')).toHaveText('O 90°');
  await expect(page.locator('#balNotes')).not.toContainText('Erddrehung ohne Schussrichtung');
  await expect(page.locator('#balOut [role="group"]').first()).toHaveAttribute('aria-label', /^Grund Höhe: Flugbahn [\d,]+ cm tief, Sprung [\d,]+ cm tief, Coriolis [\d,]+ cm hoch$/);
  await expect.poll(() => page.locator('#balTableBody').innerText()).not.toBe(before);
  await openExtras(page);
  await page.fill('#balAzimuth', '275');
  await page.press('#balAzimuth', 'Enter');
  await expect(page.locator('#balAzText')).toHaveText('° = W');
  await expect(page.locator('#balAzChips [aria-pressed="true"]')).toHaveCount(0);

  // Kompass ohne Freigabe der Bewegungssensoren: Hinweis, nichts übernommen
  await openExtras(page);
  await page.click('#btnBalCompass');
  await visible(page, 'balCompassModal');
  await expect(page.locator('#balCompassState')).toContainText('Kompass nicht freigegeben');
  await expect(page.locator('#btnBalCompassOk')).toBeDisabled();
  await openExtras(page);
  await page.click('#btnBalCompassClose');
  await expect(page.locator('#balCompassModal')).toBeHidden();

  // mit Freigabe: Live-Wert, schräg gehalten nicht übernehmbar, flach übernehmen
  await context.grantPermissions(['geolocation', 'accelerometer', 'gyroscope', 'magnetometer']);
  await openExtras(page);
  await page.click('#btnBalCompass');
  await visible(page, 'balCompassModal');
  await expect(page.locator('#btnBalCompassOk')).toBeDisabled();
  for (let i = 0; i < 4; i += 1) await compassEvent(page, 268);
  await expect(page.locator('#balCompassValue')).toHaveText('92° O');
  await expect(page.locator('#balCompassState')).toHaveText('Live vom Kompass des Handys');
  await expect(page.locator('#btnBalCompassOk')).toBeEnabled();
  await compassEvent(page, 268, { beta: 70 });
  await expect(page.locator('#balCompassState')).toHaveText('Handy flacher halten');
  await expect(page.locator('#btnBalCompassOk')).toBeDisabled();
  await compassEvent(page, 268);
  await openExtras(page);
  await page.click('#btnBalCompassOk');
  await expect(page.locator('#balCompassModal')).toBeHidden();
  await expect(page.locator('#balAzimuth')).toHaveValue('92');
  await expect(page.locator('#balTableHead')).toContainText('Richtung O 92° · 48° N');

  // ohne Kompass-Werte: Hinweis nach kurzer Zeit, Feld bleibt
  await openExtras(page);
  await page.click('#btnBalCompass');
  await expect(page.locator('#balCompassState')).toContainText('keine Kompass-Richtung', { timeout: 6000 });
  await openExtras(page);
  await page.click('#btnBalCompassCancel');
  await expect(page.locator('#balAzimuth')).toHaveValue('92');

  // Wetterdienst: Wind aus Süd bei Schussrichtung 92° → etwa 3 Uhr, per Häkchen übernommen
  await openExtras(page);
  await page.click('#balClock [data-clock="9"]');
  await page.click('#btnBalFetchWeather');
  await page.click('#btnBalWxOk'); // Hinweis zum Standort
  await expect(page.locator('#balWxBody')).toContainText('kommt er etwa von 3 Uhr');
  await expect(page.locator('#balWxTakeClockText')).toHaveText('Windrichtung 3 Uhr auch übernehmen');
  await page.check('#balWxTakeClock');
  await page.click('#btnBalWxOk');
  await expect(page.locator('#balWxModal')).toBeHidden();
  await expect(page.locator('#balClock [data-clock="3"]')).toHaveAttribute('aria-pressed', 'true');

  // gemerkt nur auf dem Gerät: Richtung und ganze Grad, nie der Ort
  await expect.poll(async () => ((await readMeta(page, 'ballisticsCalc')) || {}).windClock).toBe(3);
  const saved = await readMeta(page, 'ballisticsCalc');
  expect(saved).toMatchObject({ azimuthDeg: 92, latitudeDeg: 48 });
  expect(JSON.stringify(saved)).not.toMatch(/47\.6|13\.2/);
  await page.reload();
  await page.click('#homeTileBallistics');
  await openExtras(page);
  await expect(page.locator('#balAzimuth')).toHaveValue('92');

  // Südhalbkugel und Leeren: ohne Breitengrad wieder ohne Coriolis
  await openExtras(page);
  await page.click('#balLatHemi [data-hemi="S"]');
  await expect(page.locator('#balWeatherSummary [data-row="Breite"] dd')).toHaveText('48° S');
  await openExtras(page);
  await page.fill('#balLatitude', '');
  await page.press('#balLatitude', 'Enter');
  await expect(page.locator('#balWeatherSummary [data-row="Breite"]')).toHaveCount(0);
  await expect(page.locator('#balOut')).not.toContainText('Coriolis');
});

test('Fleck vergleichen: Absprung neben „Kombination“, Vorschlag, Ziel, Flecke ändern, Trefferbild – nichts gemerkt, Rechner bleibt', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await expect(page.locator('#balDistance')).toHaveValue('100');
  const before = await page.locator('#balTableBody').innerText();

  await page.click('#btnBalCompare');
  await visible(page, 'balCompare');
  await expect(page.locator('#balMain')).toBeHidden();
  await expect(page.locator('#balCmpComboNote')).toContainText('Fleck der Kombination: 50 m');
  // ohne Häkchen „Auf GEE eingeschossen“: kein GEE-Kasten
  await expect(page.locator('#balCmpGee')).toBeHidden();
  await expect(page.locator('#balGee')).toBeHidden();
  // Vorschlag bei kurzem Fleck: 25/50/75 m, der eigene ohne Entfernen-Knopf, mehr als drei gehen nicht
  await expect(page.locator('#balCmpChips [data-zero]')).toHaveCount(3);
  await expect(page.locator('#balCmpChips [data-zero]')).toHaveText([/25 m/, /50 m\s*dein Fleck/, /75 m/]);
  await expect(page.locator('#balCmpChips [data-zero="50"] [data-remove]')).toHaveCount(0);
  await expect(page.locator('#btnBalCmpAdd')).toBeDisabled();
  await expect(page.locator('#balCmpCurve polyline')).toHaveCount(3);
  // Ziel ±5 cm: je Fleck „trifft … m“; auf dem Fleck 0,0, Start mit 100 m aus dem Rechner
  await expect(page.locator('#balCmpTol')).toHaveText('±5 cm');
  await expect(page.locator('#balCmpBands li')).toHaveCount(3);
  await expect(page.locator('#balCmpBands li[data-zero="50"]')).toContainText(/trifft \d+–\d+ m · höchstens \+\d,\d cm/);
  await expect(page.locator('#balCmpDist')).toHaveText('100 m');
  await expect(page.locator('#balCmpRows tr[aria-current="true"]')).toHaveAttribute('data-range', '100');
  await expect(page.locator('#balCmpRows tr[data-range="50"] td').nth(2)).toHaveText('0,0');
  await expect(page.locator('#balCmpRows tr[data-range="100"] td').nth(2)).toHaveClass(/text-slate-500/);
  const bands = await page.locator('#balCmpBands').innerText();
  await page.click('#btnBalCmpTolPlus');
  await expect(page.locator('#balCmpTol')).toHaveText('±6 cm');
  await expect(page.locator('#balCmpTolSize')).toHaveText('(Ø 12 cm)');
  await expect.poll(() => page.locator('#balCmpBands').innerText()).not.toBe(bands);

  // 75 m entfernen, eigene 35 m hinzufügen; 25 m behält ihre Farbe
  const color25 = await page.locator('#balCmpChips [data-zero="25"] i').getAttribute('style');
  await page.click('#balCmpChips [data-remove="75"]');
  await expect(page.locator('#balCmpChips [data-zero]')).toHaveCount(2);
  await expect(page.locator('#balCmpChips [data-zero="25"] i')).toHaveAttribute('style', color25);
  await page.click('#btnBalCmpAdd');
  await visible(page, 'balCmpAdd');
  await expect(page.locator('#balCmpChoices [data-add="25"]')).toBeDisabled();
  await page.fill('#balCmpOwn', '35');
  await page.click('#btnBalCmpOwn');
  await expect(page.locator('#balCmpAdd')).toBeHidden();
  await expect(page.locator('#balCmpChips [data-zero]')).toHaveText([/25 m/, /35 m/, /50 m/]);
  await expect(page.locator('#balCmpHead th')).toHaveText(['Entf.', '25 m', '35 m', '50 m']);

  // Trefferbild: Tabelle und − / + wählen die Entfernung, nicht den Rechner
  await page.click('#balCmpRows tr[data-range="75"]');
  await expect(page.locator('#balCmpDist')).toHaveText('75 m');
  await page.click('#btnBalCmpDistPlus');
  await expect(page.locator('#balCmpDist')).toHaveText('80 m');
  await expect(page.locator('#balCmpHits [data-zero]')).toHaveCount(3);
  await expect(page.locator('#balCmpTarget circle[stroke="#fff"]')).toHaveCount(3);
  // Tippen in die Kurve
  const box = await page.locator('#balCmpCurve').boundingBox();
  await page.locator('#balCmpCurve').click({ position: { x: box.width * 0.9, y: box.height * 0.5 } });
  await expect(page.locator('#balCmpDist')).toHaveText('185 m');

  // Zurück (Knopf): Rechner unverändert
  await page.click('#btnBalCompareBack');
  await visible(page, 'balMain');
  await expect(page.locator('#balCompare')).toBeHidden();
  await expect(page.locator('#balDistance')).toHaveValue('100');
  expect(await page.locator('#balTableBody').innerText()).toBe(before);
  // erneut öffnen: wieder der Vorschlag und ±5 cm (nichts gemerkt); Zurück-Taste führt zum Rechner
  await page.click('#btnBalCompare');
  await expect(page.locator('#balCmpChips [data-zero]')).toHaveText([/25 m/, /50 m/, /75 m/]);
  await expect(page.locator('#balCmpTol')).toHaveText('±5 cm');
  await expect(page.locator('#balCmpDist')).toHaveText('100 m');
  await page.goBack();
  await visible(page, 'balMain');
  await expect(page.locator('#balCompare')).toBeHidden();
});

test('GEE: Hersteller-GEE an der Munition, Häkchen an der Kombination, Rechner und Fleck vergleichen, „Übernehmen“ nach geänderter V0', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  // Munition: GEE laut Hersteller (nur zum Vergleich)
  await openMasterPage(page, 'ammo');
  await page.locator('#ammoList > button').first().click();
  await page.click('#btnItemEdit');
  await page.fill('#ammoFormGee', '85');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#itemDetail')).toContainText('GEE 85 m');
  await backToList(page);

  // Kombination: Häkchen trägt die gerechnete GEE als Fleck ein (gesperrt), darunter die Einschießhilfe
  await openMasterPage(page, 'combos');
  await page.locator('#comboList > button').first().click();
  await page.click('#btnItemEdit');
  await expect(page.locator('#comboFormGeeBox')).toBeHidden();
  await page.check('#comboFormGee');
  await visible(page, 'comboFormGeeBox');
  await expect(page.locator('#comboFormGeeValue')).toHaveText('69 m');
  await expect(page.locator('#comboFormZero')).toHaveValue('69');
  await expect(page.locator('#comboFormZero')).toHaveJSProperty('readOnly', true);
  await expect(page.locator('#comboFormGeeCheck')).toHaveAttribute('placeholder', '50');
  await expect(page.locator('#comboFormGeeLines')).toContainText('Einschießen: auf 50 m 3,6 cm hoch treffen (▲ 7 Klicks gegenüber Fleck 50 m)');
  await expect(page.locator('#comboFormGeeLines')).toContainText('Höchstens +3,9 cm bei 43 m · Fleckschuss-Bereich ±4 cm: 4–79 m');
  await expect(page.locator('#comboFormGeeLines')).toContainText('Hersteller: 85 m · gerechnet 69 m');
  await expect(page.locator('#comboFormGeeLines')).toContainText('Mehr als 10 m Unterschied');
  await page.click('#btnComboFormSave');
  await expect(page.locator('#itemDetail')).toContainText('auf GEE eingeschossen · auf 50 m 3,6 cm hoch treffen');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0]).toMatchObject({ zeroDistanceM: 69, zeroGee: true });
  await backToList(page);

  // Rechner: Zeile unter der Kombination, kein Hinweis
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await expect(page.locator('#balGee')).toHaveText('Fleck 69 m · auf GEE eingeschossen');
  await expect(page.locator('#balGeeStale')).toBeHidden();
  // Fleck vergleichen: GEE-Kasten, Ziel startet mit ±4 cm, folgt der Zielgröße
  await page.click('#btnBalCompare');
  await visible(page, 'balCmpGee');
  await expect(page.locator('#balCmpTol')).toHaveText('±4 cm');
  await expect(page.locator('#balCmpGeeTitle')).toHaveText('GEE für ±4 cm');
  await expect(page.locator('#balCmpGeeValue')).toHaveText('69 m');
  await expect(page.locator('#balCmpGeeLines')).toContainText('Das ist dein Fleck.');
  await expect(page.locator('#balCmpChips [data-zero="69"]')).toContainText('dein Fleck · GEE');
  await page.click('#btnBalCmpTolPlus');
  await expect(page.locator('#balCmpGeeTitle')).toHaveText('GEE für ±5 cm');
  await expect(page.locator('#balCmpGeeValue')).not.toHaveText('69 m');
  await expect(page.locator('#balCmpGeeLines')).toContainText('Dein Fleck: 69 m (GEE für 4 cm)');
  await page.click('#btnBalCompareBack');

  // Munition mit anderer V0: die GEE ändert sich, der Fleck nicht (F1 A) – Hinweis mit „Übernehmen“ im Rechner und hier
  await goHome(page);
  await openMasterPage(page, 'ammo');
  await page.locator('#ammoList > button').first().click();
  await page.click('#btnItemEdit');
  await page.fill('#ammoFormVelocity', '345');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'balGeeStale');
  await expect(page.locator('#balGeeStale')).toContainText(/GEE jetzt \d+ m, eingetragen 69 m\. Nach dem Übernehmen neu einschießen: auf 50 m/);
  const fresh = (await page.locator('#balGeeStale').innerText()).match(/GEE jetzt (\d+) m/)[1];
  expect(Number(fresh)).toBeGreaterThan(69);
  await expect(page.locator('#balGee')).toHaveText('Fleck 69 m · auf GEE eingeschossen');
  await page.click('#btnBalCompare');
  await visible(page, 'balCmpGeeStale');
  await page.click('#balCmpGeeStale [data-gee-adopt]');
  await expect(page.locator('#balCmpGeeStale')).toBeHidden();
  await expect(page.locator(`#balCmpChips [data-zero="${fresh}"]`)).toContainText('dein Fleck · GEE');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].zeroDistanceM).toBe(Number(fresh));
  await page.click('#btnBalCompareBack');
  await expect(page.locator('#balGee')).toHaveText(`Fleck ${fresh} m · auf GEE eingeschossen`);
  await expect(page.locator('#balGeeStale')).toBeHidden();
});

test('Schusstafel als Bild und zum Drucken: Kopfzeile, Spalte „je 1 m/s“, im Druck nur die Tafel', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  // Wind 2 m/s von 3 Uhr
  await openExtras(page);
  for (let i = 0; i < 4; i++) await page.click('#btnBalWindPlus');
  await page.click('#balClock [data-clock="3"]');
  const name = /^\d{4}-\d{2}-\d{2}_Schusstafel_Testbuechse-KK-.+\.png$/;

  // Bild: am Handy das Teilen-Menü (hier nachgebildet), am PC ein Download – PNG 1080 px breit
  const touch = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
  if (touch) {
    await page.evaluate(() => {
      window.__shared = [];
      navigator.canShare = () => true;
      navigator.share = async ({ files }) => {
        const bmp = await createImageBitmap(files[0]);
        window.__shared.push({ name: files[0].name, type: files[0].type, width: bmp.width, height: bmp.height });
      };
    });
    await page.click('#btnBalShareTable');
    await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
    const [img] = await page.evaluate(() => window.__shared);
    expect(img.name).toMatch(name);
    expect(img.type).toBe('image/png');
    expect(img.width).toBe(1080);
    expect(img.height).toBeGreaterThan(700);
  } else {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnBalShareTable')]);
    expect(download.suggestedFilename()).toMatch(name);
    const png = fs.readFileSync(await download.path());
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBeGreaterThan(700);
    await expect(page.locator('#toast')).toContainText('Im Download-Ordner gespeichert');
  }

  // Drucken: nur das Druckblatt mit Kopfzeile und allen Zeilen; danach ist alles wie vorher
  const oldTitle = await page.title();
  await page.evaluate(() => { window.__prints = []; window.print = () => window.__prints.push([document.title, document.body.className]); });
  await page.click('#btnBalPrintTable');
  const [[title, bodyClass]] = await page.evaluate(() => window.__prints);
  expect(`${title}.png`).toMatch(name);
  expect(bodyClass).toContain('print-dope');
  const sheet = page.locator('#balPrintSheet');
  await expect(sheet.locator('h1')).toContainText('Testbüchse KK');
  await expect(sheet.locator('.dope-meta')).toContainText('Fleck 50 m · 15 °C · 1013 hPa (Fleck-Wetter) · Wind 2,0 m/s voll von rechts (3 Uhr)');
  await expect(sheet.locator('th')).toHaveText(['m', 'Höhe Kl.', 'Höhe mrad', 'Seite Kl.', 'je 1 m/s mrad', 'm/s', 'J']);
  await expect(sheet.locator('tbody tr')).toHaveCount(8);
  // Wind von rechts → Seite nach rechts; „je 1 m/s“ wächst mit der Entfernung
  await expect(sheet.locator('tbody tr').last().locator('td').nth(3)).toHaveText(/^R\d+$/);
  const perMs = await sheet.locator('tbody tr td:nth-child(5)').allInnerTexts();
  const nums = perMs.map(t => Number(t.replace(',', '.')));
  expect(nums[7]).toBeGreaterThan(nums[0]);
  await page.emulateMedia({ media: 'print' });
  await expect(sheet).toBeVisible();
  await expect(page.locator('#viewBallistics')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('body')).not.toHaveClass(/print-dope/);
  await expect(sheet).toBeHidden();
  await expect(sheet).toBeEmpty();
  expect(await page.title()).toBe(oldTitle);
  await expect(page.locator('#viewBallistics')).toBeVisible();
});

test('Messpunkte: Treffer bestätigen speichert die nötige Höhe an der Kombination – bleibt beim Bearbeiten, Neuladen, Löschen mit Rückfrage', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await expect(page.locator('#balDopeList li')).toHaveCount(0);

  // Fleck-Entfernung: kein Messpunkt möglich
  await page.fill('#balDistance', '50');
  await page.press('#balDistance', 'Enter');
  await page.click('#btnBalDopeAdd');
  await expect(page.locator('#balDopeCalc')).toContainText('Fleck-Entfernung');
  await expect(page.locator('#btnBalDopeSave')).toBeDisabled();
  await page.goBack();
  await expect(page.locator('#balDopeModal')).toBeHidden();
  await visible(page, 'viewBallistics');

  // 150 m: vorbelegt mit den Klicks der Rechnung; 3 Klicks mehr gedreht, Gruppe lag noch 3 cm tief
  await page.fill('#balDistance', '150');
  await page.press('#balDistance', 'Enter');
  await page.click('#btnBalDopeAdd');
  await expect(page.locator('#balDopeModalTitle')).toHaveText('Treffer bestätigen · 150 m');
  const calc = Number(await page.inputValue('#balDopeValue'));
  expect(calc).toBeGreaterThan(20);
  await expect(page.locator('#balDopeCalc')).toContainText(`▲ ${calc} Klicks`);
  await page.fill('#balDopeValue', String(calc + 3));
  await page.fill('#balDopeCm', '3');
  const need = (calc + 3) * 0.1 + 0.2; // 3 cm auf 150 m = 0,2 mrad
  await expect(page.locator('#balDopeNeed')).toContainText(`Nötig: ${need.toFixed(2).replace('.', ',')} mrad`);
  await expect(page.locator('#balDopeWx')).toContainText('15 °C · 1013 hPa (Fleck)');
  // Einheit umschalten: Klicks ↔ mrad bleibt derselbe Wert
  await page.click('#balDopeUnit [data-unit="angle"]');
  await expect(page.locator('#balDopeValue')).toHaveValue(((calc + 3) / 10).toFixed(2).replace('.', ','));
  await expect(page.locator('#balDopeNeed')).toContainText(`Nötig: ${need.toFixed(2).replace('.', ',')} mrad`);
  await page.click('#balDopeUnit [data-unit="clicks"]');
  await expect(page.locator('#balDopeValue')).toHaveValue(String(calc + 3));
  await page.click('#btnBalDopeSave');
  await expect(page.locator('#balDopeModal')).toBeHidden();
  await expect(page.locator('#balDopeCount')).toHaveText('1 gespeichert');
  await expect(page.locator('#balDopeList li')).toHaveCount(1);
  await expect(page.locator('#balDopeList li')).toContainText(`150 m · nötig ${need.toFixed(2).replace('.', ',')} mrad (▲${calc + 3} Kl. gedreht)`);
  await expect(page.locator('#balDopeList li')).toContainText('Gruppe 3,0 cm tief · 15 °C · 1013 hPa');
  await expect.poll(async () => (((await readMeta(page, 'customCombos')) || [])[0] || {}).dope?.length).toBe(1);
  const [saved] = (await readMeta(page, 'customCombos'))[0].dope;
  expect(saved).toMatchObject({ distanceM: 150, clicks: calc + 3, offsetCm: -3, tempC: 15, pressureHpa: 1013.3, humidity: null, lookAngleDeg: 0, use: true, sessionId: '' });
  expect(saved.upMrad).toBeCloseTo(need, 3);

  // Kombination in den Stammdaten bearbeiten: Messpunkt bleibt
  await goHome(page);
  await openMaster(page);
  await openMasterPage(page, 'combos');
  await page.locator('#comboList > button').first().click();
  await page.click('#btnItemEdit');
  await page.fill('#comboFormRemark', 'Testmontage');
  await page.click('#btnComboFormSave');
  await backToList(page);
  await expect.poll(async () => ((await readMeta(page, 'customCombos'))[0] || {}).remark).toBe('Testmontage');
  expect((await readMeta(page, 'customCombos'))[0].dope).toHaveLength(1);

  // nach Neuladen noch da; Löschen mit Rückfrage
  await page.reload();
  await visible(page, 'viewHome'); // Start fertig (goHome würde schon während des Starts klicken)
  await page.click('#homeTileBallistics');
  await expect(page.locator('#balDopeList li')).toHaveCount(1);
  await page.click('#balDopeList button[aria-label^="Messpunkt 150 m"]');
  await expect(page.locator('#confirmModal')).toContainText('Messpunkt 150 m vom');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#balDopeList li')).toHaveCount(1);
  await page.click('#balDopeList button[aria-label^="Messpunkt 150 m"]');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#balDopeList li')).toHaveCount(0);
  await expect.poll(async () => ((await readMeta(page, 'customCombos'))[0] || {}).dope?.length).toBe(0);
  // Rückgängig im Hinweis, dann endgültig löschen
  await page.click('#toastAction');
  await expect(page.locator('#balDopeList li')).toHaveCount(1);
  await expect.poll(async () => ((await readMeta(page, 'customCombos'))[0] || {}).dope?.length).toBe(1);
  await page.click('#balDopeList button[aria-label^="Messpunkt 150 m"]');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#balDopeList li')).toHaveCount(0);
});

test('Abgleich: aus Messpunkten die wirksame V0 – Vorschau, Haken, Übernehmen, Rechner rechnet damit, Rückgängig', async ({ page }) => {
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await expect(page.locator('#btnBalTrue')).toBeDisabled();
  await expect(page.locator('#balTrueInfo')).toContainText('Abgleich ab einem Messpunkt');

  // Zwei Messpunkte: die Munition braucht mehr Höhe als gerechnet (langsamer als auf der Packung)
  const addPoint = async (dist, more) => {
    await page.fill('#balDistance', String(dist));
    await page.press('#balDistance', 'Enter');
    await page.click('#btnBalDopeAdd');
    const calc = Number(await page.inputValue('#balDopeValue'));
    await page.fill('#balDopeValue', String(calc + more));
    await page.click('#btnBalDopeSave');
    await expect(page.locator('#balDopeModal')).toBeHidden();
    return calc;
  };
  await addPoint(100, 2);
  const calc150 = await addPoint(150, 5);
  await expect(page.locator('#balTrueInfo')).toContainText('Noch nicht abgeglichen');

  // Vorschau
  await page.click('#btnBalTrue');
  await expect(page.locator('#balTrueModal')).toBeVisible();
  await expect(page.locator('#balTruePts tbody tr')).toHaveCount(2);
  await expect(page.locator('#balTrueRes')).toContainText('Ergebnis aus 2 Messpunkten: V0 angepasst');
  await expect(page.locator('#balTrueRes')).toContainText('V0 327 →');
  await expect(page.locator('#balTrueRes')).toContainText('BC 0,120 (Packung, bleibt)');
  await expect(page.locator('#balTrueTable tbody tr').first()).toBeVisible();
  await expect(page.locator('#btnBalTrueUndo')).toBeDisabled();

  // Haken weg: Punkt zählt nicht (gespeichert), wieder setzen
  await page.locator('#balTruePts input[aria-label^="Punkt 100 m"]').uncheck();
  await expect(page.locator('#balTrueRes')).toContainText('Ergebnis aus 1 Messpunkt:');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].dope.find(p => p.distanceM === 100).use).toBe(false);
  await expect(page.locator('#balDopeList')).toContainText('nicht verwendet');
  await page.locator('#balTruePts input[aria-label^="Punkt 100 m"]').check();
  await expect(page.locator('#balTrueRes')).toContainText('Ergebnis aus 2 Messpunkten');

  // Übernehmen → Rechner rechnet mit der neuen V0
  await page.click('#btnBalTrueApply');
  await expect(page.locator('#balTrueModal')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Abgleich übernommen: V0');
  await expect(page.locator('#balNotes')).toContainText('Abgeglichen am');
  await expect(page.locator('#balTrueInfo')).toContainText('aus 2 Messpunkten: rechnet mit V0');
  await expect(page.locator('#balTrueInfo')).toContainText('statt V0 327 m/s');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].truing?.kind).toBe('v0');
  const first = (await readMeta(page, 'customCombos'))[0].truing;
  expect(first.v0).toBeLessThan(327);
  expect(first).toMatchObject({ points: 2, prev: null });
  expect(Math.abs(await outNumber(page, 0) - (calc150 + 5))).toBeLessThanOrEqual(1);

  // Neu laden: bleibt; derselbe Abgleich ist schon übernommen; Zurück-Taste schließt
  await page.reload();
  await visible(page, 'viewHome'); // Start fertig (goHome würde schon während des Starts klicken)
  await page.click('#homeTileBallistics');
  await page.click('#btnBalTrue');
  await expect(page.locator('#balTrueRes')).toContainText('bereits übernommen');
  await expect(page.locator('#btnBalTrueApply')).toBeDisabled();
  await page.goBack();
  await expect(page.locator('#balTrueModal')).toBeHidden();
  await visible(page, 'viewBallistics');

  // Zweiter Abgleich nur aus dem 150-m-Punkt; Rückgängig stellt den ersten wieder her, nochmal → ohne Abgleich
  await page.click('#btnBalTrue');
  await page.locator('#balTruePts input[aria-label^="Punkt 100 m"]').uncheck();
  await expect(page.locator('#btnBalTrueApply')).toBeEnabled();
  await page.click('#btnBalTrueApply');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].truing?.points).toBe(1);
  await page.click('#btnBalTrue');
  await page.click('#btnBalTrueUndo');
  await expect(page.locator('#toast')).toContainText('Vorheriger Abgleich wiederhergestellt');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].truing?.points).toBe(2);
  expect((await readMeta(page, 'customCombos'))[0].truing.v0).toBe(first.v0);
  await page.click('#btnBalTrueUndo');
  await expect(page.locator('#toast')).toContainText('Abgleich entfernt');
  await expect(page.locator('#btnBalTrueUndo')).toBeDisabled();
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].truing).toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.locator('#balTrueModal')).toBeHidden();
  await expect(page.locator('#balNotes')).not.toContainText('Abgeglichen am');
});

test('Messpunkt aus dem Trefferbild: Eintrag › „Für die Ballistik“ übernimmt Distanz und Lage der Gruppe, ersetzt beim zweiten Mal', async ({ page }) => {
  await seedDefaultMasterData(page);
  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);

  // Training auf 100 m, Gruppe 20 mm tief (Treffer-Link wie beim Foto-Import)
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.fill('#inputDistance', '100 m');
  await page.locator('#inputDistance').dispatchEvent('change');
  await page.evaluate(() => { location.hash = '#treffer?v=1&scheibe=praezision&kal=5.6&t=0,-15;5,-25;-5,-20;3,-18;-3,-22'; });
  await visible(page, 'shotPlotModal');
  await page.click('#btnPlotApply');
  await saveSession(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'viewEntry');
  await visible(page, 'entryDope');
  await expect(page.locator('#entryDopeInfo')).toContainText('100 m · Gruppe 2,0 cm tief (5 Treffer) · Wetter: Fleck-Wetter der Kombination');

  // vorbelegt mit dem Rechnerwert; 2 Klicks mehr gedreht → nötig = Klicks + 2 cm auf 100 m (0,2 mrad)
  const calc = Number(await page.inputValue('#entryDopeValue'));
  expect(calc).toBeGreaterThan(15);
  await page.fill('#entryDopeValue', String(calc + 2));
  const need = (calc + 2) / 10 + 0.2;
  await expect(page.locator('#entryDopeNeed')).toHaveText(`Nötig: ${need.toFixed(2).replace('.', ',')} mrad`);
  await page.click('#btnEntryDope');
  await expect(page.locator('#toast')).toContainText('Messpunkt 100 m gespeichert');
  await expect.poll(async () => ((await readMeta(page, 'customCombos'))[0].dope || []).length).toBe(1);
  const [p] = (await readMeta(page, 'customCombos'))[0].dope;
  expect(p).toMatchObject({ distanceM: 100, clicks: calc + 2, offsetCm: -2, tempC: null, pressureHpa: null });
  expect(p.sessionId).toMatch(/\S/);
  expect(p.upMrad).toBeCloseTo(need, 3);

  // zweites Mal: derselbe Eintrag ersetzt seinen Punkt
  await expect(page.locator('#btnEntryDope')).toHaveText('Messpunkt ersetzen');
  await expect(page.locator('#entryDopeValue')).toHaveValue(String(calc + 2));
  await page.fill('#entryDopeValue', String(calc + 3));
  await page.click('#btnEntryDope');
  await expect(page.locator('#toast')).toContainText('Messpunkt 100 m ersetzt');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].dope[0].clicks).toBe(calc + 3);
  expect((await readMeta(page, 'customCombos'))[0].dope).toHaveLength(1);

  // in der Ballistik-Ansicht als Punkt aus dem Tagebuch
  await goHome(page);
  await page.click('#homeTileBallistics');
  await expect(page.locator('#balDopeList li')).toHaveCount(1);
  await expect(page.locator('#balDopeList li')).toContainText('aus dem Tagebuch');

  // Eintrag gelöscht: Punkt bleibt (zählt weiter), Hinweis „aus gelöschtem Eintrag“; aus dem Papierkorb zurück → wie vorher
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await goHome(page);
  await page.click('#homeTileBallistics');
  await expect(page.locator('#balDopeList li')).toHaveCount(1);
  await expect(page.locator('#balDopeList li')).toContainText('aus gelöschtem Eintrag');
  expect((await readMeta(page, 'customCombos'))[0].dope).toHaveLength(1);
  await goHome(page);
  await openSettingsPage(page, 'trash');
  await page.locator('#trashList button', { hasText: 'Wiederherstellen' }).click();
  await expect(page.locator('#trashList > *')).toHaveCount(0);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await expect(page.locator('#balDopeList li')).toContainText('aus dem Tagebuch');
});

test('Auf 25 m einschießen: Kontrolle im Rechner, Sollpunkt im Trefferbild, Fleck-Assistent in vier Schritten mit Rückgängig', async ({ page }) => {
  await seedDefaultMasterData(page);
  await enableBallistics(page);
  await createKkCombo(page, { zero: '25' });
  await goHome(page);

  // Rechner: Fleck 25 m, Entfernung startet mit 100 m; die Kontrollzeile gibt es nicht mehr (Nutzer 2027-01-02: der Assistent genügt)
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  await expect(page.locator('#balDistance')).toHaveValue('100');
  const big = await page.locator('#balOut > div').first().locator('[data-big]').innerText();
  const clicks = Number(big.match(/▲ (\d+) Klicks/)[1]);
  expect(clicks).toBeGreaterThan(10);
  await page.locator('#balOut [data-details-toggle]').first().click();
  await expect(page.locator('#balOut')).not.toContainText('Kontrolle auf 25 m');
  await page.locator('#balOut [data-details-toggle]').first().click();
  await expect(page.locator('#btnBalZeroSwitch')).toHaveCount(0);

  // Kontrollschüsse auf 25 m: Gruppe 0,7 cm unter dem Soll (in mm)
  const y = clicks * 2.5 - 7;
  await goHome(page);
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.fill('#inputDistance', '25 m');
  await page.locator('#inputDistance').dispatchEvent('change');
  const shots = [[0, 2], [4, -2], [-4, 0], [2, 3], [-2, -3]].map(([dx, dy]) => `${dx},${y + dy}`).join(';');
  await page.evaluate((t) => { location.hash = `#treffer?v=1&scheibe=praezision&kal=5.6&t=${t}`; }, shots);
  await visible(page, 'shotPlotModal');
  await page.click('#btnPlotApply');
  await saveSession(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'viewEntry');
  await visible(page, 'entryDope');
  await expect(page.locator('#entryPlotAngles')).toContainText('Visier (25 m)');

  // Kontrolle nach dem Drehen (F3 A, F4 A): Sollpunkt, Abweichung, Nachdrehen; Visierkorrektur zur Mitte entfällt
  await page.click('#btnEntryCheck');
  await expect(page.locator('#btnEntryCheck')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#entryCheckDial')).toHaveValue('100');
  await expect(page.locator('#entryCheckAim')).toHaveText(new RegExp(`^Gedreht für 100 m: ▲ ${clicks} Klicks · Soll auf 25 m \\d+,\\d cm hoch\\.$`));
  await expect(page.locator('#entryCheckWhere')).toHaveText(/^Gruppe 0,[67] cm unter dem Soll → auf 100 m etwa 2,[6-9] cm tief\.$/);
  await expect(page.locator('#entryCheckFix')).toHaveText('Nachdrehen: ▲ 3 Klicks.');
  await expect(page.locator('#entryPlotSvg svg')).toHaveAttribute('aria-label', 'Trefferbild mit Sollpunkt');
  await expect(page.locator('#entryPlotSvg svg')).toContainText('Soll (Fleck 100 m)');
  await expect(page.locator('#entryPlotAngles')).not.toContainText('Visier');
  await expect(page.locator('#entryPlotAngles')).toContainText('Streuung');
  // für den Fleck gedreht: Soll im Haltepunkt
  await page.fill('#entryCheckDial', '25');
  await expect(page.locator('#entryCheckAim')).toHaveText('Gedreht für 25 m: 0 Klicks · Soll auf 25 m im Haltepunkt.');
  // aus: wie vorher; nichts gespeichert
  await page.click('#btnEntryCheck');
  await expect(page.locator('#entryCheckBody')).toBeHidden();
  await expect(page.locator('#entryPlotSvg svg')).toHaveAttribute('aria-label', 'Trefferbild');
  await expect(page.locator('#entryPlotAngles')).toContainText('Visier (25 m)');
  expect((await readMeta(page, 'customCombos'))[0].dope || []).toHaveLength(0);

  // Fleck-Assistent (Nutzer 2027-01-02): Symbol neben „Kombination“, Ziel-Entfernung aus dem Rechner
  await goHome(page);
  await page.click('#homeTileBallistics');
  await page.click('#btnBalWizard');
  await visible(page, 'zeroWizardModal');
  // Mit Fleck erst die Wahl des Wegs (E1 A)
  await expect(page.locator('#zwStepTitle')).toHaveText('Was hast du vor?');
  await expect(page.locator('#btnZwNext')).toBeHidden();
  await page.click('#btnZwModeSwitch');
  await expect(page.locator('#zwStepTitle')).toHaveText('Schritt 1 von 4 · Höhe');
  await expect(page.locator('#zwDistance')).toHaveValue('100');
  await expect(page.locator('#zwUpBig')).toHaveText(`▲ ${clicks} Klicks`);
  await expect(page.locator('#zwUpSub')).toHaveText('nach oben');
  await expect(page.locator('#btnZwNext')).toHaveText('Gedreht ›');
  await page.click('#btnZwNext');
  await expect(page.locator('#zwStepTitle')).toHaveText('Schritt 2 von 4 · Seite');
  await expect(page.locator('#zwRightSub')).toHaveText(/nichts drehen|nach (rechts|links)/);
  await page.click('#btnZwNext');

  // Schritt 3: Treffer antippen wie im Trefferbild (Scheibe aus den Stammdaten), Sollpunkt beschriftet
  await expect(page.locator('#zwStepTitle')).toHaveText('Schritt 3 von 4 · Kontrolle auf 25 m');
  await expect(page.locator('#zwTargetWrap svg')).toContainText('Soll (Fleck 100 m)');
  await expect(page.locator('#zwWhere')).toContainText('(0 gesetzt)');
  for (const [dx, dy] of [[0, 2], [4, -2], [-4, 0], [2, 3], [-2, -3]]) await tapMm(page, '#zwTargetWrap', dx, y + dy, { add: true });
  await expect(page.locator('#zwTargetWrap svg circle[fill="#38bdf8"]')).toHaveCount(5);
  await expect(page.locator('#zwWhere')).toHaveText(/^Gruppe 0,[5-9] cm unter dem Soll → auf 100 m etwa [23],\d cm tief\.$/);
  await expect(page.locator('#zwFix')).toHaveText(/^Nachdrehen: ▲ [23] Klicks\.$/);
  const fix = Number((await page.locator('#zwFix').innerText()).match(/▲ (\d)/)[1]);
  // Treffer ziehen verschiebt ihn, „Treffer löschen“ nimmt den gewählten weg
  await dragMm(page, '#zwTargetWrap', [0, y + 2], [0, y + 60]);
  await expect(page.locator('#zwWhere')).toContainText('über dem Soll');
  await tapMm(page, '#zwTargetWrap', 0, y + 60);
  await expect(page.locator('#btnZwDelete')).toHaveText('Treffer löschen');
  await page.click('#btnZwDelete');
  await expect(page.locator('#zwTargetWrap svg circle[fill="#38bdf8"]')).toHaveCount(4);
  await tapMm(page, '#zwTargetWrap', 0, y + 2, { add: true });
  await expect(page.locator('#zwFix')).toHaveText(`Nachdrehen: ▲ ${fix} Klicks.`);
  // Zoom wie im Trefferbild
  await page.click('#btnZwZoomIn');
  await expect(page.locator('#zwZoomText')).toHaveText('1,5×');
  await page.click('#btnZwZoomOut');

  // nachgedreht: neue Serie im Soll, die Klicks zählen mit
  await page.click('#btnZwAgain');
  await expect(page.locator('#toast')).toContainText(`Nachgedreht: ▲ ${fix} Klicks.`);
  await expect(page.locator('#zwTargetWrap svg circle[fill="#38bdf8"]')).toHaveCount(0);
  await expect(page.locator('#zwTargetWrap svg circle[fill="#94a3b8"]')).toHaveCount(5);
  for (const [dx, dy] of [[0, 2], [3, -2], [-3, 0]]) await tapMm(page, '#zwTargetWrap', dx, clicks * 2.5 + dy, { add: true });
  await expect(page.locator('#zwWhere')).toHaveText('Gruppe im Soll (weniger als ein halber Klick daneben) – auf 100 m rechnerisch im Fleck.');
  await expect(page.locator('#btnZwNext')).toHaveText('Passt ›');
  await page.click('#btnZwNext');

  // Schritt 4: Summe, erst nach dem Häkchen umstellen; nichts an Messpunkten oder Einträgen gespeichert
  await expect(page.locator('#zwTotalUp')).toHaveText(`▲ ${clicks + fix} Klicks`);
  await expect(page.locator('#zwTotalDetail')).toHaveText(`Höhe: ▲ ${clicks} Klicks aus dem Rechner, ▲ ${fix} Klicks nachgedreht`);
  await expect(page.locator('#btnZwNext')).toHaveText('Fleck auf 100 m umstellen');
  await expect(page.locator('#btnZwNext')).toBeDisabled();
  await page.check('#zwZeroReset');
  await page.click('#btnZwNext');
  await expect(page.locator('#zeroWizardModal')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Fleck 100 m gespeichert.');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].zeroDistanceM).toBe(100);
  await page.click('#toastAction');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].zeroDistanceM).toBe(25);
  expect((await readMeta(page, 'customCombos'))[0].dope || []).toHaveLength(0);

  // „+ Neue Rasterscheibe …“: Formular, danach geht der Assistent bei den Kontrollschüssen weiter; ✕ verwirft
  await page.click('#btnBalWizard');
  await page.click('#btnZwModeSwitch');
  await page.click('#btnZwNext');
  await page.click('#btnZwNext');
  await tapMm(page, '#zwTargetWrap', 0, y);
  await page.selectOption('#zwTarget', '__new');
  await visible(page, 'viewItem');
  await expect(page.locator('#targetFormGridFields')).toBeVisible(); // startet als Rasterscheibe
  await expect(page.locator('#targetFormDiamond')).toHaveValue('52');
  await page.goBack();
  await visible(page, 'viewBallistics');
  await page.click('#btnBalWizard');
  await expect(page.locator('#zwStepTitle')).toHaveText('Schritt 3 von 4 · Kontrolle auf 25 m');
  await expect(page.locator('#zwTargetWrap svg circle[fill="#38bdf8"]')).toHaveCount(1);
  await page.click('#btnZwClose');
  await page.click('#btnBalWizard');
  await expect(page.locator('#zwStepTitle')).toHaveText('Was hast du vor?');
  await page.click('#btnZwModeSwitch');
  await page.click('#btnZwBack');
  await expect(page.locator('#zwStepTitle')).toHaveText('Was hast du vor?');
});

test('Fleck-Assistent „Neu einschießen“: ohne Fleck gleich los, Serien auf die Mitte, Klicks, Fleck speichern, danach umstellen; GEE mit Hochschuss', async ({ page }) => {
  await seedDefaultMasterData(page);
  await enableBallistics(page);
  await createKkCombo(page, { zero: '' });
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');

  // Ohne Fleck: gleich „Neu einschießen“ (E1 A), Entfernung 25 m vorbelegt
  await page.click('#btnBalWizard');
  await visible(page, 'zeroWizardModal');
  await expect(page.locator('#zwStepTitle')).toHaveText('Neu einschießen · Schritt 1 von 3 · Entfernung');
  await expect(page.locator('#zwCombo')).toContainText('noch kein Fleck');
  await expect(page.locator('#zwAtDistance')).toHaveValue('25');
  await expect(page.locator('#zwPlanText')).toContainText('Halte auf die Mitte der Scheibe');
  await expect(page.locator('#btnZwBack')).toHaveText('Abbrechen');
  await page.click('#btnZwNext');

  // Serie 1: 1,9 cm tief, 0,9 cm links → ▲ 7 · R 4 (0,1 mrad auf 25 m = 2,5 mm)
  await expect(page.locator('#zwStepTitle')).toHaveText('Neu einschießen · Schritt 2 von 3 · Serie auf 25 m');
  await expect(page.locator('#zwTargetWrap svg')).toContainText('Soll (Fleck 25 m)');
  await expect(page.locator('#btnZwNext')).toBeDisabled();
  for (const [x, y] of [[-9, -18.6], [-7, -20.6], [-11, -16.6]]) await tapMm(page, '#zwTargetWrap', x, y, { add: true });
  await expect(page.locator('#zwWhere')).toHaveText('Gruppe 1,9 cm unter, 0,9 cm links vom Soll.');
  await expect(page.locator('#zwFix')).toHaveText('Drehen: ▲ 7 Klicks · R 4 Klicks.');
  await expect(page.locator('#btnZwAgain')).toHaveText('Gedreht – neue Serie');
  await page.click('#btnZwAgain');
  await expect(page.locator('#toast')).toContainText('Gedreht: ▲ 7 Klicks · R 4 Klicks.');
  await expect(page.locator('#zwTargetWrap svg circle[fill="#94a3b8"]')).toHaveCount(3);
  // Serie 2 sitzt (E2 A)
  for (const [x, y] of [[1, 1], [-1, 0], [0, -1]]) await tapMm(page, '#zwTargetWrap', x, y, { add: true });
  await expect(page.locator('#zwWhere')).toContainText('Sitzt');
  await expect(page.locator('#btnZwNext')).toHaveText('Sitzt ›');
  await page.click('#btnZwNext');

  // Schritt 3: Summe, erst nach dem Häkchen speichern; nur der Fleck wird gespeichert (E6 A)
  await expect(page.locator('#zwStepTitle')).toHaveText('Neu einschießen · Schritt 3 von 3 · Fleck speichern');
  await expect(page.locator('#zwNewTotal')).toHaveText('▲ 7 Klicks · R 4 Klicks');
  await expect(page.locator('#zwNewDetail')).toHaveText('2 Serien geschossen');
  await expect(page.locator('#zwNewOpen')).toBeHidden();
  await expect(page.locator('#btnZwNext')).toHaveText('Fleck 25 m speichern');
  await expect(page.locator('#btnZwNext')).toBeDisabled();
  await page.check('#zwNewZeroReset');
  await page.click('#btnZwNext');
  await expect(page.locator('#toast')).toContainText('Fleck 25 m gespeichert.');
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0].zeroDistanceM).toBe(25);
  expect((await readMeta(page, 'customCombos'))[0].dope || []).toHaveLength(0);
  await expect(page.locator('#zwNewDoneText')).toHaveText('Eingeschossen: Fleck 25 m.');
  await expect(page.locator('#btnZwNext')).toHaveText('Fertig');
  // gleich weiter: auf 100 m umstellen
  await expect(page.locator('#btnZwThenSwitch')).toHaveText('Weiter: auf 100 m umstellen ›');
  await page.click('#btnZwThenSwitch');
  await expect(page.locator('#zwStepTitle')).toHaveText('Schritt 1 von 4 · Höhe');
  await expect(page.locator('#zwDistance')).toHaveValue('100');
  await page.click('#btnZwClose');

  // Mit Fleck: Wahl, „Neu einschießen“ startet auf dem Fleck; Zurück führt zur Wahl
  await page.click('#btnBalWizard');
  await expect(page.locator('#zwStepTitle')).toHaveText('Was hast du vor?');
  await page.click('#btnZwModeNew');
  await expect(page.locator('#zwAtDistance')).toHaveValue('25');
  await page.click('#btnZwBack');
  await expect(page.locator('#zwStepTitle')).toHaveText('Was hast du vor?');
  await page.click('#btnZwClose');

  // Auf GEE eingeschossen: nur „Neu einschießen“, Sollpunkt um den Hochschuss höher (E3 A), die GEE steht schon
  await goHome(page);
  await openMasterPage(page, 'combos');
  await page.locator('#comboList > button').first().click();
  await page.click('#btnItemEdit');
  await page.check('#comboFormGee');
  await expect(page.locator('#comboFormZero')).toHaveValue('69');
  await page.click('#btnComboFormSave');
  await backToList(page);
  await goHome(page);
  await page.click('#homeTileBallistics');
  await page.click('#btnBalWizard');
  await expect(page.locator('#zwStepTitle')).toHaveText('Neu einschießen · Schritt 1 von 3 · Entfernung');
  await expect(page.locator('#zwAtDistance')).toHaveValue('50');
  await expect(page.locator('#zwPlanText')).toContainText('Auf GEE eingeschossen: GEE 69 m. Halte auf die Mitte, auf 50 m sollen die Treffer 3,6 cm hoch sitzen.');
  await page.click('#btnZwNext');
  await expect(page.locator('#zwTargetWrap svg')).toContainText('Soll (GEE 69 m)');
  for (const [x, y] of [[1, 36], [-1, 37], [0, 35]]) await tapMm(page, '#zwTargetWrap', x, y, { add: true });
  await expect(page.locator('#zwWhere')).toContainText('Sitzt');
  await page.click('#btnZwNext');
  await expect(page.locator('#zwStepTitle')).toHaveText('Neu einschießen · Schritt 3 von 3 · GEE speichern');
  await expect(page.locator('#zwNewSaveText')).toContainText('GEE 69 m steht schon an der Kombination.');
  await expect(page.locator('#btnZwNext')).toHaveText('Abschließen');
  await page.check('#zwNewZeroReset');
  await page.click('#btnZwNext');
  await expect(page.locator('#zwNewDoneText')).toHaveText('Eingeschossen auf GEE 69 m.');
  await expect(page.locator('#btnZwThenSwitch')).toBeHidden();
  await page.click('#btnZwNext');
  await expect(page.locator('#zeroWizardModal')).toBeHidden();
  await expect.poll(async () => (await readMeta(page, 'customCombos'))[0]).toMatchObject({ zeroDistanceM: 69, zeroGee: true });
});

test('Fleck-Assistent „Link einfügen“: KI-Antwort einfügen setzt die Serie auf die Rasterscheibe, in beiden Wegen; angetippter Raster-Link öffnet das Trefferbild im Tagebuch', async ({ page }) => {
  await seedDefaultMasterData(page);
  await enableBallistics(page);
  await createKkCombo(page, { zero: '25' });
  await openMasterPage(page, 'targets');
  await newItem(page, 'targets');
  await page.selectOption('#targetFormTemplate', 'tg_mrad_grid');
  await page.click('#btnTargetFormSave');
  await goHome(page);
  await page.click('#homeTileBallistics');
  await visible(page, 'viewBallistics');
  const answer = (t) => `1: -9 / -18,6 mm, Raster\nScheibe: mradraster.\n\n[Im Schießtagebuch übernehmen](https://example.org/Schiesstagebuch.html#treffer?v=1&scheibe=mradraster&kal=5.6&serie=1&t=${t})`;

  // Neu einschießen: ganze KI-Antwort einfügen, Treffer ersetzen die Serie (E4 A)
  await page.click('#btnBalWizard');
  await page.click('#btnZwModeNew');
  await page.click('#btnZwNext');
  await tapMm(page, '#zwTargetWrap', 30, 30, { add: true });
  await page.click('#btnZwLink');
  await expect(page.locator('#zwLinkBox')).toBeVisible();
  await expect(page.locator('#zwLinkInfo')).toContainText('Die ganze KI-Antwort einfügen genügt');
  await page.fill('#zwLinkInput', 'nur Text ohne Link');
  await expect(page.locator('#zwLinkInfo')).toContainText('Kein Treffer-Link gefunden');
  await expect(page.locator('#btnZwLinkApply')).toBeDisabled();
  await page.fill('#zwLinkInput', answer('-9,-18.6;-7,-20.6;-11,-16.6;-8,-18.6;-10,-18.6'));
  await expect(page.locator('#zwLinkInfo')).toHaveText('Serie 1: 5 Treffer erkannt.');
  await page.click('#btnZwLinkApply');
  await expect(page.locator('#zwLinkBox')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Übernommen: Serie 1: 5 Treffer erkannt.');
  await expect(page.locator('#zwTargetWrap svg circle[fill="#38bdf8"]')).toHaveCount(5);
  await expect(page.locator('#zwTarget option:checked')).toHaveText('MRAD-Raster 26 × 26 cm');
  await expect(page.locator('#zwFix')).toHaveText('Drehen: ▲ 7 Klicks · R 4 Klicks.');
  await page.click('#btnZwClose');

  // Umstellen: auch bei den Kontrollschüssen
  await page.click('#btnBalWizard');
  await page.click('#btnZwModeSwitch');
  await page.click('#btnZwNext');
  await page.click('#btnZwNext');
  await page.click('#btnZwLink');
  await page.fill('#zwLinkInput', answer('0,50;2,52;-2,51'));
  await page.click('#btnZwLinkApply');
  await expect(page.locator('#zwTargetWrap svg circle[fill="#38bdf8"]')).toHaveCount(3);
  await expect(page.locator('#zwWhere')).toContainText('Soll');
  await page.click('#btnZwClose');

  // Angetippter Link mit Rasterscheibe: Trefferbild im Tagebuch, Wertung „Streuung“ (Rasterscheibe im Tagebuch, E6 A)
  await page.evaluate(() => { location.hash = '#treffer?v=1&scheibe=mradraster&t=1,2;3,4;5,6'; });
  await expect(page.locator('#shotPlotModal')).toBeVisible();
  await expect(page.locator('#shotPlotModal')).toContainText('Streukreis 6 mm');
  await page.click('#btnPlotApply');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
  await expect(page.locator('#viewEditor')).toBeVisible();
  await expect(page.locator('#uiRoundRow_0')).toContainText('6 mm');
});

// Stelle auf der Scheibe (mm ab Mitte, y nach oben) in Bildschirm-Koordinaten
async function mmToScreen(page, wrap, x, y) {
  return page.locator(`${wrap} svg`).evaluate((svg, [mx, my]) => {
    const vb = svg.viewBox.baseVal;
    const r = svg.getBoundingClientRect();
    return { x: r.left + ((mx - vb.x) / vb.width) * r.width, y: r.top + ((-my - vb.y) / vb.height) * r.height };
  }, [x, y]);
}

// add: vorher „+ Neuer Treffer“ (Tipp nahe an einem Treffer setzt sonst keinen neuen, sondern wählt ihn)
async function tapMm(page, wrap, x, y, { add = false } = {}) {
  if (add) await page.click('#btnZwAdd');
  const p = await mmToScreen(page, wrap, x, y);
  await page.mouse.click(p.x, p.y);
}

async function dragMm(page, wrap, [x1, y1], [x2, y2]) {
  const a = await mmToScreen(page, wrap, x1, y1);
  const b = await mmToScreen(page, wrap, x2, y2);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
}

test('Messpunkt aus dem Trefferbild: ohne Funktion „Ballistik“ kein Block, ohne Distanz ein Hinweis', async ({ page }) => {
  await seedDefaultMasterData(page);
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.evaluate(() => { location.hash = '#treffer?v=1&scheibe=praezision&kal=5.6&t=0,-15;5,-25;-5,-20'; });
  await visible(page, 'shotPlotModal');
  await page.click('#btnPlotApply');
  await saveSession(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'entryPlot');
  await expect(page.locator('#entryDope')).toBeHidden();

  await enableBallistics(page);
  await createKkCombo(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'entryDope');
  await expect(page.locator('#entryDopeMissing')).toHaveText('Trage für einen Messpunkt die Distanz des Trainings ein (z. B. „100 m“).');
  await expect(page.locator('#entryDopeForm')).toBeHidden();
});

test('Für Uhr kopieren: Einstellungen › Funktionen › Garmin › Ballistik kopiert alle vollständigen Kombinationen und nennt die übrigen', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const openWatch = () => openSettingsPage(page, 'features');
  await openWatch();
  await expect(featureRow(page, 'garminIpsc')).toBeVisible();
  await expect(featureRow(page, 'garminBallistics')).toBeHidden();
  await goHome(page);
  await enableBallistics(page);
  await openWatch();
  await openFeature(page, 'garminBallistics');
  await expect(page.locator('#btnBalWatchCopy')).toBeDisabled();
  await expect(page.locator('#btnBalWatchCopy')).toHaveText('Noch keine Kombination');
  await goHome(page);
  await createKkCombo(page);
  // zweite Kombination ohne Visierhöhe: wird nicht kopiert
  await newItem(page, 'combos');
  await page.fill('#comboFormName', 'Ohne Visierhöhe');
  await page.fill('#comboFormZero', '50');
  await page.click('#btnComboFormSave');
  await backToList(page);
  await goHome(page);
  await openWatch();
  await openFeature(page, 'garminBallistics');
  await page.click('#btnBalWatchCopy');
  await expect(page.locator('#balWatchTitle')).toHaveText(/^Kopiert: 1 Kombination · 0,\d KB$/);
  await expect(page.locator('#balWatchNames')).toHaveText('Testbüchse KK');
  await expect(page.locator('#balWatchSkipped')).toHaveText('Nicht dabei: Ohne Visierhöhe: Visierhöhe fehlt');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^STB1;\d{4}-\d{2}-\d{2};1\|Testbüchse KK;Vector Optics Paragon 3-15x50;kk;0\.12;327;/);
  // Funktion aus: Zeile verschwindet
  await openFeature(page, 'featureBallistics');
  await page.locator('#toggleBallistics').uncheck({ force: true });
  await page.click('#btnSettingsBack');
  await visible(page, 'backupFeatures');
  await expect(featureRow(page, 'garminBallistics')).toBeHidden();
});
