import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

// Neue Aktivität mit gewählter Art (Setup ist nach „Erfassen“ offen)
async function startWithType(page, type) {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.click(`#sessionTypeButtons [data-session-type="${type}"]`);
  await expect(page.locator(`#sessionTypeButtons [data-session-type="${type}"]`)).toHaveAttribute('aria-pressed', 'true');
}

test('Arten ohne Schussdaten: DryFire, Weiterbildung, Siegerehrung', async ({ page }) => {
  // Training mit Treffern -> Wechsel zur Siegerehrung entfernt die Treffer erst nach Rückfrage
  await captureHits(page, ['9', 'T']);
  await page.click('#tabBtnSetup');
  await expect(page.locator('#sessionTypeButtons button')).toHaveCount(5);
  await page.click('#sessionTypeButtons [data-session-type="ceremony"]');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmModal')).toContainText('2 eingetragene Treffer werden entfernt');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#editorTabs')).toBeHidden();
  await visible(page, 'panelSetup');
  await visible(page, 'placementFields');
  await visible(page, 'awardResultWrap');
  await expect(page.locator('#ammoBlock')).toBeHidden();
  await expect(page.locator('#formatBlock')).toBeHidden();
  await expect(page.locator('#distanceWrap')).toBeHidden();
  await expect(page.locator('#competitionNameLabel')).toContainText('Cup');
  await expect(page.locator('#awardResultLabel')).toContainText('Gesamtringe');
  await page.fill('#inputCompetitionName', 'Landescup KK');
  await page.fill('#inputPlacement', '2');
  await page.fill('#inputParticipants', '31');
  await visible(page, 'awardMaxField');
  await expect(page.locator('#awardMaxLabel')).toContainText('von max. Ringe');
  await page.fill('#inputAwardResult', '1124,5');
  await page.fill('#inputAwardMax', '1200');
  await page.fill('#inputCompetitionReport', 'Vier Runden, Streichresultat.');
  await expect(page.locator('#headerSummaryBadge')).toHaveText('Platz 2 von 31');
  // Ziffern landen nicht als Treffer
  await page.locator('#viewEditor').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('9');
  await saveSession(page);
  await goHome(page);

  // DryFire: Waffe ja, Munition/Wertung nein
  await startWithType(page, 'dryfire');
  await expect(page.locator('#editorTabs')).toBeHidden();
  await visible(page, 'weaponCard');
  await expect(page.locator('#ammoBlock')).toBeHidden();
  await expect(page.locator('#scoringCard')).toBeHidden();
  await expect(page.locator('#placementFields')).toBeHidden();
  await expect(page.locator('#shotCountWrap')).toBeHidden();
  await page.fill('#inputCompetitionName', 'Ziehen & erster Schuss');
  await saveSession(page);
  await goHome(page);

  // Weiterbildung: Waffe und Schusszahl von Hand, keine Munition/Treffer
  await startWithType(page, 'course');
  await visible(page, 'weaponCard');
  await expect(page.locator('#ammoBlock')).toBeHidden();
  await visible(page, 'shotCountWrap');
  await page.fill('#inputCompetitionName', 'Kampfrichterkurs');
  await page.fill('#inputShotCount', '120');
  await saveSession(page);
  await goHome(page);

  // Zurück zu Training: Tabs wieder da
  await startWithType(page, 'training');
  await visible(page, 'editorTabs');
  await visible(page, 'scoringCard');
  await goHome(page);

  // Startseite: Siegerehrung zählt nicht als Termin
  await expect(page.locator('#homeProofInfo')).toHaveText('2 Termine in 12 Mon.');

  // Tagebuch & Eintrag-Ansicht
  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  await expect(page.locator('#logbookList > button')).toHaveCount(3);
  const ceremony = page.locator('#logbookList > button', { hasText: 'Landescup KK' });
  await expect(ceremony).toContainText('Siegerehrung');
  await expect(ceremony).toContainText('2. / 31');
  await page.click('#btnToggleFilters');
  await page.selectOption('#filterType', 'course');
  await expect(page.locator('#logbookList > button')).toHaveCount(1);
  await page.selectOption('#filterType', '');
  await ceremony.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('1124,5 / 1200 Ringe');
  await expect(page.locator('#entryRoundsSection')).toBeHidden();
  await expect(page.locator('#entryReportTitle')).toHaveText('Notiz');
  await goHome(page);

  // Nachweis: Arten wählbar, Siegerehrung als Zeile ohne Zählung
  await page.click('#homeTileProof');
  await expect(page.locator('#proofRecordCount')).toHaveText('2 Termine');
  await page.click('#btnOpenRecord');
  await visible(page, 'recordModal');
  await expect(page.locator('#recordCount')).toHaveText('2 Termine · + 1 Siegerehrung · 120 Schuss');
  await expect(page.locator('#recordTypes')).toContainText('Siegerehrung (1)');
  await page.uncheck('[data-record-type="dryfire"]');
  await expect(page.locator('#recordCount')).toHaveText('1 Termin · + 1 Siegerehrung · 120 Schuss');
  await page.check('[data-record-type="dryfire"]');
  await page.click('#btnRecordPreview');
  const sheet = page.locator('#recordSheet');
  await expect(sheet.locator('.tn-types')).toHaveText('1DryFire1Weiterbildung');
  await expect(sheet).not.toContainText('Summe:');
  await expect(sheet).toContainText('Landescup KK');
  await expect(sheet).toContainText('1124,5 / 1200');
  await expect(sheet).not.toContainText('1200 Ringe');
  await expect(sheet).not.toContainText('zählt nicht als Termin');
  await expect(sheet.locator('tr', { hasText: 'Kampfrichterkurs' })).toContainText('120');
});

test('IPSC-Bewerb: Hit Factor von Hand; Siegerehrung IPSC ohne Höchstwert', async ({ page }) => {
  await startWithType(page, 'competition');
  await expect(page.locator('#manualHitFactorWrap')).toBeHidden(); // Ringwertung: kein Hit Factor
  await page.selectOption('#selectScoringProfile', 'sp_ipsc');
  await visible(page, 'manualHitFactorWrap');
  await page.fill('#inputCompetitionName', 'Landesmeisterschaft IPSC');
  await page.fill('#inputManualHitFactor', '5,1234');
  await page.click('#tabBtnHits');
  await expect(page.locator('#ipscScoreSummary')).toContainText('Hit Factor 5,1234 (von Hand');
  await saveSession(page);

  // Siegerehrung mit IPSC: Hit Factor als Ergebnis, kein Höchstwert, kein Hit Factor von Hand
  await page.click('#tabBtnSetup');
  await page.click('#sessionTypeButtons [data-session-type="ceremony"]');
  await expect(page.locator('#sessionTypeButtons [data-session-type="ceremony"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#manualHitFactorWrap')).toBeHidden();
  await visible(page, 'awardResultWrap');
  await expect(page.locator('#awardMaxField')).toBeHidden();
  await goHome(page);

  await page.click('#homeTileLogbook');
  const entry = page.locator('#logbookList > button', { hasText: 'Landesmeisterschaft IPSC' });
  await expect(entry).toContainText('HF 5,1234');
  await entry.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('5,1234 (von Hand)');
});

test('Training ohne Ablauf: keine Treffer, Distanz bleibt, Schusszahl von Hand, Nachweis ohne Ablauf', async ({ page }) => {
  // Treffer vorhanden -> Häkchen entfernen erst nach Rückfrage
  await captureHits(page, ['9', '8']);
  await page.click('#tabBtnSetup');
  await expect(page.locator('#inputWithFormat')).toBeChecked();
  await visible(page, 'formatDetails');
  await expect(page.locator('#formatShotCountWrap')).toBeHidden();
  await page.click('#inputWithFormat');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmModal')).toContainText('2 eingetragene Treffer werden entfernt');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#inputWithFormat')).not.toBeChecked();
  await expect(page.locator('#editorTabs')).toBeHidden();
  await expect(page.locator('#formatDetails')).toBeHidden();
  await visible(page, 'formatShotCountWrap');
  await visible(page, 'distanceWrap');
  await visible(page, 'ammoBlock');
  await page.fill('#inputDistance', '25m');
  await page.fill('#inputFormatShotCount', '50');
  // Fallscheiben: Distanz auch ohne Ablauf
  await page.selectOption('#selectScoringProfile', 'sp_plates');
  await visible(page, 'distanceWrap');
  await expect(page.locator('#inputWithFormat')).not.toBeChecked();
  await saveSession(page);
  await goHome(page);

  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  const card = page.locator('#logbookList > button').first();
  await expect(card).toContainText('50 Schuss');
  await expect(card).toContainText('25m');
  await card.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRoundsSection')).toBeHidden();
  await expect(page.locator('#entryDetails')).toContainText('25m');
  await expect(page.locator('#entryDetails')).not.toContainText('Ablauf');
  await goHome(page);

  await page.click('#homeTileProof');
  await page.click('#btnOpenRecord');
  await visible(page, 'recordModal');
  await page.click('#btnRecordPreview');
  const row = page.locator('#recordSheet .tn-list tbody tr').first();
  await expect(row).toContainText('Fallscheiben');
  await expect(row).toContainText('25m');
  await expect(row).toContainText('50 Schuss');
  await expect(row).not.toContainText('×');
  await expect(row).not.toContainText('/');
});
