import fs from 'node:fs';
import { expect, openItem, test, visible } from './helpers.js';
import { DB_NAME } from '../src/js/core/constants.js';

// Umstellung „Scheibe und Wertung trennen“: Bestand alter Form (Format 9) in der Datenbank, die App wandelt ihn beim Start um.
const OLD = JSON.parse(fs.readFileSync(new URL('../tests/fixtures/stammdaten-format9.json', import.meta.url), 'utf8'));
const target = (id) => OLD.targets.find(t => t.id === id);
const entry = (id, date, targetId, rounds, extra = {}) => ({
  id, date, createdAt: `${date}T10:00:00.000Z`, updatedAt: `${date}T10:00:00.000Z`, schemaVersion: 9, sessionType: 'training', withFormat: true, scoringMode: 'rings',
  targetType: 'target', target: target(targetId), targetFace: 'precision', ringMax: target(targetId).ringMax, roundsCount: 1, shotsPerRound: 3, rounds, shotPlots: [],
  weaponId: 'w1', weaponName: 'Glock 17', weaponCaliber: '9 mm', rangeId: 'r1', location: 'Teststand Nord', distance: '25m', ...extra
});
const card = (id, name, targetId) => ({ id, name, rangeId: 'r1', weaponId: 'w1', caliber: '9 mm', distance: '25m', targetId, ammoId: '' });
const META = {
  targets: OLD.targets, scoringProfiles: OLD.scoringProfiles,
  customWeapons: [{ id: 'w1', name: 'Glock 17', icon: 'pistol', calibers: ['9 mm'] }], customRanges: [{ id: 'r1', name: 'Teststand Nord', distances: ['25m'] }],
  targetCards: [card('k1', 'G17-9-TN-25-P10', 'tg_precision_x'), card('k2', 'G17-9-TN-25-P11', 'tg_precision_11')],
  shortCodes: { weapon: { w1: 'G17' }, caliber: { '9x19': '9' }, range: { r1: 'TN' }, target: { tg_precision_x: 'P10', tg_precision_11: 'P11' }, ammo: {} }
};
const SESSIONS = [entry('a', '2026-11-01', 'tg_precision_x', [['X', '10', '9']], { scoringProfileId: 'sp_rings' }), entry('b', '2026-11-02', 'tg_precision_11', [['11', '10', '9']])];

const write = (page) => page.evaluate(async ({ name, meta, sessions }) => {
  const db = await new Promise((resolve) => { const req = indexedDB.open(name); req.onsuccess = () => resolve(req.result); });
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['meta', 'sessions'], 'readwrite');
    Object.entries(meta).forEach(([key, value]) => tx.objectStore('meta').put({ key, value }));
    sessions.forEach(s => tx.objectStore('sessions').put(s));
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}, { name: DB_NAME, meta: META, sessions: SESSIONS });

test.beforeEach(async ({ page }) => {
  await write(page);
  await page.reload();
});

test('Alter Bestand: Übersicht einmal zeigen, Scheiben zusammengelegt, Karten und Kürzel am Wertungsmodus', async ({ page }) => {
  await visible(page, 'confirmModal');
  await expect(page.locator('#confirmMessage')).toContainText('Scheibe „Präzision“ statt „Präzision 1–10 + X“, „Präzision 1–11“');
  await expect(page.locator('#confirmMessage')).toContainText('Für deine Karten angelegt: Wertungsmodus „Präzision 1–11“');
  // Unbestätigt kommt sie beim nächsten Start wieder, danach nicht mehr
  await page.reload();
  await visible(page, 'confirmModal');
  await page.click('#btnConfirmOk');
  await visible(page, 'profileList');
  await expect(page.locator('#profileList')).toContainText('Ringe/Punkte • Zielscheibe • Präzision 1–11');

  await openItem(page, 'profileList', 'Präzision 1–11');
  await expect(page.locator('#itemFacts')).toContainText('P11');
  await page.reload();
  await visible(page, 'viewHome');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await page.click('#homeTileMaster');
  await expect(page.locator('#masterTargets .collapse-summary')).toHaveText('4');
  await expect(page.locator('#cardList')).toContainText('G17-9-TN-25-P11');
  await expect(page.locator('#cardList')).not.toContainText('fehlt');
});

test('Alte Einträge: gleiches Ergebnis, Bearbeiten zeigt Scheibe und Wertung', async ({ page }) => {
  await page.click('#btnConfirmCancel');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await page.click('#homeRecentAll');
  const row = page.locator('#logbookList > button', { hasText: '02.11.2026' });
  await expect(row).toContainText(/30\s*\/\s*33/);
  await row.click();
  await page.click('#btnEntryEdit');
  await page.click('#tabBtnSetup');
  await expect(page.locator('#sessionTargetName')).toHaveText('Präzision · Wertung 1–11');
  await expect(page.locator('#selectScoringProfile option:checked')).toHaveText('Präzision 1–11');
});
