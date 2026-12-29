import { createNewEditorState } from '../src/js/core/model.js';
import { expect, goHome, openSettingsPage, test, visible } from './helpers.js';

// Hinweis-Symbole rechts oben im App-Kopf: Backup und Behörden-Frist (Reinigung: maintenance.spec.js)
const iso = (days) => {
  const d = new Date(Date.now() + days * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const backup = (page) => page.locator('#headerHint-backup');
const authority = (page) => page.locator('#headerHint-authority');
const contact = (id, followUp, subject) => ({
  id, date: iso(-30), type: 'letter', authority: 'Testbehörde', subject, followUp, updatedAt: '2026-01-01T00:00:00.000Z'
});

async function seed(page, { sessions = [], meta = {} }) {
  await page.evaluate(({ sessions, meta }) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction(['sessions', 'meta'], 'readwrite');
      sessions.forEach(s => tx.objectStore('sessions').put(s));
      Object.entries(meta).forEach(([key, value]) => tx.objectStore('meta').put({ key, value }));
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), { sessions, meta });
  await page.reload();
  await visible(page, 'viewHome');
}

test('Backup fällig: Symbol führt zum Backup und verschwindet nach dem Sichern bzw. ohne Erinnerung', async ({ page }) => {
  await expect(page.locator('#headerHints')).toBeHidden(); // leere App: nichts steht an
  const at = `${iso(-1)}T10:00:00.000Z`;
  await seed(page, { sessions: [{ ...createNewEditorState({ withFormat: false, shotCount: 50 }), id: 's1', date: iso(-1), createdAt: at, updatedAt: at }] });
  await expect(backup(page)).toBeVisible();
  await expect(backup(page)).toHaveText('');
  await expect(backup(page)).toHaveAttribute('aria-label', /^Backup fällig: Kein Backup vorhanden/);
  await backup(page).click();
  await expect(page.locator('#dataStatusTitle')).toHaveText('Nur auf diesem Gerät gespeichert');
  await expect(page.locator('#btnSaveAll')).toBeVisible();

  await openSettingsPage(page, 'data');
  await page.locator('#toggleBackupReminder').uncheck({ force: true });
  await expect(backup(page)).toBeHidden();
  await page.locator('#toggleBackupReminder').check({ force: true });
  await expect(backup(page)).toBeVisible();

  const download = page.waitForEvent('download');
  await openSettingsPage(page, 'data');
  await page.click('#btnSaveAll');
  await download;
  await expect(backup(page)).toBeHidden();
});

test('Behörden-Frist fällig: eine Frist öffnet den Eintrag, mehrere den Nachweis; künftige zählen nicht', async ({ page }) => {
  await seed(page, { meta: { authorityLog: [contact('a1', iso(0), 'Verlängerung'), contact('a2', iso(20), 'Später')] } });
  await expect(authority(page)).toHaveAttribute('title', /Verlängerung$/);
  await authority(page).click();
  await expect(page.locator('#itemFacts')).toContainText('Verlängerung');
  await page.click('#btnItemEdit');
  await page.fill('#authorityFormFollowUp', '');
  await page.click('#btnAuthorityFormSave');
  await expect(authority(page)).toBeHidden();

  await goHome(page);
  await seed(page, { meta: { authorityLog: [contact('a1', iso(0), 'Verlängerung'), contact('a2', iso(-3), 'Nachreichung')] } });
  await expect(authority(page)).toHaveText('');
  await authority(page).click();
  await visible(page, 'viewProof');
  await expect(page.locator('#authoritySummary')).toContainText('2 fällig');
});
