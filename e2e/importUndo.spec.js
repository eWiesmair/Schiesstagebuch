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
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('2');
  await expect(page.locator('#backupCountWeapons')).toHaveText('1');
}

test('JSON-Backup: „Rückgängig“ im Hinweis legt neue Einträge in den Papierkorb und nimmt Stammdaten zurück', async ({ page }) => {
  await importBackup(page);
  await expect(page.locator('#toastText')).toHaveText('Import: 2 neu, 0 aktualisiert');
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
  await expect(page.locator('#backupImport .master-summary')).toHaveText('Rückgängig möglich');
  await openCard(page, 'backupImport');
  await visible(page, 'importUndoBox');
  await expect(page.locator('#importUndoInfo')).toContainText('JSON-Backup · 2 neu, 1 Stammdaten-Änderung');

  await page.click('#btnImportUndo');
  await expect(page.locator('#confirmMessage')).toContainText('1 neuer Eintrag kommt in den Papierkorb.');
  await expect(page.locator('#confirmMessage')).toContainText('1 Datensatz wurde seit dem Import bearbeitet und bleibt so.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toastText')).toHaveText('Import rückgängig gemacht · 1 im Papierkorb · 1 bearbeitete blieben');
  await expect(page.locator('#importUndoBox')).toBeHidden();
  await expect(page.locator('#backupImport .master-summary')).toBeHidden();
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
