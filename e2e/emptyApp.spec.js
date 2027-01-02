import fs from 'node:fs';
import { DB_NAME, STORE_JOURNAL } from '../src/js/core/constants.js';
import { expect, goHome, saveSession, startEmpty, test, visible } from './helpers.js';

test.use({ masterData: 'new' });

// Neue App: keine Standard-Wertungsmodi/-Scheiben – nichts zum Abgleichen; Auswahl „Willkommen“ statt der Startseite
const TEMPLATE_URL = /\/vorlagen\/stammdaten\.json$/;
const TEMPLATE = fs.readFileSync(new URL('../public/vorlagen/stammdaten.json', import.meta.url), 'utf8');
const slotTexts = (page) => page.locator('#plotSlots > button').allInnerTexts();

const journalCount = (page) => page.evaluate(async ({ dbName, store }) => {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const count = await new Promise(resolve => {
    const req = db.transaction(store).objectStore(store).count();
    req.onsuccess = () => resolve(req.result);
  });
  db.close();
  return count;
}, { dbName: DB_NAME, store: STORE_JOURNAL });

test('Neue App: keine Datensätze, Auswahl statt der Startseite, Vorlage laden übernimmt Wertungsmodi und Scheiben', async ({ page }) => {
  await visible(page, 'homeWelcome');
  await expect(page.locator('#homeContent')).toBeHidden();
  await expect(page.locator('#btnWelcomeCloud')).toBeHidden(); // geht in der lokalen Datei nicht
  expect(await journalCount(page)).toBe(0); // nichts zum Abgleichen

  // auch nach erneutem Start wird nichts nachgelegt
  await page.reload();
  await visible(page, 'homeWelcome');
  expect(await journalCount(page)).toBe(0);

  await page.route(TEMPLATE_URL, route => route.fulfill({ contentType: 'application/json', body: TEMPLATE }));
  await page.click('#btnWelcomeTemplate');
  await visible(page, 'sharedImportModal');
  // Escape schließt die Vorschau (nichts übernommen), danach erneut öffnen
  await page.keyboard.press('Escape');
  await expect(page.locator('#sharedImportModal')).toBeHidden();
  expect(await journalCount(page)).toBe(0);
  await page.click('#btnWelcomeTemplate');
  await visible(page, 'sharedImportModal');
  await expect(page.locator('#sharedImportCats [data-category="targets"]')).toHaveText('Scheiben 5/5'); // mit MRAD-Raster
  await expect(page.locator('#sharedImportCats [data-category="profiles"]')).toHaveText('Wertungsmodi 4/4'); // mit Streuung
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toast')).toContainText('Stammdaten: 9 neu, 0 aktualisiert');
  await visible(page, 'homeContent');
  await expect(page.locator('#homeWelcome')).toBeHidden();
  expect(await journalCount(page)).toBe(9);

  // Erfassen: erster Wertungsmodus der Vorlage ist gewählt
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await expect(page.locator('#selectScoringProfile option:checked')).toHaveText('Ringwertung');
});

test('Neue App: „Leer starten“ gilt bis zum nächsten Öffnen; Erfassen und Speichern gehen auch ohne Wertungsmodus, danach kommt die Auswahl nicht wieder', async ({ page }) => {
  await startEmpty(page);
  await expect(page.locator('#homeWelcome')).toBeHidden();
  await page.reload();
  await visible(page, 'homeWelcome'); // immer noch leer
  await startEmpty(page);

  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await expect(page.locator('#selectScoringProfile option:checked')).toHaveText('— Noch keine Wertungsmodi in den Stammdaten —');
  await page.click('#tabBtnHits');
  for (const key of ['9', '8', '7']) await page.keyboard.press(key);
  await saveSession(page);
  await page.click('#btnHeaderHome');
  await expect(page.locator('#homeKpiEntries')).toHaveText('1');
  await page.reload();
  await visible(page, 'homeContent');
  await expect(page.locator('#homeWelcome')).toBeHidden();
});

test('Neue App: Treffer-Link mit max=11 nutzt die eingebaute Scheibe „Präzision“ mit Wertung 1–11 (ohne Stammdaten anzulegen)', async ({ page }) => {
  await startEmpty(page);
  await page.evaluate((h) => { location.hash = h; }, '#treffer?v=1&scheibe=praezision&max=11&kal=9&t=0,0;0,-40;60,0');
  await visible(page, 'shotPlotModal');
  expect((await slotTexts(page)).map(t => t.trim())).toEqual(['11', '9', '8', '–', '–']);
  await page.click('#btnPlotApply');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#sessionTargetName')).toHaveText('Präzision · Wertung 1–11');
  await page.click('#btnHeaderHome');
  await expect(page.locator('#homeMasterInfo')).toHaveText('Waffen, Munition, Scheiben, Kürzel');
  expect(await journalCount(page)).toBe(0); // keine Stammdaten angelegt
});

test('Neue App: GitHub, Backup-Datei und Demo-Daten starten direkt aus der Auswahl', async ({ page }) => {
  await page.click('#btnWelcomeGithub');
  await visible(page, 'inputGithubRepo');
  await goHome(page);
  await visible(page, 'homeWelcome'); // noch keine Daten

  await page.route(/\/vorlagen\/demo\.json$/, route => route.fulfill({ contentType: 'application/json', body: '{}' }));
  await page.click('#btnWelcomeDemo');
  await expect(page.locator('#toast')).toContainText('Demo-Daten sind ungültig');
  await expect(page.locator('#btnWelcomeDemo')).toBeEnabled();

  const chooser = page.waitForEvent('filechooser');
  await page.click('#btnWelcomeFile');
  await (await chooser).setFiles({ name: 'vorlage.json', mimeType: 'application/json', buffer: Buffer.from(TEMPLATE) });
  await visible(page, 'sharedImportModal');
  await page.click('#btnSharedImportOk');
  await visible(page, 'homeContent');
});

test('Neue App: ein offener Entwurf bleibt über die Startseite erreichbar', async ({ page }) => {
  await page.evaluate((h) => { location.hash = h; }, '#treffer?v=1&scheibe=praezision&max=11&kal=9&t=0,0;0,-40;60,0');
  await visible(page, 'shotPlotModal');
  await page.click('#btnPlotApply');
  await page.click('#btnHeaderHome');
  await expect(page.locator('#homeEditorInfo')).toContainText('Ungespeicherter Eintrag geöffnet');
});
