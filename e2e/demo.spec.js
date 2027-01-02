import fs from 'node:fs';
import { APP_URL, expect, goHome, openFeature, openSettingsPage, saveSession, startEmpty, test, visible } from './helpers.js';

// Demo-Daten: kommen in der Testumgebung (lokale Datei) von der GitHub-Seite → abgefangen
const DEMO_URL = /\/vorlagen\/demo\.json$/;
const DEMO = fs.readFileSync(new URL('../public/vorlagen/demo.json', import.meta.url), 'utf8');
const COUNT = JSON.parse(DEMO).entries.length;
const APPOINTMENTS = JSON.parse(DEMO).appointments.length;

const openImport = (page) => openSettingsPage(page, 'template');

// Inhalt der ganzen Datenbank: { Store: Anzahl } und die Meta-Schlüssel
const dbContent = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const req = indexedDB.open('SchiessTagebuchDB');
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const names = ['sessions', 'journal', 'trash'];
    const tx = req.result.transaction([...names, 'meta']);
    const out = {};
    names.forEach(n => { tx.objectStore(n).count().onsuccess = (e) => { out[n] = e.target.result; }; });
    tx.objectStore('meta').getAll().onsuccess = (e) => { out.meta = Object.fromEntries(e.target.result.map(r => [r.key, r.value])); };
    tx.oncomplete = () => { req.result.close(); resolve(out); };
  };
}));

async function loadDemo(page) {
  await page.route(DEMO_URL, route => route.fulfill({ contentType: 'application/json', body: DEMO }));
  await openImport(page);
  await page.click('#btnLoadDemo');
  await visible(page, 'homeDemoHint'); // App startet neu
}

test('Analyse der Streuung: Ø Abstand, kleiner ist besser, Trefferlage auf dem Raster', async ({ page }) => {
  await loadDemo(page);
  await page.click('#homeTrendsAll');
  const row = page.locator('#disciplineList button', { hasText: 'Streuung' });
  await expect(row).toContainText('▲ besser');
  await expect(row).toContainText('mm');
  await row.click();
  await expect(page.locator('#statsVerdict')).toHaveText(/^▲ Du wirst besser: Ø Abstand \d+,\d\smm\s→\s\d+,\d\smm$/);
  await expect(page.locator('#statsPlotSvg svg')).toBeVisible();
  await expect(page.locator('#statsNumbers')).toContainText('Ø Streukreis je Runde');
  await expect(page.locator('#chartHint')).toContainText('Kleiner ist besser.');
  await expect(page.locator('#statsSeriesHint')).toContainText('steigende Linie');
});

test('Laden füllt Tagebuch, Analyse und Nachweis; Entfernen löscht alles, auch selbst Angelegtes', async ({ page }) => {
  await expect(page.locator('#homeDemoHint')).toBeHidden();
  await loadDemo(page);
  await visible(page, 'homeTileBallistics'); // Zusatzfunktionen eingeschaltet
  await visible(page, 'homeContent');
  await expect(page.locator('#homeKpiEntries')).toHaveText(String(COUNT));
  await expect(page.locator('#homeTrendsList')).toContainText('▲ besser');
  const rows = page.locator('#homeAppointmentsList button'); // Termine: die nächsten drei
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Starten ›');
  await expect(rows.last()).toContainText('Demo-Vereinscup');
  await page.click('#homeAppointmentsAll');
  await expect(page.locator('#appointmentsList button')).toHaveCount(APPOINTMENTS);
  await goHome(page);
  await expect(page.locator('#homeBackupBadge')).toBeHidden(); // keine Backup-Erinnerung für Demo-Daten

  await page.click('#homeTrendsAll');
  await page.locator('#disciplineList button', { hasText: '100 m' }).filter({ hasText: 'Präzision' }).click();
  await expect(page.locator('#statsVerdictText')).toContainText('gewandert');
  await goHome(page);
  await page.click('#homeTileBallistics');
  await expect(page.locator('#balDopeList li')).toHaveCount(2);
  await goHome(page);

  // selbst angelegter Eintrag, dann Hinweis unter Importieren
  await page.click('#homeTileEditor');
  await page.click('#tabBtnHits');
  for (const key of ['9', '8', '7']) await page.keyboard.press(key);
  await saveSession(page);
  expect((await dbContent(page)).sessions).toBe(COUNT + 1);
  await goHome(page);
  await openImport(page);
  await expect(page.locator('#btnLoadDemo')).toBeHidden();
  await expect(page.locator('#inputImportJson')).toBeEnabled(); // Importieren bleibt möglich
  await page.click('#btnRemoveDemo');
  await expect(page.locator('#confirmMessage')).toContainText('auch eigene und importierte Einträge');
  await page.click('#btnConfirmCancel');
  expect((await dbContent(page)).sessions).toBe(COUNT + 1);

  await goHome(page);
  await page.click('#btnHomeRemoveDemo');
  await page.click('#btnConfirmOk');
  await visible(page, 'homeWelcome'); // wieder ganz am Anfang
  await expect(page.locator('#homeDemoHint')).toBeHidden();
  await expect(page.locator('#homeTileBallistics')).toBeHidden();
  await expect(page.locator('#homeAppointments')).toBeHidden();
  await expect.poll(async () => { const { sessions, journal, trash } = await dbContent(page); return { sessions, journal, trash }; })
    .toEqual({ sessions: 0, journal: 0, trash: 0 });
  const { meta } = await dbContent(page);
  expect(meta.demoData).toBeUndefined();
  expect(meta.appointmentsCache).toBeUndefined();
  expect(meta.customWeapons || []).toEqual([]);
  await startEmpty(page);
  await openImport(page);
  await expect(page.locator('#btnLoadDemo')).toBeEnabled(); // wieder wie am Anfang
});

test('Garmin → IPSC: „Beispiel ansehen“ nur, solange Demo-Daten geladen sind', async ({ page }) => {
  const openIpsc = async () => {
    await openSettingsPage(page, 'features');
    await openFeature(page, 'garminIpsc');
  };
  await loadDemo(page);
  await openIpsc();
  await visible(page, 'watchExampleHint');
  await page.click('#btnWatchExample');
  await expect(page.locator('#watchTotal')).toHaveText('87 Schuss');
  await page.click('#btnWatchClose');
  await goHome(page);
  await page.click('#btnHomeRemoveDemo');
  await page.click('#btnConfirmOk');
  await visible(page, 'homeWelcome');
  await startEmpty(page);
  await openIpsc();
  await expect(page.locator('#btnWatchExample')).toBeHidden();
  await expect(page.locator('#watchExampleHint')).toBeHidden();
});

test('Auch aus der Auswahl der leeren App; nach dem Entfernen steht sie wieder da', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.route(DEMO_URL, route => route.fulfill({ contentType: 'application/json', body: DEMO }));
  await page.goto(APP_URL);
  await page.click('#btnWelcomeDemo');
  await visible(page, 'homeDemoHint');
  await expect(page.locator('#homeKpiEntries')).toHaveText(String(COUNT));
  await page.click('#btnHomeRemoveDemo');
  await page.click('#btnConfirmOk');
  await visible(page, 'homeWelcome');
  await page.context().close();
});

test('Nur in einer leeren App: mit eigenem Eintrag gesperrt mit Begründung', async ({ page }) => {
  await page.click('#homeTileEditor');
  await page.click('#tabBtnHits');
  await page.keyboard.press('9');
  await saveSession(page);
  await goHome(page);
  await openImport(page);
  await expect(page.locator('#btnLoadDemo')).toBeDisabled();
  await expect(page.locator('#demoBlockedHint')).toContainText('solange das Tagebuch leer ist');
});

test('Ohne Internet bzw. ungültige Datei: Hinweis, nichts geändert', async ({ page }) => {
  await openImport(page);
  await page.context().setOffline(true);
  await page.click('#btnLoadDemo');
  await expect(page.locator('#toast')).toContainText('Internetverbindung erforderlich');
  await page.context().setOffline(false);
  await page.route(DEMO_URL, route => route.fulfill({ contentType: 'application/json', body: '{"entries":[]}' }));
  await expect(page.locator('#btnLoadDemo')).toBeEnabled();
  await page.click('#btnLoadDemo');
  await expect(page.locator('#toast')).toContainText('Demo-Daten sind ungültig.');
  expect((await dbContent(page)).sessions).toBe(0);
});
