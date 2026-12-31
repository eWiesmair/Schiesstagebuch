import { expect, goHome, saveSession, test, visible } from './helpers.js';

// IPSC: ein Eintrag je Match bzw. Training mit Liste der Stages/Durchgänge (Nutzer 2026-12-28)
test.use({ masterData: 'defaults' });

async function startIpsc(page, type) {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.click(`#sessionTypeButtons [data-session-type="${type}"]`);
  await page.selectOption('#selectScoringProfile', 'sp_ipsc');
  await expect(page.locator('#formatBlock')).toBeHidden(); // Ziele stehen je Stage
}
const row = (page, i) => page.locator(`#uiStageRow_${i}`);
async function fillStage(page, values) {
  for (const [id, value] of Object.entries(values)) {
    await page.fill(`#${id}`, value);
    await page.locator(`#${id}`).blur(); // löst „change“ aus; im Feld gelten die Treffer-Tasten nicht
  }
}

test('Bewerb: Stages mit Schuss und Zeit, Ziele freiwillig, Summen, Match-Prozent; Ansicht und Tagebuch', async ({ page }) => {
  await startIpsc(page, 'competition');
  await page.fill('#inputCompetitionName', 'Vereinsmatch');
  await page.click('#tabBtnHits');
  await expect(page.locator('#tabHitsLabel')).toHaveText('Stages');
  await visible(page, 'stageListPanel');
  await expect(page.locator('#hitsBlock')).toBeHidden();

  // Stage 1: Ziele und Treffer; mehr geschossen als laut Zielen
  await row(page, 0).click();
  await expect(page.locator('#stageTitle')).toHaveText('Stage 1 von 1');
  await fillStage(page, { inputStageName: 'Türrahmen', inputStageTime: '5,00' });
  await page.click('#stageTargets .collapse-toggle');
  await fillStage(page, { inputPaperTargets: '2', inputSteelTargets: '1' });
  await expect(page.locator('#inputStageShots')).toHaveAttribute('placeholder', '5');
  for (const key of ['a', 'a', 'a', 'c', 's']) await page.keyboard.press(key);
  await expect(page.locator('#stageInfo')).toContainText('5 Schuss laut Zielen, wird automatisch übernommen · 23 Punkte · Hit Factor 4,6000');
  await fillStage(page, { inputStageShots: '7' });
  await expect(page.locator('#stageInfo')).toContainText('5 laut Zielen, 2 mehr geschossen');
  await page.click('.stage-step-btn[data-field="noShoots"][data-delta="1"]');
  await expect(page.locator('#stageInfo')).toContainText('13 Punkte (23 − 10: 1 NS)');
  await page.click('.stage-step-btn[data-field="noShoots"][data-delta="-1"]');

  // Stage 2: nur Schuss und Zeit; Buchstaben im Namen dürfen keine Treffer setzen
  await page.click('#btnStageBack');
  await page.click('#btnStageAdd');
  await expect(page.locator('#stageTitle')).toHaveText('Stage 2 von 2');
  await expect(page.locator('#hitsBlock')).toBeHidden();
  await fillStage(page, { inputStageShots: '12', inputStageTime: '10' });
  await expect(page.locator('#inputStageTime')).toHaveValue('10,00');
  await page.click('#btnStageBack');
  await expect(row(page, 0)).toContainText('1 · Türrahmen');
  await expect(row(page, 0)).toContainText('23 Pkt. · 2 Papier + 1 Stahl');
  await expect(page.locator('#stageTotals')).toContainText('2Stages19Schuss15,00Sekunden23Punkte4,6000Hit Factor');

  // Platz und Match-Prozent unter der Liste, dieselben Felder wie im Setup
  await fillStage(page, { inputStagePlacement: '9', inputStageParticipants: '42', inputStageMatchPercent: '71,4' });
  await page.click('#tabBtnSetup');
  await expect(page.locator('#inputPlacement')).toHaveValue('9');
  await expect(page.locator('#inputMatchPercent')).toHaveValue('71,4');
  await saveSession(page);
  await page.reload(); // aus der Datenbank gelesen

  await page.click('#homeRecentAll');
  const card = page.locator('#logbookList > button').first();
  await expect(card).toContainText('9 / 42');
  await card.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRoundsTitle')).toHaveText('Stages');
  await expect(page.locator('#entryDetails')).toContainText('71,40 %');
  await expect(page.locator('#entryDetails')).toContainText('2 Stages');
  const stage = page.locator('#entryRounds button').first(); // mit Treffern: aufklappbar
  await expect(stage).toHaveAttribute('aria-expanded', 'false');
  await stage.click();
  await expect(page.locator('#entryRounds')).toContainText('Treffer 23 − Strafen 0');
  await expect(page.locator('#entryRounds button')).toHaveCount(1);
});

test('Training: Durchgänge wiederholen, blättern, leeren und entfernen mit „Rückgängig“; Zurück-Taste führt zur Liste', async ({ page }) => {
  await startIpsc(page, 'training');
  await page.click('#tabBtnHits');
  await expect(page.locator('#tabHitsLabel')).toHaveText('Durchgänge');
  await row(page, 0).click();
  await fillStage(page, { inputStageName: 'Bill Drill', inputStageTime: '3,42' });
  await page.click('#stageTargets .collapse-toggle');
  await fillStage(page, { inputPaperTargets: '3' });
  await page.click('#btnStageBack');
  await page.click('#btnStageRepeat'); // gleiche Übung und Ziele, ohne Zeit
  await expect(page.locator('#stageTitle')).toHaveText('Durchgang 2 von 2');
  await expect(page.locator('#inputStageName')).toHaveValue('Bill Drill');
  await expect(page.locator('#inputStageTime')).toHaveValue('');
  await expect(page.locator('#inputPaperTargets')).toHaveValue('3');
  await fillStage(page, { inputStageTime: '3,18', inputStageHitFactor: '9,4' });
  await expect(page.locator('#stageInfo')).toContainText('Hit Factor 9,4000 (manuell)');
  await page.click('#btnStagePrev');
  await expect(page.locator('#inputStageTime')).toHaveValue('3,42');

  // Android-Zurück: Stage → Liste, der Editor bleibt offen
  await page.goBack();
  await visible(page, 'stageListPanel');
  await visible(page, 'viewEditor');
  await expect(page.locator('#stageTotals')).toContainText('2Durchgänge12Schuss6,60Sekunden');

  await row(page, 0).click();
  await page.click('#btnClearAll');
  await expect(page.locator('#confirmTitle')).toHaveText('Durchgang leeren?');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#inputStageTime')).toHaveValue('');
  await expect(page.locator('#inputStageName')).toHaveValue('Bill Drill');
  await page.click('#toast button');
  await expect(page.locator('#inputStageTime')).toHaveValue('3,42');

  await page.click('#btnStageRemove');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#stageRows button')).toHaveCount(1);
  await expect(row(page, 0)).toContainText('3,18');
  await page.click('#toast button');
  await expect(page.locator('#stageRows button')).toHaveCount(2);
  await expect(row(page, 0)).toContainText('3,42');

  // Neuer Eintrag nach mehreren Durchgängen: ein leerer
  await saveSession(page);
  await page.click('#btnHeaderNewSession');
  await expect(page.locator('#toast')).toContainText('Neuer Eintrag');
  await expect(page.locator('#stageRows button')).toHaveCount(1);
  await expect(page.locator('#stageTotals')).toContainText('0Schuss');
  await row(page, 0).click();
  await goHome(page); // „Home“ verlässt den Editor auch bei geöffnetem Durchgang
});

test('Schießhand je Stage: Auswahl, Liste, „Letzte wiederholen“, Ansicht; „Neuer Eintrag“ ohne', async ({ page }) => {
  await startIpsc(page, 'training');
  await page.click('#tabBtnHits');
  await row(page, 0).click();
  const hand = page.locator('#selectStageHand');
  await expect(hand.locator('option')).toHaveText(['Keine Angabe', 'Beidhändig', 'Strong Hand', 'Weak Hand', 'Gemischt']);
  await expect(hand).toHaveValue('');
  await fillStage(page, { inputStageShots: '6', inputStageTime: '9,2' });
  await hand.selectOption('weak');
  await page.click('#btnStageBack');
  await expect(row(page, 0)).toContainText('Weak Hand');
  await page.click('#btnStageRepeat');
  await expect(hand).toHaveValue('weak');
  await hand.selectOption(''); // wieder ohne Angabe
  await page.click('#btnStageBack');
  await expect(row(page, 1)).not.toContainText('Hand');

  // Leeren behält die Schießhand
  await row(page, 0).click();
  await page.click('#btnClearAll');
  await expect(page.locator('#confirmMessage')).toContainText('Schießhand bleiben erhalten');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#inputStageShots')).toHaveValue('');
  await expect(hand).toHaveValue('weak');
  await page.click('#toast button');
  await expect(page.locator('#inputStageShots')).toHaveValue('6');
  await page.click('#btnStageNext');
  await page.click('#btnStageRemove'); // leer: ohne Rückfrage
  await expect(page.locator('#stageRows button')).toHaveCount(1);

  await saveSession(page);
  await page.reload(); // aus der Datenbank gelesen
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRounds')).toContainText('Weak Hand');

  await page.click('#btnHeaderNewSession');
  await visible(page, 'viewEditor');
  await page.click('#tabBtnHits');
  await row(page, 0).click();
  await expect(hand).toHaveValue('');
});

test('Eintrag im alten Format: Werte bleiben als eine Stage, auch nach dem Speichern', async ({ page }) => {
  await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('SchiessTagebuchDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put({
        id: 'alt', schemaVersion: 13, date: '2026-05-01', createdAt: '2026-05-01T10:00:00.000Z', updatedAt: '2026-05-01T10:00:00.000Z',
        sessionType: 'training', scoringMode: 'ipsc', scoringProfileId: 'sp_ipsc', targetType: 'ipsc', ipscFactor: 'minor', weaponName: 'Altwaffe', withFormat: true,
        paperTargets: 2, hitsPerPaper: 2, steelTargets: 1, roundsCount: 3, shotsPerRound: 2, rounds: [['A', 'A'], ['A', 'C'], ['S']],
        ipscTime: 10, ipscNoShoots: 1, ipscProcedurals: 0
      });
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.reload();
  await page.click('#homeRecentAll');
  await expect(page.locator('#logbookList > button').first()).toContainText('HF 1,3000');
  await page.locator('#logbookList > button').first().click();
  await expect(page.locator('#entryRounds button').first()).toHaveAttribute('aria-expanded', 'true'); // eine einzelne ist offen
  await page.click('#btnEntryEdit');
  await expect(row(page, 0)).toContainText('13 Pkt. · 2 Papier + 1 Stahl');
  await row(page, 0).click();
  await fillStage(page, { inputStageShots: '6' });
  await saveSession(page);
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRoundsSummary')).toContainText('6 Schuss');
  await expect(page.locator('#entryDetails')).toContainText('1,3000');
});
