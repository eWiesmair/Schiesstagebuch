import { DB_NAME, STORE_META } from '../src/js/core/constants.js';
import { backToList, expect, expectPngDownload, goHome, openFeature, openItem, openSettingsPage, saveSession, test, visible, newItem, masterSummary, openMasterPage } from './helpers.js';

// Scheibenkarten: anlegen, Treffer-Link mit Karte, QR-Code. Baut auf den eingebauten Scheiben auf.
test.use({ masterData: 'defaults' });

const go = (page, hash) => page.evaluate((h) => { location.hash = h; }, hash);
const shots = (card, extra = '') => `#treffer?v=1&scheibe=praezision&kal=9${extra}&karte=${card}&t=0,0;0,-40;60,0;10,10;-5,20`;

async function addWeapon(page, name, calibers) {
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', name);
  for (const c of calibers) {
    await page.fill('#weaponFormCaliber', c);
    await page.press('#weaponFormCaliber', 'Enter');
  }
  await page.click('#btnWeaponFormSave');
  await backToList(page);
}

async function addCard(page, { caliber }) {
  await newItem(page, 'cards');
  await page.selectOption('#cardFormCaliber', caliber);
  await page.selectOption('#cardFormProfile', { label: 'Ringwertung' });
  if (!(await page.inputValue('#cardFormDistance'))) await page.fill('#cardFormDistance', '25');
  await page.click('#btnCardFormSave');
  await expect(page.locator('#itemExtra canvas')).toBeVisible();
  await backToList(page);
}

// Schlüssel der Karten: Waffe-Kaliber-Stand-Distanz-Wertungsmodus
const K9 = 'G17-9-TN-25-P10';
const K22 = 'G17-22-TN-25-P10';

// Stand, Waffe mit zwei Kalibern, Karten K9 (9 mm) und K22 (.22 lr)
async function setup(page) {
  await page.click('#homeTileMaster');
  await newItem(page, 'ranges');
  await page.fill('#rangeFormName', 'Teststand Nord');
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await addWeapon(page, 'Glock 17', ['9 mm', '.22 lr']);
  await addCard(page, { caliber: '9 mm' });
  await addCard(page, { caliber: '.22 lr' });
}

const apply = async (page) => {
  await page.click('#btnPlotApply');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
};
const rows = (page) => page.locator('[id^="uiRoundRow_"]');
const filled = async (page) => (await page.locator('[id^="uiRoundRow_"] .grid > button').allInnerTexts()).filter(t => t.trim() !== '–').length;

test('Schlüssel kopieren: neben der Karte in der Liste und auf ihrer Seite', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await setup(page);
  await page.click(`#cardList button[aria-label="Schlüssel ${K22} kopieren"]`);
  await expect(page.locator('#toast')).toContainText(`${K22} kopiert`);
  expect(await clipboard()).toBe(K22);
  await expect(page.locator('#viewItem')).toBeHidden(); // Kopieren öffnet die Karte nicht
  await page.click(`#cardList button[aria-label="Karte ${K9} öffnen"]`);
  await page.click('#itemExtra button');
  await expect(page.locator('#toast')).toContainText(`${K9} kopiert`);
  expect(await clipboard()).toBe(K9);
});

test('Karte anlegen: Kürzel setzt sich zusammen, gleiche Karte gesperrt, Auftrag nennt die Karten', async ({ page }) => {
  await setup(page);
  await newItem(page, 'profiles');
  await page.fill('#profileFormName', 'Duell');
  await page.selectOption('#profileFormTarget', { label: 'Schnellfeuer' });
  await page.click('#btnProfileFormSave');
  await backToList(page);
  await expect(page.locator('#cardList')).toContainText(K9);
  await expect(page.locator('#cardList')).toContainText('Glock 17 · .22 lr · 25m');

  await newItem(page, 'cards');
  await page.selectOption('#cardFormCaliber', '9 mm');
  await page.selectOption('#cardFormProfile', { label: 'Ringwertung' });
  await page.fill('#cardFormDistance', '25');
  await expect(page.locator('#cardFormKey')).toHaveText(K9);
  await page.click('#btnCardFormSave');
  await expect(page.locator('#cardFormError')).toContainText('ist bereits vorhanden');
  await page.fill('#cardFormDistance', '1000');
  await page.selectOption('#cardFormProfile', { label: 'Duell' });
  await expect(page.locator('#cardFormKey')).toHaveText('G17-9-TN-1000-S10');
  await expect(page.locator('#cardFormKeyHint')).toContainText('Neu vergeben: S10 (Wertungsmodus)');

  // Waffe wird von den Karten gebraucht: Löschen gesperrt
  await page.click('#btnCardFormCancel');
  await page.click('#btnConfirmOk');
  await openItem(page, 'weaponList', 'Glock 17');
  await expect(page.locator('#itemFacts')).toContainText('G17');
  await page.click('#btnItemDelete');
  await expect(page.locator('#toast')).toContainText('Scheibenkarten');

  await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureKi');
  await page.click('#btnShowPhotoInstructions');
  await expect(page.locator('#photoInstructionsText')).toHaveValue(new RegExp(`Meine Karten: ${K9} \\(scheibe=praezision\\), ${K22}`));
});

test('Kürzel: Vorschläge, Ändern benennt Karten um, Verwechselbares gesperrt, bleibt nach dem Neuladen', async ({ page }) => {
  await setup(page);
  await newItem(page, 'ranges');
  await page.fill('#rangeFormName', 'Vereinshaus Ost');
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await openMasterPage(page, 'codes');
  const code = (name) => page.getByRole('textbox', { name: `Kürzel ${name}`, exact: true });
  const group = (kind) => page.locator(`#codeGroup_${kind}`);
  const missing = page.locator('#codeMissingList');
  // Fehlende oben, offen; vergebene je Art in einer zugeklappten Gruppe
  await expect(missing).toContainText('Vereinshaus OstSchießstand');
  await expect(missing).toContainText('IPSC MinorWertungsmodus');
  await expect(code('Teststand Nord')).toBeHidden();
  await group('range').locator('summary').click();
  await expect(code('Teststand Nord')).toHaveValue('TN'); // mit der Karte vergeben
  await expect(code('Vereinshaus Ost')).toHaveValue('');
  await expect(code('Vereinshaus Ost')).toHaveAttribute('placeholder', 'VO');
  await expect(masterSummary(page, 'codes')).toContainText('fehlen');

  await code('Vereinshaus Ost').fill('tn');
  await code('Vereinshaus Ost').press('Tab');
  await expect(page.locator('#codeError')).toContainText('Teststand Nord');
  await expect(code('Vereinshaus Ost')).toHaveValue('');
  // ✓ übernimmt einen Vorschlag, eigenes Kürzel mit Tab weiter in die nächste Zeile, der Knopf alle übrigen
  await page.getByRole('button', { name: 'Vorschlag VO für Vereinshaus Ost übernehmen' }).click();
  await expect(group('range')).toContainText('Vereinshaus Ost');
  await expect(missing).not.toContainText('Vereinshaus Ost');
  await expect(code('Vereinshaus Ost')).toHaveValue('VO');
  await code('Fallscheiben').fill('fall');
  await code('Fallscheiben').press('Tab');
  await expect(missing).not.toContainText('Fallscheiben');
  await expect(page.getByRole('button', { name: 'Vorschlag IPMI für IPSC Minor übernehmen' })).toBeFocused();
  await page.click('#btnAdoptCodes');
  await expect(page.locator('#codeMissing')).toBeHidden();
  await group('profile').locator('summary').click();
  await expect(code('IPSC Minor')).toHaveValue('IPMI');
  await expect(code('Fallscheiben')).toHaveValue('FALL');
  // Kürzel entfernt: wieder oben
  await code('Fallscheiben').fill('');
  await code('Fallscheiben').press('Tab');
  await expect(missing).toContainText('Fallscheiben');

  // Kaliber gilt für alle Karten damit
  await group('caliber').locator('summary').click();
  await code('9 mm').fill('k');
  await code('9 mm').press('Tab');
  await expect(page.locator('#toast')).toContainText('1 Karte mit neuem Kürzel');
  await expect(page.locator('#cardList')).toContainText('G17-K-TN-25-P10');
  await expect(page.locator('#cardList')).toContainText(K22);
  await page.reload();
  await page.click('#homeTileMaster');
  await expect(page.locator('#cardList')).toContainText('G17-K-TN-25-P10');
  await openMasterPage(page, 'codes');
  await expect(code('9 mm')).toBeHidden(); // nach dem Öffnen der App wieder zugeklappt
  await group('caliber').locator('summary').click();
  await expect(code('9 mm')).toHaveValue('K');

  // Schlüssel ohne angelegte Karte: Eintrag aus den fünf Teilen
  await go(page, '#start?karte=G17-K-TN-1000-P10');
  await visible(page, 'viewEditor');
  await expect(page.locator('#toast')).toContainText('Karte G17-K-TN-1000-P10: neuer Eintrag vorbereitet');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#inputDistance')).toHaveValue('1000m');
});

test('Treffer-Link mit Karte: neuer Eintrag, fortsetzen, anderes Kaliber eigener Eintrag, zurück zum ersten', async ({ page }) => {
  await setup(page);

  // Neu aus der Karte
  await go(page, shots(K9));
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotNote')).toContainText(`Karte ${K9}: neuer Eintrag angelegt`);
  await expect(page.locator('#btnPlotNewEntry')).toBeHidden();
  await apply(page);
  expect(await filled(page)).toBe(5);

  // Gleiche Karte (am Foto als ohne Bindestriche gelesen): derselbe Eintrag, nächste Runde
  await go(page, shots('g179tn25p1o'));
  await expect(page.locator('#plotNote')).toContainText('passender Eintrag gefunden');
  await expect(page.locator('#btnPlotNewEntry')).toBeVisible();
  await apply(page);
  expect(await filled(page)).toBe(10);

  // Anderes Kaliber derselben Waffe: eigener Eintrag, der offene wird vorher gespeichert
  await go(page, shots(K22));
  await expect(page.locator('#plotNote')).toContainText(`Karte ${K22}: neuer Eintrag angelegt`);
  await expect(page.locator('#plotNote')).toContainText('Der vorher offene Eintrag ist gespeichert');
  await apply(page);
  expect(await filled(page)).toBe(5);

  // Zurück zur ersten Karte: der gespeicherte Eintrag geht weiter
  await go(page, shots(K9));
  await expect(page.locator('#plotNote')).toContainText('passender Eintrag gefunden');
  await apply(page);
  expect(await filled(page)).toBe(15);
  await saveSession(page);
  await goHome(page);
  await page.click('#homeRecentAll');
  await expect(page.locator('#logbookList > *')).toHaveCount(2);
});

test('Alle Runden voll: neue Runde erst mit „Übernehmen“; „Stattdessen neuer Eintrag“', async ({ page }) => {
  await setup(page);
  await go(page, shots(K9));
  await apply(page);
  const planned = await rows(page).count();
  for (let i = 1; i < planned; i++) {
    await go(page, shots(K9));
    await visible(page, 'shotPlotModal');
    await apply(page);
  }
  expect(await filled(page)).toBe(planned * 5);

  await go(page, shots(K9));
  await visible(page, 'shotPlotModal');
  await page.click('#btnPlotCancel');
  await expect(rows(page)).toHaveCount(planned);
  await go(page, shots(K9));
  await visible(page, 'shotPlotModal');
  await apply(page);
  await expect(rows(page)).toHaveCount(planned + 1);

  await go(page, shots(K9));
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
  await page.click(`#cardPickList button[aria-label="Karte ${K22} öffnen"]`);
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotNote')).toContainText(`Karte ${K22}`);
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
  await go(page, `#start?karte=${K9}`);
  await visible(page, 'viewEditor');
  await expect(page.locator('#toast')).toContainText('neuer Eintrag vorbereitet');
  await expect(page).not.toHaveURL(/#start/);
  await page.click('#tabBtnSetup');
  await expect(page.locator('#selectWeapon option:checked')).toHaveText(/^Glock 17/);
  await expect(page.locator('#inputDistance')).toHaveValue('25m');
  await go(page, `#start?karte=${K9}`);
  await expect(page.locator('#toast')).toContainText('passender Eintrag von heute geöffnet');

  // App kalt über den QR-Code gestartet
  const url = page.url().split('#')[0];
  await page.goto('about:blank');
  await page.goto(`${url}#start?karte=${K22}`);
  await visible(page, 'viewEditor');
  await expect(page.locator('#toast')).toContainText(`Karte ${K22}`);
});

test('Karten für IPSC (ohne Distanz) und Fallscheiben: anlegen, QR-Code, Treffer-Link nur mit Hinweis', async ({ page }) => {
  await setup(page);
  await newItem(page, 'cards');
  await page.selectOption('#cardFormCaliber', '9 mm');
  await page.selectOption('#cardFormProfile', { label: 'IPSC Minor' });
  await expect(page.locator('#cardFormDistance')).toBeHidden();
  await expect(page.locator('#cardFormKey')).toHaveText('G17-9-TN-IPMI');
  await page.selectOption('#cardFormProfile', { label: 'Fallscheiben' });
  await expect(page.locator('#cardFormDistance')).toBeVisible();
  await page.fill('#cardFormDistance', '');
  await page.click('#btnCardFormSave');
  await expect(page.locator('#cardFormError')).toContainText('Distanz');
  await page.fill('#cardFormDistance', '10');
  await expect(page.locator('#cardFormKey')).toHaveText('G17-9-TN-10-FS');
  await page.click('#btnCardFormSave');
  await expect(page.locator('#itemExtra canvas')).toBeVisible();
  await expect(page.locator('#itemFacts')).not.toContainText('fehlt');
  await backToList(page);
  await newItem(page, 'cards');
  await page.selectOption('#cardFormCaliber', '9 mm');
  await page.selectOption('#cardFormProfile', { label: 'IPSC Minor' });
  await page.click('#btnCardFormSave');
  await expect(page.locator('#itemExtra canvas')).toBeVisible();
  await expect(page.locator('#itemFacts')).not.toContainText('Distanz');
  await backToList(page);
  await expect(page.locator('#cardList')).toContainText('Glock 17 · 9 mm · IPSC Minor');

  await go(page, '#start?karte=G17-9-TN-IPMI');
  await visible(page, 'viewEditor');
  await expect(page.locator('#toast')).toContainText('Karte G17-9-TN-IPMI: neuer Eintrag vorbereitet');
  await expect(page.locator('#stageListPanel')).toBeVisible();
  await go(page, shots('G17-9-TN-IPMI'));
  await expect(page.locator('#toast')).toContainText('nur bei Ring- und Rasterscheiben möglich');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
  await go(page, '#start?karte=G17-9-TN-10-FS');
  await expect(page.locator('#toast')).toContainText('Karte G17-9-TN-10-FS: neuer Eintrag vorbereitet');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#inputDistance')).toHaveValue('10m');
  await go(page, '#start?karte=G17-9-TN-10-FS');
  await expect(page.locator('#toast')).toContainText('passender Eintrag von heute geöffnet');
});

test('Karte mit Streuung (Rasterscheibe): anlegen, QR-Code, Treffer-Link öffnet das Trefferbild, KI-Auftrag nennt sie', async ({ page }) => {
  await setup(page);
  await newItem(page, 'targets');
  await page.selectOption('#targetFormTemplate', 'tg_mrad_grid');
  await page.click('#btnTargetFormSave');
  await backToList(page);
  await newItem(page, 'profiles');
  await page.fill('#profileFormName', 'Raster');
  await page.click('[data-profile-mode="group"]');
  await page.click('#btnProfileFormSave');
  await backToList(page);
  await newItem(page, 'cards');
  await page.selectOption('#cardFormCaliber', '9 mm');
  await page.selectOption('#cardFormProfile', { label: 'Raster' });
  await page.fill('#cardFormDistance', '50');
  await expect(page.locator('#cardFormKey')).toHaveText('G17-9-TN-50-STR');
  await page.click('#btnCardFormSave');
  await expect(page.locator('#toast')).toContainText('Bitte kopiere den KI-Auftrag erneut');
  await expect(page.locator('#itemFacts')).toContainText('MRAD-Raster 26 × 26 cm');

  await go(page, '#start?karte=G17-9-TN-50-STR');
  await expect(page.locator('#toast')).toContainText('Karte G17-9-TN-50-STR: neuer Eintrag vorbereitet');
  await visible(page, 'btnSpreadPlot');
  await go(page, '#treffer?v=1&scheibe=mradraster&karte=G17-9-TN-50-STR&t=0,0;12,0;0,5');
  await expect(page.locator('#shotPlotModal')).toBeVisible();
  await expect(page.locator('#plotNote')).toContainText('passender Eintrag gefunden');
  await apply(page);
  await expect(page.locator('#uiRoundRow_0')).toContainText('13 mm');
  await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureKi');
  await page.click('#btnShowPhotoInstructions');
  await expect(page.locator('#photoInstructionsText')).toHaveValue(/G17-9-TN-50-STR \(scheibe=mradraster\)/);
});

/* ------------------------------ Karten drucken ------------------------------ */

// Neu laden und Stammdaten → Scheibenkarten aufklappen
async function openCards(page) {
  await page.reload();
  await page.click('#homeTileMaster');
  await openMasterPage(page, 'cards');
}

// Karten K9 und K22 auf zusammen `total` Karten ergänzen (andere Distanzen), direkt in der Datenbank
async function seedCards(page, total) {
  await page.evaluate(async ({ dbName, store, total }) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const meta = tx.objectStore(store);
      const get = meta.get('targetCards');
      get.onsuccess = () => {
        const cards = get.result.value;
        for (let d = 100; cards.length < total; d++) cards.push({ ...cards[0], id: `x${d}`, name: `G17-9-TN-${d}-P10`, distance: `${d}m` });
        meta.put({ key: 'targetCards', value: cards });
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, { dbName: DB_NAME, store: STORE_META, total });
  await openCards(page);
}

const checkedCards = (page) => page.locator('#cardPrintList input:checked');
const MM = 96 / 25.4;

test('Karten drucken: alle Bögen in einem Druck, Karte genau 85 × 55 mm, danach nur neue vorgewählt', async ({ page }) => {
  await setup(page);
  await seedCards(page, 12);
  await page.evaluate(() => { window.__prints = []; window.print = () => window.__prints.push([document.title, document.body.className]); });
  await page.click('#btnPrintCards');
  await expect(checkedCards(page)).toHaveCount(12);
  await expect(page.locator('#cardPrintCount')).toHaveText('12 Karten · 2 Bögen');
  await page.click('#btnCardPrintPreview');
  await expect(page.locator('.card-sheet')).toHaveCount(2);
  await page.click('#btnCardPrintStart');
  const [[title, bodyClass]] = await page.evaluate(() => window.__prints);
  expect(title).toMatch(/^Scheibenkarten_\d{4}-\d\d-\d\d$/);
  expect(bodyClass).toContain('print-cards');

  // So kommt es am Papier an: zwei A4-Seiten, jede Karte 85 × 55 mm, nichts breiter als die Seite
  await page.emulateMedia({ media: 'print' });
  const print = await page.evaluate(() => ({
    sizes: [...document.querySelectorAll('.card-sheet-row img')].map(i => { const r = i.getBoundingClientRect(); return [r.width, r.height]; }),
    toolbar: getComputedStyle(document.querySelector('#cardPrintPreview .record-toolbar')).display
  }));
  expect(print.sizes).toHaveLength(12);
  print.sizes.forEach(([w, h]) => {
    expect(w / MM).toBeCloseTo(85, 1);
    expect(h / MM).toBeCloseTo(55, 1);
  });
  expect(print.toolbar).toBe('none');
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2);
  const box = pdf.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/).slice(1).map(v => (Number(v) / 72) * 25.4);
  expect(Math.abs(box[0] - 210)).toBeLessThan(0.5);
  expect(Math.abs(box[1] - 297)).toBeLessThan(0.5);
  await page.emulateMedia({ media: null });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('body')).not.toHaveClass(/print-cards/);

  // Gemerkt, auch nach dem Neuladen: nichts vorgewählt; eine neue Karte schon
  await openCards(page);
  await page.click('#btnPrintCards');
  await expect(checkedCards(page)).toHaveCount(0);
  await expect(page.locator('#cardPrintCount')).toHaveText('Alle bereits gedruckt');
  await expect(page.locator('#btnCardPrintPreview')).toBeDisabled();
  await page.click('#btnCardPrintClose');
  await newItem(page, 'cards');
  await page.selectOption('#cardFormCaliber', '9 mm');
  await page.selectOption('#cardFormProfile', { label: 'Ringwertung' });
  await page.fill('#cardFormDistance', '50');
  await page.click('#btnCardFormSave');
  await backToList(page);
  await page.click('#btnPrintCards');
  await expect(checkedCards(page)).toHaveCount(1);
  await expect(page.locator('#cardPrintList label:has(:checked)')).toContainText('G17-9-TN-50-P10');
  await expect(page.locator('#cardPrintList label:has(:checked)')).toContainText('neu');
});

test('Karten drucken: Auswahl bleibt bei „‹ Auswahl“, PNG je Bogen, Zurück ohne Druck merkt nichts', async ({ page }) => {
  await setup(page);
  await seedCards(page, 12);
  await page.click('#btnPrintCards');
  await page.click('#btnCardPrintNone');
  await expect(page.locator('#cardPrintCount')).toHaveText('Keine Karte ausgewählt');
  await page.locator('#cardPrintList label').filter({ hasText: K22 }).click();
  await page.click('#btnCardPrintPreview');
  await expect(page.locator('.card-sheet img')).toHaveCount(1);
  await expect(page.locator('.card-sheet img')).toHaveAttribute('alt', `Karte ${K22}`);
  await page.click('#btnCardPrintBack');
  await expect(checkedCards(page)).toHaveCount(1);
  await page.click('#btnCardPrintAll');
  await page.click('#btnCardPrintPreview');
  await expectPngDownload(page, () => page.getByRole('button', { name: 'Bogen 2 als PNG' }).click(), /^Scheibenkarten_.*_2\.png$/);
  await expect(page.locator('#toast')).toContainText('Bogen 2 von 2 gespeichert');
  await page.click('#btnCardPrintBack');
  await page.click('#btnCardPrintNew'); // Bogen 1 ist noch offen
  await expect(checkedCards(page)).toHaveCount(10);
});

test('Karte mit Anschlag (Langwaffe): Zusätze im Kürzel, Karte mit zweiter Zeile, QR-Code setzt den Anschlag, Kürzel-Seite zeigt die festen Zusätze', async ({ page }) => {
  await setup(page);
  // Anschlag nur bei Langwaffen: bei der Pistole verborgen
  await newItem(page, 'cards');
  await expect(page.locator('#cardFormStance')).toBeHidden();
  await page.click('#btnCardFormCancel');

  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'Büchse');
  await page.click('[data-weapon-type="precision"]');
  await page.fill('#weaponFormCaliber', '.308 Win');
  await page.press('#weaponFormCaliber', 'Enter');
  await page.click('#btnWeaponFormSave');
  await backToList(page);

  await newItem(page, 'cards');
  await page.selectOption('#cardFormWeapon', { label: 'Büchse' });
  await page.selectOption('#cardFormProfile', { label: 'Ringwertung' });
  await page.fill('#cardFormDistance', '100');
  await expect(page.locator('#cardFormStance')).toBeVisible();
  await expect(page.locator('#cardFormSupportRearField')).toBeHidden();
  await page.selectOption('#cardFormPosition', 'prone');
  await page.selectOption('#cardFormSupportFront', 'bipod');
  await expect(page.locator('#cardFormSupportRearField')).toBeVisible();
  await page.selectOption('#cardFormSupportRear', 'bag');
  const key = /^B-308-TN-100-P10\/KH=LI\/AV=BP\/AH=RB$/;
  await expect(page.locator('#cardFormKey')).toHaveText(key);
  // Frei: Auflage hinten entfällt
  await page.selectOption('#cardFormSupportFront', 'free');
  await expect(page.locator('#cardFormSupportRearField')).toBeHidden();
  await expect(page.locator('#cardFormKey')).toHaveText(/\/KH=LI\/AV=FR$/);
  await page.selectOption('#cardFormSupportFront', 'bipod');
  await page.click('#btnCardFormSave');
  await expect(page.locator('#itemFacts')).toContainText('Körperhaltung');
  await expect(page.locator('#itemFacts')).toContainText('Zweibein (Bipod)');
  await expect(page.locator('#itemExtra canvas')).toBeVisible();
  const name = await page.locator('#itemTitle').textContent();
  expect(name).toMatch(key);
  await backToList(page);
  await expect(page.locator('#cardList')).toContainText('Büchse · .308 Win · 100m · Liegend · Zweibein · Rear Bag / Squeeze Bag');

  // QR-Code: neuer Eintrag mit Anschlag
  await go(page, `#start?karte=${name}`);
  await visible(page, 'viewEditor');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#selectPosition')).toHaveValue('prone');
  await expect(page.locator('#selectSupportFront')).toHaveValue('bipod');
  await expect(page.locator('#selectSupportRear')).toHaveValue('bag');

  // Kürzel-Seite: feste Zusätze zum Nachlesen, ohne Eingabe
  await goHome(page);
  await openMasterPage(page, 'codes');
  const extras = page.locator('#codeGroup_extras');
  await extras.locator('summary').click();
  await expect(extras).toContainText('KH=LI');
  await expect(extras).toContainText('AV=Z4');
  await expect(extras).toContainText('Vierbein-Zielstock');
  await expect(extras.locator('input')).toHaveCount(0);
});
