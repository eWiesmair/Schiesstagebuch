// Wertungsart „Streuung“: Rasterscheibe im Tagebuch – Eingabe nur auf der Scheibe, Streukreis je Runde statt Punkten.
import { backToList, expect, expectPngDownload, goHome, newItem, saveSession, test, visible } from './helpers.js';

// Standard-Wertungsmodi für den Wechsel der Wertungsart
test.use({ masterData: 'defaults' });

async function openMaster(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}

const row = (page, r) => page.locator(`#uiRoundRow_${r}`);

// Rasterscheibe aus der Vorlage und Wertungsmodus „Raster Langwaffe“ anlegen
async function createSpreadProfile(page) {
  await newItem(page, 'targets');
  await page.selectOption('#targetFormTemplate', 'tg_mrad_grid');
  await page.click('#btnTargetFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('MRAD-Raster 26 × 26 cm');
  await backToList(page);
  await newItem(page, 'profiles');
  await page.fill('#profileFormName', 'Raster Langwaffe');
  await page.click('[data-profile-mode="group"]');
  await expect(page.locator('[data-target-type="target"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#profileFormShowX')).toBeDisabled();
  await page.click('#btnProfileFormSave');
  await expect(page.locator('#itemFacts')).toContainText('Streuung (Streukreis, keine Punkte)');
  await expect(page.locator('#itemFacts')).toContainText('MRAD-Raster 26 × 26 cm');
}

// Neuer Eintrag: 2 Runden × 3 Schuss auf 100 m mit dem Wertungsmodus
async function startEntry(page) {
  await goHome(page);
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', { label: 'Raster Langwaffe' });
  await expect(page.locator('#sessionTargetName')).toHaveText('MRAD-Raster 26 × 26 cm');
  await page.fill('#inputDistance', '100m');
  await page.fill('#inputRoundsCount', '2');
  await page.locator('#inputRoundsCount').blur();
  await page.fill('#inputShotsPerRound', '3');
  await page.locator('#inputShotsPerRound').blur();
  await expect(page.locator('#formatSummary')).toHaveText('2 × 3 = 6 Schuss');
  await page.click('#tabBtnHits');
}

// Auf die Scheibe tippen: x, y in mm ab der Mitte (Ausschnitt aus der viewBox)
async function tap(page, x, y) {
  const wrap = page.locator('#plotTargetWrap');
  const [left, top, size] = (await wrap.locator('svg').first().getAttribute('viewBox')).split(' ').map(Number);
  const box = await wrap.boundingBox();
  await wrap.click({ position: { x: ((x - left) / size) * box.width, y: ((-y - top) / size) * box.height } });
}

test('Streuung: Wertungsmodus anlegen, Treffer auf der Scheibe setzen, Streukreis in Eintrag und Tagebuch', async ({ page }) => {
  await openMaster(page);
  await createSpreadProfile(page);
  await startEntry(page);

  // Kein Tastenfeld, Tasten wirken nicht; Runde antippen öffnet das Trefferbild
  await expect(page.locator('#keypadGrid')).toBeHidden();
  await expect(page.locator('#keypadActions')).toBeHidden();
  await expect(page.locator('#btnOpenShotPlot')).toBeHidden();
  await page.keyboard.press('5');
  await page.keyboard.press('T');
  await expect(row(page, 0)).toContainText('–');
  await row(page, 0).click();
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toHaveText('Runde 01 (0/3)');
  await expect(page.locator('#plotLegendRings')).toBeHidden();
  await tap(page, 0, 0);
  await expect(page.locator('#plotStats')).toContainText('Streukreis ab 2 Treffern');
  await tap(page, 20, 0);
  await page.click('#btnPlotMiss');
  await expect(page.locator('#plotSlots > button')).toHaveText(['T', 'T', '0']);
  await expect(page.locator('#plotStats')).toContainText(/Streukreis (19|20|21) mm \(0,7 MOA\) · 1 Fehlschuss/);
  await expect(page.locator('#plotStats')).not.toContainText('Ringe');
  await expect(page.locator('#btnPlotBorders')).toBeHidden();
  await page.click('#btnPlotApply');

  // Zeile: Streukreis groß, MOA klein, Fehlschuss daneben; Runde 2 mit dem Knopf unter den Runden
  await expect(row(page, 0)).toContainText(/(19|20|21) mm/);
  await expect(row(page, 0)).toContainText('0,7 MOA · 1 Fehlschuss');
  await expect(page.locator('#activeSlotLabel')).toHaveText('Runde 02');
  await page.click('#btnSpreadPlot');
  await expect(page.locator('#plotRoundLabel')).toHaveText('Runde 02 (0/3)');
  for (const [x, y] of [[0, 10], [10, 10], [5, 14]]) await tap(page, x, y);
  await page.click('#btnPlotApply');
  await expect(page.locator('#headerSummaryBadge')).toHaveText('Ø 15 mm');
  await saveSession(page);

  // Tagebuch: Ergebnis, Filter „Streuung“; die Analyse lässt den Eintrag vorerst aus
  await goHome(page);
  await page.click('#homeRecentAll');
  const card = page.locator('#logbookList > *').first();
  await expect(card).toContainText('Ø 15 mm');
  await expect(card).toContainText('0,5 MOA');
  await page.selectOption('#filterMode', 'group', { force: true });
  await expect(page.locator('#logbookList')).toContainText('Ø 15 mm');

  // Ansicht: Eckdaten, Runden, Trefferbild; eigenes Trefferbild-PNG entfällt, das Ergebnisbild zeigt es
  await card.click();
  await visible(page, 'viewEntry');
  for (const text of ['Ø Streukreis', 'Beste Runde', 'Ø Abstand', 'Treffpunkt', '1 Fehlschuss', '2 Runden × 3 Schuss', 'mrad']) {
    await expect(page.locator('#entryDetails')).toContainText(text);
  }
  await expect(page.locator('#entryRounds > *')).toHaveCount(2);
  await expect(page.locator('#entryRoundsSummary')).toHaveText('6 Schuss');
  await expect(page.locator('#entryPlotStats')).toContainText('5 Treffer · 1 Fehlschuss');
  await expect(page.locator('#btnEntryPlotPng')).toBeHidden();
  await page.click('#btnEntryPng');
  await expect(page.locator('#pngPlotBlock')).toBeHidden();
  await expectPngDownload(page, () => page.click('#btnPngDownload'), /\.png$/);
});

test('Streuung: Treffer leeren und Runde löschen mit „Rückgängig“, Wechsel zur Ringwertung fragt nach', async ({ page }) => {
  await openMaster(page);
  await createSpreadProfile(page);
  await startEntry(page);
  await row(page, 0).click();
  for (const [x, y] of [[0, 0], [20, 0], [10, 10]]) await tap(page, x, y);
  await page.click('#btnPlotApply');
  await expect(row(page, 0)).toContainText('0,7 MOA');

  await page.click('#btnClearAll');
  await page.click('#btnConfirmOk');
  await expect(row(page, 0)).toContainText('–');
  await page.click('#toastAction');
  await expect(row(page, 0)).toContainText('0,7 MOA');

  await row(page, 0).click();
  await page.click('#btnPlotCancel');
  await page.click('#btnRemoveRound');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#roundsList > *')).toHaveCount(1);
  await page.click('#toastAction');
  await expect(page.locator('#roundsList > *')).toHaveCount(2);
  await expect(row(page, 0)).toContainText('0,7 MOA');

  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', { index: 0 });
  await expect(page.locator('#confirmModal')).toBeVisible();
  await expect(page.locator('#confirmModal')).toContainText('3 eingetragenen Treffer');
});
