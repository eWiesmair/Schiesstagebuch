import { captureHits, expect, goHome, saveSession, test, visible } from './helpers.js';

async function openBackupSection(page, id) {
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await page.click(`#${id} .master-toggle`);
  await visible(page, `${id}Body`);
}

// Änderungsprotokoll (Journal) aus IndexedDB lesen
const readJournal = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('SchiessTagebuchDB');
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const get = req.result.transaction('meta').objectStore('meta').get('syncJournal');
    get.onsuccess = () => { req.result.close(); resolve(get.result ? get.result.value : null); };
    get.onerror = () => reject(get.error);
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
  await expect(page.locator('#backupCleanup .master-summary')).toHaveText('Papierkorb: 1 Eintrag');
  await expect(page.locator('#trashList > *')).toHaveCount(1);
  await expect(page.locator('#trashList')).toContainText('noch 30 Tage');
  await page.locator('#trashList button', { hasText: 'Wiederherstellen' }).click();
  await expect(page.locator('#trashList > *')).toHaveCount(0);
  await visible(page, 'trashEmpty');
  await expect(page.locator('#backupCountSessions')).toHaveText('1');
  await expect.poll(async () => sessionEntry(await readJournal(page)).d).toBeUndefined();

  await goHome(page);
  await expect(page.locator('#homeLogbookInfo')).toContainText('1 Eintrag');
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
  await expect(page.locator('#backupCleanup .master-summary')).toHaveText('Papierkorb: 3 Einträge');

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
