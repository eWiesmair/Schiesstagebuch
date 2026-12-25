import { expect, goHome, test, visible } from './helpers.js';

// 120 Einträge: 70 aus 2026, 50 aus 2025 (je Tag einer, neueste zuerst)
const day = (year, i) => new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10);
const entries = [
  ...Array.from({ length: 70 }, (_, i) => ({ id: `a${i}`, date: day(2026, i), weaponName: 'Pistole', rounds: [['9', '10']] })),
  ...Array.from({ length: 50 }, (_, i) => ({ id: `b${i}`, date: day(2025, i), weaponName: 'Revolver', rounds: [['8', '7']] })),
].map(s => ({ ...s, createdAt: `${s.date}T10:00:00.000Z`, updatedAt: `${s.date}T10:00:00.000Z` }));

async function seed(page, list) {
  await page.evaluate((items) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      for (const s of items) tx.objectStore('sessions').put(s);
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), list);
  await page.reload();
  await visible(page, 'viewHome');
}

test('Tagebuch: seitenweise Anzeige (50 je Seite) und Jahresfilter', async ({ page }) => {
  await seed(page, entries);
  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');

  const cards = page.locator('#logbookList > button');
  const more = page.locator('#btnLogbookMore');
  const summary = page.locator('#logbookFilterSummary');
  await expect(cards).toHaveCount(50);
  await expect(summary).toHaveText('120 Einträge · 50 angezeigt');
  await expect(cards.first()).toContainText('Pistole');
  await expect(more).toHaveText('Weitere 50 anzeigen (noch 70)');

  await more.click();
  await expect(cards).toHaveCount(100);
  await expect(more).toHaveText('Weitere 20 anzeigen (noch 20)');
  await more.click();
  await expect(cards).toHaveCount(120);
  await expect(more).toBeHidden();
  await expect(summary).toHaveText('120 Einträge');

  // Neue Suche beginnt wieder mit der ersten Seite
  await page.fill('#filterSearch', 'Pistole');
  await expect(cards).toHaveCount(50);
  await expect(summary).toHaveText('70 von 120 Einträgen · 50 angezeigt');
  await page.fill('#filterSearch', '');

  // Jahresfilter: Jahre absteigend, zählt als aktiver Filter
  await page.click('#btnToggleFilters');
  await expect(page.locator('#filterYear option')).toHaveText(['Alle Jahre', '2026', '2025']);
  await page.selectOption('#filterYear', '2025');
  await expect(cards).toHaveCount(50);
  await expect(more).toBeHidden();
  await expect(summary).toHaveText('50 von 120 Einträgen');
  await expect(page.locator('#filterActiveCount')).toHaveText('1');
  await expect(cards.first()).toContainText('Revolver');

  await page.click('#btnResetFilters');
  await expect(page.locator('#filterYear')).toHaveValue('');
  await expect(cards).toHaveCount(50);

  // Erneuter Wechsel ins Tagebuch zeigt wieder die erste Seite
  await more.click();
  await expect(cards).toHaveCount(100);
  await goHome(page);
  await page.click('#homeTileLogbook');
  await expect(cards).toHaveCount(50);
});

test('Beim Start: Einträge ohne aktuelle Kennzahlen werden einmalig neu berechnet und gespeichert', async ({ page }) => {
  await seed(page, [
    { ...entries[0], summary: { totalScore: 1, maxTotal: 1, totalShots: 1 } }, // alte Kennzahlen ohne Version
    { ...entries[1], summary: { v: 999, totalScore: 7 } }                        // neuere App-Version: unangetastet
  ]);
  const stored = await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const get = req.result.transaction('sessions').objectStore('sessions').getAll();
      get.onsuccess = () => { req.result.close(); resolve(get.result); };
      get.onerror = () => reject(get.error);
    };
  }));
  const byId = Object.fromEntries(stored.map(s => [s.id, s]));
  expect(byId.a0.summary).toMatchObject({ v: 2, totalScore: 19, totalShots: 2, activeRoundsCount: 1 });
  expect(byId.a0.updatedAt).toBe(entries[0].updatedAt); // Bearbeitungsstand bleibt
  expect(byId.a1.summary).toEqual({ v: 999, totalScore: 7 });
});

test('Filter-Auswahl (Waffe, Distanz) folgt Datenänderungen, Auswahl bleibt bei der Suche erhalten', async ({ page }) => {
  await seed(page, [
    { ...entries[0], distance: '25m' },
    { ...entries[70], distance: '10m' } // Revolver
  ]);
  await page.click('#homeTileLogbook');
  await visible(page, 'viewLogbook');
  await page.click('#btnToggleFilters');
  await expect(page.locator('#filterWeapon option')).toHaveText(['Alle Waffen', 'Pistole', 'Revolver']);
  await expect(page.locator('#filterDistance option')).toHaveText(['Alle Distanzen', '10m', '25m']);

  // Suche ändert die Auswahllisten nicht und setzt die gewählte Waffe nicht zurück
  await page.selectOption('#filterWeapon', 'Revolver');
  await page.fill('#filterSearch', '10');
  await expect(page.locator('#filterWeapon')).toHaveValue('Revolver');
  await expect(page.locator('#logbookList > button')).toHaveCount(1);
  await page.click('#btnResetFilters');

  // Revolver-Eintrag löschen → verschwindet aus den Auswahllisten
  await page.locator('#logbookList > button', { hasText: 'Revolver' }).click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await visible(page, 'viewLogbook');
  await expect(page.locator('#filterWeapon option')).toHaveText(['Alle Waffen', 'Pistole']);
  await expect(page.locator('#filterDistance option')).toHaveText(['Alle Distanzen', '25m']);
});

test('Analyse: ab 60 Einträgen über mehrere Jahre zeigt der Verlauf Jahresmittel statt einzelner Einträge', async ({ page }) => {
  const mixed = entries.map((s, i) => (i < 100 ? { ...s, weaponName: 'Pistole' } : s)); // Pistole: 70 aus 2026, 30 aus 2025
  await seed(page, mixed);
  await page.click('#homeTileStats');
  await visible(page, 'viewStats');
  const rows = page.locator('#disciplineList button');
  await expect(rows).toHaveCount(2);
  await rows.first().click(); // zuletzt geschossen: Pistole
  await expect(page.locator('#statsDetailWeapon')).toHaveText('Pistole');
  await expect(page.locator('#chartHint')).toContainText('Jahresmittel (ab 60 Einträgen)');
  await expect(page.locator('#trendChartContainer text', { hasText: '20' }).filter({ hasText: '(' })).toHaveText(['2025 (30)', '2026 (70)']);
  await expect(page.locator('#trendChartContainer .chart-point')).toHaveCount(2);

  // Revolver mit 20 Einträgen: einzelne Punkte, anklickbar
  await page.click('#btnStatsBack');
  await rows.last().click();
  await expect(page.locator('#statsDetailWeapon')).toHaveText('Revolver');
  await expect(page.locator('#trendChartContainer .chart-point')).toHaveCount(20);
  await page.locator('#trendChartContainer .chart-point circle[r="5"]').last().click();
  await visible(page, 'viewEntry');
});
