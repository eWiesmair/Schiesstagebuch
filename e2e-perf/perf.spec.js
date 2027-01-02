// Laufzeit-Test (docs/Performance-Konzept.md, Schritt F): 5000 Einträge, CPU 4× gedrosselt (≈ Mittelklasse-Handy).
// Schlägt an, wenn Start, Speichern, Tagebuch, Suche oder Analyse deutlich langsamer werden.
// Grenzwerte mit reichlich Reserve für schwankende CI-Rechner (gemessene Werte stehen im Testbericht).
import { captureHits, expect, goHome, test } from '../e2e/helpers.js';

// Bestand wie bei einem echten Nutzer: mit den Standard-Wertungsmodi und -Scheiben (eine neue App startet ohne)
test.use({ masterData: 'defaults' });

const COUNT = 5000;
const CPU_SLOWDOWN = 4;
// Grenzwerte (ms) – gemessen in der Seite (performance.now bis zum nächsten Bild), nicht mit Playwright-Wartezeiten,
// die unter gedrosselter CPU selbst langsam werden. Gemessen 2026-12 (lokal, 3 Läufe): start 480–780, logbook 60–90,
// search 43–64, save 184–215; stats 1550–1620 vor, 56–80 nach Schritt H (Verlauf ab 60 Einträgen als Jahresmittel).
// Grenzen ≈ 3–5× darüber (CI-Rechner schwanken); nach einer Verbesserung hier enger stellen.
const LIMIT_MS = {
  start: 3000,     // Neuladen bis Startseite mit allen Einträgen (ab Navigationsbeginn)
  logbook: 500,    // Tagebuch öffnen (erste Seite, 50 Karten)
  search: 400,     // Suche: ein Begriff
  stats: 500,      // Analyse öffnen
  save: 1000       // Eintrag speichern bis zum Hinweis danach (inkl. Änderungsprotokoll)
};

// Einträge direkt in IndexedDB anlegen (ohne Kennzahlen – die App ergänzt sie beim ersten Start, siehe B2)
async function seed(page, count) {
  await page.evaluate((n) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      const store = tx.objectStore('sessions');
      const weapons = ['Pistole', 'Revolver', 'Büchse', 'Flinte'];
      for (let i = 0; i < n; i++) {
        const date = new Date(Date.UTC(2006, 0, 1) + i * 86400000 * 4).toISOString().slice(0, 10);
        const ring = String(6 + (i % 5));
        store.put({
          id: `p${i}`, date, createdAt: `${date}T10:00:00.000Z`, updatedAt: `${date}T10:00:00.000Z`,
          weaponName: weapons[i % weapons.length], distance: i % 2 ? '25m' : '10m', location: `Stand ${i % 7}`,
          scoringMode: 'rings', roundsCount: 5, shotsPerRound: 5,
          rounds: Array.from({ length: 5 }, () => Array(5).fill(ring))
        });
      }
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), count);
}

// In der Seite messen: Aktion auslösen und warten, bis der Zielzustand im DOM steht und ein Bild gezeichnet ist.
// action: { click } oder { input: [selector, text] }; until: { selector, text } oder { selector, minChildren }
function timeInPage(page, action, until) {
  return page.evaluate(({ action, until }) => new Promise((resolve, reject) => {
    const t0 = performance.now();
    if (action.click) document.querySelector(action.click).click();
    if (action.input) {
      const el = document.querySelector(action.input[0]);
      el.value = action.input[1];
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const done = () => {
      const el = document.querySelector(until.selector);
      if (!el) return false;
      if (until.text !== undefined) return el.textContent.trim() === until.text;
      return el.children.length >= until.minChildren && el.getClientRects().length > 0;
    };
    const check = () => {
      if (done()) { requestAnimationFrame(() => setTimeout(() => resolve(Math.round(performance.now() - t0)), 0)); return; }
      if (performance.now() - t0 > 30000) { reject(new Error(`Zeitüberschreitung: ${JSON.stringify(until)}`)); return; }
      requestAnimationFrame(check);
    };
    check();
  }), { action, until });
}

function check(label, ms) {
  test.info().annotations.push({ type: label, description: `${ms} ms (Grenze ${LIMIT_MS[label]} ms)` });
  console.log(`[Laufzeit] ${label}: ${ms} ms (Grenze ${LIMIT_MS[label]} ms)`);
  expect(ms, `${label} zu langsam`).toBeLessThan(LIMIT_MS[label]);
}

test('Laufzeit mit 5000 Einträgen (CPU 4× gedrosselt)', async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page, COUNT);
  // Erster Start: Kennzahlen ergänzen, Änderungsprotokoll anlegen (einmalig, nicht gemessen)
  await page.reload();
  await expect(page.locator('#homeActivityList > button').first()).toContainText('gesamt 5.000', { timeout: 60_000 });

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });

  // Start: Neuladen bis die Startseite alle Einträge zeigt (Zeit ab Navigationsbeginn)
  await page.reload();
  const startMs = await page.evaluate(() => new Promise((resolve) => {
    const poll = () => {
      const el = document.querySelector('#homeActivityList > button');
      if (el && el.textContent.includes('gesamt 5.000')) resolve(Math.round(performance.now()));
      else requestAnimationFrame(poll);
    };
    poll();
  }));
  check('start', startMs);

  check('logbook', await timeInPage(page, { click: '#homeRecentAll' }, { selector: '#logbookList', minChildren: 50 }));
  check('search', await timeInPage(page, { input: ['#filterSearch', 'Revolver'] },
    { selector: '#logbookFilterSummary', text: '1250 von 5000 Einträgen · 50 angezeigt' }));

  await goHome(page);
  // Die Tabelle „Schüsse je Waffe“ wird zuletzt gefüllt (4 Waffen); jede Waffe hat eine Disziplin mit einem Viertel der Einträge
  check('stats', await timeInPage(page, { click: '#homeTrendsAll' }, { selector: '#weaponStatsTableBody', minChildren: 4 }));
  await expect(page.locator('#disciplineList button', { hasText: /1\.?250 Einträge/ })).toHaveCount(4);

  await goHome(page);
  await captureHits(page, ['9', 'T']);
  // Gespeichert = Hinweis „Im Tagebuch gespeichert“ (kein Dialog mehr nach dem Speichern)
  check('save', await timeInPage(page, { click: '#btnSaveSession' }, { selector: '#toastInner', text: 'Im Tagebuch gespeichert' }));
  await goHome(page);
  await expect(page.locator('#homeActivityList > button').first()).toContainText('gesamt 5.001');
});
