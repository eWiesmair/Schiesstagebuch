import { captureHits, expect, saveSession, test, visible } from './helpers.js';

// Runde im Treffer-Tab löschen (ui/roundEdit.js, Nutzer 2027-01-01)
test.use({ masterData: 'defaults' });

const LINK = '#treffer?v=1&scheibe=praezision&kal=9&t=0,0;0,-40;60,0;0,0;0,0';
const rows = (page) => page.locator('#roundsList > div');
const tiles = async (page, r) => (await page.locator(`#uiRoundRow_${r} .grid > button`).allInnerTexts()).map(t => t.trim());

async function setNumber(page, id, value) {
  await page.fill(`#${id}`, String(value));
  await page.locator(`#${id}`).dispatchEvent('change');
}

test('alte Runde nach dem Import aus der KI löschen: Ablauf eine Runde kleiner, Trefferbild rückt mit, Rückgängig', async ({ page }) => {
  await captureHits(page, [...'9876598765']);
  await page.click('#tabBtnSetup');
  await setNumber(page, 'inputRoundsCount', 3);
  await page.click('#tabBtnHits');
  await page.evaluate((h) => { location.hash = h; }, LINK);
  await visible(page, 'shotPlotModal');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 03');
  await page.click('#btnPlotApply');
  const ki = await tiles(page, 2);
  expect(ki).toEqual(['X', '9', '8', 'X', 'X']);

  // Runde 01 wählen; Abbrechen ändert nichts
  await page.locator('#uiRoundRow_0 button').first().click();
  await expect(page.locator('#btnRemoveRound')).toHaveText('Runde 01 löschen');
  await expect(page.locator('#keypadHint')).toBeHidden();
  await page.click('#btnRemoveRound');
  await expect(page.locator('#confirmTitle')).toHaveText('Runde 01 löschen?');
  await expect(page.locator('#confirmMessage')).toContainText('Runde 01 mit 5 Treffern wird gelöscht. Die folgenden Runden rücken nach, der Ablauf hat dann 2 statt 3 Runden.');
  await page.click('#btnConfirmCancel');
  await expect(rows(page)).toHaveCount(3);

  await page.click('#btnRemoveRound');
  await page.click('#btnConfirmOk');
  await expect(rows(page)).toHaveCount(2);
  await expect(page.locator('#toast')).toContainText('Runde 01 gelöscht. Ablauf: 2 Runden');
  expect(await tiles(page, 1)).toEqual(ki);

  await page.click('#toastAction');
  await expect(rows(page)).toHaveCount(3);
  expect(await tiles(page, 2)).toEqual(ki);

  // Endgültig löschen: Die Lage der Treffer gehört jetzt zu Runde 02, auch nach dem Speichern
  await page.click('#btnRemoveRound');
  await page.click('#btnConfirmOk');
  await expect(rows(page)).toHaveCount(2);
  await page.locator('#uiRoundRow_1 button').first().click();
  await page.click('#btnOpenShotPlot');
  await expect(page.locator('#plotRoundLabel')).toContainText('Runde 02 (5/5)');
  await expect(page.locator('#plotStats')).toContainText('Treffpunkt');
  await page.click('#btnPlotCancel');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#inputRoundsCount')).toHaveValue('2');
  await saveSession(page);
  await page.click('#btnHeaderHome');
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > *').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRounds > *')).toHaveCount(2);
  await visible(page, 'entryPlotSvg');
});

test('leere Runde ohne Rückfrage; die letzte Runde und IPSC haben keinen Knopf', async ({ page }) => {
  await captureHits(page, ['9']);
  await page.click('#tabBtnSetup');
  await setNumber(page, 'inputRoundsCount', 2);
  await page.click('#tabBtnHits');
  await page.locator('#uiRoundRow_1 button').first().click();
  await page.click('#btnRemoveRound');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(rows(page)).toHaveCount(1);
  await expect(page.locator('#btnRemoveRound')).toBeHidden();
  await visible(page, 'keypadHint');
  await expect(page.locator('#uiRoundRow_0')).toContainText('9');

  await page.click('#tabBtnSetup');
  await page.selectOption('#selectScoringProfile', 'sp_ipsc');
  await page.click('#btnConfirmOk');
  await page.click('#tabBtnHits');
  await page.click('#uiStageRow_0');
  await page.click('#stageTargets .collapse-toggle');
  await setNumber(page, 'inputPaperTargets', 3);
  await visible(page, 'hitsBlock');
  await expect(page.locator('#btnRemoveRound')).toBeHidden();
});
