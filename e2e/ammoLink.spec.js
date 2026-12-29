import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

// KI-Munitionsdaten (Nutzer 2026-12-29, E1–E7 A): Munitions-Link (#munition?…) öffnet das Formular vorausgefüllt,
// gespeichert wird erst mit „Speichern“; gleiche Bezeichnung → „Vorhandene ergänzen“ / „Als neue anlegen“.

const LINK = 'v=1&hersteller=Sellier%20%26%20Bellot&kaliber=9%C3%9719&typ=FMJ&gr=124&v0=360&einheit=ms&testlauf=150&modell=g1&bc=0.145&stk=50&artnr=V311702&quelle=example.com';
const NAME = 'Sellier & Bellot 9×19 124gr FMJ';
const openLink = (page, params) => page.evaluate((p) => { location.hash = `munition?${p}`; }, params);
const kiFields = (page) => page.locator('#ammoForm .field-ki');
const ammoCount = (page) => page.evaluate(() => new Promise((resolve) => {
  indexedDB.open('SchiessTagebuchDB').onsuccess = (e) => {
    const req = e.target.result.transaction('meta').objectStore('meta').get('customAmmo');
    req.onsuccess = () => resolve((req.result && req.result.value || []).length);
  };
}));

// Stammdaten → Munition (aufgeklappt)
async function openAmmoList(page) {
  await goHome(page);
  await page.click('#homeTileMaster');
  if (await page.locator('#masterAmmoBody').isHidden()) await page.click('#masterAmmo .collapse-toggle');
  await visible(page, 'masterAmmoBody');
}

async function saveFromLink(page, params = LINK) {
  await openLink(page, params);
  await visible(page, 'ammoForm');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoForm')).toBeHidden();
}

test('Link füllt das Formular, Werte der KI sind markiert, gespeichert wird erst mit „Speichern“', async ({ page }) => {
  await openLink(page, LINK);
  await visible(page, 'ammoForm');
  expect(await page.evaluate(() => location.hash)).toBe('');
  await expect(page.locator('#itemTitle')).toHaveText('Neue Munition');
  await expect(page.locator('#ammoFormKiNote')).toContainText('Von der KI vorgeschlagen (Quelle: example.com)');
  await expect(page.locator('#ammoFormManufacturer')).toHaveValue('Sellier & Bellot');
  await expect(page.locator('#ammoFormVelocity')).toHaveValue('360');
  await expect(page.locator('#ammoFormVelocityUnit')).toHaveValue('m/s');
  await expect(page.locator('#ammoFormRemark')).toHaveValue('Daten: example.com (KI)');
  await expect(page.locator('#ammoFormBc')).toHaveValue('0,145'); // Ballistik ausgeschaltet: Felder versteckt, Werte bleiben
  await expect(page.locator('#ammoFormBallistics')).toBeHidden();
  await expect(page.locator('#ammoFormPreview')).toHaveText(NAME);
  await expect(page.locator('#ammoFormManufacturer')).toHaveClass(/field-ki/);
  await expect(page.locator('#ammoFormProduct')).not.toHaveClass(/field-ki/);
  await page.fill('#ammoFormLotNo', '4711'); // eigene Ergänzung, Markierung der anderen bleibt
  await page.fill('#ammoFormPackSize', '50');
  await expect(page.locator('#ammoFormPackSize')).not.toHaveClass(/field-ki/);
  expect(await ammoCount(page)).toBe(0);

  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(`${NAME} (Los 4711)`);
  await expect(page.locator('#itemFacts')).toContainText('Daten: example.com (KI)');
  await expect.poll(() => ammoCount(page)).toBe(1);
  await openAmmoList(page);
  await expect(page.locator('#ammoList')).toContainText(`${NAME} (Los 4711)`);
  // Formular danach wieder ohne Markierung und Hinweis
  await page.click('#btnNewAmmo');
  await expect(page.locator('#ammoFormKiNote')).toBeHidden();
  await expect(kiFields(page)).toHaveCount(0);
});

test('Verlassen ohne Speichern fragt nach; ungültige Werte werden genannt', async ({ page }) => {
  await openLink(page, 'v=1&hersteller=SK&kaliber=.22%20lr&gr=abc&v0=1073&klasse=SV');
  await visible(page, 'ammoForm');
  await expect(page.locator('#ammoFormKiNote')).toContainText('Nicht übernommen, weil ungültig: Gewicht.');
  await expect(page.locator('#ammoFormVelocityClass')).toHaveValue('standard');
  await page.click('#btnAmmoFormCancel');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmTitle')).toHaveText('Änderungen verwerfen?');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#ammoForm')).toBeHidden();
  expect(await ammoCount(page)).toBe(0);
});

test('Gleiche Bezeichnung: vorhandene ergänzen, neue anlegen, nichts Neues', async ({ page }) => {
  await saveFromLink(page, 'v=1&hersteller=Sellier%20%26%20Bellot&kaliber=9%C3%9719&typ=FMJ&gr=124&v0=1180');

  // Andere Schreibweise des Kalibers, neue Werte → Rückfrage
  await openLink(page, LINK.replace('9%C3%9719', '9mm%20Luger'));
  await visible(page, 'ammoMatchModal');
  await expect(page.locator('#ammoMatchMessage')).toContainText(`„${NAME}“ ist bereits angelegt`);
  await expect(page.locator('#ammoMatchMessage')).toContainText('V0, Stück / Packung, Artikel-Nr., Bemerkung');
  await page.click('#btnAmmoMatchCancel');
  await expect(page.locator('#ammoMatchModal')).toBeHidden();

  await openLink(page, LINK);
  await page.click('#btnAmmoMatchUpdate');
  await visible(page, 'ammoForm');
  await expect(page.locator('#itemKind')).toHaveText('Munition bearbeiten');
  await expect(page.locator('#ammoFormVelocity')).toHaveValue('360');
  await expect(page.locator('#ammoFormVelocity')).toHaveClass(/field-ki/);
  await expect(page.locator('#ammoFormManufacturer')).not.toHaveClass(/field-ki/); // unverändert
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoForm')).toBeHidden();
  await expect(page.locator('#itemFacts')).toContainText('360 m/s');
  await expect.poll(() => ammoCount(page)).toBe(1);

  // Gleiche Werte noch einmal: nur Hinweis und Detailseite
  await openLink(page, LINK);
  await expect(page.locator('#toast')).toContainText('bereits mit diesen Werten vorhanden');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);

  // Neues Los als eigene Munition
  await openLink(page, LINK.replace('v0=360', 'v0=370'));
  await page.click('#btnAmmoMatchNew');
  await expect(page.locator('#itemTitle')).toHaveText('Neue Munition');
  await page.fill('#ammoFormLotNo', 'B2');
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(`${NAME} (Los B2)`);
  await expect.poll(() => ammoCount(page)).toBe(2);
});

test('Funktionsseite: KI-Auftrag, Antwort einfügen; Einstieg aus Stammdaten → Munition', async ({ page }) => {
  await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAmmoKi');
  await expect(page.locator('#settingsPageTitle')).toHaveText('KI-Munitionsdaten');
  await page.click('#btnCopyAmmoInstructions');
  await expect(page.locator('#toast')).toContainText('Auftrag kopiert');
  expect(await page.evaluate(() => window.copied)).toMatch(/Schiesstagebuch\.html#munition\?v=1&hersteller=HERSTELLER/);
  await page.click('#btnShowAmmoInstructions');
  await expect(page.locator('#ammoInstructionsText')).toBeVisible();

  await page.fill('#inputAmmoLink', 'ohne Link');
  await page.click('#btnOpenAmmoLink');
  await expect(page.locator('#toast')).toContainText('Kein Munitions-Link gefunden');
  await page.fill('#inputAmmoLink', `**${NAME}**\n[Im Schießtagebuch anlegen](https://example.org/Schiesstagebuch.html#munition?${LINK.replace(/&/g, '&amp;')})`);
  await page.press('#inputAmmoLink', 'Enter');
  await visible(page, 'ammoForm');
  await expect(page.locator('#ammoFormPreview')).toHaveText(NAME);
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);

  // Stammdaten → Munition → „Mit KI anlegen“: Zurück führt wieder zu den Stammdaten
  await openAmmoList(page);
  await page.click('#btnAmmoKi');
  await visible(page, 'featureAmmoKi');
  await page.click('#btnSettingsBack');
  await visible(page, 'viewMaster');
});
