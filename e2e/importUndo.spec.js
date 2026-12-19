// E4: Schnappschuss vor jedem Import mit „Rückgängig“ (Hinweis + Zeile unter Daten & Sicherung → Importieren)
import { expect, openCard, openSettingsPage, test, visible } from './helpers.js';

const T = '2026-12-10T10:00:00.000Z';
const entry = (id, date) => ({ id, date, createdAt: T, updatedAt: T, weaponName: 'Testpistole', rounds: [['9', '10']] });
const backup = {
  app: 'SchiessTagebuch', schemaVersion: 1,
  customWeapons: [{ id: 'w_test', name: 'Testpistole', caliber: '9 mm Luger' }],
  sessions: [entry('imp-1', '2026-12-01'), entry('imp-2', '2026-12-02')]
};
const file = (data) => ({ name: 'import.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });

// IndexedDB direkt lesen: Einträge und Papierkorb (IDs)
const readDb = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('SchiessTagebuchDB');
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction(['sessions', 'trash', 'meta']);
    const s = tx.objectStore('sessions').getAllKeys();
    const t = tx.objectStore('trash').getAllKeys();
    const u = tx.objectStore('meta').get('importUndo');
    tx.oncomplete = () => { req.result.close(); resolve({ sessions: s.result, trash: t.result, undo: u.result ? u.result.value : null }); };
    tx.onerror = () => reject(tx.error);
  };
}));

async function importBackup(page) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await page.setInputFiles('#inputImportJson', file(backup));
  await visible(page, 'sharedImportModal');
  await expect(page.locator('#sharedImportTitle')).toHaveText('Backup einspielen');
  await expect(page.locator('#btnSharedImportOk')).toHaveText('Übernehmen (3)'); // 2 Einträge + 1 Waffe, alle neu
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('2');
  await expect(page.locator('#backupCountWeapons')).toHaveText('1');
}

test('JSON-Backup: „Rückgängig“ im Hinweis legt neue Einträge in den Papierkorb und nimmt Stammdaten zurück', async ({ page }) => {
  await importBackup(page);
  await expect(page.locator('#toastText')).toHaveText('Backup: 3 neu, 0 aktualisiert');
  await expect(page.locator('#toastAction')).toHaveText('Rückgängig');
  expect((await readDb(page)).undo).toMatchObject({ label: 'JSON-Backup', added: 2, updated: 0 });

  await page.click('#toastAction');
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmTitle')).toHaveText('Import rückgängig machen?');
  await expect(page.locator('#confirmMessage')).toContainText('2 neue Einträge kommen in den Papierkorb.');
  await expect(page.locator('#confirmMessage')).toContainText('Stammdaten und Einstellungen bekommen den alten Stand.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toastText')).toHaveText('Import rückgängig gemacht · 2 im Papierkorb');
  await expect(page.locator('#toastAction')).toBeHidden();

  await expect(page.locator('#backupCountSessions')).toHaveText('0');
  await expect(page.locator('#backupCountWeapons')).toHaveText('0');
  const db = await readDb(page);
  expect(db.sessions).toEqual([]);
  expect(db.trash.sort()).toEqual(['imp-1', 'imp-2']);
  expect(db.undo).toBeNull();
});

test('Rückgängig später unter Importieren: bearbeitete Einträge bleiben, Zeile verschwindet danach', async ({ page }) => {
  await importBackup(page);
  // Einen importierten Eintrag „nachträglich bearbeiten“ (direkt in der Datenbank), dann neu laden
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      const st = tx.objectStore('sessions');
      const get = st.get('imp-2');
      get.onsuccess = () => st.put({ ...get.result, notes: 'später ergänzt', updatedAt: '2026-12-11T10:00:00.000Z' });
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.reload();
  await openSettingsPage(page, 'data');
  await expect(page.locator('#backupImport .collapse-summary')).toHaveText('Rückgängig möglich');
  await openCard(page, 'backupImport');
  await visible(page, 'importUndoBox');
  await expect(page.locator('#importUndoInfo')).toContainText('JSON-Backup · 2 neu, 1 Stammdaten-Änderung');

  await page.click('#btnImportUndo');
  await expect(page.locator('#confirmMessage')).toContainText('1 neuer Eintrag kommt in den Papierkorb.');
  await expect(page.locator('#confirmMessage')).toContainText('1 Datensatz wurde seit dem Import bearbeitet und bleibt so.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toastText')).toHaveText('Import rückgängig gemacht · 1 im Papierkorb · 1 bearbeitete blieben');
  await expect(page.locator('#importUndoBox')).toBeHidden();
  await expect(page.locator('#backupImport .collapse-summary')).toBeHidden();
  expect((await readDb(page)).sessions).toEqual(['imp-2']);
});

test('Stammdaten-Datei: Rückgängig nimmt übernommene Munition zurück', async ({ page }) => {
  const shared = {
    app: 'SchiessTagebuch', kind: 'stammdaten', schemaVersion: 1,
    customAmmo: [{ id: 'ammo_test', manufacturer: 'Testhersteller', product: 'Übung', caliber: '.22 LR' }]
  };
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await page.setInputFiles('#inputImportJson', file(shared));
  await visible(page, 'sharedImportModal');
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toastText')).toHaveText('Stammdaten: 1 neu, 0 aktualisiert');
  await expect(page.locator('#backupCountAmmo')).toHaveText('1');
  expect((await readDb(page)).undo).toMatchObject({ label: 'Stammdaten-Datei', records: 1 });
  await page.click('#toastAction');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#backupCountAmmo')).toHaveText('0');
});

// Abgleich-Dialog: anderer Abgleich einer vorhandenen Kombination im Backup – von Hand wählen
const point = (id, use = true) => ({ id, date: '2026-12-02', distanceM: 100, upMrad: 2.5, use });
const combo = (truing, dope) => ({
  id: 'cmb_test', name: 'KK-Test · Probeoptik', weaponId: 'w_kk', caliber: '.22 lr', opticId: 'opt_test', ammoId: 'ammo_kk', zeroDistanceM: 50, dope, truing
});
const deviceState = { app: 'SchiessTagebuch', schemaVersion: 1, sessions: [], customCombos: [combo({ kind: 'v0', v0: 312.4, at: '2026-12-02', points: 2 }, [point('dp_1'), point('dp_2')])] };
// Backup-Format 2: Änderungszeit der Kombination später als die dieses Geräts → „Backup neuer“
const otherDevice = () => ({
  app: 'SchiessTagebuch', schemaVersion: 2, sessions: [],
  changedAt: { 'combo:cmb_test': new Date(Date.now() + 60_000).toISOString() },
  customCombos: [combo({ kind: 'v0', v0: 309.8, at: '2026-12-16', points: 2, prev: { kind: 'v0', v0: 312.4, at: '2026-12-02', points: 2 } },
    [point('dp_1'), point('dp_2', false), point('dp_3')])]
});
const readCombo = (page) => page.evaluate(() => new Promise((resolve) => {
  const req = indexedDB.open('SchiessTagebuchDB');
  req.onsuccess = () => {
    const get = req.result.transaction('meta').objectStore('meta').get('customCombos');
    get.onsuccess = () => { req.result.close(); resolve(get.result.value[0]); };
  };
}));

async function importBoth(page) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await page.setInputFiles('#inputImportJson', file(deviceState));
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#backupCountCombos')).toHaveText('1');
  await page.setInputFiles('#inputImportJson', file(otherDevice()));
  await visible(page, 'sharedImportModal');
  await expect(page.locator('#sharedImportTitle')).toHaveText('Backup einspielen');
  await expect(page.locator('#sharedImportCats [data-category="customCombos"]')).toHaveAttribute('aria-selected', 'true');
  const row = page.locator('#sharedImportList li');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('KK-Test · Probeoptik');
  await expect(row).toContainText('Backup neuer');
  await expect(row).toContainText('V0 312,4 m/s (02.12.2026)');
  await expect(row).toContainText('V0 309,8 m/s (16.12.2026)');
  await expect(row).toContainText('2 von 2');
  await expect(row).toContainText('1 von 2');
  await expect(row).toContainText('1 neuer Messpunkt kommt in jedem Fall dazu.');
  await expect(row.locator('input[type=checkbox]')).toBeChecked(); // Backup neuer → vorausgewählt
  return row;
}

test('Abgleich-Dialog: neuerer Abgleich aus dem Backup gewählt – Abgleich und Häkchen kommen mit', async ({ page }) => {
  await importBoth(page);
  await expect(page.locator('#btnSharedImportOk')).toHaveText('Übernehmen (1)');
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toastText')).toHaveText('Backup: 0 neu, 1 aktualisiert');
  await expect(page.locator('#toastAction')).toHaveText('Rückgängig');
  const c = await readCombo(page);
  expect(c.truing).toMatchObject({ v0: 309.8, at: '2026-12-16', prev: { v0: 312.4 } });
  expect(c.dope.map(p => [p.id, p.use])).toEqual([['dp_1', true], ['dp_2', false], ['dp_3', true]]);
});

test('Abgleich-Dialog: Häkchen weg – Abgleich dieses Geräts bleibt, neuer Messpunkt kommt trotzdem dazu', async ({ page }) => {
  const row = await importBoth(page);
  await row.locator('input[type=checkbox]').uncheck();
  await expect(page.locator('#btnSharedImportOk')).toHaveText('Nur Ergänzungen übernehmen');
  await expect(page.locator('#btnSharedImportOk')).toBeEnabled();
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toastText')).toContainText('Backup: 0 neu, 0 aktualisiert');
  const c = await readCombo(page);
  expect(c.truing.v0).toBe(312.4);
  expect(c.dope.map(p => [p.id, p.use])).toEqual([['dp_1', true], ['dp_2', true], ['dp_3', true]]);
});
