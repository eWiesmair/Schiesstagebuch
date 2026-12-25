import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

test('Start zeigt den Home-Screen', async ({ page }) => {
  await expect(page.locator('#homeEditorInfo')).toHaveText('Neuer Eintrag');
  for (const id of ['homeTileEditor', 'homeTileLogbook', 'homeTileMaster', 'homeTileStats', 'homeTileProof', 'homeTileBackup']) {
    await visible(page, id);
  }
  await expect(page.locator('section[aria-labelledby="homeGroupEval"] .home-row')).toContainText(['Tagebuch', 'Analyse', 'Nachweis']);
  await expect(page.locator('#homeRecent')).toBeHidden(); // ohne Einträge kein „Zuletzt“
  await expect(page.locator('#homeKpiEntries')).toHaveText('0');
  await expect(page.locator('#homeBackupBadge')).toBeHidden();
});

test('Startseite: Kennzahlen und „Zuletzt“ öffnen den Eintrag, „Zurück“ führt zur Startseite', async ({ page }) => {
  for (const keys of [['9', 'T', '8'], ['7', '7']]) {
    await captureHits(page, keys);
    await saveSession(page);
    await goHome(page);
  }
  await expect(page.locator('#homeKpiEntries')).toHaveText('2');
  await expect(page.locator('#homeKpiShots')).toHaveText('5');
  await expect(page.locator('#homeKpiTermine')).toHaveText('1'); // gleicher Tag, gleicher Stand = ein Termin
  await expect(page.locator('#homeStatsInfo')).toHaveText('Trend: noch 4 Einträge');
  await expect(page.locator('#homeStatsTitle')).toContainText('ohne Distanz');
  await visible(page, 'homeTrendSpark');

  const rows = page.locator('#homeRecentList > button');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('14 / '); // zuletzt gespeichert zuerst
  await expect(rows.first()).toContainText('Training');
  await rows.first().click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryBack');
  await visible(page, 'viewHome');

  await page.click('#homeRecentAll');
  await visible(page, 'viewLogbook');
  await page.locator('#logbookList > button').first().click();
  await page.click('#btnEntryBack');
  await visible(page, 'viewLogbook'); // aus dem Tagebuch geöffnet: zurück ins Tagebuch

  await goHome(page);
  await page.click('#homeTrendLink');
  await visible(page, 'viewStats');
});

test('Training erfassen, speichern und nach Neuladen im Tagebuch öffnen', async ({ page }) => {
  await captureHits(page, ['9', 'T', '8', 'X', '7']);
  await expect(page.locator('#roundsList')).toContainText('R01');
  await saveSession(page);
  await expect(page.locator('#sessionStatusText')).not.toContainText('Neuer Eintrag');

  await page.reload();
  await visible(page, 'viewHome');
  await expect(page.locator('#homeLogbookInfo')).toContainText('1 Eintrag');

  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  await expect(page.locator('#logbookList')).toContainText('44');
  await page.locator('#logbookList > *').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('10 Runden × 5 Schuss');

  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
});

test('Alle Treffer leeren: Rückfrage, dann Rückgängig im Hinweis', async ({ page }) => {
  await captureHits(page, ['9', 'T', '8']);
  const hits = () => page.evaluate(() => {
    const draft = JSON.parse(localStorage.getItem('schiesstagebuch_draft_v3'));
    return draft.state.rounds.flat().filter(Boolean);
  });
  await expect.poll(hits).toEqual(['9', '10', '8']);
  await page.click('#btnClearAll');
  await expect(page.locator('#confirmTitle')).toHaveText('Alle Treffer leeren?');
  await expect(page.locator('#btnConfirmOk')).toHaveText('Treffer leeren');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toastText')).toHaveText('Treffer geleert');
  await expect.poll(hits).toEqual([]);
  await page.click('#toastAction');
  await expect(page.locator('#toastText')).toHaveText('Treffer wiederhergestellt');
  await expect.poll(hits).toEqual(['9', '10', '8']);
});

test('Tagebuch-Suche filtert die Einträge', async ({ page }) => {
  await captureHits(page, ['9']);
  await saveSession(page);
  await goHome(page);
  await page.click('#homeTileLogbook');
  await expect(page.locator('#logbookList > *')).toHaveCount(1);
  await page.fill('#filterSearch', 'gibt es nicht');
  await expect(page.locator('#logbookList > *')).toHaveCount(0);
  await visible(page, 'logbookEmptyState');
});

test('Analyse zeigt Kennzahlen, Disziplin und Verlauf', async ({ page }) => {
  for (const keys of [['9', '9'], ['T', 'T']]) {
    await captureHits(page, keys);
    await saveSession(page);
    await goHome(page);
  }
  await page.click('#homeTileStats');
  await visible(page, 'viewStats');
  await expect(page.locator('#kpiSessions')).toHaveText('2');
  await expect(page.locator('#disciplineList button')).toHaveCount(1); // gleiche Waffe, Distanz, Scheibe
  await page.click('#disciplineList button');
  await visible(page, 'statsDetail');
  await expect(page.locator('#trendChartContainer .chart-point')).toHaveCount(2);
});

test('Bearbeiten aus der Ansicht: Zurück-Button und nach dem Speichern zurück zur Ansicht', async ({ page }) => {
  await captureHits(page, ['9', '8']);
  await saveSession(page);
  // Neu erfasster Eintrag: kein Zurück-Button
  await expect(page.locator('#btnEditorBack')).toBeHidden();
  await goHome(page);
  await page.click('#homeTileLogbook');
  await page.locator('#logbookList > *').first().click();
  await visible(page, 'viewEntry');

  // Ohne Änderung: Zurück führt direkt zur Ansicht
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await visible(page, 'btnEditorBack');
  await page.click('#btnEditorBack');
  await visible(page, 'viewEntry');

  // Mit ungespeicherter Änderung: Rückfrage, Verwerfen stellt den gespeicherten Stand wieder her
  await page.click('#btnEntryEdit');
  await page.keyboard.press('7');
  await page.click('#btnEditorBack');
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRounds')).toContainText('17'); // 9 + 8 unverändert

  // Ändern (erster Schuss 9 → 7) und speichern: zurück in der Ansicht mit neuem Stand, Zurück führt ins Tagebuch
  await page.click('#btnEntryEdit');
  await page.keyboard.press('7');
  await saveSession(page);
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRounds')).toContainText('15');
  await page.click('#btnEntryBack');
  await visible(page, 'viewLogbook');
});

test('Zielscheibe: N/A = Schuss nicht gewertet (Taste und Tastatur N)', async ({ page }) => {
  await captureHits(page, ['9', 'N', '8']);
  await expect(page.locator('#keypadGrid button', { hasText: 'N/A' })).toHaveCount(1);
  await page.locator('#keypadGrid button', { hasText: 'N/A' }).click();
  await expect(page.locator('#uiRoundRow_0')).toContainText('N/A');
  await expect(page.locator('#uiRoundRow_0')).toContainText('17');
  await saveSession(page);
  await goHome(page);
  await page.click('#homeTileLogbook');
  await page.locator('#logbookList > *').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryRounds')).toContainText('N/A');
  await expect(page.locator('#entryRoundsSummary')).toContainText('2 Schuss gewertet');
});
