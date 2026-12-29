import { captureHits, expect, saveSession, test, visible } from './helpers.js';

// Rückfrage „Treffer gehen verloren“ (ui/editorChange.js confirmHitLoss): Abbrechen lässt alles, wie es war, OK übernimmt
test.use({ masterData: 'defaults' });

async function setNumber(page, id, value) {
  await page.fill(`#${id}`, String(value));
  await page.locator(`#${id}`).dispatchEvent('change');
}

test('Ablauf verkleinern, Wertungsart wechseln und Ziele verringern fragen vor dem Entfernen von Treffern', async ({ page }) => {
  // Ringe: Treffer in Runde 1 und 2, dann auf eine Runde verkleinern
  await captureHits(page, ['9', '8', '7', '6', '5', '4']);
  await visible(page, 'uiRoundRow_1');
  await expect(page.locator('#uiRoundRow_1')).toContainText('4');
  await page.click('#tabBtnSetup');
  const rounds = await page.inputValue('#inputRoundsCount');
  await setNumber(page, 'inputRoundsCount', 1);
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmTitle')).toHaveText('Ablauf verkleinern?');
  await expect(page.locator('#btnConfirmOk')).toHaveText('Treffer entfernen');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#inputRoundsCount')).toHaveValue(rounds); // Eingabe bis zur Bestätigung zurückgesetzt
  await setNumber(page, 'inputRoundsCount', 1);
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toast')).toContainText('Ablauf: 1 Runde');
  await page.click('#tabBtnHits');
  await expect(page.locator('#uiRoundRow_1')).toHaveCount(0);
  await expect(page.locator('#uiRoundRow_0')).toContainText('9');

  // Wechsel zu IPSC leert die Treffer erst nach Rückfrage
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', 'sp_ipsc');
  await expect(page.locator('#confirmTitle')).toHaveText('Wertungsart wechseln?');
  await expect(page.locator('#confirmMessage')).toContainText('werden dabei entfernt');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#selectScoringProfile')).toHaveValue('sp_rings');
  await page.selectOption('#selectScoringProfile', 'sp_ipsc');
  await page.click('#btnConfirmOk');
  await page.click('#tabBtnHits');
  await page.click('#uiStageRow_0');
  await page.click('#stageTargets .collapse-toggle');
  await expect(page.locator('#hitsBlock')).toBeHidden(); // ohne Ziele kein Tastenfeld
  await setNumber(page, 'inputPaperTargets', 3);
  await expect(page.locator('#keypadGrid button', { hasText: /^A/ })).toHaveCount(1);

  // IPSC: Treffer auf mehreren Papierzielen, dann auf ein Papierziel verringern
  await page.locator('#inputPaperTargets').blur(); // im Feld gelten die Treffer-Tasten nicht
  for (let i = 0; i < 6; i++) await page.keyboard.press('a');
  await setNumber(page, 'inputPaperTargets', 1);
  await expect(page.locator('#confirmTitle')).toHaveText('Ziele verringern?');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#inputPaperTargets')).toHaveValue('3');
  await setNumber(page, 'inputPaperTargets', 1);
  await page.click('#btnConfirmOk');
  await expect(page.locator('#inputPaperTargets')).toHaveValue('1');
  await expect(page.locator('#uiRoundRow_1')).toHaveCount(0);

  // Zurück zu Ringen: Rückfrage nennt den Durchgang
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', 'sp_rings');
  await expect(page.locator('#confirmMessage')).toContainText('1 Durchgang mit Ergebnis wird dabei entfernt');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#tabHitsLabel')).toHaveText('Treffer');
});

test('30 Schuss je Runde: drei Zeilen zu 10, alle Treffer bleiben nach dem Speichern (Nutzer 2026-12-26)', async ({ page }) => {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await setNumber(page, 'inputRoundsCount', 2);
  await setNumber(page, 'inputShotsPerRound', 40); // über der Grenze: 30
  await expect(page.locator('#formatSummary')).toContainText('2 × 30 = 60 Schuss');
  await page.click('#tabBtnHits');
  for (let i = 0; i < 60; i++) await page.keyboard.press('9');
  await expect(page.locator('#activeSlotLabel')).toHaveText(/Schuss 30 \/ 30/);
  const lines = await page.locator('#uiRoundRow_1 button').evaluateAll(els => {
    const tops = els.filter(el => el.textContent.trim() === '9').map(el => el.offsetTop);
    return [...new Set(tops)].map(top => tops.filter(t => t === top).length);
  });
  expect(lines).toEqual([10, 10, 10]);
  await saveSession(page);
  await page.reload(); // aus der Datenbank gelesen
  await page.click('#homeRecentAll');
  await expect(page.locator('#logbookList > button').first()).toContainText('540');
});
