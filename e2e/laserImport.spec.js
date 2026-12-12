import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';
import { laserCsv, laserFiles, LASER_SESSIONS, LASER_SHOTS } from './laserCsv.js';
import { csv, SESSIONS } from './mantisCsv.js';

async function openLaser(page) {
  await openSettingsPage(page, 'features');
  await visible(page, 'backupFeaturesBody');
  await openFeature(page, 'featureLaser');
}

test('Laser Academy: eigene Funktion, neue Scheibe gemeldet, Tutorials übersprungen, Import und Eintrag', async ({ page }) => {
  await openLaser(page);
  await expect(page.locator('#featureLaser .master-summary')).toHaveText('Aus');
  await expect(page.locator('#laserImportCard')).toBeHidden(); // erst mit Laser Academy
  await page.locator('#toggleLaser').check({ force: true });
  await visible(page, 'laserImportCard');
  await expect(page.locator('#featureLaser .master-summary')).toHaveText('Aktiviert');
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
  await expect(page.locator('#laserNewTargets')).toContainText('Scheibe 12-15: aufgestellt in 1 Session (3 Schüsse)');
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

  // Laser-Bereich: Trefferbild der Ringscheibe, Scheibenwand, Zeit je Schuss
  await visible(page, 'entryLaserSection');
  await expect(page.locator('#entryPlot')).toBeHidden(); // Trefferbild von Hand bleibt aus
  await expect(page.locator('#entryLaserRuns button')).toHaveText(['Alle', '1 · Bullseye 5-Shot', '2 · Open Shooting - Multi-Target']);
  await expect(page.locator('#entryLaserPlotTarget circle[fill="#38bdf8"]')).toHaveCount(7);
  await expect(page.locator('#entryLaserPlotStats')).toContainText('7 Ringtreffer · Ø 9,3 · Treffpunkt');
  const sheets = page.locator('#entryLaserWallTargets svg');
  await expect(sheets).toHaveCount(3);
  await expect(sheets.nth(0)).toHaveAttribute('data-shots', '1'); // Formenscheibe
  await expect(sheets.nth(1)).toHaveAttribute('data-shots', '0'); // Zahlenscheibe (1 Treffer unklar)
  await expect(sheets.nth(2)).toHaveAttribute('data-shots', '7'); // Ringscheibe
  await expect(page.locator('#entryLaserLegend')).toHaveText(/7× Ringtreffer.*1× Formen\/Zahlen.*1× Scheibe unklar.*1× daneben.*1× nicht erkannt/);
  await expect(page.locator('#entryLaserTimesSvg rect')).toHaveCount(11);
  // nur Durchgang 1
  await page.click('#entryLaserRuns [data-laser-run="0"]');
  await expect(page.locator('#entryLaserRuns [data-laser-run="0"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#entryLaserPlotStats')).toContainText('5 Ringtreffer · Ø 9,2');
  await expect(page.locator('#entryLaserLegend')).toHaveText('5× Ringtreffer');
  await expect(page.locator('#entryLaserTimesSvg rect')).toHaveCount(5);

  // Editor zeigt die Laser-Zusatzwerte je Durchgang; Übung / Programm = Quelle
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await expect(page.locator('#inputCompetitionName')).toHaveValue('Laser Academy');
  await expect(page.locator('#sensorRuns [data-role="extra"]').nth(1))
    .toContainText('Laser-Academy-Import · 21 Punkte · 2 Ringtreffer, Ø 9,5 · 2× Formen/Zahlen · 1× daneben · 1× nicht erkannt · 3 m');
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
