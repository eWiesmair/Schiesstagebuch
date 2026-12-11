import fs from 'node:fs';
import { expect, goHome, test, visible } from './helpers.js';

const FUTURE = '2099-01-01T00:00:00.000Z';
const entry = (i) => ({
  id: `zukunft-${i}`, date: '2025-05-01', createdAt: FUTURE, updatedAt: FUTURE,
  weaponName: 'Pistole', rounds: [['9', '10']]
});

// Hinweis nur als Abzeichen bei „Einstellungen“ auf der Startseite
async function backupAndExpectNoReminder(page) {
  await goHome(page);
  await visible(page, 'homeBackupBadge');
  await expect(page.locator('#homeBackupInfo')).toContainText('6 Einträge');
  await page.click('#homeTileBackup');
  await expect(page.locator('#backupData > h2 .master-summary')).toHaveText('Backup fällig'); // auch zugeklappt sichtbar
  if (!(await page.locator('#backupJsonBody').isVisible())) {
    if (!(await page.locator('#backupDataBody').isVisible())) await page.click('#backupData > h2 .master-toggle');
    await page.click('#backupJson .master-toggle');
  }
  await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  await goHome(page);
  await expect(page.locator('#homeBackupBadge')).toBeHidden();
  await expect(page.locator('#homeBackupInfo')).toContainText('Backup:');
  await page.reload();
  await visible(page, 'viewHome');
  await expect(page.locator('#homeBackupBadge')).toBeHidden();
}

test('Import mit Zeitstempeln in der Zukunft: Backup beendet die Erinnerung', async ({ page }, testInfo) => {
  const file = testInfo.outputPath('import.json');
  fs.writeFileSync(file, JSON.stringify({ sessions: Array.from({ length: 6 }, (_, i) => entry(i)) }));
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await page.setInputFiles('#inputImportJson', file);
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('6');
  await backupAndExpectNoReminder(page);
});

test('Bereits gespeicherte Einträge mit Zeitstempeln in der Zukunft werden beim Laden korrigiert', async ({ page }) => {
  await page.evaluate((list) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      for (const s of list) tx.objectStore('sessions').put(s);
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), Array.from({ length: 6 }, (_, i) => entry(i)));
  await page.reload();
  await visible(page, 'viewHome');
  await backupAndExpectNoReminder(page);
});

test('Backup-Erinnerung lässt sich abschalten (je Gerät, bleibt nach dem Neuladen) und wieder einschalten', async ({ page }, testInfo) => {
  const file = testInfo.outputPath('import.json');
  fs.writeFileSync(file, JSON.stringify({ sessions: Array.from({ length: 6 }, (_, i) => entry(i)) }));
  await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await page.setInputFiles('#inputImportJson', file);
  await page.click('#btnConfirmOk');
  await expect(page.locator('#backupCountSessions')).toHaveText('6');

  const openJson = async () => {
    if (!(await page.locator('#backupJsonBody').isVisible())) {
      if (!(await page.locator('#backupDataBody').isVisible())) await page.click('#backupData > h2 .master-toggle');
      await page.click('#backupJson .master-toggle');
    }
  };
  await expect(page.locator('#backupData > h2 .master-summary')).toHaveText('Backup fällig');
  await openJson();
  await expect(page.locator('#toggleBackupReminder')).toBeChecked();
  await page.locator('#toggleBackupReminder').uncheck({ force: true });
  await expect(page.locator('#backupData > h2 .master-summary')).not.toHaveText('Backup fällig');

  await goHome(page);
  await expect(page.locator('#homeBackupBadge')).toBeHidden();
  await page.reload();
  await visible(page, 'viewHome');
  await expect(page.locator('#homeBackupBadge')).toBeHidden(); // Schalter gespeichert

  await page.click('#homeTileBackup');
  await openJson();
  await expect(page.locator('#toggleBackupReminder')).not.toBeChecked();
  await page.locator('#toggleBackupReminder').check({ force: true });
  await goHome(page);
  await visible(page, 'homeBackupBadge');
});
