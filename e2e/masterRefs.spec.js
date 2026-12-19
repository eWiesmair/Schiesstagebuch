import { backToList, captureHits, editItem, expect, goHome, openItem, saveSession, test, visible } from './helpers.js';

// Stammdaten sind über IDs mit den Einträgen verknüpft: Umbenennen wirkt auf alle Einträge.

async function openMaster(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
}

async function createMasterData(page) {
  await openMaster(page);
  await page.click('#btnNewWeapon');
  await page.fill('#weaponFormName', 'Pistole Alt');
  await page.fill('#weaponFormCaliber', '9×19');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await page.click('#btnNewAmmo');
  await page.fill('#ammoFormManufacturer', 'Hersteller Alt');
  await page.fill('#ammoFormCaliber', '9×19');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await page.click('#btnNewRange');
  await page.fill('#rangeFormName', 'Stand Alt');
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await expect(page.locator('#rangeList')).toContainText('Stand Alt');
  await goHome(page);
}

async function renameAll(page) {
  await openMaster(page);
  // Bereiche sind nach einem Neuladen zugeklappt
  for (const id of ['masterWeapons', 'masterAmmo', 'masterRanges']) {
    const toggle = page.locator(`#${id} .collapse-toggle`);
    if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  }
  await editItem(page, 'weaponList', 'Pistole Alt');
  await page.fill('#weaponFormName', 'Pistole Neu');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await expect(page.locator('#weaponList')).toContainText('Pistole Neu');
  await editItem(page, 'ammoList', 'Hersteller Alt 9×19');
  await page.fill('#ammoFormManufacturer', 'Hersteller Neu');
  await page.click('#btnAmmoFormSave');
  await backToList(page);
  await expect(page.locator('#ammoList')).toContainText('Hersteller Neu');
  await editItem(page, 'rangeList', 'Stand Alt');
  await page.fill('#rangeFormName', 'Stand Neu');
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await expect(page.locator('#rangeList')).toContainText('Stand Neu');
  await goHome(page);
}

async function expectRenamedEntry(page) {
  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  const list = page.locator('#logbookList');
  await expect(list).toContainText('Pistole Neu');
  await expect(list).toContainText('Stand Neu');
  await expect(list).not.toContainText('Alt');
  await page.locator('#logbookList > *').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('Hersteller Neu 9×19');
  await expect(page.locator('#entryDetails')).not.toContainText('Alt');
}

test('Umbenennen von Waffe, Munition und Stand wirkt auf gespeicherte Einträge', async ({ page }) => {
  await createMasterData(page);
  await captureHits(page, ['9', 'T']);
  await page.click('#tabBtnSetup');
  for (const [select, text] of [['selectWeapon', 'Pistole Alt'], ['selectAmmoPreset', 'Hersteller Alt'], ['selectRange', 'Stand Alt']]) {
    const value = await page.locator(`#${select} option`, { hasText: text }).getAttribute('value');
    await page.selectOption(`#${select}`, value);
  }
  await saveSession(page);
  await goHome(page);

  await renameAll(page);
  await expectRenamedEntry(page);

  // Auch der Editor zeigt die neuen Namen
  await page.click('#btnEntryEdit');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#selectWeapon option:checked')).toContainText('Pistole Neu');
  await expect(page.locator('#selectRange option:checked')).toContainText('Stand Neu');
  await expect(page.locator('#selectAmmoPreset option:checked')).toContainText('Hersteller Neu');

  // Löschen fragt mit Anzahl der verwendenden Einträge; der Eintrag behält den Namen
  await goHome(page);
  await openMaster(page);
  await openItem(page, 'weaponList', 'Pistole Neu');
  await page.click('#itemUsage .collapse-toggle');
  await expect(page.locator('#itemUsageBody')).toContainText('In 1 Eintrag im Tagebuch');
  await page.click('#btnItemDelete');
  await expect(page.locator('#confirmModal')).toContainText('In 1 Eintrag verwendet');
  await page.click('#btnConfirmOk');
  await page.reload();
  await page.click('#homeTileLogbook');
  await expect(page.locator('#logbookList')).toContainText('Pistole Neu');
});

test('Ältere Einträge ohne IDs werden über den Namen zugeordnet', async ({ page }) => {
  await createMasterData(page);
  // Eintrag im alten Format (nur Namen) direkt in die Datenbank schreiben
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put({
        id: 'alt-1', date: '2025-05-01', createdAt: '2025-05-01T10:00:00.000Z', updatedAt: '2025-05-01T10:00:00.000Z',
        weaponName: 'Pistole Alt', ammo: 'Hersteller Alt 9×19', location: 'Stand Alt', rounds: [['9', '10']]
      });
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.reload();
  await visible(page, 'viewHome');

  await renameAll(page);
  await expectRenamedEntry(page);
});
