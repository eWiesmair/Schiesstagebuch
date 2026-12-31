import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test as base } from '@playwright/test';
import { seedDefaultMasterData, startEmpty } from './seed.js';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'Schiesstagebuch.html');
export const APP_URL = `file://${APP}`;

// Jede Seite sammelt Konsolenfehler; am Testende darf keiner aufgetreten sein.
// Option masterData: 'empty' (Standard: „Leer starten“ gewählt, ohne Wertungsmodi/Scheiben), 'new' (Auswahl beim ersten Start offen) oder 'defaults' (die eingebauten
// Standard-Wertungsmodi und -Scheiben wie früher automatisch angelegt; per test.use({ masterData: 'defaults' })).
export const test = base.extend({
  masterData: ['empty', { option: true }],
  page: async ({ page, masterData }, use) => {
    const errors = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(String(err)));
    await page.goto(APP_URL);
    await expect(page.locator('#viewHome')).toBeVisible();
    if (masterData === 'defaults') await seedDefaultMasterData(page);
    if (masterData === 'empty') await startEmpty(page);
    await use(page);
    expect(errors, 'Konsolenfehler').toEqual([]);
  },
});
export { expect, seedDefaultMasterData, startEmpty };


export const visible = (page, id) => expect(page.locator(`#${id}`)).toBeVisible();

// Knopf-Regel (docs/Entscheidungen.md): je sichtbarer Karte höchstens ein goldener Knopf, sichtbare graue Knöpfe ohne Symbol
export async function expectButtonRule(page, id) {
  const problems = await page.locator(`#${id}`).evaluate(root => {
    const shown = el => el.getClientRects().length > 0;
    const out = [];
    root.querySelectorAll('.set-card, .set-list').forEach(card => {
      const gold = [...card.querySelectorAll('.btn-gold')].filter(shown);
      if (gold.length > 1) out.push(`mehrere goldene Knöpfe: ${gold.map(b => b.textContent.trim()).join(', ')}`);
    });
    root.querySelectorAll('.btn-grey').forEach(btn => {
      if (shown(btn) && [...btn.querySelectorAll('svg')].some(shown)) out.push(`grauer Knopf mit Symbol: ${btn.textContent.trim()}`);
    });
    return out;
  });
  expect(problems).toEqual([]);
}

export async function goHome(page) {
  await page.click('#btnHeaderHome');
  await visible(page, 'viewHome');
}

// Neuen Eintrag öffnen und Treffer über die Tastatur eingeben
export async function captureHits(page, keys) {
  await page.click('#homeTileEditor');
  await visible(page, 'viewEditor');
  await page.click('#tabBtnHits');
  await visible(page, 'panelHits');
  for (const key of keys) await page.keyboard.press(key);
}

export async function saveSession(page) {
  await page.click('#btnSaveSession');
  await expect(page.locator('#toast')).toContainText('gespeichert');
}

// Download auslösen und prüfen, dass eine echte PNG-Datei ankommt
export async function expectPngDownload(page, trigger, namePattern = /\.png$/) {
  const [download] = await Promise.all([page.waitForEvent('download'), trigger()]);
  expect(download.suggestedFilename()).toMatch(namePattern);
  const bytes = fs.readFileSync(await download.path());
  expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
  expect(bytes.length).toBeGreaterThan(10_000);
  return download;
}

// Unterseiten von „Daten & Sicherung“ und „Verbindungen“: über welche Seite sie erreichbar sind
const PARENT_PAGE = { device: 'data', cloud: 'data', github: 'data', file: 'data', share: 'data', restore: 'data', template: 'data', trash: 'restore', 'conn-github': 'connections', 'conn-cloud': 'connections',
  'about-install': 'about', 'about-report': 'about', 'about-privacy': 'about', 'about-legal': 'about', 'about-software': 'about', 'about-tech': 'about' };
// Einstellungen → Funktionen: Bereich → Seite
const FEATURE_PAGE = {
  featureBallistics: 'feature-ballistics', featureAppointments: 'feature-appointments', featureKi: 'feature-ki', featureAmmoKi: 'feature-ammo-ki', featureOpticKi: 'feature-optic-ki', featureMantis: 'feature-mantis',
  featureLaser: 'feature-laser', garminIpsc: 'garmin-ipsc', garminBallistics: 'garmin-ballistics'
};

// Von einer Unterseite Schritt für Schritt zurück zur Einstellungen-Übersicht
export async function backToHub(page) {
  const place = () => page.evaluate(() => (document.getElementById('settingsHub').classList.contains('hidden') ? document.getElementById('settingsPageTitle').textContent : ''));
  for (let at = await place(); at; at = await place()) {
    await page.click('#btnSettingsBack');
    await expect.poll(place).not.toBe(at);
  }
}

// Unterseite der Einstellungen öffnen wie der Nutzer: features | home | data | restore | trash | device | cloud | github | file | share | template | connections | conn-github | conn-cloud | about | about-…
export async function openSettingsPage(page, key) {
  if (await page.locator('#viewBackup').isHidden()) await page.click('#homeTileBackup');
  await visible(page, 'viewBackup');
  await backToHub(page);
  const path = [key];
  while (PARENT_PAGE[path[0]]) path.unshift(PARENT_PAGE[path[0]]);
  for (const step of path) await page.click(`#settingsRow-${step}`);
  await expect(page.locator('#settingsPageTitle')).toBeVisible();
}

// Einstellungen → Daten & Sicherung → Dieses Gerät → Gespeicherte Daten: Zähler prüfen (counts: { Sessions: '1', Weapons: '0', … } für
// #backupCount…). Die Einstellungen zeichnen nur die offene Seite, daher wie der Nutzer dort nachsehen; danach zurück
// zur Übersicht bzw. zur Seite back.
export async function expectDbCounts(page, counts, { back = null } = {}) {
  await openSettingsPage(page, 'device');
  for (const [name, text] of Object.entries(counts)) await expect(page.locator(`#backupCount${name}`)).toHaveText(text);
  await backToHub(page);
  if (back) await openSettingsPage(page, back);
}

// Einstellungen: eine Klapp-Karte aufklappen (Standard: alle zugeklappt), z. B. backupDbLocal
export async function openCard(page, id) {
  if (await page.locator(`#${id}Body`).isHidden()) await page.click(`#${id} .collapse-toggle`);
  await visible(page, `${id}Body`);
}

// Einstellungen → Funktionen: Seite einer Funktion öffnen (id: Bereich aus FEATURE_PAGE), auch von der Seite einer anderen Funktion aus
export const featureRow = (page, id) => page.locator(`#settingsRow-${FEATURE_PAGE[id]}`);
export const featureStatus = (page, id) => featureRow(page, id).locator('[data-hub-summary]');
export async function openFeature(page, id) {
  if (await page.locator('#backupFeatures').isHidden()) await openSettingsPage(page, 'features');
  await featureRow(page, id).click();
  await visible(page, id);
}

// Einstellungen → Funktionen: MantisX freischalten (Standard: aus) und zurück zur Startseite
export async function enableMantis(page) {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureMantis');
  await page.locator('#toggleMantis').check({ force: true });
  await expect(page.locator('#toggleMantis')).toBeChecked();
  await goHome(page);
}

// Stammdaten: Seite einer Liste öffnen wie der Nutzer (weapons | ammo | … aus ui/masterNav.js), von der Startseite, der Übersicht oder einer anderen Liste aus
export async function openMasterPage(page, key) {
  if (await page.locator('#viewMaster').isHidden()) await page.click('#homeTileMaster');
  await visible(page, 'viewMaster');
  if (await page.locator('#masterHub').isHidden()) {
    const title = await page.locator(`#masterRow-${key} .set-title`).textContent();
    if (await page.locator('#masterPageTitle').textContent() === title) return;
    await page.click('#btnMasterBack');
    if (await page.locator('#viewHome').isVisible()) await page.click('#homeTileMaster'); // Liste war direkt von der Startseite geöffnet (Kachel „Ballistik“)
  }
  await page.click(`#masterRow-${key}`);
  await visible(page, 'masterPageHeader');
}
// „+ Neu“ auf der Seite einer Liste
const NEW_BUTTON = { weapons: 'btnNewWeapon', ammo: 'btnNewAmmo', optics: 'btnNewOptic', reticles: 'btnNewReticle', combos: 'btnNewCombo', targets: 'btnNewTarget', profiles: 'btnNewProfile', cards: 'btnNewCard', ranges: 'btnNewRange', clubs: 'btnNewClub', shooter: 'btnEditShooter' };
export async function newItem(page, key) {
  await openMasterPage(page, key);
  await page.click(`#${NEW_BUTTON[key]}`);
}
// Kurzinfo (Pille) der Liste in der Übersicht
export const masterSummary = (page, key) => page.locator(`#masterRow-${key} [data-hub-summary]`);
const LIST_PAGE = { weaponList: 'weapons', ammoList: 'ammo', opticList: 'optics', reticleList: 'reticles', comboList: 'combos', targetList: 'targets', profileList: 'profiles', cardList: 'cards', rangeList: 'ranges', clubList: 'clubs', shooterView: 'shooter' };

// Datensatz-Seite (ui/itemPage.js): Zeile der Liste öffnet die Details; dort Bearbeiten, Löschen, Zurück zur Liste
export async function openItem(page, list, name) {
  if (LIST_PAGE[list]) await openMasterPage(page, LIST_PAGE[list]);
  await page.click(`#${list} button[aria-label="${name} öffnen"]`);
  await expect(page.locator('#itemDetail')).toBeVisible();
}
export async function editItem(page, list, name) {
  await openItem(page, list, name);
  await page.click('#btnItemEdit');
}
export async function removeItem(page, list, name) {
  await openItem(page, list, name);
  await page.click('#btnItemDelete');
}
// Nach dem Speichern stehen die Details offen: zurück zur Liste
export async function backToList(page) {
  await page.click('#btnItemBack');
  await expect(page.locator('#viewItem')).toBeHidden();
}
