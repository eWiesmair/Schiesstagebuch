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

// Stelle auf der Scheibe (mm) → Bildschirm, aus dem gezeigten Ausschnitt
const screenPoint = (page, x, y) => page.locator('#plotTargetWrap svg').evaluate((svg, [mx, my]) => {
  const p = new DOMPoint(mx, -my).matrixTransform(svg.getScreenCTM());
  return { x: p.x, y: p.y };
}, [x, y]);
const clickAt = async (page, x, y) => {
  const p = await screenPoint(page, x, y);
  await page.mouse.click(p.x, p.y);
};
const viewWidth = (page) => page.locator('#plotTargetWrap svg').evaluate(svg => svg.viewBox.baseVal.width);

test('Fehlender Treffer nach dem Foto-Import: volle Runde wächst, freies Feld der nächsten Runde wird genutzt', async ({ page }) => {
  const nine = '#treffer?v=1&scheibe=praezision&kal=9&t=0,0;10,-40;60,0;-30,20;30,30;-50,0;-20,-50;0,50;45,-40';
  await page.evaluate((h) => { location.hash = h; }, nine);
  await page.click('#btnConfirmOk'); // Auf 9 Schuss erhöhen
  await visible(page, 'shotPlotModal');
  await clickAt(page, -60, -30);
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 01 (10/10)');
  await expect(page.locator('#plotNote')).toContainText('1 Schuss ergänzt: Die Runde hat jetzt 10 Schuss.');
  await page.click('#btnPlotApply');
  await expect(page.locator('[id^="uiRoundRow_"]')).toHaveCount(1);
  expect((await rowTiles(page, 0)).filter(t => t.trim() !== '–')).toHaveLength(10);
});

test('Fehlender Treffer bei verteilten Runden: ohne „Übernehmen“ ins freie Feld', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, LINK_MANY);
  await page.click('#btnConfirmAlt'); // bei 5 bleiben: 5 + 5 + 2
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 01 (5/5)');
  await clickAt(page, -60, -30);
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 03 (3/5)');
  await expect(page.locator('#plotNote')).toContainText('Runde 01 ist voll, der Schuss steht in Runde 03.');
});

test('Zoom und „+ Neuer Treffer“: dicht neben und auf einem vorhandenen Treffer setzen', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, '#treffer?v=1&scheibe=praezision&kal=9&t=-30,20');
  await visible(page, 'shotPlotModal');
  const wide = await viewWidth(page);
  await expect(page.locator('#btnPlotZoomOut')).toBeDisabled();
  // Ohne Zoom: 7 mm daneben wählt den vorhandenen aus, „+ Neuer Treffer“ setzt einen neuen
  await clickAt(page, -23, 20);
  await expect(page.locator('#plotRoundLabel')).toContainText('(1/5)');
  await expect(page.locator('#plotSelectedText')).toContainText('Schuss 1');
  await page.click('#btnPlotAdd');
  await expect(page.locator('#btnPlotAdd')).toHaveAttribute('aria-pressed', 'true');
  await clickAt(page, -29, 20); // auf dem vorhandenen Loch
  await expect(page.locator('#plotRoundLabel')).toContainText('(2/5)');
  await expect(page.locator('#btnPlotAdd')).toHaveAttribute('aria-pressed', 'false'); // gilt für einen Tipp
  // Gezoomt um den gewählten Treffer: daneben tippen setzt neu, der Ausschnitt bleibt stehen
  for (let i = 0; i < 4; i++) await page.click('#btnPlotZoomIn');
  await expect(page.locator('#plotZoomText')).toHaveText('4×');
  expect(await viewWidth(page)).toBeCloseTo(wide / 4, 1);
  const box = await page.locator('#plotTargetWrap svg').getAttribute('viewBox');
  await clickAt(page, -21, 20);
  await expect(page.locator('#plotRoundLabel')).toContainText('(3/5)');
  expect(await page.locator('#plotTargetWrap svg').getAttribute('viewBox')).toBe(box);
  // Freie Fläche ziehen verschiebt nur den Ausschnitt
  const from = await screenPoint(page, -10, 0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 60, from.y - 40, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('#plotRoundLabel')).toContainText('(3/5)');
  expect(await page.locator('#plotTargetWrap svg').getAttribute('viewBox')).not.toBe(box);
  await page.click('#btnPlotFull');
  await expect(page.locator('#plotZoomText')).toHaveText('1×');
  await expect(page.locator('#btnPlotFull')).toHaveText('Spiegel');
  // Schmale Bildschirme: Beschriftungen passen in ihre Knöpfe
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 700 });
    const tight = await page.locator('#btnPlotAdd').locator('..').locator('button').evaluateAll(list => list.filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent));
    expect(tight, `${width} px`).toEqual([]);
  }
});

test('Fehlschuss: rote Kachel im Trefferbild, eigene Angabe im gespeicherten Eintrag; leeres Feld bleibt offen', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, LINK_SERIES_2); // 3 von 5 erkannt
  await visible(page, 'shotPlotModal');
  await page.click('#btnPlotMiss');
  await expect(page.locator('#plotRoundLabel')).toContainText('(4/5)');
  await expect(page.locator('#plotSelectedText')).toHaveText('Schuss 4: Fehlschuss (0), kein Loch auf der Scheibe');
  await expect(page.locator('#plotStats')).toContainText('1 Fehlschuss');
  await expect(page.locator('#plotSlots > button[data-miss]')).toHaveCount(1);
  // Löschen und neu setzen
  await page.click('#btnPlotDelete');
  await expect(page.locator('#plotSlots > button[data-miss]')).toHaveCount(0);
  await page.click('#btnPlotMiss');
  await page.click('#btnPlotApply');
  expect((await rowTiles(page, 0)).map(t => t.trim()).sort()).toEqual(['0', '9', '9', 'X', '–'].sort());
  await saveSession(page);
  await goHome(page);
  await page.locator('#homeRecentList > button').first().click();
  await visible(page, 'entryPlot');
  await expect(page.locator('#entryPlotStats')).toContainText('3 Treffer · 1 Fehlschuss · Treffpunkt');
  await expect(page.locator('#entryPlotStats')).not.toContainText('ohne Lage');
});

test('Zwei Finger zoomen, ohne einen Treffer zu setzen oder zu verschieben', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, '#treffer?v=1&scheibe=praezision&kal=9&t=-30,20');
  await visible(page, 'shotPlotModal');
  const wide = await viewWidth(page);
  const at = await screenPoint(page, -30, 20);
  const fire = (type, id, dx) => page.locator('#plotTargetWrap').dispatchEvent(type, {
    pointerId: id, pointerType: 'touch', isPrimary: id === 11, bubbles: true, cancelable: true, clientX: at.x + dx, clientY: at.y
  });
  await fire('pointerdown', 11, 0); // erster Finger auf dem Treffer, verrutscht
  await fire('pointermove', 11, -20);
  await fire('pointerdown', 12, 20);
  await fire('pointermove', 11, -40);
  await fire('pointermove', 12, 40);
  await expect(page.locator('#plotZoomText')).toHaveText('2×');
  expect(await viewWidth(page)).toBeCloseTo(wide / 2, 1);
  await fire('pointerup', 12, 40);
  await fire('pointermove', 11, -60); // ein Finger bleibt liegen
  await fire('pointerup', 11, -60);
  await expect(page.locator('#plotRoundLabel')).toContainText('(1/5)');
  const shot = page.locator('#plotTargetWrap circle[data-slot="0"]');
  await expect(shot).toHaveAttribute('cx', '-30');
  await expect(shot).toHaveAttribute('cy', '-20');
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
