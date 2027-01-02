// Testdaten für die Oberflächentests (ohne Fixtures, auch von e2e-firebase genutzt).
import { expect } from '@playwright/test';
import { DB_NAME, STORE_META } from '../src/js/core/constants.js';
import { DEFAULT_SCORING_PROFILES, sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { defaultTargets } from '../src/js/core/targets.js';

// Eingebaute Standard-Wertungsmodi (ohne Streuung: ihre Rasterscheibe gehört nicht zu den Standard-Scheiben, e2e/spread.spec.js) und -Scheiben direkt in die Datenbank schreiben und neu laden
// (das Änderungsprotokoll gleicht die App beim Start selbst ab)
export async function seedDefaultMasterData(page) {
  const meta = { scoringProfiles: sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES.filter(p => p.mode !== 'group')), targets: defaultTargets() };
  await page.evaluate(async ({ dbName, store, meta }) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      Object.entries(meta).forEach(([key, value]) => tx.objectStore(store).put({ key, value }));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, { dbName: DB_NAME, store: STORE_META, meta });
  await page.reload();
  await expect(page.locator('#viewHome')).toBeVisible();
  await expect(page.locator('#homeContent')).toBeVisible();
}

// Leere App ohne Daten: Auswahl „Willkommen“ mit „Leer starten“ schließen (gilt bis zum nächsten Laden der Seite)
export async function startEmpty(page) {
  await page.click('#btnWelcomeEmpty');
  await expect(page.locator('#homeContent')).toBeVisible();
}
