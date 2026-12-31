import fs from 'node:fs';
import { APP_URL, expect, goHome, openFeature, saveSession, openSettingsPage, test, visible, startEmpty, newItem } from './helpers.js';
import { csv, mantisFiles, SESSIONS, SHOTS } from './mantisCsv.js';

async function openFeatures(page) {
  await openSettingsPage(page, 'features');
  await visible(page, 'backupFeaturesBody');
  await openFeature(page, 'featureMantis');
}

test('MantisX-CSV-Import: Vorschau mit Waffe, Import, erneuter Import ohne Änderung', async ({ page }) => {
  // Waffe in den Stammdaten (Zuordnung über den Namen)
  await page.click('#homeTileMaster');
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'Muster P1');
  await page.click('#btnWeaponFormSave');
  await goHome(page);

  await openFeatures(page);
  await expect(page.locator('#mantisImportCard')).toBeHidden(); // erst mit MantisX
  await page.locator('#toggleMantis').check({ force: true });
  await visible(page, 'mantisImportCard');

  // nur die Schuss-Datei: Session-Datei fehlt
  await page.setInputFiles('#inputMantisCsv', [csv('demo-shots.csv', SHOTS)]);
  await expect(page.locator('#mantisImportHint')).toContainText('sessions.csv fehlt');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();

  await page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS)]);
  await expect(page.locator('#mantisImportFiles')).toContainText('3 Sessions');
  await expect(page.locator('#mantisImportFiles')).toContainText('6 Schüsse');
  const select = page.locator('#mantisImportWeapons select');
  await expect(select).toHaveCount(1);
  await expect(select.locator('option:checked')).toHaveText('Muster P1');
  await expect(page.locator('#mantisImportHint')).toContainText('2 neu');
  const days = page.locator('#mantisImportDays li');
  await expect(days).toHaveCount(2);
  await expect(days.nth(0)).toContainText('12.11.2026 · DryFire · Muster P1 – neu, 2 Durchgänge');
  await expect(days.nth(1)).toContainText('30.10.2026 · Training · Muster P1 – neu, 1 Durchgang');

  await page.click('#btnMantisImport');
  await expect(page.locator('#mantisImportPreview')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');

  // erneut: nichts zu tun
  await page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS), csv('demo-shots.csv', SHOTS)]);
  await expect(page.locator('#mantisImportHint')).toContainText('2 unverändert');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
  await page.click('#btnMantisImportCancel');
  await expect(page.locator('#mantisImportPreview')).toBeHidden();
  await goHome(page);

  // Tagebuch: DryFire mit Ø aus den Einzelschüssen (Session-Score 0,0), Ziehzeit und Fehlerbildern
  await page.click('#homeRecentAll');
  const card = page.locator('#logbookList > button', { hasText: 'DryFire' });
  await expect(card).toContainText('Ø 82,4');
  await expect(card).toContainText('4 Schuss');
  await card.click();
  await visible(page, 'viewEntry');
  const details = page.locator('#entryDetails');
  await expect(details).toContainText('Muster P1');
  await expect(details).toContainText('Holster-Ziehen-Analyse: 2 Schuss · Score 83,3 · 2,77 s Ziehzeit · Ø 3,15 s');
  await expect(details).toContainText('Ø Ziehzeit');
  await expect(details).toContainText('Fehlerbilder');

  // Einzelschüsse: je Durchgang eine aufklappbare Tabelle (bei zwei Durchgängen zugeklappt)
  await visible(page, 'entryMantisSection');
  await expect(page.locator('#entryMantisSummary')).toHaveText('4 Schuss · 2 Durchgänge');
  const runs = page.locator('#entryMantisRuns [data-mantis-run]');
  await expect(runs).toHaveCount(2);
  await expect(runs.nth(0).locator('[data-mantis-toggle]')).toContainText('Nur Schießhand');
  await expect(runs.nth(0).locator('[data-mantis-toggle]')).toContainText('2 Schuss · Ø 81,5 · 1× Guter Schuss');
  await expect(runs.nth(0).locator('[data-mantis-body]')).toBeHidden();
  await runs.nth(1).locator('[data-mantis-toggle]').click();
  const holster = runs.nth(1).locator('[data-mantis-body]');
  await expect(holster).toBeVisible();
  await expect(holster.locator('th')).toHaveText(['#', 'Score', 'Fehlerbild', 'Split', 'Ziehzeit', 'Winkel']);
  await expect(holster.locator('[data-mantis-shot]')).toHaveCount(2);
  await expect(holster.locator('[data-mantis-shot]').nth(0)).toHaveText(/1\s*89,1\s*Handballen drückt\s*2,77 s\s*2,77 s\s*58,4°/);
  await runs.nth(1).locator('[data-mantis-toggle]').click();
  await expect(holster).toBeHidden();

  // Editor zeigt die Zusatzwerte je Durchgang
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#sensorRuns [data-role="extra"]').nth(1)).toContainText('MantisX-Import · Ø Ziehzeit 3,15 s');
});

test('MantisX-CSV-Import: nach dem Import geändert, entfernt oder gelöscht → nicht erneut importiert', async ({ page }) => {
  await openFeatures(page);
  await page.locator('#toggleMantis').check({ force: true });
  const importFiles = () => page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS), csv('demo-shots.csv', SHOTS)]);
  await importFiles();
  await expect(page.locator('#mantisImportHint')).toContainText('2 neu');
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');
  await goHome(page);

  // MantisX-Fehler ausbessern: „live fire“ war Trockentraining → Training auf DryFire umstellen
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: '30.10.2026' }).click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await page.click('#sessionTypeButtons [data-session-type="dryfire"]');
  await saveSession(page);
  await goHome(page);

  // 12.11.: einen Durchgang entfernen
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: '12.11.2026' }).click();
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(2);
  await page.locator('#sensorRuns [data-action="remove"]').first().click();
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(1);
  await page.click('#toastAction'); // Rückgängig
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(2);
  await page.locator('#sensorRuns [data-action="remove"]').first().click();
  await expect(page.locator('#toastText')).toHaveText('Durchgang entfernt');
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(1);
  await saveSession(page);
  await goHome(page);

  await openFeatures(page);
  await importFiles();
  await expect(page.locator('#mantisImportHint')).toContainText('Vorschau: 2 unverändert');
  const days = page.locator('#mantisImportDays li');
  await expect(days.nth(0)).toContainText('12.11.2026 · DryFire – bereits importiert (1 entfernt)');
  await expect(days.nth(1)).toContainText('30.10.2026 · DryFire – bereits importiert');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
  await page.click('#btnMantisImportCancel');
  await goHome(page);

  // Eintrag löschen und Papierkorb leeren: wird trotzdem nicht erneut angelegt
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: '30.10.2026' }).click();
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewLogbook');
  await goHome(page);
  await openSettingsPage(page, 'trash');
  await page.click('#btnEmptyTrash');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#btnEmptyTrash')).toBeDisabled();
  await goHome(page);
  await openFeatures(page);
  await importFiles();
  await expect(page.locator('#mantisImportHint')).toContainText('Vorschau: 2 unverändert');
  await expect(days.nth(1)).toContainText('30.10.2026 · Training – bereits importiert, gelöscht');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
});

test('MantisX: gelöschte Sessions und Einstellungen stehen im JSON-Backup – nach dem Einspielen auf einem neuen Gerät nicht erneut importiert', async ({ page, browser }) => {
  await openFeatures(page);
  await page.locator('#toggleMantis').check({ force: true });
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');
  await goHome(page);
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: '30.10.2026' }).click();
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewLogbook');
  await goHome(page);

  await openSettingsPage(page, 'file');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  const file = await download.path();
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(backup.sessions).toHaveLength(1);
  expect(backup.mantisDeletedIds).toEqual(['10000100']);
  expect(backup.settings).toMatchObject({ mantisEnabled: true });
  expect(backup.settings).not.toHaveProperty('afterSaveOffer'); // entfernte Einstellung

  // Neues Gerät (leerer Speicher): Backup wiederherstellen, dann denselben MantisX-Export wählen
  const context2 = await browser.newContext();
  const page2 = await context2.newPage();
  await page2.goto(APP_URL);
  await startEmpty(page2);
  await page2.click('#homeTileBackup');
  await page2.setInputFiles('#inputImportJson', file);
  await page2.locator('#sharedImportModal').waitFor();
  await page2.click('#sharedImportCats [data-category="settings"]');
  await expect(page2.locator('#sharedImportList li[data-status="new"]')).toContainText('MantisX');
  await page2.click('#sharedImportCats [data-category="info"]');
  await expect(page2.locator('#sharedImportList li')).toContainText('Gelöschte MantisX-Sessions');
  await expect(page2.locator('#sharedImportList li')).toContainText('+1 ID');
  await page2.click('#btnSharedImportOk');
  await expect(page2.locator('#toast')).toContainText('Backup: 2 neu'); // Eintrag + Einstellung MantisX
  // Erneut einspielen: nichts Neues (auch nicht die Löschliste)
  await page2.setInputFiles('#inputImportJson', file);
  await expect(page2.locator('#toast')).toContainText('Das Backup enthält keine neuen Daten');
  await goHome(page2);
  await openFeatures(page2);
  // MantisX kam mit dem Backup (Einstellung war auf dem neuen Gerät noch nicht gesetzt)
  await expect(page2.locator('#toggleMantis')).toBeChecked();
  await visible(page2, 'mantisImportCard');
  await page2.setInputFiles('#inputMantisCsv', mantisFiles());
  await expect(page2.locator('#mantisImportHint')).toContainText('Vorschau: 2 unverändert');
  await expect(page2.locator('#mantisImportDays li').nth(1)).toContainText('30.10.2026 · Training – bereits importiert, gelöscht');
  await expect(page2.locator('#btnMantisImport')).toBeDisabled();
  await context2.close();
});

// MantisX-Import (DryFire 12.11. mit 2 Durchgängen, Training 30.10. mit 1) und DryFire im Editor öffnen
async function importAndEditDryfire(page) {
  await openFeatures(page);
  await page.locator('#toggleMantis').check({ force: true });
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');
  await goHome(page);
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: 'DryFire' }).click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#btnEntryMoveRun')).toHaveCount(0); // nicht mehr in der Ansicht
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(2);
}

test('Durchgang verschieben: im Editor von DryFire ins Training, erneuter CSV-Import legt ihn nicht doppelt an', async ({ page }) => {
  await importAndEditDryfire(page);
  await visible(page, 'btnSensorMoveRun');
  await expect(page.locator('#btnSensorMoveRun')).toBeEnabled();
  await expect(page.locator('#sensorMoveHint')).toBeHidden();
  await page.click('#btnSensorMoveRun');
  await visible(page, 'moveRunModal');
  await expect(page.locator('#selectMoveRun option')).toHaveCount(2);
  const runValue = await page.locator('#selectMoveRun option', { hasText: 'Nur Schießhand' }).getAttribute('value');
  await page.selectOption('#selectMoveRun', runValue);
  await expect(page.locator('#selectMoveRunTarget option')).toHaveCount(1);
  await expect(page.locator('#selectMoveRunTarget option:checked')).toHaveText('30.10.2026 · Training · 1 Durchgang');
  await page.click('#btnMoveRunOk');
  await expect(page.locator('#moveRunModal')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Verschoben nach 30.10.2026 · Training');
  // Editor sofort auf dem neuen Stand, ohne offene Änderungen
  await expect(page.locator('#sensorRuns .sensor-run')).toHaveCount(1);
  await expect(page.locator('#sensorRuns [data-field="drill"]')).toHaveValue('Holster-Ziehen-Analyse');
  await expect(page.locator('#sessionStatusText')).toContainText('Gespeichert');
  await expect(page.locator('#btnSensorMoveRun')).toBeEnabled();

  // zurück zur Ansicht der Quelle: neuer Stand
  await page.click('#btnEditorBack');
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).not.toContainText('Nur Schießhand');
  await expect(page.locator('#entryDetails')).toContainText('Holster-Ziehen-Analyse');

  await page.click('#btnEntryBack');
  await page.locator('#logbookList > button', { hasText: 'Training' }).click();
  await expect(page.locator('#entryDetails')).toContainText('Durchgang 2');
  await expect(page.locator('#entryDetails')).toContainText('Nur Schießhand');
  await goHome(page);

  // erneuter Import: alles schon da (der verschobene Durchgang zählt im Training)
  await openFeatures(page);
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  await expect(page.locator('#mantisImportHint')).toContainText('2 unverändert');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
});

test('Durchgang verschieben: im Editor gesperrt bei ungespeicherten Änderungen und bei neuem Eintrag', async ({ page }) => {
  await importAndEditDryfire(page);
  await expect(page.locator('#btnSensorMoveRun')).toBeEnabled();

  // Änderung → gesperrt mit Hinweis
  await page.getByRole('textbox', { name: 'Datum' }).fill('2026-11-13');
  await expect(page.locator('#viewEditor')).toContainText('Geändert 13.11.');
  await expect(page.locator('#btnSensorMoveRun')).toBeDisabled();
  await expect(page.locator('#sensorMoveHint')).toHaveText('Ungespeicherte Änderungen vorhanden. Speichere sie vor dem Verschieben.');

  // Speichern hebt die Sperre auf (zurück in der Ansicht, erneut bearbeiten)
  await saveSession(page);
  await visible(page, 'viewEntry');
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#btnSensorMoveRun')).toBeEnabled();
  await expect(page.locator('#sensorMoveHint')).toBeHidden();

  // Neuer Eintrag aus der Vorlage (noch nicht gespeichert) mit eingetragenem Durchgang: gesperrt, „Erst speichern“
  await goHome(page);
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: 'DryFire' }).click();
  await page.click('#btnEntryTemplate');
  await visible(page, 'viewEditor');
  if (!(await page.locator('#inputSensor').isChecked())) await page.locator('#inputSensor').check();
  if (!(await page.locator('#sensorRuns .sensor-run').count())) await page.click('#btnAddSensorRun');
  await expect(page.locator('#sensorMoveWrap')).toBeHidden(); // noch kein Durchgang eingetragen
  await page.locator('#sensorRuns [data-field="drill"]').first().fill('Neu');
  await expect(page.locator('#btnSensorMoveRun')).toBeDisabled();
  await expect(page.locator('#sensorMoveHint')).toHaveText('Speichere den Eintrag vor dem Verschieben.');
});

test('MantisX-CSV-Import: Einzelschüsse bei schon importierten Durchgängen nachtragen', async ({ page }) => {
  await openFeatures(page);
  await page.locator('#toggleMantis').check({ force: true });
  // zuerst nur die Session-Liste (Stand wie vor dem Einzelschuss-Import: keine Einzelschüsse)
  await page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS)]);
  await expect(page.locator('#mantisImportHint')).toContainText('ohne Ziehzeiten, Fehlerbilder und Einzelschüsse');
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');

  // mit Schuss-Datei: nur die Einzelschüsse kommen dazu
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  await expect(page.locator('#mantisImportHint')).toContainText('2 ergänzt · Einzelschüsse bei 3 Durchgängen nachgetragen');
  const days = page.locator('#mantisImportDays li');
  await expect(days.nth(0)).toContainText('12.11.2026 · DryFire – bereits importiert, Einzelschüsse bei 2 Durchgängen nachgetragen');
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('Einzelschüsse bei 3 Durchgängen nachgetragen');

  // danach nichts mehr zu tun
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  await expect(page.locator('#mantisImportHint')).toContainText('2 unverändert');
  await page.click('#btnMantisImportCancel');
  await goHome(page);

  // Training (ein Durchgang): Tabelle gleich offen
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: 'Training' }).click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryMantisSummary')).toHaveText('2 Schuss · 1 Durchgang');
  const body = page.locator('#entryMantisRuns [data-mantis-body]');
  await expect(body).toBeVisible();
  await expect(body.locator('[data-mantis-shot]')).toHaveCount(2);
  await expect(body.locator('[data-mantis-shot]').nth(1)).toContainText('Guter Schuss');
});

test('MantisX-Import rückgängig: neue Einträge entfernt (ohne Papierkorb), derselbe Import ist danach wieder möglich', async ({ page }) => {
  await openFeatures(page);
  await page.locator('#toggleMantis').check({ force: true });
  await page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS), csv('demo-shots.csv', SHOTS)]);
  await expect(page.locator('#mantisImportHint')).toContainText('2 neu');
  await page.click('#btnMantisImport');
  await expect(page.locator('#toastText')).toContainText('MantisX importiert: 2 neu');
  await page.click('#toastAction');
  await expect(page.locator('#confirmMessage')).toContainText('2 neue Einträge werden entfernt (die Datei lässt sich danach erneut importieren).');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toastText')).toHaveText('Import rückgängig gemacht · 2 entfernt');

  // IDs nicht als „gelöscht“ gemerkt: dieselben Dateien lassen sich erneut importieren
  await page.setInputFiles('#inputMantisCsv', [csv('demo-sessions.csv', SESSIONS), csv('demo-shots.csv', SHOTS)]);
  await expect(page.locator('#mantisImportHint')).toContainText('2 neu');
});
