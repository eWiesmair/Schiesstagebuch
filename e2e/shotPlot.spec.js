import { APP_URL, expect, expectPngDownload, goHome, saveSession, openFeature, openSettingsPage, test, visible } from './helpers.js';

// Diese Tests bauen auf den eingebauten Standard-Wertungsmodi und -Scheiben auf (neue App startet ohne)
test.use({ masterData: 'defaults' });

// Präzisionsscheibe, 9 mm: X (Mitte) · 9 (40 mm) · 8 (60 mm) · 9 (51 mm, Rand berührt die 9er-Linie) · 8 (55,5 mm, Grenzfall 9/8)
const LINK_SERIES_1 = '#treffer?v=1&scheibe=praezision&kal=9&t=0,0;0,-40;60,0;51,0;55.5,0';
const LINK_SERIES_2 = '#treffer?v=1&kal=9&t=-10,-10;20,-30;-35,5';

const slotTexts = (page) => page.locator('#plotSlots > button').allInnerTexts();
const rowTiles = (page, r) => page.locator(`#uiRoundRow_${r} .grid > button`).allInnerTexts();

test('Treffer-Link öffnet das Trefferbild, Grenzfall wählen, zweite Serie, Eintrag zeigt das Trefferbild', async ({ page }) => {
  // App ist schon offen: nur der Teil nach „#“ ändert sich
  await page.evaluate((h) => { location.hash = h; }, LINK_SERIES_1);
  await visible(page, 'viewEditor');
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotNote')).toContainText('Runde 01');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 01 (5/5)');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['X', '9', '8', '9', '8']);
  await expect(page.locator('#plotStats')).toContainText('1 Grenzfall');
  await expect(page.locator('#inputPlotCaliber')).toHaveValue('9');
  await expect(page).not.toHaveURL(/#treffer/); // Link aus der Adresse entfernt

  // Grenzfall: Kachel gelb, „Grenzfälle prüfen“ wählt ihn, Wert 9 bestätigt ihn (grün)
  await expect(page.locator('#plotSlots > button[data-plot-slot="4"]')).toHaveAttribute('data-border', 'open');
  await expect(page.locator('#plotSlots > button[data-border]')).toHaveCount(1);
  await expect(page.locator('#btnPlotBorders')).toHaveText('Grenzfälle prüfen (1)');
  await page.click('#btnPlotBorders');
  await visible(page, 'plotSelected');
  await expect(page.locator('#plotSelectedText')).toContainText('an der Linie 9/8');
  await expect(page.locator('#plotSelectedText')).toContainText('Grenzfall 1 von 1');
  await page.click('#plotSelectedOptions button[data-plot-option="9"]');
  await expect(page.locator('#toast')).toContainText('Alle Grenzfälle geprüft');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['X', '9', '8', '9', '9']);
  await expect(page.locator('#plotSlots > button[data-plot-slot="4"]')).toHaveAttribute('data-border', 'ok');
  await expect(page.locator('#btnPlotBorders')).toBeHidden();
  await expect(page.locator('#plotStats')).not.toContainText('Grenzfall');
  await expect(page.locator('#plotStats')).toContainText('Runde 01: 45 Ringe');
  await page.click('#btnPlotApply');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
  expect((await rowTiles(page, 0)).map(t => t.trim()).sort()).toEqual(['8', '9', '9', '9', 'X']);
  // Wieder geöffnet: Grenzfall bleibt bestätigt
  await page.click('#btnOpenShotPlot');
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 02'); // nächstes freies Feld
  await page.click('#btnPlotPrevRound');
  await expect(page.locator('#plotSlots > button[data-plot-slot="4"]')).toHaveAttribute('data-border', 'ok');
  await expect(page.locator('#btnPlotBorders')).toBeHidden();
  await page.click('#btnPlotCancel');

  // Zweite Serie ohne Seriennummer → nächste freie Runde
  await page.evaluate((h) => { location.hash = h; }, LINK_SERIES_2);
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 02 (3/5)');
  await expect(page.locator('#plotNote')).toContainText('3 von 5 Schuss erkannt');
  await page.click('#btnPlotApply');
  expect((await rowTiles(page, 1)).filter(t => t.trim() !== '–')).toHaveLength(3);

  // Speichern → Eintrag zeigt das Trefferbild
  await saveSession(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'viewEntry');
  await visible(page, 'entryPlot');
  await expect(page.locator('#entryPlotStats')).toContainText('8 Treffer');
  await expect(page.locator('#entryPlotStats')).toContainText('Treffpunkt');
  await expect(page.locator('#entryPlotSvg circle[fill="#38bdf8"]')).toHaveCount(8);

  // Trefferbild als PNG: aus der Karte (Vollbild) und im PNG-Dialog speichern
  await page.click('#btnEntryPlotPng');
  await visible(page, 'zoomModal');
  await expect(page.locator('#zoomTitle')).toHaveText('Trefferbild');
  await expect(page.locator('#zoomPreviewImg')).toHaveAttribute('src', /^blob:/);
  await expectPngDownload(page, () => page.click('#btnZoomDownload'), /_Trefferbild_.*\.png$/);
  await page.click('#btnCloseZoom');
  await page.click('#btnEntryPng');
  await visible(page, 'pngPlotBlock');
  await expectPngDownload(page, () => page.click('#btnPlotPngDownload'), /_Trefferbild_.*\.png$/);
});

test('Visierkorrektur und Streuung als Winkel: mit Distanz im Trefferbild und im Eintrag', async ({ page }) => {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.fill('#inputDistance', '50m');
  await page.locator('#inputDistance').dispatchEvent('change');
  // Gruppe 18 mm links, 25 mm tief (ohne Waffe → Visierzeile wie bei Langwaffen)
  await page.evaluate(() => { location.hash = '#treffer?v=1&scheibe=praezision&kal=5.6&t=-15,-20;-25,-30;-10,-12;-22,-35;-18,-28'; });
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotAngles')).toHaveText(
    'Visier (50 m): ↑ 0,50 mrad (1,7 MOA) · → 0,36 mrad (1,2 MOA)\nStreuung 0,52 mrad = 1,8 MOA'
  );
  await page.click('#btnPlotApply');
  await saveSession(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryPlotAngles')).toHaveText(
    'Visier (50 m): ↑ 0,50 mrad (1,7 MOA) · → 0,36 mrad (1,2 MOA) · Streuung 0,52 mrad = 1,8 MOA'
  );
});

test('Ohne Distanz keine Winkel im Trefferbild', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, LINK_SERIES_1);
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotStats')).toContainText('Treffpunkt');
  await expect(page.locator('#plotAngles')).toBeHidden();
});

test('Treffer-Link beim Start der App', async ({ page }) => {
  await page.goto('about:blank');
  await page.goto(APP_URL + LINK_SERIES_1);
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 01 (5/5)');
  await page.click('#btnPlotCancel');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
  await visible(page, 'viewEditor');
  expect((await rowTiles(page, 0)).every(t => t.trim() === '–')).toBe(true); // Abbrechen übernimmt nichts
});

// Sammelscheibe: 12 Treffer auf einen neuen Eintrag (Ablauf 10 × 5)
const LINK_MANY = `#treffer?v=1&scheibe=praezision&kal=9&t=${Array.from({ length: 12 }, (_, i) => `${i * 3},0`).join(';')}`;

test('Mehr Treffer als Schuss je Runde: bei 5 bleiben verteilt auf 3 Runden, Ablauf erst mit „Übernehmen“', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, LINK_MANY);
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmTitle')).toHaveText('Mehr Treffer als Schuss je Runde');
  await expect(page.locator('#confirmMessage')).toContainText('Der Link enthält 12 Treffer, eine Runde hat 5 Schuss.');
  await expect(page.locator('#btnConfirmOk')).toHaveText('Auf 12 Schuss erhöhen (1 Runde)');
  await expect(page.locator('#btnConfirmAlt')).toHaveText('Bei 5 Schuss bleiben (3 Runden)');
  await page.click('#btnConfirmAlt');
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 01 (5/5)');
  await expect(page.locator('#plotNote')).toContainText('Treffer für Runde 01 bis Runde 03 (3 Runden)');
  await expect(page.locator('#plotNote')).toContainText('willkürlich');
  await page.click('#btnPlotNextRound');
  await page.click('#btnPlotNextRound');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 03 (2/5)');
  await page.click('#btnPlotApply');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
  await expect(page.locator('[id^="uiRoundRow_"]')).toHaveCount(3);
  const filled = async (r) => (await rowTiles(page, r)).filter(t => t.trim() !== '–').length;
  expect([await filled(0), await filled(1), await filled(2)]).toEqual([5, 5, 2]);
});

test('Mehr Treffer als Schuss je Runde: erhöhen gibt eine Runde mit allen Treffern; Abbrechen ändert nichts', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, LINK_MANY);
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(page.locator('#shotPlotModal')).toBeHidden();
  await expect(page.locator('[id^="uiRoundRow_"]')).toHaveCount(10);

  await page.evaluate((h) => { location.hash = h; }, LINK_MANY);
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 01 (12/12)');
  await page.click('#btnPlotCancel');
  await expect(page.locator('[id^="uiRoundRow_"]')).toHaveCount(10); // Abbrechen im Trefferbild: Ablauf bleibt
  await page.evaluate((h) => { location.hash = h; }, LINK_MANY);
  await page.click('#btnConfirmOk');
  await page.click('#btnPlotApply');
  await expect(page.locator('[id^="uiRoundRow_"]')).toHaveCount(1);
  expect((await rowTiles(page, 0)).filter(t => t.trim() !== '–')).toHaveLength(12);
});

test('Bewerb per Link mit max=11: Wertung 1–11, Innenzehner wird als 11 eingetragen, Art bleibt Bewerb', async ({ page }) => {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.click('#sessionTypeButtons [data-session-type="competition"]');
  await expect(page.locator('#sessionTargetName')).toHaveText('Präzision · Wertung 1–10 + X');
  await page.click('#tabBtnHits');
  await visible(page, 'btnOpenShotPlot');
  await page.evaluate((h) => { location.hash = h; }, LINK_SERIES_1.replace('kal=9', 'max=11&kal=9'));
  await visible(page, 'shotPlotModal');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['11', '9', '8', '9', '8']);
  await expect(page.locator('#plotStats')).toContainText('Runde 01: 45 Ringe');
  await page.click('#btnPlotApply');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#sessionTypeButtons [data-session-type="competition"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#sessionTargetName')).toHaveText('Präzision · Wertung 1–11');
  // Weiterer Link mit anderer Wertung: Eintrag hat schon Treffer → Scheibe bleibt, Hinweis
  await page.evaluate((h) => { location.hash = h; }, '#treffer?v=1&scheibe=praezision&max=10&kal=9&t=0,0');
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotNote')).toContainText('Wertung bis 10 aus dem Link nicht übernommen');
  expect((await slotTexts(page)).map(t => t.trim())[0]).toBe('11');
});

test('Luftpistole per Link: neuer Eintrag mit LP-Scheibe, Mitte als X (1–11 + X)', async ({ page }) => {
  // Mitte · 11 (8 mm) · 10 (16 mm) · 9 (17,5 mm, Grenzfall 10/9) – Kaliber 4,5 mm
  await page.evaluate((h) => { location.hash = h; }, '#treffer?v=1&scheibe=lp&kal=4.5&t=0,0;8,0;0,-16;0,-17.5');
  await visible(page, 'viewEditor');
  await visible(page, 'shotPlotModal');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['X', '11', '10', '9', '–']); // X = Mitte
  await expect(page.locator('#inputPlotCaliber')).toHaveValue('4,5');
  await expect(page.locator('#plotStats')).toContainText('Runde 01: 41 Ringe');
  await expect(page.locator('#plotStats')).toContainText('1 Grenzfall');
  await page.click('#btnPlotApply');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#sessionTargetName')).toHaveText('Luftpistole · Wertung 1–11 + X');
});

test('Luftpistole per Link mit Wertung max=12: Mitte wird als 12 eingetragen', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, '#treffer?v=1&scheibe=lp&max=12&kal=4.5&t=0,0;8,0');
  await visible(page, 'shotPlotModal');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['12', '11', '–', '–', '–']);
  await expect(page.locator('#plotStats')).toContainText('Runde 01: 23 Ringe');
  await page.click('#btnPlotApply');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#sessionTargetName')).toHaveText('Luftpistole · Wertung 1–12');
});

test('Trefferbild von Hand: antippen, auswählen, löschen; Tastenfeld leert die Lage', async ({ page }) => {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.click('#tabBtnHits');
  await visible(page, 'btnOpenShotPlot');
  await page.click('#btnOpenShotPlot');
  await visible(page, 'shotPlotModal');
  const target = page.locator('#plotTargetWrap');
  await target.click(); // Mitte → Innenzehn
  const box = await target.boundingBox();
  await target.click({ position: { x: box.width * 0.5, y: box.height * 0.04 } }); // weit oben → niedriger Ring
  const texts = (await slotTexts(page)).map(t => t.trim());
  expect(texts[0]).toBe('X');
  expect(Number(texts[1])).toBeLessThan(7);
  // Zweiten Treffer (ausgewählt) löschen
  await visible(page, 'plotSelected');
  await page.click('#btnPlotDelete');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['X', '–', '–', '–', '–']);
  await page.click('#btnPlotApply');
  await expect(page.locator('#shotPlotModal')).toBeHidden();
  // Knopf „Trefferbild“ sitzt in der Wertungs-Zeile (ohne Kurzinfo); erneut öffnen zeigt den gesetzten Treffer
  await expect(page.locator('#btnOpenShotPlot')).toHaveText('Trefferbild');
  await expect(page.locator('#btnClearAll').locator('..').locator('#btnOpenShotPlot')).toHaveCount(1);
  await expect(page.locator('#btnOpenShotPlot svg')).toHaveCount(0); // ohne Symbol
  // Wertungs-Chip nur mit dem Wertungsmodus, ohne Ablauf („• 10 × 5“)
  await expect(page.locator('#quickScoringLabel')).toHaveText('Ringwertung');
  // entfallen: Munition/Stand-Kasten, Waffen-Zeile „Ändern“
  await expect(page.locator('#canvasMetaSummary, #btnQuickJumpSetup')).toHaveCount(0);
  await page.click('#btnOpenShotPlot');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['X', '–', '–', '–', '–']);
  await page.click('#btnPlotCancel');
  await expect(page.locator('#shotPlotModal')).toBeHidden();

  // Feld im Raster leeren → Lage weg
  await page.click('#uiRoundRow_0 .grid > button >> nth=0');
  await page.click('#btnKeyClearSlot');
  await page.click('#btnOpenShotPlot');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['–', '–', '–', '–', '–']);
});

test('Einstellungen → Funktionen: KI-Auftrag, eingefügter Link öffnet das Trefferbild', async ({ page }) => {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureKi');
  await page.click('#btnShowPhotoInstructions');
  await visible(page, 'photoInstructionsText');
  const text = await page.locator('#photoInstructionsText').inputValue();
  expect(text).toContain('Schiesstagebuch.html#treffer?v=1&scheibe=SCHEIBE');
  expect(text).toContain('Pflaster');

  // Rückfallweg: ganze Antwort einfügen
  await page.fill('#inputShotLink', 'Hier der Code:\n' + LINK_SERIES_1.slice(1));
  await page.click('#btnOpenShotLink');
  await visible(page, 'viewEditor');
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 01 (5/5)');
});

test('Trefferbild nur bei passender Scheibe (nicht bei IPSC)', async ({ page }) => {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.click('#tabBtnHits');
  await visible(page, 'btnOpenShotPlot');
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', { label: 'IPSC Minor' });
  await page.click('#tabBtnHits');
  await expect(page.locator('#btnOpenShotPlot')).toBeHidden();
});
