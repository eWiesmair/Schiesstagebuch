import fs from 'node:fs';
import { expect, openCard, openSettingsPage, test, visible } from './helpers.js';

// Gepflegter Stand („Vereinswart“): vollständiges Backup mit Stammdaten, Waffe, Schütze und einem Training
const FULL_BACKUP = {
  customRanges: [{ id: 'r_nord', name: 'Stand Nord', city: 'Linz', distances: ['25m'] }],
  customAmmo: [{ id: 'a_sb', manufacturer: 'S&B', caliber: '9×19', bulletWeight: '124', bulletType: 'FMJ' }],
  clubs: [{ id: 'c_sv', name: 'SV Linz', memberNo: '0815', licenseNo: 'L-1', city: 'Linz' }],
  customWeapons: [{ id: 'w_g', name: 'Glock 17', icon: 'pistol', calibers: ['9×19'] }],
  shooterProfile: { name: 'Max Muster' },
  sessions: [{
    id: 's1', date: '2026-11-02', createdAt: '2026-11-02T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z',
    weaponName: 'Glock 17', location: 'Stand Nord', rangeId: 'r_nord', rounds: [['9', '10']]
  }]
};

async function openShare(page) {
  await openSettingsPage(page, 'data');
  await openCard(page, 'backupShare');
}

// Datei als Puffer übergeben (Pfade mit Umlauten aus dem Testtitel kommen bei setInputFiles leer an)
async function importFile(page, input, data) {
  await page.setInputFiles(input, { name: 'import.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
}

test('Nur Stammdaten speichern: Export nur der Auswahl, gemeinsamer Import ergänzt und aktualisiert', async ({ page }) => {
  await openShare(page);
  await expect(page.locator('#btnExportShared')).toBeDisabled(); // noch keine Stammdaten

  await importFile(page, '#inputImportJson', FULL_BACKUP);
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('1');
  // Datenbanken → Lokal zeigt alle Stammdaten (auch Vereine und Schütze)
  for (const [id, text] of [['Weapons', '1'], ['Ammo', '1'], ['Profiles', /^\d+$/], ['Shooter', 'erfasst'], ['Clubs', '1'], ['Ranges', '1'], ['Authority', '0']]) {
    await expect(page.locator(`#backupCount${id}`)).toHaveText(text);
  }
  await expect(page.locator('#shareCountRanges')).toHaveText('1');
  await expect(page.locator('#shareCountAmmo')).toHaveText('1');
  await expect(page.locator('#btnExportShared')).toContainText('Stammdaten speichern');
  await expect(page.locator('#btnExportJson')).toContainText('Backup speichern');
  // beide Speichern-Knöpfe gleich breit
  const shareBox = await page.locator('#btnExportShared').boundingBox();
  await openCard(page, 'backupJson');
  const jsonBox = await page.locator('#btnExportJson').boundingBox();
  expect(Math.round(jsonBox.width)).toBe(Math.round(shareBox.width));
  await expect(page.locator('#inputImportShared')).toHaveCount(0); // ein Import-Knopf für Backup und Stammdaten

  // Export: Schießstände, Munition und Vereine – keine Trainings, Waffen, Schützendaten, Mitgliedsnummern
  await page.check('input[name="shareCategory"][value="clubs"]');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportShared')]);
  expect(download.suggestedFilename()).toMatch(/^SchiessTagebuch_Stammdaten_\d{4}-\d{2}-\d{2}\.json$/);
  const shared = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  expect(shared.kind).toBe('stammdaten');
  expect(Object.keys(shared)).toEqual(expect.arrayContaining(['customRanges', 'customAmmo', 'clubs']));
  ['sessions', 'customWeapons', 'shooterProfile', 'authorityLog', 'scoringProfiles'].forEach(k => expect(shared).not.toHaveProperty(k));
  expect(shared.clubs[0]).toMatchObject({ name: 'SV Linz', memberNo: '', licenseNo: '' });

  // Gepflegte Datei: Stand umbenannt, neuer Stand → Vorschau und Übernahme
  shared.customRanges[0].name = 'Schießstand Nord';
  shared.customRanges.push({ id: 'r_sued', name: 'Stand Süd' });
  await importFile(page, '#inputImportJson', shared); // erkennt die Stammdaten-Datei am Inhalt
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmMessage')).toContainText('Schießstände: 1 neu, 1 aktualisiert');
  await expect(page.locator('#confirmMessage')).toContainText('Munition: 1 unverändert');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#shareCountRanges')).toHaveText('2');

  // Eigene Mitgliedsnummer bleibt, Training folgt der Umbenennung
  const meta = await page.evaluate(() => new Promise((resolve) => {
    indexedDB.open('SchiessTagebuchDB').onsuccess = (e) => {
      const req = e.target.result.transaction('meta').objectStore('meta').get('clubs');
      req.onsuccess = () => resolve(req.result.value);
    };
  }));
  expect(meta[0]).toMatchObject({ memberNo: '0815', licenseNo: 'L-1' });
  await page.click('#btnHeaderHome');
  await page.click('#homeTileLogbook');
  await expect(page.locator('#logbookList')).toContainText('Schießstand Nord');

  // Erneuter Import derselben Datei: nichts zu tun
  await page.click('#btnHeaderHome');
  await openShare(page);
  await importFile(page, '#inputImportJson', shared);
  await expect(page.locator('#toast')).toContainText('bereits aktuell');
});
