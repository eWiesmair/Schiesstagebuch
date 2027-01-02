import { createNewEditorState } from '../src/js/core/model.js';
import { scoreShot } from '../src/js/core/shotPlot.js';
import { defaultTargets, getTargetGeometry } from '../src/js/core/targets.js';
import { expect, goHome, openSettingsPage, test, visible } from './helpers.js';

const TARGETS = Object.fromEntries(defaultTargets().map(t => [t.id, t]));
const PATTERN = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.5, 0], [-0.5, 0]];

// Eintrag mit 10 Treffern im Abstand r um den Treffpunkt x/y (mm), Ringwerte aus der Lage
function entry(id, date, { x = 0, y = 0, r = 20, target = 'tg_precision', plot = true, ...rest } = {}) {
  const st = createNewEditorState({
    roundsCount: 2, shotsPerRound: 5, target: TARGETS[target], distance: '25m', weaponId: 'w1', weaponName: 'Glock 17', weaponCaliber: '9 mm', ammo: 'S&B', ...rest
  });
  const face = getTargetGeometry(st.target, st.innerScoring);
  const pts = PATTERN.map(([a, b], i) => ({ r: Math.floor(i / 5), s: i % 5, x: x + a * r, y: y + b * r }));
  const rounds = [0, 1].map(n => pts.filter(p => p.r === n).map(p => scoreShot(face, p.x, p.y, 9).token));
  return { ...st, id, date, rounds, shotPlots: plot ? pts : [], createdAt: `${date}T10:00:00.000Z`, updatedAt: `${date}T10:00:00.000Z` };
}

// Glock 25 m: Treffpunkt wandert nach links unten · Glock 25 m Schnellfeuer und Büchse 100 m: gut und stabil
const SESSIONS = [
  ...[1, 2, 3].map(d => entry(`g${d}`, `2026-01-0${d}`)),
  ...[4, 5, 6].map(d => entry(`g${d}`, `2026-01-0${d}`, { x: -60, y: -60, distance: '25 m', ...(d === 5 ? { sessionType: 'competition', ammo: 'Geco' } : {}) })),
  ...[1, 2, 3, 4, 5, 6].map(d => entry(`d${d}`, `2026-02-0${d}`, { target: 'tg_duel' })),
  entry('b1', '2026-03-01', { weaponId: 'w2', weaponName: 'Büchse', weaponCaliber: '.308', weaponIcon: 'precision', distance: '100m', plot: false })
];

test.beforeEach(async ({ page }) => {
  await page.evaluate((items) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      items.forEach(s => tx.objectStore('sessions').put(s));
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), SESSIONS);
  await page.reload();
  await visible(page, 'viewHome');
});

const row = (page, text) => page.locator('#disciplineList button', { hasText: text });

test('Übersicht trennt Waffe, Kaliber, Distanz und Scheibe; Startseite zeigt die zuletzt geschossenen mit genug Einträgen', async ({ page }) => {
  // Büchse (ein Eintrag) fehlt, zuletzt geschossene zuerst
  const trends = page.locator('#homeTrendsList > button');
  await expect(trends).toHaveCount(2);
  await expect(trends.nth(0)).toContainText('● gleich');
  await expect(trends.nth(0)).toContainText('25 m · Schnellfeuer 1–10 + X');
  await expect(trends.nth(1)).toContainText('▼ schwächer');
  await expect(trends.nth(1)).toContainText('davor');
  await trends.nth(1).click();
  await visible(page, 'statsDetail');
  await expect(page.locator('#statsDetailTitle')).toHaveText('25 m · Präzision 1–10 + X');
  await page.goBack();
  await visible(page, 'viewHome');
  await page.click('#homeTrendsAll');
  await visible(page, 'statsOverview');
  await expect(page.locator('#disciplineList h2')).toHaveText(['Büchse · .308', 'Glock 17 · 9 mm']);
  await expect(page.locator('#disciplineList button')).toHaveCount(3);
  await expect(row(page, 'Schnellfeuer')).toContainText('● gleich');
  await expect(row(page, '25 m').filter({ hasText: 'Präzision' })).toContainText('▼ schwächer');
  await expect(page.locator('#viewStats')).not.toContainText('%'); // kein Gesamtwert über alle Disziplinen
});

test('Auswahl „Waffe + Kaliber“: zeigt nur diese Waffe, bleibt nach der Detailseite, fällt auf „Alle Waffen“ zurück', async ({ page }) => {
  await page.click('#homeTrendsAll');
  const weapon = page.locator('#statsWeapon');
  const titles = page.locator('#disciplineList h2');
  await expect(weapon.locator('option')).toHaveText(['Alle Waffen', 'Büchse · .308', 'Glock 17 · 9 mm']);
  await weapon.selectOption({ label: 'Glock 17 · 9 mm' });
  await expect(titles).toHaveText(['Glock 17 · 9 mm']);
  await expect(page.locator('#disciplineList button')).toHaveCount(2);
  await expect(weapon).toHaveClass(/chip-on/);
  await expect(page.locator('#weaponStatsTableBody tr')).toHaveCount(2); // Schüsse je Waffe: immer alle
  await row(page, 'Schnellfeuer').click();
  await visible(page, 'statsDetail');
  await page.click('#btnStatsBack');
  await expect(titles).toHaveText(['Glock 17 · 9 mm']);

  // einziger Eintrag der gewählten Waffe gelöscht: wieder alle, bei nur einer Waffe ohne Auswahl
  await weapon.selectOption({ label: 'Büchse · .308' });
  await row(page, '100 m').click();
  await page.locator('#trendChartContainer .chart-point circle[r="5"]').click();
  await visible(page, 'viewEntry');
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await goHome(page);
  await page.click('#homeTrendsAll');
  await expect(titles).toHaveText(['Glock 17 · 9 mm']);
  await expect(weapon).toBeHidden();
});

test('Detailseite: Einschätzung, Trefferlage, Auswahl, Art, Munition; Zurück führt schrittweise heraus', async ({ page }) => {
  await page.click('#homeTrendsAll');
  await row(page, '25 m').filter({ hasText: 'Präzision' }).click();
  await visible(page, 'statsDetail');
  await expect(page.locator('#statsDetailTitle')).toHaveText('25 m · Präzision 1–10 + X');
  await expect(page.locator('#statsVerdict')).toContainText('▼ Zuletzt schwächer');
  await expect(page.locator('#statsVerdictText')).toContainText('85 mm gewandert und liegt jetzt 60 mm links, 60 mm tief');
  await expect(page.locator('#statsVerdictText')).toContainText('Bei mittiger Trefferlage wären es');
  await expect(page.locator('#statsPlotCount')).toHaveText('30 Treffer aus 3 Einträgen');
  await visible(page, 'statsPlotBefore');
  await expect(page.locator('#statsNumbers')).toContainText('85 mm');
  await expect(page.locator('#statsAmmoBody tr')).toHaveCount(2);
  await visible(page, 'statsSeries');

  // Auswahl „3 davor“: mittig, ohne Vergleichsring
  await page.click('#statsSpanSwitch [data-span="previous"]');
  await expect(page.locator('#statsNumbers')).toContainText('0 mm');
  await expect(page.locator('#statsPlotBefore')).toBeHidden();
  await page.click('#statsSpanSwitch [data-span="all"]');
  await expect(page.locator('#statsPlotCount')).toHaveText('60 Treffer aus 6 Einträgen');

  // Nur Bewerb: ein Eintrag, noch keine Einschätzung
  await page.click('#statsTypeSwitch [data-type="competition"]');
  await expect(page.locator('#statsVerdict')).toHaveText('Einschätzung ab 6 Einträgen (aktuell 1)');
  await expect(page.locator('#statsSpanSwitch')).toBeHidden();
  await expect(page.locator('#trendChartContainer .chart-point')).toHaveCount(1);

  // Eintrag öffnen, zurück zur Disziplin (Auswahl bleibt), dann Zurück-Taste zur Übersicht und Startseite
  await page.locator('#trendChartContainer .chart-point rect').click(); // Raute = Bewerb
  await visible(page, 'viewEntry');
  await page.click('#btnEntryBack');
  await visible(page, 'statsDetail');
  await expect(page.locator('#trendChartContainer .chart-point')).toHaveCount(1);
  await page.goBack();
  await visible(page, 'statsOverview');
  await page.goBack();
  await visible(page, 'viewHome');
});

test('Gefühl: Gesichter im Verlauf, Tabelle je Gefühl, Satz in der Einschätzung; ohne Angaben nichts davon', async ({ page }) => {
  await page.click('#homeTrendsAll');
  await row(page, 'Schnellfeuer').click();
  await visible(page, 'statsDetail');
  await expect(page.locator('#statsFeeling')).toBeHidden();
  await expect(page.locator('#trendChartContainer .chart-point svg')).toHaveCount(0);
  await page.click('#btnStatsBack');
  await page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      const store = tx.objectStore('sessions');
      [5, 4, 4, 2, 1, 2].forEach((feeling, i) => { store.get(`g${i + 1}`).onsuccess = (e) => store.put({ ...e.target.result, feeling }); });
      tx.oncomplete = () => { req.result.close(); resolve(); };
    };
  }));
  await page.reload();
  await visible(page, 'viewHome');
  await page.click('#homeTrendsAll');
  await row(page, '25 m').filter({ hasText: 'Präzision' }).click();
  await expect(page.locator('#statsVerdictText')).toContainText('Du hast dich zuletzt schlechter gefühlt als davor.');
  await expect(page.locator('#trendChartContainer .chart-point svg')).toHaveCount(6);
  await expect(page.locator('#chartHint')).toContainText('Gesicht = Gefühl.');
  await expect(page.locator('#statsFeelingBody tr')).toHaveCount(4);
  await expect(page.locator('#statsFeelingBody tr').first()).toContainText('Sehr stark');
  await expect(page.locator('#statsFeelingText')).toContainText('mehr als an schwachen');
});

test('Ohne Trefferbild: Ergebnis und Hinweis statt Trefferlage', async ({ page }) => {
  await page.click('#homeTrendsAll');
  await row(page, '100 m').click();
  await expect(page.locator('#statsPlot')).toBeHidden();
  await expect(page.locator('#statsPlotMissing')).toContainText('kein Trefferbild');
  await expect(page.locator('#statsNumbers')).toContainText('Ø Ringe');
  await page.click('#btnStatsBack');
  await visible(page, 'statsOverview');
  await goHome(page);
});

test('Innenzone als X und als eigene Zahl: Trefferlage gemeinsam, auf Wunsch alles (Einstellungen → Analyse)', async ({ page }) => {
  // dazu drei Einträge derselben Scheibe mit 1–11
  const plus = [7, 8, 9].map(d => entry(`p${d}`, `2026-01-0${d}`, { innerScoring: 'plus', x: -60, y: -60 }));
  await page.evaluate((items) => new Promise((resolve) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onsuccess = () => {
      const tx = req.result.transaction('sessions', 'readwrite');
      items.forEach(s => tx.objectStore('sessions').put(s));
      tx.oncomplete = () => { req.result.close(); resolve(); };
    };
  }), plus);
  await page.reload();
  await visible(page, 'viewHome');
  await page.click('#homeTrendsAll');
  const precision = row(page, '25 m').filter({ hasText: 'Präzision' });
  await expect(precision).toHaveCount(2);
  await precision.filter({ hasText: 'Präzision 1–10 + X' }).click();
  await expect(page.locator('#statsDetailConverted')).toBeHidden();
  await expect(page.locator('#statsPlotCount')).toHaveText('60 Treffer aus 6 Einträgen, davon 30 aus 1–11');
  await page.click('#statsSpanSwitch [data-span="all"]');
  await expect(page.locator('#statsPlotCount')).toHaveText('90 Treffer aus 9 Einträgen, davon 30 aus 1–11');

  // Einstellung: Standard gewählt, dann alles gemeinsam mit Innenzone als eigene Zahl (bleibt nach dem Neuladen)
  await goHome(page);
  await openSettingsPage(page, 'analysis');
  await expect(page.locator('[data-inner-zone="plot"]')).toHaveAttribute('aria-checked', 'true');
  await page.click('[data-inner-zone="plus"]');
  await expect(page.locator('[data-inner-zone="plus"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('[data-inner-zone="plot"]')).toHaveAttribute('aria-checked', 'false');
  await page.reload();
  await visible(page, 'viewHome');
  await page.click('#homeTrendsAll');
  await expect(precision).toHaveCount(1);
  await expect(precision).toContainText('Präzision 1–11');
  await expect(precision).toContainText('Präzision 1–11 | 1–10 + X');
  await expect(precision).not.toContainText('umgerechnet'); // steht auf der Detailseite
  await expect(precision).toContainText('9 Einträge');
  await precision.click();
  await expect(page.locator('#statsDetailTitle')).toHaveText('25 m · Präzision 1–11');
  await expect(page.locator('#statsDetailConverted')).toHaveText('inkl. 1–10 + X, umgerechnet');
  await page.click('#statsSpanSwitch [data-span="all"]');
  await expect(page.locator('#statsPlotCount')).toHaveText('90 Treffer aus 9 Einträgen, davon 60 aus 1–10 + X');
});
