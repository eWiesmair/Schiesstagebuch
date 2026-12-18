import { captureHits, expect, goHome, openSettingsPage, saveSession, test, visible } from './helpers.js';

// Diese Tests bauen auf den eingebauten Standard-Wertungsmodi und -Scheiben auf (neue App startet ohne)
test.use({ masterData: 'defaults' });

async function openBackupSection(page, id) {
  await openSettingsPage(page, 'cleanup');
  await visible(page, `${id}Body`);
}

// Änderungsprotokoll (Journal) aus IndexedDB lesen: Kopf (meta) + eine Zeile je Datensatz (Store „journal“)
const readJournal = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('SchiessTagebuchDB');
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction(['meta', 'journal']);
    const head = tx.objectStore('meta').get('syncJournalHead');
    const rows = tx.objectStore('journal').getAll();
    tx.oncomplete = () => {
      req.result.close();
      if (!head.result) { resolve(null); return; }
      const entries = Object.fromEntries(rows.result.map(({ k, ...e }) => [k, e]));
      resolve({ ...head.result.value, entries });
    };
    tx.onerror = () => reject(tx.error);
  };
}));

const sessionEntry = (journal) => {
  const key = Object.keys((journal && journal.entries) || {}).find(k => k.startsWith('session:'));
  return key ? journal.entries[key] : null;
};

test('Papierkorb: Eintrag löschen, wiederherstellen und Änderungsprotokoll', async ({ page }) => {
  await captureHits(page, ['9', 'T']);
  await saveSession(page);
  await expect.poll(async () => sessionEntry(await readJournal(page))).toMatchObject({ r: expect.any(Number) });
  const journal = await readJournal(page);
  expect(journal.deviceId).toBeTruthy();
  // Standard-Wertungsmodi sind als Stammdaten erfasst
  expect(Object.keys(journal.entries)).toContain('profile:sp_rings');

  // Löschen aus der Ansicht → Papierkorb
  await goHome(page);
  await page.click('#homeTileLogbook');
  await page.locator('#logbookList > *').first().click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryDelete');
  await expect(page.locator('#confirmMessage')).toContainText('Papierkorb');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewLogbook');
  await expect(page.locator('#logbookList > *')).toHaveCount(0);
  await expect.poll(async () => sessionEntry(await readJournal(page))).toMatchObject({ d: expect.any(String) });

  // Papierkorb zeigt den Eintrag – auch nach dem Neuladen
  await page.reload();
  await visible(page, 'viewHome');
  await openBackupSection(page, 'backupCleanup');
  await expect(page.locator('#backupCleanup .collapse-summary')).toHaveText('Papierkorb: 1 Eintrag');
  await expect(page.locator('#trashList > *')).toHaveCount(1);
  await expect(page.locator('#trashList')).toContainText('noch 30 Tage');
  await page.locator('#trashList button', { hasText: 'Wiederherstellen' }).click();
  await expect(page.locator('#trashList > *')).toHaveCount(0);
  await visible(page, 'trashEmpty');
  await expect(page.locator('#backupCountSessions')).toHaveText('1');
  await expect.poll(async () => sessionEntry(await readJournal(page)).d).toBeUndefined();

  await goHome(page);
  await expect(page.locator('#homeLogbookInfo')).toContainText('1 Eintrag');

  // Löschen mit „Rückgängig“ im Hinweis: Eintrag sofort zurück, Papierkorb wieder leer
  await page.click('#homeTileLogbook');
  await page.locator('#logbookList > *').first().click();
  await page.click('#btnEntryDelete');
  await expect(page.locator('#confirmMessage')).toContainText('Danach kurz rückgängig machbar.');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toastText')).toHaveText('Eintrag in den Papierkorb verschoben');
  await page.click('#toastAction');
  await expect(page.locator('#toastText')).toHaveText('Eintrag wiederhergestellt');
  await expect(page.locator('#logbookList > *')).toHaveCount(1);
  await expect.poll(async () => sessionEntry(await readJournal(page)).d).toBeUndefined();
  await goHome(page);
  await openBackupSection(page, 'backupCleanup');
  await visible(page, 'trashEmpty');
});

test('Eintrag im Editor löschen und rückgängig: Editor zeigt ihn wieder als gespeichert', async ({ page }) => {
  await captureHits(page, ['9', 'T']);
  await saveSession(page);
  await page.click('#btnDeleteCurrentSession');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#btnDeleteCurrentSession')).toBeHidden();
  await page.click('#toastAction');
  await expect(page.locator('#toastText')).toHaveText('Eintrag wiederhergestellt');
  await expect(page.locator('#btnDeleteCurrentSession')).toBeVisible();
  await expect(page.locator('#btnSaveAsCopy')).toBeVisible();
});

test('Papierkorb: Tagebuch leeren, endgültig löschen und Papierkorb leeren', async ({ page }) => {
  for (const keys of [['9'], ['8'], ['7']]) {
    await captureHits(page, keys);
    await saveSession(page);
    await goHome(page);
  }
  await openBackupSection(page, 'backupCleanup');
  await page.click('#btnWipeDatabase');
  await expect(page.locator('#confirmMessage')).toContainText('Alle 3 Einträge');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('0');
  await expect(page.locator('#trashList > *')).toHaveCount(3);

  // Rückgängig holt alle zurück, dann erneut leeren
  await page.click('#toastAction');
  await expect(page.locator('#toastText')).toHaveText('Einträge wiederhergestellt');
  await expect(page.locator('#backupCountSessions')).toHaveText('3');
  await expect(page.locator('#trashList > *')).toHaveCount(0);
  await page.click('#btnWipeDatabase');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('0');

  await expect(page.locator('#trashList > *')).toHaveCount(3);
  await expect(page.locator('#backupCleanup .collapse-summary')).toHaveText('Papierkorb: 3 Einträge');

  // Einen Eintrag endgültig löschen
  await page.locator('#trashList button[aria-label$="endgültig löschen"]').first().click();
  await page.click('#btnConfirmOk');
  await expect(page.locator('#trashList > *')).toHaveCount(2);

  // Rest: Papierkorb leeren
  await page.click('#btnEmptyTrash');
  await expect(page.locator('#confirmMessage')).toContainText('2 Einträge');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#trashList > *')).toHaveCount(0);
  await expect(page.locator('#btnEmptyTrash')).toBeDisabled();

  await page.reload();
  await visible(page, 'viewHome');
  await openBackupSection(page, 'backupCleanup');
  await visible(page, 'trashEmpty');
});

test('Änderungsprotokoll: Waffe anlegen, umbenennen und löschen', async ({ page }) => {
  const weaponEntry = async () => {
    const j = await readJournal(page);
    const key = Object.keys((j && j.entries) || {}).find(k => k.startsWith('weapon:'));
    return key ? j.entries[key] : null;
  };
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Journalwaffe');
  await page.click('#btnWeaponFormSave');
  await expect.poll(weaponEntry).toMatchObject({ r: expect.any(Number) });
  const created = await weaponEntry();

  await page.click('#weaponList button[aria-label="Journalwaffe bearbeiten"]');
  await page.fill('#weaponFormName', 'Journalwaffe 2');
  await page.click('#btnWeaponFormSave');
  await expect.poll(async () => (await weaponEntry()).r).toBeGreaterThan(created.r);
  expect((await weaponEntry()).d).toBeUndefined();

  await page.click('#weaponList button[aria-label="Journalwaffe 2 löschen"]');
  await page.click('#btnConfirmOk');
  await expect.poll(async () => (await weaponEntry()).d).toEqual(expect.any(String));
});

test('Datenbank-Version 1 → 2: Journal und Papierkorb werden in eigene Stores übernommen', async ({ page }) => {
  const T = '2026-12-01T10:00:00.000Z';
  const session = { id: 'm1', date: '2026-12-01', weaponName: 'Pistole', rounds: [['9', '10']], createdAt: T, updatedAt: T };
  const trashed = { id: 't1', date: '2026-12-02', weaponName: 'Revolver', rounds: [['8']], createdAt: T, updatedAt: T };
  const deletedAt = new Date().toISOString();
  // Alte Datenbank (Version 1) anlegen: Journal und Papierkorb als je ein Meta-Wert
  await page.evaluate(({ session, trashed, deletedAt, T }) => new Promise((resolve, reject) => {
    const del = indexedDB.deleteDatabase('SchiessTagebuchDB'); // die App gibt ihre Verbindung frei (versionchange)
    del.onerror = () => reject(del.error);
    del.onsuccess = () => {
      const req = indexedDB.open('SchiessTagebuchDB', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('sessions', { keyPath: 'id' });
        req.result.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction(['sessions', 'meta'], 'readwrite');
        tx.objectStore('sessions').put(session);
        tx.objectStore('meta').put({ key: 'syncJournal', value: {
          version: 1, deviceId: 'altes-geraet', seq: 7,
          entries: { 'session:m1': { u: T, h: 'abc', r: 7, y: 7 }, 'weapon:w9': { u: T, h: '', r: 3, d: T, y: 3 } }
        } });
        tx.objectStore('meta').put({ key: 'trash', value: [{ id: 't1', deletedAt, session: trashed }] });
        tx.oncomplete = () => { req.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    };
  }), { session, trashed, deletedAt, T });

  await page.reload();
  await visible(page, 'viewHome');

  // Journal: Gerät und Änderungsnummern bleiben, alte Zeilen übernommen
  await expect.poll(async () => (await readJournal(page)) && (await readJournal(page)).deviceId).toBe('altes-geraet');
  const journal = await readJournal(page);
  expect(journal.seq).toBeGreaterThanOrEqual(7);
  expect(journal.entries['weapon:w9']).toMatchObject({ r: 3, d: T, y: 3 });
  expect(journal.entries['session:m1']).toBeTruthy();

  // Alte Meta-Werte entfernt, Papierkorb im eigenen Store und in der Oberfläche
  const legacy = await page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onsuccess = () => {
      const tx = req.result.transaction(['meta', 'trash']);
      const j = tx.objectStore('meta').get('syncJournal');
      const t = tx.objectStore('meta').get('trash');
      const rows = tx.objectStore('trash').getAll();
      tx.oncomplete = () => { req.result.close(); resolve({ journal: j.result, trash: t.result, rows: rows.result.map(r => r.id) }); };
    };
  }));
  expect(legacy).toEqual({ journal: undefined, trash: undefined, rows: ['t1'] });
  await openBackupSection(page, 'backupCleanup');
  await expect(page.locator('#trashList')).toContainText('02.12.2026 · Training');
});
