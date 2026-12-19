import { captureHits, enableMantis, expect, goHome, openFeature, saveSession, openSettingsPage, test, visible } from './helpers.js';

// Diese Tests bauen auf den eingebauten Standard-Wertungsmodi und -Scheiben auf (neue App startet ohne)
test.use({ masterData: 'defaults' });

// Neuer Eintrag mit gewählter Art (Setup ist nach „Erfassen“ offen)
async function startWithType(page, type) {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.click(`#sessionTypeButtons [data-session-type="${type}"]`);
  await expect(page.locator(`#sessionTypeButtons [data-session-type="${type}"]`)).toHaveAttribute('aria-checked', 'true');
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
  await visible(page, 'distanceWrap'); // Distanz wie beim Bewerb
  await page.click('#distChips [data-dist="50m"]');
  await expect(page.locator('#inputDistance')).toHaveValue('50m');
  await expect(page.locator('#competitionNameLabel')).toContainText('Cup');
  await expect(page.locator('#awardResultLabel')).toContainText('Gesamtringe');
  await page.fill('#inputCompetitionName', 'Landescup KK');
  await page.fill('#inputPlacement', '2');
  await page.fill('#inputParticipants', '31');
  await visible(page, 'awardMaxField');
  await expect(page.locator('#awardMaxLabel')).toContainText('von max. Ringe');
  await page.fill('#inputAwardResult', '1124,5');
  await page.fill('#inputAwardMax', '1200');
  await visible(page, 'shotCountWrap');
  await visible(page, 'shotCountHint'); // zählt nicht in die Schuss-Summen
  await page.fill('#inputShotCount', '30');
  await page.fill('#inputCompetitionReport', 'Vier Runden, Streichresultat.');
  await expect(page.locator('#headerSummaryBadge')).toHaveText('Platz 2 von 31');
  // Ziffern landen nicht als Treffer
  await page.locator('#viewEditor').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('9');
  await saveSession(page);
  await goHome(page);

  // DryFire: Waffe ja, Munition nein; keine Karte Wertung; MantisX erst nach Freischalten in den Einstellungen
  await startWithType(page, 'dryfire');
  await expect(page.locator('#editorTabs')).toBeHidden();
  await visible(page, 'weaponCard');
  await expect(page.locator('#ammoBlock')).toBeHidden();
  await expect(page.locator('#scoringCard')).toBeHidden();
  await expect(page.locator('#sensorBlock')).toBeHidden(); // MantisX in den Einstellungen aus
  await expect(page.locator('#resultCard')).toBeHidden();
  await visible(page, 'notesCard');
  await expect(page.locator('#competitionReportLabel')).toHaveText('Notiz');
  await page.fill('#inputCompetitionName', 'Ziehen & erster Schuss');
  await saveSession(page);
  await goHome(page);

  // Weiterbildung: Waffe und Schusszahl von Hand, keine Munition/Treffer
  await startWithType(page, 'course');
  await visible(page, 'weaponCard');
  await expect(page.locator('#ammoBlock')).toBeHidden();
  await visible(page, 'shotCountWrap');
  await expect(page.locator('#scoringCardTitle')).toHaveText('Schuss');
  await expect(page.locator('#scoringProfileWrap')).toBeHidden();
  await expect(page.locator('#resultCard')).toBeHidden();
  await page.fill('#inputCompetitionName', 'Kampfrichterkurs');
  await page.fill('#inputShotCount', '120');
  await saveSession(page);
  await goHome(page);

  // Zurück zu Training: Tabs wieder da
  await startWithType(page, 'training');
  await visible(page, 'editorTabs');
  await visible(page, 'scoringCard');
  await visible(page, 'scoringProfileWrap');
  await expect(page.locator('#scoringCardTitle')).toHaveText('Wertung');
  await expect(page.locator('#sensorBlock')).toBeHidden(); // MantisX in den Einstellungen aus
  await expect(page.locator('#resultCard')).toBeHidden();
  await expect(page.locator('#notesCard')).toBeHidden();
  await goHome(page);

  // Startseite: Siegerehrung zählt nicht als Termin
  await expect(page.locator('#homeProofInfo')).toHaveText('2 Termine in 12 Mon.');
  await expect(page.locator('#homeKpiTermine')).toHaveText('2');

  // Tagebuch & Eintrag-Ansicht
  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  await expect(page.locator('#logbookList > button')).toHaveCount(3);
  const ceremony = page.locator('#logbookList > button', { hasText: 'Landescup KK' });
  await expect(ceremony).toContainText('Siegerehrung');
  await expect(ceremony).toContainText('2 / 31');
  await expect(ceremony).toContainText('50m');
  await page.click('#btnToggleFilters');
  await page.selectOption('#filterType', 'course');
  await expect(page.locator('#logbookList > button')).toHaveCount(1);
  await page.selectOption('#filterType', '');
  await ceremony.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('1124,5 / 1200 Ringe');
  await expect(page.locator('#entryDetails')).toContainText('30 Schuss');
  await expect(page.locator('#entryDetails dt', { hasText: 'Distanz' })).toBeVisible();
  await expect(page.locator('#entryDetails')).toContainText('50m');
  await expect(page.locator('#entryRoundsSection')).toBeHidden();
  await expect(page.locator('#entryReportTitle')).toHaveText('Notiz');
  await goHome(page);

  // Nachweis: Arten wählbar, Siegerehrung als Zeile ohne Zählung (ihre Schüsse zählen mit)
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

test('DryFire mit MantisX: Übung aus der Vorschlagsliste unter dem Feld wählen', async ({ page }) => {
  await enableMantis(page);
  await startWithType(page, 'dryfire');
  await page.check('#inputSensor');
  const drill = page.locator('#sensorRuns .sensor-run').first().locator('[data-field="drill"]');
  await drill.click();
  await drill.pressSequentially('open');
  const list = page.locator('#sensorRuns #suggestList');
  await expect(list).toBeVisible();
  await list.getByRole('option', { name: 'Open Training' }).click();
  await expect(drill).toHaveValue('Open Training');
  await expect(page.locator('#suggestList')).toHaveCount(0);
});

test('DryFire mit MantisX: Durchgänge, Summen, Tagebuch', async ({ page }) => {
  await enableMantis(page);
  await startWithType(page, 'dryfire');
  await visible(page, 'sensorBlock');
  await expect(page.locator('#sensorRunsWrap')).toBeHidden();
  await page.check('#inputSensor');
  await visible(page, 'sensorRunsWrap');
  const rows = page.locator('#sensorRuns .sensor-run');
  await expect(rows).toHaveCount(1); // erster Durchgang ist sofort da

  await rows.nth(0).locator('[data-field="drill"]').fill('Holster-Ziehen-Analyse');
  await rows.nth(0).locator('[data-field="shots"]').fill('5');
  await rows.nth(0).locator('[data-field="time"]').fill('3,01');
  await rows.nth(0).locator('[data-field="timeKind"]').selectOption('draw');
  await page.click('#btnAddSensorRun');
  await rows.nth(1).locator('[data-field="drill"]').fill('Open Training');
  await rows.nth(1).locator('[data-field="shots"]').fill('11');
  await rows.nth(1).locator('[data-field="score"]').fill('85,3');
  await rows.nth(1).locator('[data-field="time"]').fill('56,3');
  await rows.nth(1).locator('[data-field="timeKind"]').selectOption('duration');
  await page.click('#btnAddSensorRun');
  await rows.nth(2).locator('[data-field="drill"]').fill('Nur Schießhand');
  await rows.nth(2).locator('[data-field="shots"]').fill('10');
  await rows.nth(2).locator('[data-field="score"]').fill('83,5');
  await page.click('#btnAddSensorRun'); // leer – wird nicht gespeichert
  await expect(rows).toHaveCount(4);

  const summary = page.locator('#sensorSummary');
  await expect(summary).toContainText('84,4');
  await expect(summary).toContainText('26');
  await expect(summary).toContainText('3,01 s');
  await expect(page.locator('#headerSummaryBadge')).toHaveText('Ø Score 84,4');
  await saveSession(page);

  // Abwählen entfernt die Durchgänge erst nach Rückfrage
  await page.click('#inputSensor');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmModal')).toContainText('3 eingetragene Durchgänge werden entfernt');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#inputSensor')).toBeChecked();
  await goHome(page);

  await page.click('#homeTileLogbook');
  const card = page.locator('#logbookList > button', { hasText: 'DryFire' });
  await expect(card).toContainText('Ø 84,4');
  await expect(card).toContainText('26 Schuss');
  await card.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('Open Training: 11 Schuss · Score 85,3 · 56,3 s Dauer');
  await expect(page.locator('#entryDetails')).toContainText('26 (trocken)');
});

test('Training mit MantisX (scharf): Häkchen, Durchgänge zusätzlich zu den Treffern', async ({ page }) => {
  await enableMantis(page);
  await captureHits(page, ['9', 'T']);
  await page.click('#tabBtnSetup');
  await page.check('#inputSensor');
  await visible(page, 'sensorRunsWrap');
  const run = page.locator('#sensorRuns .sensor-run').first();
  await run.locator('[data-field="drill"]').fill('Open Training');
  await run.locator('[data-field="shots"]').fill('24');
  await run.locator('[data-field="score"]').fill('89,9');
  await run.locator('[data-field="time"]').fill('420');
  await expect(page.locator('#sensorSummary')).toContainText('89,9');
  await expect(page.locator('#sensorHint')).toContainText('zusätzlich zu den Treffern');

  // Häkchen weg: erst nach Rückfrage
  await page.click('#inputSensor'); // Häkchen bleibt bis zur Bestätigung gesetzt
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmModal')).toContainText('MantisX-Daten entfernen?');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#inputSensor')).toBeChecked();
  await visible(page, 'sensorRunsWrap');

  // Wechsel zum Bewerb (ohne MantisX): Rückfrage nennt die Durchgänge
  await page.click('#sessionTypeButtons [data-session-type="competition"]');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmModal')).toContainText('1 MantisX-Durchgang wird entfernt');
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#sessionTypeButtons [data-session-type="training"]')).toHaveAttribute('aria-checked', 'true');

  await saveSession(page);
  await goHome(page);
  await page.click('#homeTileLogbook');
  const card = page.locator('#logbookList > button').first();
  await expect(card).toContainText('MantisX Ø 89,9');
  await card.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('Open Training: 24 Schuss · Score 89,9 · 420 s Dauer');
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
  await expect(page.locator('#sessionTypeButtons [data-session-type="ceremony"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#manualHitFactorWrap')).toBeHidden();
  await visible(page, 'awardResultWrap');
  await expect(page.locator('#awardMaxField')).toBeHidden();
  await expect(page.locator('#distanceWrap')).toBeHidden(); // IPSC: keine Distanz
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
  await expect(page.locator('#shotCountWrap')).toBeHidden();
  await page.click('#inputWithFormat');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmModal')).toContainText('2 eingetragene Treffer werden entfernt');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#inputWithFormat')).not.toBeChecked();
  await expect(page.locator('#editorTabs')).toBeHidden();
  await expect(page.locator('#formatDetails')).toBeHidden();
  await visible(page, 'shotCountWrap');
  await visible(page, 'distanceWrap');
  await visible(page, 'ammoBlock');
  await page.fill('#inputDistance', '25m');
  await page.fill('#inputShotCount', '50');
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

test('Bewerb ohne Ablauf: Gesamtergebnis und Höchstwert von Hand wie bei der Siegerehrung', async ({ page }) => {
  await startWithType(page, 'competition');
  await expect(page.locator('#awardResultWrap')).toBeHidden();
  await page.click('#inputWithFormat');
  await expect(page.locator('#inputWithFormat')).not.toBeChecked();
  await visible(page, 'awardResultWrap');
  await visible(page, 'awardMaxField');
  await expect(page.locator('#awardResultLabel')).toContainText('Gesamtringe');
  await page.fill('#inputCompetitionName', 'Pokal ohne Ablauf');
  await page.fill('#inputAwardResult', '548');
  await page.fill('#inputAwardMax', '600');
  await page.fill('#inputShotCount', '60');
  await saveSession(page);
  await goHome(page);

  await page.click('#homeTileLogbook');
  const card = page.locator('#logbookList > button', { hasText: 'Pokal ohne Ablauf' });
  await expect(card).toContainText('548 / 600 Ringe');
  await expect(card).toContainText('60 Schuss');
  await card.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('548 / 600 Ringe');
  await goHome(page);

  // Ablauf wieder festlegen: Ergebnis kommt aus den Treffern, Feld verschwindet
  await startWithType(page, 'competition');
  await page.click('#inputWithFormat');
  await page.fill('#inputAwardResult', '500');
  await page.click('#inputWithFormat');
  await expect(page.locator('#inputWithFormat')).toBeChecked();
  await expect(page.locator('#awardResultWrap')).toBeHidden();
  await page.click('#inputWithFormat');
  await expect(page.locator('#inputAwardResult')).toHaveValue('');
});

test('Tagebuch: am selben Tag nach Titel sortiert (Runde 4 über Runde 3), Siegerehrung nach den Bewerben', async ({ page }) => {
  for (const [type, name] of [['competition', 'extraBewerb - Runde 4'], ['ceremony', 'extraBewerb'], ['competition', 'extraBewerb - Runde 3']]) {
    await startWithType(page, type);
    await page.fill('#inputCompetitionName', name);
    await saveSession(page);
    await goHome(page);
  }
  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  const cards = page.locator('#logbookList > button');
  await expect(cards.nth(0)).toContainText('Siegerehrung');
  await expect(cards.nth(1)).toContainText('Runde 4');
  await expect(cards.nth(2)).toContainText('Runde 3');
  await page.click('#btnToggleFilters');
  await page.selectOption('#filterSort', 'date_asc');
  await expect(cards.nth(0)).toContainText('Runde 3');
  await expect(cards.nth(1)).toContainText('Runde 4');
  await expect(cards.nth(2)).toContainText('Siegerehrung');
});

test('Setup: Art-Auswahl in 3 Spalten, feste Kartenfolge, MantisX nur nach Freischalten', async ({ page }) => {
  await page.click('#homeTileEditor');
  await visible(page, 'panelSetup');
  // Reihenfolge spaltenweise: Training/DryFire, Bewerb/Siegerehrung, Weiterbildung – ohne Beschreibungstext
  const options = page.locator('#sessionTypeButtons button');
  await expect(options).toHaveText(['Training', 'DryFire', 'Bewerb', 'Siegerehrung', 'Weiterbildung']);
  await expect(page.locator('#sessionTypeButtons')).toHaveAttribute('role', 'radiogroup');
  const box = async (type) => page.locator(`#sessionTypeButtons [data-session-type="${type}"]`).boundingBox();
  const [training, dryfire, competition, ceremony, course] = await Promise.all(
    ['training', 'dryfire', 'competition', 'ceremony', 'course'].map(box));
  expect(dryfire.x).toBeCloseTo(training.x, 0);
  expect(dryfire.y).toBeGreaterThan(training.y);
  expect(ceremony.x).toBeCloseTo(competition.x, 0);
  expect(ceremony.y).toBeGreaterThan(competition.y);
  expect(competition.x).toBeGreaterThan(training.x);
  expect(course.x).toBeGreaterThan(competition.x);
  expect(course.y).toBeCloseTo(training.y, 0);

  // Kartenfolge Bewerb: Allgemein → Waffe → Wertung → Ergebnis → Notiz
  await page.click('#sessionTypeButtons [data-session-type="competition"]');
  const top = async (id) => (await page.locator(`#${id}`).boundingBox()).y;
  const order = await Promise.all(['competitionFields', 'weaponCard', 'scoringCard', 'resultCard', 'notesCard'].map(top));
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  await expect(page.locator('#competitionReportLabel')).toHaveText('Bewerbsbericht');

  // MantisX: Standard aus, nach dem Freischalten Karte bei Training und DryFire
  await page.click('#sessionTypeButtons [data-session-type="training"]');
  await expect(page.locator('#sensorBlock')).toBeHidden();
  await goHome(page);
  await enableMantis(page);
  await page.click('#homeTileEditor');
  await visible(page, 'confirmModal'); // Art wurde geändert: ungespeichert
  await page.click('#btnConfirmOk'); // Verwerfen & neu (Training)
  await visible(page, 'sensorBlock');
  await page.check('#inputSensor');
  await page.locator('#sensorRuns [data-field="drill"]').first().fill('Open Training');
  await page.click('#sessionTypeButtons [data-session-type="competition"]');
  await page.click('#btnConfirmCancel'); // Bewerb hat kein MantisX: Rückfrage abbrechen

  // Wieder ausschalten: der offene Eintrag mit MantisX-Daten zeigt die Karte weiterhin
  await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureMantis');
  await page.locator('#toggleMantis').uncheck({ force: true });
  await goHome(page);
  await page.click('#homeTileEditor');
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmCancel'); // Fortsetzen
  await visible(page, 'sensorBlock');
  await expect(page.locator('#inputSensor')).toBeChecked();
  // Abwählen (nach Rückfrage): Karte verschwindet sofort, da MantisX ausgeschaltet ist
  await page.click('#inputSensor'); // Häkchen bleibt bis zur Bestätigung gesetzt
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#sensorBlock')).toBeHidden();
});

test('Setup: Karten auf-/zuklappbar mit Kurzinfo, ohne Infozeilen; neuer Eintrag wieder alles offen', async ({ page }) => {
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.click('#sessionTypeButtons [data-session-type="competition"]');
  // Infozeilen entfallen, Ablauf kurz
  for (const id of ['rangeInfo', 'profileInfo', 'distChipsHint', 'formatHint', 'competitionReportHint', 'weaponInfo']) {
    await expect(page.locator(`#${id}`)).toHaveCount(0);
  }
  await expect(page.locator('#competitionNameLabel')).toHaveText('Name des Bewerbs');
  await expect(page.locator('#formatSummary')).toHaveText(/^\d+ × \d+ = \d+ Schuss$/);

  // Standard: alle offen, Stammdaten-Knopf im Kopf, keine Pille
  for (const id of ['generalCard', 'weaponCard', 'scoringCard', 'resultCard', 'notesCard']) {
    await expect(page.locator(`#${id}Body`)).toBeVisible();
    await expect(page.locator(`#${id} .collapse-summary`)).toBeHidden();
  }
  await expect(page.locator('#weaponCard [data-goto-master="weapons"]')).toBeVisible();

  // Zuklappen: Körper weg, Pille mit Kurzinfo, Stammdaten-Knopf weg
  await page.fill('#inputPlacement', '3');
  await page.fill('#inputParticipants', '17');
  await page.click('#generalCard .collapse-toggle');
  await page.click('#weaponCard .collapse-toggle');
  await page.click('#resultCard .collapse-toggle');
  await expect(page.locator('#generalCardBody')).toBeHidden();
  await expect(page.locator('#generalCard .collapse-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#generalCard .collapse-summary')).toContainText('Bewerb · ');
  await expect(page.locator('#weaponCard .collapse-summary')).toHaveText('Keine Waffe');
  await expect(page.locator('#weaponCard [data-goto-master="weapons"]')).toBeHidden();
  await expect(page.locator('#resultCard .collapse-summary')).toHaveText('Platz 3 / 17');

  // Wechsel Treffer ↔ Setup: bleibt zu
  await page.click('#tabBtnHits');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#generalCardBody')).toBeHidden();
  await expect(page.locator('#scoringCardBody')).toBeVisible();

  // Wieder aufklappen
  await page.click('#resultCard .collapse-toggle');
  await expect(page.locator('#resultCardBody')).toBeVisible();
  await expect(page.locator('#resultCard .collapse-summary')).toBeHidden();

  // Speichern und neuer Eintrag: alles wieder offen
  await saveSession(page);
  await goHome(page);
  await page.click('#homeTileEditor');
  await expect(page.locator('#generalCardBody')).toBeVisible();
  await expect(page.locator('#weaponCardBody')).toBeVisible();
});
