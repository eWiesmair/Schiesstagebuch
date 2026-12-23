import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';
import { laserCsv, laserFiles, LASER_SESSIONS, LASER_SHOTS } from './laserCsv.js';
import { csv, mantisFiles, SESSIONS } from './mantisCsv.js';

async function openLaser(page) {
  await openSettingsPage(page, 'features');
  await visible(page, 'backupFeaturesBody');
  await openFeature(page, 'featureLaser');
}

test('Laser Academy: eigene Funktion, neue Scheibe gemeldet, Tutorials übersprungen, Import und Eintrag', async ({ page }) => {
  await openLaser(page);
  await expect(page.locator('#featureLaser .collapse-summary')).toHaveText('Aus');
  await expect(page.locator('#laserImportCard')).toBeHidden(); // erst mit Laser Academy
  await page.locator('#toggleLaser').check({ force: true });
  await visible(page, 'laserImportCard');
  await expect(page.locator('#featureLaser .collapse-summary')).toHaveText('Aktiviert');
  await expect(page.locator('#mantisImportCard')).toBeHidden(); // MantisX bleibt eigenständig aus

  // MantisX-Datei in der Laser-Karte: abgelehnt mit Hinweis auf die richtige Karte
  await page.setInputFiles('#inputLaserCsv', [csv('mx-sessions.csv', SESSIONS)]);
  await expect(page.locator('#toast')).toContainText('stammt aus MantisX');
  await expect(page.locator('#laserImportPreview')).toBeHidden();

  // nur die Session-Datei: Schuss-Datei fehlt
  await page.setInputFiles('#inputLaserCsv', [laserCsv('demo-sessions.csv', LASER_SESSIONS)]);
  await expect(page.locator('#laserImportHint')).toContainText('shots.csv fehlt');
  await expect(page.locator('#btnLaserImport')).toBeDisabled();

  await page.setInputFiles('#inputLaserCsv', [laserCsv('demo-shots.csv', LASER_SHOTS)]);
  await expect(page.locator('#laserImportFiles')).toContainText('4 Sessions');
  await expect(page.locator('#laserImportFiles')).toContainText('16 Schüsse');
  // neue Scheibe vor dem Import gemeldet, mit Umgang
  await visible(page, 'laserNewTargets');
  await expect(page.locator('#laserNewTargets')).toContainText('Scheibe 900-903: aufgestellt in 1 Session (3 Schüsse)');
  await expect(page.locator('#laserNewTargets')).toContainText('So wird importiert');
  // Tutorials standardmäßig übersprungen
  await expect(page.locator('#laserTutorialsLabel')).toHaveText('Tutorials überspringen (1)');
  await expect(page.locator('#inputLaserSkipTutorials')).toBeChecked();
  await expect(page.locator('#laserImportHint')).toContainText('2 neu');
  await page.locator('#inputLaserSkipTutorials').uncheck({ force: true });
  await expect(page.locator('#laserImportHint')).toContainText('3 neu');
  await page.locator('#inputLaserSkipTutorials').check({ force: true });
  const days = page.locator('#laserImportDays li');
  await expect(days).toHaveCount(2);
  await expect(days.nth(0)).toContainText('22.11.2026 · DryFire – neu, 1 Durchgang');
  await expect(days.nth(1)).toContainText('21.11.2026 · DryFire – neu, 2 Durchgänge');

  await page.click('#btnLaserImport');
  await expect(page.locator('#laserImportPreview')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Laser Academy importiert: 2 neu');

  // erneut: nichts zu tun
  await page.setInputFiles('#inputLaserCsv', laserFiles());
  await expect(page.locator('#laserImportHint')).toContainText('2 unverändert');
  await expect(page.locator('#btnLaserImport')).toBeDisabled();
  await page.click('#btnLaserImportCancel');
  await goHome(page);

  // Tagebuch: DryFire mit Ø Ring aus den Laser-Schüssen
  await page.click('#homeTileLogbook');
  const card = page.locator('#logbookList > button', { hasText: '21.11.2026' });
  await expect(card).toContainText('Ø Ring 9,3');
  await expect(card).toContainText('11 Schuss');
  await expect(card).toContainText('Laser Academy');
  await card.click();
  await visible(page, 'viewEntry');
  const details = page.locator('#entryDetails');
  await expect(details).toContainText('Laser-Punkte');
  await expect(details).toContainText('9,3 (7 Ringtreffer)');
  await expect(details).toContainText('Bullseye 5-Shot: 5 Schuss · 46 Punkte · Ring Ø 9,2 · 60 s Dauer');

  // Laser-Bereich: Scheibenwand, Zeit je Schuss
  await visible(page, 'entryLaserSection');
  await expect(page.locator('#entryPlot')).toBeHidden(); // Trefferbild von Hand bleibt aus
  await expect(page.locator('#entryLaserRuns')).toHaveCount(0); // keine Auswahl je Durchgang (Nutzerwunsch)
  await expect(page.locator('#entryLaserPlot')).toHaveCount(0); // kein eigenes Laser-Trefferbild (Nutzerwunsch)
  const sheets = page.locator('#entryLaserWallTargets svg');
  await expect(sheets).toHaveCount(3);
  await expect(sheets.nth(0)).toHaveAttribute('data-shots', '1'); // Formenscheibe
  await expect(sheets.nth(1)).toHaveAttribute('data-shots', '1'); // Zahlenscheibe (Feld näher als am Sechseck)
  await expect(sheets.nth(2)).toHaveAttribute('data-shots', '7'); // Ringscheibe
  await expect(page.locator('#entryLaserLegend')).toHaveText(/7× Ringtreffer.*2× Treffer.*1× daneben.*1× nicht erkannt/);
  await expect(page.locator('#entryLaserTimesSvg rect')).toHaveCount(11);

  // Editor zeigt die Laser-Zusatzwerte je Durchgang; Übung / Programm = Quelle
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#inputCompetitionName')).toHaveValue('Laser Academy');
  await expect(page.locator('#sensorRuns [data-role="extra"]').nth(1))
    .toContainText('Laser-Academy-Import · 21 Punkte · 2 Ringtreffer, Ø 9,5 · 2× Formen/Zahlen · 1× daneben · 1× nicht erkannt · 3 m');

  // Karte „Laser Academy“: ohne Ø Score, „Zeit ist“ und „+ Durchgang hinzufügen“
  await expect(page.locator('#sensorTitle')).toHaveText('Laser Academy');
  await expect(page.locator('#sensorCheckLabel')).toHaveText('Laser-Academy-Daten');
  await expect(page.locator('#sensorHint')).toContainText('CSV-Import der Laser Academy');
  const run = page.locator('#sensorRuns .sensor-run').first();
  await expect(run.locator('[data-field="shots"]')).toHaveValue('5');
  await expect(run.locator('[data-field="time"]')).toHaveValue('60');
  await expect(run.locator('label:visible')).toHaveText(['Schuss', 'Dauer (s)']);
  await expect(page.locator('#btnAddSensorRun')).toBeHidden();
  // Häkchen weg: Rückfrage nennt Laser Academy; ohne freigeschaltetes MantisX verschwindet die Karte
  await page.locator('#inputSensor').click();
  await expect(page.locator('#confirmModal')).toContainText('Laser-Academy-Daten entfernen?');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toast')).toContainText('Ohne Laser-Academy-Daten');
  await expect(page.locator('#sensorBlock')).toBeHidden();
});

test('Laser Academy und MantisX bleiben beim Bearbeiten getrennt: Verschieben nur im selben Programm', async ({ page }) => {
  await openLaser(page);
  await page.locator('#toggleLaser').check({ force: true });
  await page.setInputFiles('#inputLaserCsv', laserFiles());
  await page.click('#btnLaserImport');
  await expect(page.locator('#toast')).toContainText('Laser Academy importiert');
  await openFeature(page, 'featureMantis');
  await page.locator('#toggleMantis').check({ force: true });
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('MantisX importiert');

  const edit = async (date) => {
    await goHome(page);
    await page.click('#homeTileLogbook');
    await page.locator('#logbookList > button', { hasText: date }).click();
    await page.click('#btnEntryEdit');
    await visible(page, 'viewEditor');
  };
  // Laser-Eintrag: Ziel ist nur der andere Laser-Eintrag
  await edit('22.11.2026');
  await page.click('#btnSensorMoveRun');
  await expect(page.locator('#selectMoveRunTarget option')).toHaveText(['21.11.2026 · DryFire · 2 Durchgänge']);
  await expect(page.locator('#moveRunHint')).toContainText('nicht mit MantisX-Durchgängen');
  await page.click('#btnMoveRunCancel');
  // Neuer Eintrag mit denselben Einstellungen: ohne Häkchen (Laser-Durchgänge kommen nur aus dem Import)
  await page.click('#btnHeaderNewSession');
  await expect(page.locator('#toast')).toContainText('Neuer Eintrag gestartet');
  await expect(page.locator('#sensorTitle')).toHaveText('MantisX');
  await expect(page.locator('#inputSensor')).not.toBeChecked();

  // MantisX-Eintrag: Karte wie bisher, kein Laser-Eintrag als Ziel
  await edit('12.11.2026');
  await expect(page.locator('#sensorTitle')).toHaveText('MantisX');
  await expect(page.locator('#sensorCheckLabel')).toHaveText('MantisX-Daten (Score & Zeit)');
  await expect(page.locator('#sensorRuns .sensor-run').first().locator('label:visible')).toHaveCount(4);
  await visible(page, 'btnAddSensorRun');
  await page.click('#btnSensorMoveRun');
  await expect(page.locator('#selectMoveRunTarget option')).toHaveText(['30.10.2026 · Training · 1 Durchgang']);
});

test('Laser Academy: Laser-Datei in der MantisX-Karte wird abgelehnt', async ({ page }) => {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureMantis');
  await page.locator('#toggleMantis').check({ force: true });
  await page.setInputFiles('#inputMantisCsv', laserFiles());
  await expect(page.locator('#toast')).toContainText('stammt aus Laser Academy');
  await expect(page.locator('#mantisImportPreview')).toBeHidden();
});

// Einträge ändern bzw. Meta-Merker löschen, ohne die App (direkt in IndexedDB)
function editDb(page, { clearNames = false, dropFlag = false }) {
  return page.evaluate(({ clearNames, dropFlag }) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction(['sessions', 'meta'], 'readwrite');
      if (dropFlag) tx.objectStore('meta').delete('importNamesFilled');
      if (clearNames) {
        const all = tx.objectStore('sessions').getAll();
        all.onsuccess = () => all.result.forEach(s => tx.objectStore('sessions').put({ ...s, competitionName: '' }));
      }
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), { clearNames, dropFlag });
}

test('Laser Academy: Import-Name wird für ältere Einträge einmal nachgetragen, danach nie wieder', async ({ page }) => {
  await openLaser(page);
  await page.locator('#toggleLaser').check({ force: true });
  await page.setInputFiles('#inputLaserCsv', laserFiles());
  await page.click('#btnLaserImport');
  await expect(page.locator('#toast')).toContainText('Laser Academy importiert');
  const nameOf = async (date) => {
    await goHome(page);
    await page.click('#homeTileLogbook');
    await page.locator('#logbookList > button', { hasText: date }).click();
    await page.click('#btnEntryEdit');
    await visible(page, 'viewEditor');
    return page.locator('#inputCompetitionName');
  };

  // wie vor dieser Version: Einträge ohne Namen, Merker fehlt → beim Start nachgetragen
  await editDb(page, { clearNames: true, dropFlag: true });
  await page.reload();
  await visible(page, 'viewHome');
  await expect(await nameOf('21.11.2026')).toHaveValue('Laser Academy');
  // Suche findet die Einträge über den Namen
  await goHome(page);
  await page.click('#homeTileLogbook');
  await page.fill('#filterSearch', 'laser academy');
  await expect(page.locator('#logbookList > button')).toHaveCount(2);

  // später von Hand geleert: bleibt leer
  await editDb(page, { clearNames: true });
  await page.reload();
  await visible(page, 'viewHome');
  await expect(await nameOf('21.11.2026')).toHaveValue('');
});
