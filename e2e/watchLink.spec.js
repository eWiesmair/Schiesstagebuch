import { APP_URL, expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

// Schüsse von der Uhr per Link (#uhr?…), nur IPSC; die Uhr überschreibt Schusszahlen, mit „Rückgängig“ (Nutzer 2026-12-29)
test.use({ masterData: 'defaults' });

const today = (page) => page.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); });
const openLink = (page, params) => page.evaluate((p) => { location.hash = `uhr?${p}`; }, params);
const rows = (page) => page.locator('#stageRows [data-stage]');
const totals = (page) => page.locator('#stageTotals');

// Auf den Hinweis nach dem Speichern warten; „noch nicht gespeichert“ vom Übernehmen kann noch dastehen
async function save(page) {
  await page.click('#btnSaveSession');
  await expect(page.locator('#toast')).toContainText('Im Tagebuch gespeichert');
}

async function newFromLink(page, params) {
  await openLink(page, params);
  await visible(page, 'watchModal');
  await page.click('#btnWatchNew');
  await visible(page, 'stageListPanel');
}

test('Link öffnet das Fenster, Training/Bewerb wählen, neuer Eintrag mit Dauer; Ansicht nach dem Speichern', async ({ page }) => {
  await openLink(page, `v=1&datum=${await today(page)}&dauer=42&s=24,12,32,19`);
  await visible(page, 'watchModal');
  expect(await page.evaluate(() => location.hash)).toBe('');
  await expect(page.locator('#watchSummary')).toContainText('42 min · 4 Durchgänge');
  await expect(page.locator('#watchTotal')).toHaveText('87 Schuss');
  await expect(page.locator('#watchNote')).toBeHidden();
  await expect(page.locator('#watchEntries button')).toHaveCount(0);
  await page.click('[data-watch-type="competition"]');
  await expect(page.locator('#watchSummary')).toContainText('4 Stages');
  await expect(page.locator('#watchRows > div').first()).toHaveText('Stage 124');
  await page.click('#btnWatchNew');

  await expect(page.locator('#toast')).toContainText('noch nicht gespeichert');
  await expect(page.locator('#tabHitsLabel')).toHaveText('Stages');
  await expect(rows(page)).toHaveCount(4);
  await expect(totals(page)).toContainText('4Stages87Schuss');
  await expect(page.locator('#inputDuration')).toHaveValue('42');
  await page.fill('#inputDuration', '55');
  await save(page);
  await page.reload(); // aus der Datenbank gelesen
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button').first().click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('55 min');
});

test('In den Eintrag von heute: überschreibt Schusszahlen, behält Zeit und Name, „Rückgängig“ stellt alles wieder her', async ({ page }) => {
  await newFromLink(page, 's=10,11');
  await rows(page).first().click();
  await page.fill('#inputStageName', 'Lange Bahn');
  await page.fill('#inputStageTime', '18,5');
  await page.locator('#inputStageTime').blur();
  await save(page);
  await goHome(page);

  await openLink(page, 'dauer=30&s=24,11,32');
  await visible(page, 'watchModal');
  const target = page.locator('#watchEntries button');
  await expect(target).toHaveCount(1);
  await expect(target).toContainText('In den Eintrag von heute');
  await expect(target).toContainText('überschreibt 1 Schusszahl');
  await target.click();
  await expect(totals(page)).toContainText('3Durchgänge67Schuss18,50Sekunden');
  await expect(rows(page).first()).toContainText('Lange Bahn');
  await expect(page.locator('#inputDuration')).toHaveValue('30');
  await page.click('#toast button');
  await expect(totals(page)).toContainText('2Durchgänge21Schuss18,50Sekunden');
  await expect(page.locator('#inputDuration')).toHaveValue('');
  // wieder wie gespeichert: der nächste Link fragt nicht nach ungespeicherten Änderungen
  await openLink(page, 's=1');
  await page.click('#btnWatchNew');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(totals(page)).toContainText('1Durchgang1Schuss');
});

test('Offener, ungespeicherter Eintrag: füllen ohne Rückfrage; „Neuer Eintrag“ fragt nach, Abbrechen führt zurück', async ({ page }) => {
  await newFromLink(page, 's=10');
  await openLink(page, 's=24,12');
  await expect(page.locator('#watchEntries button')).toContainText('gerade offen');
  await page.click('#btnWatchNew');
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmCancel');
  await visible(page, 'watchModal');
  await page.locator('#watchEntries button').click();
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(totals(page)).toContainText('2Durchgänge36Schuss');
});

test('Link beim Start; Verwerfen und Zurück-Taste schließen das Fenster ohne Änderung', async ({ page }) => {
  await page.goto('about:blank');
  await page.goto(`${APP_URL}#uhr?v=1&s=24,12`);
  await visible(page, 'watchModal');
  await page.goBack();
  await expect(page.locator('#watchModal')).toBeHidden();
  await visible(page, 'viewHome');
  await openLink(page, 's=5');
  await visible(page, 'watchModal');
  await page.click('#btnWatchDiscard');
  await expect(page.locator('#watchModal')).toBeHidden();
  await visible(page, 'viewHome');
});

test('Einstellungen → Funktionen → Garmin → IPSC: kein Beispiel ohne Demo-Daten, eingefügter Link; beschädigter Link nur mit Hinweis', async ({ page }) => {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureGarmin');
  await expect(page.locator('#garminIpscBody')).toBeHidden();
  await openFeature(page, 'garminIpsc');
  await visible(page, 'inputWatchLink');
  await expect(page.locator('#btnWatchExample')).toBeHidden(); // nur mit Demo-Daten (e2e/demo.spec.js)
  await expect(page.locator('#watchExampleHint')).toBeHidden();
  await page.fill('#inputWatchLink', 'kein Link');
  await page.click('#btnOpenWatchLink');
  await expect(page.locator('#toast')).toContainText('Kein Link von der Uhr');
  await page.fill('#inputWatchLink', 'https://x.test/Schiesstagebuch.html#uhr?s=24,x');
  await page.click('#btnOpenWatchLink');
  await expect(page.locator('#toast')).toContainText('beschädigt');
  await expect(page.locator('#watchModal')).toBeHidden();
  await page.fill('#inputWatchLink', 'Uhr: https://x.test/Schiesstagebuch.html#uhr?datum=2999-01-01&s=7,8');
  await page.press('#inputWatchLink', 'Enter');
  await expect(page.locator('#watchNote')).toContainText('passt nicht');
  await expect(page.locator('#watchTotal')).toHaveText('15 Schuss');
});
