import { backToList, expect, expectPngDownload, goHome, openFeature, openSettingsPage, saveSession, test, visible } from './helpers.js';

// Scheibenkarten: anlegen, Treffer-Link mit Karte, QR-Code. Baut auf den eingebauten Scheiben auf.
test.use({ masterData: 'defaults' });

const go = (page, hash) => page.evaluate((h) => { location.hash = h; }, hash);
const shots = (card, extra = '') => `#treffer?v=1&scheibe=praezision&kal=9${extra}&karte=${card}&t=0,0;0,-40;60,0;10,10;-5,20`;

async function addWeapon(page, name, calibers) {
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', name);
  for (const c of calibers) {
    await page.fill('#weaponFormCaliber', c);
    await page.press('#weaponFormCaliber', 'Enter');
  }
  await page.click('#btnWeaponFormSave');
  await backToList(page);
}

async function addCard(page, { caliber, code = null }) {
  await page.click('#btnNewCard');
  await page.selectOption('#cardFormCaliber', caliber);
  await page.selectOption('#cardFormTarget', { label: 'Präzision 1–10 + X' });
  if (!(await page.inputValue('#cardFormDistance'))) await page.fill('#cardFormDistance', '25');
  if (code) await page.fill('#cardFormName', code);
  await page.click('#btnCardFormSave');
  await expect(page.locator('#itemExtra canvas')).toBeVisible();
  await backToList(page);
}

// Stand, Waffe mit zwei Kalibern, Karten G17-25 (9 mm) und K22 (.22 lr)
async function setup(page) {
  await page.click('#homeTileMaster');
  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Teststand Nord');
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await addWeapon(page, 'Glock 17', ['9 mm', '.22 lr']);
  await addCard(page, { caliber: '9 mm' });
  await addCard(page, { caliber: '.22 lr', code: 'k22' });
}

const apply = async (page) => {
  await page.click('#btnPlotApply');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
};
const rows = (page) => page.locator('[id^="uiRoundRow_"]');
const filled = async (page) => (await page.locator('[id^="uiRoundRow_"] .grid > button').allInnerTexts()).filter(t => t.trim() !== '–').length;

test('Karte anlegen: Vorschlag fürs Kürzel, ähnliche gesperrt, Druckbogen, Auftrag nennt die Karten', async ({ page }) => {
  await setup(page);
  await expect(page.locator('#cardList')).toContainText('G17-25');
  await expect(page.locator('#cardList')).toContainText('Glock 17 · .22 lr · 25m');
  await expectPngDownload(page, () => page.click('#btnCardSheet'), /^Scheibenkarten_.*\.png$/);

  await page.click('#btnNewCard');
  await expect(page.locator('#cardFormName')).toHaveValue(/^G17/);
  await page.fill('#cardFormDistance', '25');
  await page.fill('#cardFormName', 'K-22');
  await page.click('#btnCardFormSave');
  await expect(page.locator('#cardFormError')).toContainText('zu ähnlich');

  // Waffe wird von den Karten gebraucht: Löschen gesperrt
  await page.click('#btnCardFormCancel');
  await page.click('#btnConfirmOk');
  await page.click('#weaponList button[aria-label="Glock 17 öffnen"]');
  await page.click('#btnItemDelete');
  await expect(page.locator('#toast')).toContainText('Scheibenkarten');

  await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureKi');
  await page.click('#btnShowPhotoInstructions');
  await expect(page.locator('#photoInstructionsText')).toHaveValue(/Meine Karten: G17-25 \(scheibe=praezision\), K22/);
});

test('Treffer-Link mit Karte: neuer Eintrag, fortsetzen, anderes Kaliber eigener Eintrag, zurück zum ersten', async ({ page }) => {
  await setup(page);

  // Neu aus der Karte
  await go(page, shots('G17-25'));
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotNote')).toContainText('Karte G17-25: neuer Eintrag angelegt');
  await expect(page.locator('#btnPlotNewEntry')).toBeHidden();
  await apply(page);
  expect(await filled(page)).toBe(5);

  // Gleiche Karte (am Foto als „G17 25“ gelesen): derselbe Eintrag, nächste Runde
  await go(page, shots('g1725'));
  await expect(page.locator('#plotNote')).toContainText('passender Eintrag gefunden');
  await expect(page.locator('#btnPlotNewEntry')).toBeVisible();
  await apply(page);
  expect(await filled(page)).toBe(10);

  // Anderes Kaliber derselben Waffe: eigener Eintrag, der offene wird vorher gespeichert
  await go(page, shots('K22'));
  await expect(page.locator('#plotNote')).toContainText('Karte K22: neuer Eintrag angelegt');
  await expect(page.locator('#plotNote')).toContainText('Der vorher offene Eintrag ist gespeichert');
  await apply(page);
  expect(await filled(page)).toBe(5);

  // Zurück zur ersten Karte: der gespeicherte Eintrag geht weiter
  await go(page, shots('G17-25'));
  await expect(page.locator('#plotNote')).toContainText('passender Eintrag gefunden');
  await apply(page);
  expect(await filled(page)).toBe(15);
  await saveSession(page);
  await goHome(page);
  await page.click('#homeTileLogbook');
  await expect(page.locator('#logbookList > *')).toHaveCount(2);
});

test('Alle Runden voll: neue Runde erst mit „Übernehmen“; „Stattdessen neuer Eintrag“', async ({ page }) => {
  await setup(page);
  await go(page, shots('G17-25'));
  await apply(page);
  const planned = await rows(page).count();
  for (let i = 1; i < planned; i++) {
    await go(page, shots('G17-25'));
    await visible(page, 'shotPlotModal');
    await apply(page);
  }
  expect(await filled(page)).toBe(planned * 5);

  await go(page, shots('G17-25'));
  await visible(page, 'shotPlotModal');
  await page.click('#btnPlotCancel');
  await expect(rows(page)).toHaveCount(planned);
  await go(page, shots('G17-25'));
  await visible(page, 'shotPlotModal');
  await apply(page);
  await expect(rows(page)).toHaveCount(planned + 1);

  await go(page, shots('G17-25'));
  await page.click('#btnPlotNewEntry');
  await expect(page.locator('#plotNote')).toContainText('neuer Eintrag angelegt');
  await apply(page);
  expect(await filled(page)).toBe(5);
});

test('Kürzel unbekannt: Karte wählen; Foto von einem früheren Tag', async ({ page }) => {
  await setup(page);
  await go(page, shots('X9', '&datum=2026-01-05'));
  await visible(page, 'cardPickModal');
  await expect(page.locator('#cardPickText')).toContainText('X9');
  await page.click('#cardPickList button[aria-label="Karte K22 öffnen"]');
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotNote')).toContainText('Karte K22');
  await expect(page.locator('#plotNote')).toContainText('Eintrag vom');
  await apply(page);
  await page.click('#tabBtnSetup');
  await expect(page.locator('#inputDate')).toHaveValue('2026-01-05');

  await go(page, shots('X9'));
  await visible(page, 'cardPickModal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#cardPickModal')).toBeHidden();
});

test('QR-Code der Karte: neuer Eintrag vorbereitet, beim zweiten Mal der passende; auch beim Start der App', async ({ page }) => {
  await setup(page);
  await go(page, '#start?karte=G17-25');
  await visible(page, 'viewEditor');
  await expect(page.locator('#toast')).toContainText('neuer Eintrag vorbereitet');
  await expect(page).not.toHaveURL(/#start/);
  await page.click('#tabBtnSetup');
  await expect(page.locator('#selectWeapon option:checked')).toHaveText(/^Glock 17/);
  await expect(page.locator('#inputDistance')).toHaveValue('25m');
  await go(page, '#start?karte=G17-25');
  await expect(page.locator('#toast')).toContainText('passender Eintrag von heute geöffnet');

  // App kalt über den QR-Code gestartet
  const url = page.url().split('#')[0];
  await page.goto('about:blank');
  await page.goto(`${url}#start?karte=K22`);
  await visible(page, 'viewEditor');
  await expect(page.locator('#toast')).toContainText('Karte K22');
});
