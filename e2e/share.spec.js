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
  await visible(page, 'sharedImportModal');
  await page.click('#btnSharedImportOk');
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
  await visible(page, 'sharedImportModal');
  await expect(page.locator('#sharedImportSource')).toHaveText(/^Datei · Stand \d{2}\.\d{2}\.\d{4}$/);
  await expect(page.locator('#sharedImportHint')).toContainText('auf den Stand der Datei gebracht');
  await expect(page.locator('#sharedImportCounts')).toHaveText('1 neu · 1 geändert');
  const changed = page.locator('#sharedImportList li[data-status="changed"]');
  await expect(changed).toContainText('Schießstand Nord');
  await expect(changed).toContainText('Stand Nord → Schießstand Nord');
  await expect(page.locator('#btnSharedImportOk')).toHaveText('Übernehmen (2)'); // neue und geänderte vorausgewählt
  await page.click('#sharedImportCats [data-category="ammo"]');
  await expect(page.locator('#sharedImportCounts')).toHaveText('1 gleich');
  await expect(page.locator('#sharedImportList input[type="checkbox"]')).toBeDisabled();
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toast')).toContainText('Stammdaten: 1 neu, 1 aktualisiert');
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

// Vorlage der App: nur online; kommt in der Testumgebung (lokale Datei) von der GitHub-Seite → abgefangen
const TEMPLATE_URL = /\/vorlagen\/stammdaten\.json$/;
const TEMPLATE = {
  app: 'SchiessTagebuch', kind: 'stammdaten', schemaVersion: 1, exportedAt: '2026-12-11T10:00:00.000Z',
  customRanges: [{ id: 'r_t1', name: 'Stand Nord', city: 'Linz', phone: '0732 1' }, { id: 'r_t2', name: 'Stand West' }],
  clubs: [{ id: 'c_t1', name: 'SV Vorlage', city: 'Wels' }]
};

test('Vorlage laden: Vorschau mit Auswahl, nur angehakte Datensätze werden übernommen', async ({ page }) => {
  await openSettingsPage(page, 'data');
  await importFile(page, '#inputImportJson', FULL_BACKUP);
  await visible(page, 'sharedImportModal');
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('1');

  await page.route(TEMPLATE_URL, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(TEMPLATE) }));
  await openCard(page, 'backupImport');
  await page.click('#btnLoadMasterTemplate');
  await visible(page, 'sharedImportModal');
  await expect(page.locator('#sharedImportSource')).toHaveText('Vorlage · Stand 11.12.2026');
  await expect(page.locator('#sharedImportHint')).toContainText('auf den Stand der Vorlage gebracht');
  await expect(page.locator('#sharedImportCats [data-category="ranges"]')).toHaveText('Schießstände 2/2');
  await expect(page.locator('#sharedImportList li[data-status="changed"]')).toContainText('Telefon');
  // geänderten eigenen Stand nicht übernehmen
  await page.locator('#sharedImportList li[data-status="changed"] input').uncheck();
  await expect(page.locator('#sharedImportCats [data-category="ranges"]')).toHaveText('Schießstände 1/2');
  await page.click('#sharedImportCats [data-category="clubs"]');
  // eigener Verein fehlt in der Vorlage: nur Info, bleibt
  await expect(page.locator('#sharedImportCounts')).toHaveText('1 neu · 1 nur auf diesem Gerät');
  const onlyHere = page.locator('#sharedImportList li[data-status="onlyLocal"]');
  await expect(onlyHere).toContainText('SV Linz');
  await expect(onlyHere).toContainText('Nur hier');
  await expect(onlyHere).toContainText('fehlt in der Vorlage');
  await expect(onlyHere.locator('input')).toBeDisabled();
  await page.click('#btnSharedImportNone');
  await expect(page.locator('#btnSharedImportOk')).toHaveText('Übernehmen (1)');
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toast')).toContainText('Stammdaten: 1 neu, 0 aktualisiert');
  await expect(page.locator('#backupCountRanges')).toHaveText('2');
  await expect(page.locator('#backupCountClubs')).toHaveText('1'); // Verein der Vorlage nicht übernommen

  // Ohne Internet bzw. ungültige Vorlage: Hinweis, nichts geändert
  // (Netzfehler/404 selbst nicht hier: der Browser meldet sie als Konsolenfehler)
  await page.context().setOffline(true);
  await page.click('#btnLoadMasterTemplate');
  await expect(page.locator('#toast')).toContainText('Vorlage nur mit Internet abrufbar.');
  await page.context().setOffline(false);
  await page.unroute(TEMPLATE_URL);
  await page.route(TEMPLATE_URL, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ sessions: [] }) }));
  await page.click('#btnLoadMasterTemplate');
  await expect(page.locator('#toast')).toContainText('Vorlage ist ungültig.');
  await expect(page.locator('#sharedImportModal')).toBeHidden();
});
