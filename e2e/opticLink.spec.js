import { expect, expectButtonRule, featureRow, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

// KI-Optikdaten (Nutzer 2026-12-31): Optik-Link (#optik?…) öffnet das Formular vorausgefüllt, gespeichert wird erst mit
// „Speichern“; gleiche Optik → „Vorhandene ergänzen“ / „Als neue Optik anlegen“; nur mit der Funktion Ballistik.

const NAME = 'Testoptik 4-16x44';
const LINK = 'v=1&name=Testoptik%204-16x44&ebene=sfp&kalib=10&vmin=4&vmax=16&einheit=mrad&klick=0.1&hoehe=26&seite=20&kappen=ja&zerostop=nein&absehen=TX-1&quelle=example.com';
const openLink = (page, params) => page.evaluate((p) => { location.hash = `optik?${p}`; }, params);
const opticCount = (page) => page.evaluate(() => new Promise((resolve) => {
  indexedDB.open('SchiessTagebuchDB').onsuccess = (e) => {
    const req = e.target.result.transaction('meta').objectStore('meta').get('customOptics');
    req.onsuccess = () => resolve((req.result && req.result.value || []).length);
  };
}));

async function enableBallistics(page) {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureBallistics');
  await page.locator('#toggleBallistics').check({ force: true });
  await goHome(page);
}

test('Ballistik ausgeschaltet: erst fragen; danach ausgefülltes Formular, gespeichert erst mit „Speichern“', async ({ page }) => {
  await openLink(page, LINK);
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmTitle')).toHaveText('Ballistik einschalten?');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#opticForm')).toBeHidden();
  await expect(page.locator('#toggleBallistics')).not.toBeChecked();

  await openLink(page, LINK);
  await page.click('#btnConfirmOk');
  await visible(page, 'opticForm');
  expect(await page.evaluate(() => location.hash)).toBe('');
  await expect(page.locator('#itemTitle')).toHaveText('Neue Optik');
  await expect(page.locator('#opticFormKiNote')).toHaveText('Von der KI vorgeschlagen (Quelle: example.com). Bitte prüfe die markierten Werte und speichere.');
  for (const [id, value] of Object.entries({ Catalog: '', Name: NAME, Plane: 'sfp', CalMag: '10', MagMin: '4', MagMax: '16', Unit: 'mrad', Click: '0,1', TravelElev: '26',
    TravelWind: '20', Reticle: '', ReticleName: 'TX-1', Remark: 'Daten: example.com (KI)' })) await expect(page.locator(`#opticForm${id}`), id).toHaveValue(value);
  await expect(page.locator('#opticFormCaps')).toBeChecked();
  await expect(page.locator('#opticFormZeroStop')).not.toBeChecked();

  // Markiert sind nur Werte der KI; die eigene Änderung nimmt die Markierung weg, auch beim Häkchen
  await expect(page.locator('#opticFormClick')).toHaveClass(/field-ki/);
  await expect(page.locator('#opticFormAboveZero')).not.toHaveClass(/field-ki/);
  await expect(page.locator('#opticFormReticle')).not.toHaveClass(/field-ki/);
  const caps = page.locator('#opticForm .check-tile', { has: page.locator('#opticFormCaps') });
  await expect(caps).toHaveClass(/field-ki/);
  await page.uncheck('#opticFormCaps');
  await expect(caps).not.toHaveClass(/field-ki/);
  await page.fill('#opticFormTravelWind', '21');
  await expect(page.locator('#opticFormTravelWind')).not.toHaveClass(/field-ki/);
  expect(await opticCount(page)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);
  await expect(page.locator('#itemFacts')).toContainText('Daten: example.com (KI)');
  await expect(page.locator('#itemFacts')).toContainText('21 mrad');
  await expect.poll(() => opticCount(page)).toBe(1);
  // Neues Formular ohne Markierung und Hinweis; die Funktion ist eingeschaltet
  await goHome(page);
  await page.click('#homeTileMaster');
  await visible(page, 'masterOptics');
  await page.click('#btnNewOptic');
  await expect(page.locator('#opticFormKiNote')).toBeHidden();
  await expect(page.locator('#opticForm .field-ki')).toHaveCount(0);
  await expect(page.locator('#opticFormName')).toHaveValue('');
});

test('Fehlende Bildebene und ungültige Werte werden genannt; Verlassen fragt nach; Katalog hebt die Markierung auf', async ({ page }) => {
  await enableBallistics(page);
  await openLink(page, 'v=1&name=Testoptik&klick=0.1');
  await visible(page, 'opticForm');
  await expect(page.locator('#opticFormKiNote')).toContainText('Nicht übernommen, weil ungültig: Klickwert. Nicht angegeben, bitte selbst wählen: Bildebene, Einheit.');
  await expect(page.locator('#opticFormClick')).toHaveValue('');
  await page.click('#btnOpticFormCancel');
  await expect(page.locator('#confirmTitle')).toHaveText('Änderungen verwerfen?');
  await page.click('#btnConfirmCancel');
  await page.selectOption('#opticFormCatalog', 'vo-paragon-3-15x50');
  await expect(page.locator('#opticFormKiNote')).toBeHidden();
  await expect(page.locator('#opticForm .field-ki')).toHaveCount(0);
  await page.click('#btnOpticFormCancel');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#opticForm')).toBeHidden();
  expect(await opticCount(page)).toBe(0);
});

test('Bekanntes Absehen wird ausgewählt und gezeichnet', async ({ page }) => {
  await enableBallistics(page);
  await openLink(page, 'v=1&name=Vector%20Optics%20Paragon%203-15x50&ebene=sfp&kalib=10&vmin=3&vmax=15&einheit=mrad&klick=0.1&absehen=VPA-2');
  await visible(page, 'opticForm');
  await expect(page.locator('#opticFormReticle')).toHaveValue('vpa2');
  await expect(page.locator('#opticFormReticle')).toHaveClass(/field-ki/);
  await expect(page.locator('#opticFormReticlePreview svg[data-kind="vpa2"]')).toBeVisible();
});

test('Gleiche Optik: ergänzen, nichts Neues, als neue anlegen', async ({ page }) => {
  await enableBallistics(page);
  await openLink(page, 'v=1&name=Testoptik%204-16x44&ebene=sfp&einheit=mrad&klick=0.1');
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);

  await openLink(page, LINK.replace('16x44', '16x44%20SFP')); // ähnlicher Name genügt
  await expect(page.locator('#confirmTitle')).toHaveText('Optik bereits vorhanden');
  await expect(page.locator('#confirmMessage')).toHaveText(`„${NAME}“ ist bereits angelegt. Die KI liefert neue oder abweichende Werte für: Kalibriert bei, Vergrößerung, Verstellweg Höhe, Verstellweg Seite, Schutzkappen, Bemerkung, Absehen.`);
  await page.click('#btnConfirmOk');
  await expect(page.locator('#itemKind')).toHaveText('Optik bearbeiten');
  await expect(page.locator('#opticFormName')).toHaveValue(NAME);
  await expect(page.locator('#opticFormCalMag')).toHaveClass(/field-ki/);
  await expect(page.locator('#opticFormClick')).not.toHaveClass(/field-ki/); // unverändert
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemFacts')).toContainText('4–16×');
  await expect.poll(() => opticCount(page)).toBe(1);

  await openLink(page, LINK);
  await expect(page.locator('#toast')).toContainText('bereits mit diesen Werten vorhanden');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);

  await openLink(page, LINK.replace('klick=0.1', 'klick=0.05'));
  await page.click('#btnConfirmAlt');
  await expect(page.locator('#itemTitle')).toHaveText('Neue Optik');
  await expect(page.locator('#opticFormName')).toHaveValue(`${NAME} (2)`);
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(`${NAME} (2)`);
  await expect.poll(() => opticCount(page)).toBe(2);
});

test('Funktionsseite: nur mit Ballistik, KI-Auftrag, Antwort einfügen; Einstieg aus Stammdaten → Optiken', async ({ page }) => {
  await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
  await openSettingsPage(page, 'features');
  await expect(featureRow(page, 'featureOpticKi')).toBeHidden();
  await enableBallistics(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureOpticKi');
  await expect(page.locator('#settingsPageTitle')).toHaveText('KI-Optikdaten');
  await expectButtonRule(page, 'featureOpticKi');
  await page.click('#btnCopyOpticInstructions');
  await expect(page.locator('#toast')).toContainText('Auftrag kopiert');
  expect(await page.evaluate(() => window.copied)).toMatch(/Schiesstagebuch\.html#optik\?v=1&name=NAME/);
  await page.click('#btnShowOpticInstructions');
  await expect(page.locator('#opticInstructionsText')).toBeVisible();

  await page.fill('#inputOpticLink', 'ohne Link');
  await page.click('#btnOpenOpticLink');
  await expect(page.locator('#toast')).toContainText('Kein Optik- oder Absehen-Link gefunden');
  await page.fill('#inputOpticLink', `**${NAME}**\n[Im Schießtagebuch anlegen](https://example.org/Schiesstagebuch.html#optik?${LINK.replace(/&/g, '&amp;')})`);
  await page.press('#inputOpticLink', 'Enter');
  await visible(page, 'opticForm');
  await page.click('#btnOpticFormSave');
  await expect(page.locator('#itemTitle')).toHaveText(NAME);

  await goHome(page);
  await page.click('#homeTileMaster');
  if (await page.locator('#masterOpticsBody').isHidden()) await page.click('#masterOptics .collapse-toggle');
  await page.click('#btnOpticKi');
  await visible(page, 'featureOpticKi');
  await page.click('#btnSettingsBack');
  await visible(page, 'viewMaster');
});
