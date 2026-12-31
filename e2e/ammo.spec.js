import { backToList, editItem, expect, test, visible, newItem, masterSummary } from './helpers.js';

async function openAmmo(page) {
  await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  await newItem(page, 'ammo');
  await visible(page, 'ammoForm');
}

test('Munition: alle Angaben pflegen, neues Los als eigener Datensatz', async ({ page }) => {
  await openAmmo(page);
  await page.fill('#ammoFormManufacturer', 'Federal');
  await page.fill('#ammoFormProduct', 'Champion');
  await page.fill('#ammoFormCaliber', '.22 LR');
  await page.fill('#ammoFormBulletType', 'Solid');
  await page.fill('#ammoFormWeight', '40');
  await page.selectOption('#ammoFormVelocityClass', 'high');
  await page.fill('#ammoFormVelocity', 'schnell');
  await page.fill('#ammoFormPackSize', '50');
  await page.fill('#ammoFormArticleNo', '510');
  await page.fill('#ammoFormLotNo', 'A1');

  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#ammoFormError')).toContainText('V0');

  await page.fill('#ammoFormVelocity', '1240');
  await expect(page.locator('#ammoFormPreview')).toHaveText('Federal Champion .22 LR 40gr Solid HV (Los A1)');
  await expect(page.locator('#ammoFormDetails')).toContainText('2,59 g');
  await expect(page.locator('#ammoFormDetails')).toContainText('378 m/s');
  await expect(page.locator('#btnAmmoFormSaveCopy')).toBeHidden(); // nur beim Bearbeiten
  await page.click('#btnAmmoFormSave');
  await expect(page.locator('#itemTitle')).toHaveText('Federal Champion .22 LR 40gr Solid HV (Los A1)');
  await backToList(page);
  await expect(page.locator('#ammoList')).toContainText('Federal Champion .22 LR 40gr Solid HV (Los A1)');
  await expect(page.locator('#ammoList')).toContainText('Art.-Nr. 510');

  // Neues Los aus dem bestehenden Datensatz: der alte bleibt
  await editItem(page, 'ammoList', 'Federal Champion .22 LR 40gr Solid HV (Los A1)');
  await expect(page.locator('#ammoFormVelocityClass')).toHaveValue('high');
  await expect(page.locator('#ammoFormVelocity')).toHaveValue('1240');
  await page.click('#btnAmmoFormSaveCopy'); // gleiches Los -> gleiche Bezeichnung
  await expect(page.locator('#ammoFormError')).toContainText('bereits als Datensatz vorhanden');
  await page.fill('#ammoFormLotNo', 'A2');
  await page.click('#btnAmmoFormSaveCopy');
  await expect(page.locator('#ammoForm')).toBeHidden();
  await expect(page.locator('#itemTitle')).toContainText('(Los A2)');
  await backToList(page);
  await expect(page.locator('#ammoList')).toContainText('(Los A2)');

  // Gespeichert wird nach dem Schließen des Formulars (IndexedDB) – vor dem Neuladen abwarten
  await expect.poll(() => page.evaluate(() => new Promise((resolve) => {
    indexedDB.open('SchiessTagebuchDB').onsuccess = (e) => {
      const req = e.target.result.transaction('meta').objectStore('meta').get('customAmmo');
      req.onsuccess = () => resolve((req.result && req.result.value || []).length);
    };
  }))).toBe(2);

  await page.reload();
  await page.click('#homeTileMaster');
  await expect(masterSummary(page, 'ammo')).toHaveText('2');
  for (const lot of ['A1', 'A2']) await expect(page.locator('#ammoList')).toContainText(`(Los ${lot})`);
});

test('Munition: Stammdaten-Datei mit HV/SV importieren und im Setup auswählen', async ({ page }) => {
  const shared = {
    app: 'SchiessTagebuch', kind: 'stammdaten', schemaVersion: 1,
    customAmmo: [
      { id: 'ammo_sk_rm', manufacturer: 'SK', product: 'Rifle Match', caliber: '.22 LR', velocityClass: 'standard', lotNo: '19260/23554', packSize: '50' },
      { id: 'ammo_cci', manufacturer: 'CCI', product: 'Mini Mag', caliber: '.22 LR', bulletType: 'CPRN', bulletWeight: '40', velocityClass: 'high', velocity: '1235', articleNo: '30', packSize: '100' }
    ]
  };
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await page.setInputFiles('#inputImportJson', { name: 'import.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(shared)) });
  await visible(page, 'sharedImportModal');
  await expect(page.locator('#sharedImportCounts')).toHaveText('2 neu');
  await page.click('#btnSharedImportOk');

  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await page.click('#tabBtnSetup');
  await page.selectOption('#selectAmmoPreset', 'ammo_cci');
  await expect(page.locator('#ammoInfo')).toContainText('High Velocity (HV)');
  await expect(page.locator('#ammoInfo')).toContainText('V0 1235 fps (376 m/s)');
  await expect(page.locator('#selectAmmoPreset option', { hasText: 'SK Rifle Match .22 LR SV (Los 19260/23554)' })).toHaveCount(1);
});
