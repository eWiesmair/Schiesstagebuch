// Cloud-Abgleich einrichten – gegen die Firebase-Emulatoren (Auth 9099, Firestore 8080).
// Ablauf wie in docs/Firebase-Einrichtung.md: Konfiguration → Anmelden → Regeln → Sync-Passwort.
import { expect, test as base } from '@playwright/test';
import { buildDeviceLink } from '../src/js/core/deviceLink.js';
import { connectGithub, useGithubFake } from '../e2e/githubHelpers.js';
import { openFeature, openSettingsPage } from '../e2e/helpers.js';
import { seedDefaultMasterData, startEmpty } from '../e2e/seed.js';
import { mantisFiles } from '../e2e/mantisCsv.js';
import { createGithubFake } from '../tests/githubFake.js';

const PROJECT = 'demo-schiesstagebuch';
const AUTH = 'http://127.0.0.1:9099';
const FIRESTORE = 'http://127.0.0.1:8080';
const CONFIG = `const firebaseConfig = {
  apiKey: "demo-api-key-schiesstagebuch-0000",
  authDomain: "${PROJECT}.firebaseapp.com",
  projectId: "${PROJECT}",
  appId: "1:123456789:web:abcdef0123"
};`;
const LOGIN_PASSWORD = 'anmelde-passwort';
const SYNC_PASSWORD = 'mein geheimes Sync-Passwort';
const APP = '/Schiesstagebuch.html';

// Abgelehnte Anfragen (Regelprüfung, falsches Passwort) meldet der Browser als „Failed to load resource“ – erwartet.
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('console', msg => { if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(String(err)));
    await use(page);
    expect(errors, 'Konsolenfehler').toEqual([]);
  },
});

async function api(url, { method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${JSON.stringify(json)}`);
  return json;
}

const publishRules = (content) => api(`${FIRESTORE}/emulator/v1/projects/${PROJECT}:securityRules`, {
  method: 'PUT', body: { rules: { files: [{ name: 'firestore.rules', content }] } }
});

async function createUser(email) {
  const json = await api(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
    method: 'POST', body: { email, password: LOGIN_PASSWORD, returnSecureToken: true }
  });
  return json.localId;
}

const DENY_ALL = "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if false; } } }";
const ALLOW_ALL = "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if true; } } }";

// App öffnen. Die Abläufe hier bauen auf den eingebauten Standard-Wertungsmodi und -Scheiben auf (eine neue App
// startet ohne): je Gerät (Browser-Kontext) beim ersten Öffnen anlegen – außer mit { empty: true } (neues, leeres Gerät).
const seededContexts = new WeakSet();
async function openApp(page, { empty = false } = {}) {
  await page.goto(APP);
  await expect(page.locator('#viewHome')).toBeVisible();
  if (seededContexts.has(page.context())) return;
  seededContexts.add(page.context());
  if (empty) { await startEmpty(page); return; }
  await seedDefaultMasterData(page);
}

// Verbindung zur Cloud (Einrichtung); abgeglichen wird auf der Seite „cloud“
async function openCloud(page, options) {
  await openApp(page, options);
  await gotoSettingsPage(page, 'conn-cloud');
}

// Einstellungen: Unterseite öffnen (Bezeichnungen wie openSettingsPage), von der Startseite, der Übersicht oder einer anderen Unterseite aus;
// ist sie schon offen, bleibt sie, wie sie ist (Zustand der Unterpunkte)
const SETTINGS_SECTION = {
  features: 'backupFeatures', home: 'settingsHome', data: 'settingsData', cloud: 'backupCloud', github: 'settingsGithub', 'conn-cloud': 'connCloud', 'conn-github': 'connGithub',
  device: 'backupDevice', restore: 'settingsRestore', trash: 'backupTrash', template: 'settingsTemplate'
};
async function gotoSettingsPage(page, key) {
  if (await page.locator(`#${SETTINGS_SECTION[key]}`).isHidden()) await openSettingsPage(page, key);
  await expect(page.locator(`#${SETTINGS_SECTION[key]}`)).toBeVisible();
}

// Kurzinfo der Zeile „Cloud-Abgleich“ unter Daten & Sicherung (auf der Cloud-Seite selbst verdeckt)
const summary = (page) => page.locator('#settingsRow-cloud [data-hub-summary]');

// Menüpunkt aufklappen (starten zugeklappt): Cloud-Stand prüfen beim Cloud-Abgleich, Sync-Passwort und Konto bei der Verbindung
async function expandCloudItem(page, id) {
  if (['cloudPassword', 'cloudStatus'].includes(id)) await gotoSettingsPage(page, 'conn-cloud');
  if (await page.locator(`#${id}Body`).isHidden()) await page.click(`[aria-controls="${id}Body"]`);
  await expect(page.locator(`#${id}Body`)).toBeVisible();
}

async function enterConfigAndSignIn(page, email, password = LOGIN_PASSWORD) {
  await page.fill('#inputCloudConfig', CONFIG);
  await page.click('#btnCloudConfigSave');
  await expect(page.locator('#cloudStepLogin')).toBeVisible();
  await expect(page.locator('#cloudProjectId')).toHaveText(PROJECT);
  await page.fill('#inputCloudEmail', email);
  await page.fill('#inputCloudPassword', password);
  await page.click('#btnCloudSignIn');
}

test.beforeEach(async () => {
  await publishRules(DENY_ALL);
  await api(`${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
});

test('Einrichtung: Konfiguration, Anmeldung, Regeln, Sync-Passwort; zweites Gerät entsperrt', async ({ page, browser }) => {
  const email = `schuetze-${Date.now()}@example.com`;
  const uid = await createUser(email);

  await openCloud(page);
  await expect(summary(page)).toHaveText('Nicht eingerichtet');
  await expect(page.locator('#cloudStepConfig')).toBeVisible();

  // Ungültige Konfiguration
  await page.fill('#inputCloudConfig', 'irgendwas');
  await page.click('#btnCloudConfigSave');
  await expect(page.locator('#cloudError')).toContainText('fehlt');

  // Falsches Anmelde-Passwort
  await enterConfigAndSignIn(page, email, 'falsch-falsch');
  await expect(page.locator('#cloudError')).toHaveText('E-Mail oder Anmelde-Passwort ist falsch.');
  await expect(summary(page)).toHaveText('Anmeldung nötig');

  // Richtig anmelden → Regeln fehlen (Datenbank gesperrt wie im „Produktionsmodus“)
  await page.fill('#inputCloudPassword', LOGIN_PASSWORD);
  await page.click('#btnCloudSignIn');
  await expect(page.locator('#cloudStepRules')).toBeVisible();
  await expect(page.locator('#cloudUserEmail')).toHaveText(email);
  await expect(page.locator('#cloudRulesStatus')).toContainText('noch nicht veröffentlicht');
  await expect(summary(page)).toHaveText('Sicherheitsregeln fehlen');
  const rules = await page.inputValue('#cloudRulesText');
  expect(rules).toContain(`uid == '${uid}'`);

  // Zu offene Regeln („Testmodus“) werden erkannt
  await publishRules(ALLOW_ALL);
  await page.click('#btnCloudCheckRules');
  await expect(page.locator('#cloudRulesStatus')).toContainText('erlaubt mehr als vorgesehen');

  // Vorgegebene Regeln veröffentlichen → Sync-Passwort festlegen
  await publishRules(rules);
  await page.click('#btnCloudCheckRules');
  await expect(page.locator('#cloudStepCreate')).toBeVisible();
  await expect(summary(page)).toHaveText('Sync-Passwort festlegen');

  await page.fill('#inputCloudPass1', 'kurz');
  await page.fill('#inputCloudPass2', 'kurz');
  await page.click('#btnCloudCreateKey');
  await expect(page.locator('#cloudError')).toContainText('mindestens 10 Zeichen');
  await page.fill('#inputCloudPass1', SYNC_PASSWORD);
  await page.fill('#inputCloudPass2', `${SYNC_PASSWORD}!`);
  await page.click('#btnCloudCreateKey');
  await expect(page.locator('#cloudError')).toContainText('stimmen nicht überein');
  await page.fill('#inputCloudPass2', SYNC_PASSWORD);
  await page.click('#btnCloudCreateKey');
  await expect(page.locator('#cloudStepReady')).toBeVisible();
  await expect(summary(page)).toHaveText(/^heute |^Eingerichtet$/);

  // In der Cloud liegt nur der verschlüsselte Schlüsselbund
  const keyring = await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/meta/keyring`);
  expect(Object.keys(keyring.fields).sort()).toEqual(['alg', 'iterations', 'iv', 'salt', 'updatedAt', 'v', 'wrapped']);
  expect(JSON.stringify(keyring)).not.toContain(SYNC_PASSWORD);

  // Nach dem Neuladen weiterhin eingerichtet (Anmeldung und Schlüssel bleiben auf dem Gerät)
  await openCloud(page);
  await expect(summary(page)).toHaveText(/^heute |^Eingerichtet$/);
  await expect(page.locator('#cloudConnected')).toBeVisible();
  await gotoSettingsPage(page, 'cloud');
  await expect(page.locator('#cloudStepReady')).toBeVisible();

  // Zweites Gerät: gleiches Projekt und Benutzer → Sync-Passwort eingeben
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await openCloud(page2);
  await enterConfigAndSignIn(page2, email);
  await expect(page2.locator('#cloudStepUnlock')).toBeVisible();
  await expect(summary(page2)).toHaveText('Sync-Passwort nötig');
  await page2.fill('#inputCloudPassUnlock', 'falsches Sync-Passwort');
  await page2.click('#btnCloudUnlock');
  await expect(page2.locator('#cloudError')).toHaveText('Das Sync-Passwort ist falsch.');
  await page2.fill('#inputCloudPassUnlock', SYNC_PASSWORD);
  await page2.click('#btnCloudUnlock');
  await expect(page2.locator('#cloudStepReady')).toBeVisible();
  await context2.close();

  // Konto & Projekt: Abmelden → Anmeldung nötig; Projekt entfernen → Konfiguration
  await expandCloudItem(page, 'cloudStatus');
  await page.click('#btnCloudSignOut');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#cloudStepLogin')).toBeVisible();
  await expect(summary(page)).toHaveText('Anmeldung nötig');
  await page.click('#btnCloudRemove');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#cloudStepConfig')).toBeVisible();
  await expect(page.locator('#cloudStatus')).toBeHidden();
  await expect(summary(page)).toHaveText('Nicht eingerichtet');
});

test('Sync-Passwort auf zwei Geräten gleichzeitig festgelegt: das zweite muss das erste übernehmen', async ({ page }) => {
  const email = `doppelt-${Date.now()}@example.com`;
  const uid = await createUser(email);
  await openCloud(page);
  await enterConfigAndSignIn(page, email);
  await expect(page.locator('#cloudStepRules')).toBeVisible();
  await publishRules(await page.inputValue('#cloudRulesText'));
  await page.click('#btnCloudCheckRules');
  await expect(page.locator('#cloudStepCreate')).toBeVisible();

  // Inzwischen hat „ein anderes Gerät“ einen Schlüsselbund angelegt (hier direkt in der Datenbank)
  await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/meta?documentId=keyring`, {
    method: 'POST',
    body: { fields: {
      v: { integerValue: '1' }, alg: { stringValue: 'PBKDF2-SHA256/AES-GCM-256' }, iterations: { integerValue: '100000' },
      salt: { stringValue: 'AAAAAAAAAAAAAAAAAAAAAA==' }, iv: { stringValue: 'AAAAAAAAAAAAAAAA' },
      wrapped: { stringValue: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' },
      updatedAt: { timestampValue: new Date().toISOString() }
    } }
  });
  await page.fill('#inputCloudPass1', SYNC_PASSWORD);
  await page.fill('#inputCloudPass2', SYNC_PASSWORD);
  await page.click('#btnCloudCreateKey');
  await expect(page.locator('#cloudError')).toContainText('auf einem anderen Gerät ein Sync-Passwort festgelegt');
  await expect(page.locator('#cloudStepUnlock')).toBeVisible();
});

/* ------------------------------ Abgleich (automatisch und manuell) ------------------------------ */

async function captureAndSave(page, keys) {
  await page.click('#btnHeaderHome');
  await page.click('#homeTileEditor');
  await expect(page.locator('#viewEditor')).toBeVisible();
  await page.click('#tabBtnHits');
  for (const key of keys) await page.keyboard.press(key);
  await page.click('#btnSaveSession');
  await expect(page.locator('#toast')).toContainText('gespeichert');
}

// „Jetzt abgleichen“ liegt auf der Cloud-Seite der Einstellungen
async function clickSync(page) {
  await gotoSettingsPage(page, 'cloud');
  await page.click('#btnCloudSync');
}

// „Jetzt abgleichen“ mit Abgleich-Dialog: Zeilen mit diesen Texten anhaken bzw. abwählen, dann übernehmen
async function syncWithDialog(page, { check = [], uncheck = [] } = {}) {
  await clickSync(page);
  await expect(page.locator('#sharedImportModal')).toBeVisible();
  for (const text of check) await dialogRow(page, text).locator('input').check();
  for (const text of uncheck) await dialogRow(page, text).locator('input').uncheck();
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#sharedImportModal')).toBeHidden();
}
const dialogRow = (page, text) => page.locator('#sharedImportList li', { hasText: text });

// Unterpunkt einer Seite aufklappen
async function openBackupSection(page, id) {
  if (id === 'featureMantis') { // Seite der Funktion statt Klapp-Punkt
    await openSettingsPage(page, 'features');
    await openFeature(page, id);
    return;
  }
  const pageKey = { backupDbLocal: 'device', backupDbCloud: 'cloud' }[id];
  await gotoSettingsPage(page, pageKey);
  await expandCloudItem(page, id);
}

// Einträge auf diesem Gerät: steht unter „Dieses Gerät“, danach zurück zur Cloud-Seite
async function expectSessions(page, count) {
  await openBackupSection(page, 'backupDbLocal');
  await expect(page.locator('#backupCountSessions')).toHaveText(count);
  await gotoSettingsPage(page, 'cloud');
}

async function publishRulesAndCreateKey(page) {
  await expect(page.locator('#cloudStepRules')).toBeVisible();
  await publishRules(await page.inputValue('#cloudRulesText'));
  await page.click('#btnCloudCheckRules');
  await page.fill('#inputCloudPass1', SYNC_PASSWORD);
  await page.fill('#inputCloudPass2', SYNC_PASSWORD);
  await page.click('#btnCloudCreateKey');
  await expect(page.locator('#cloudStepReady')).toBeVisible();
}

// Gerät komplett einrichten (erstes Gerät: Regeln veröffentlichen und Sync-Passwort festlegen)
async function setUpDevice(page, email, { first, empty = false }) {
  await openCloud(page, { empty });
  await enterConfigAndSignIn(page, email);
  if (first) {
    await publishRulesAndCreateKey(page);
  } else {
    await page.fill('#inputCloudPassUnlock', SYNC_PASSWORD);
    await page.click('#btnCloudUnlock');
  }
  await expect(page.locator('#cloudStepReady')).toBeVisible();
}

const syncResult = (page) => page.locator('#cloudSyncResult');

const sessionDocs = async (uid) => {
  const list = await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records?pageSize=100`);
  return (list.documents || []).filter(d => d.name.split('/').pop().startsWith('session:'));
};

test('Abgleich: automatisch hochladen, zweites Gerät holt die Daten, Löschung landet im Papierkorb, Datenbank-Vergleich', async ({ page, browser }) => {
  const email = `abgleich-${Date.now()}@example.com`;
  const uid = await createUser(email);

  // Gerät A: Eintrag erfassen, Cloud einrichten → lädt automatisch hoch
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(page.locator('#inputCloudAutoSync')).toBeChecked();
  await expect(syncResult(page)).toContainText('hochgeladen');
  await expect(page.locator('#cloudSyncInfo')).toContainText('Zuletzt abgeglichen');

  // In der Cloud: ein Dokument je Datensatz, Inhalt verschlüsselt
  const list = await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records?pageSize=100`);
  const ids = list.documents.map(d => d.name.split('/').pop());
  expect(ids.filter(id => id.startsWith('session:'))).toHaveLength(1);
  expect(ids).toContain('profile:sp_rings');
  expect(JSON.stringify(list)).not.toContain('Ringwertung');

  // Cloud-Abgleich → Cloud-Stand prüfen: gleicher Stand
  await openBackupSection(page, 'backupDbCloud');
  await page.click('#btnCloudCompare');
  await expect(page.locator('#dbCloudSummary')).toHaveText('Alle Daten dieses Geräts sind in der Cloud aktuell.');
  await expect(page.locator('#backupDbCloud .collapse-summary')).toHaveText('Gleicher Stand');
  await expect(page.locator('#dbCloudRows tr', { hasText: 'Einträge' })).toContainText('11');
  await openBackupSection(page, 'backupDbLocal');
  await expect(page.locator('#backupDbLocal .collapse-summary')).toHaveText(/^\d+ Datensätze$/);
  await gotoSettingsPage(page, 'cloud');
  await expect(page.locator('#cloudSyncInfo')).not.toContainText('ausstehend');

  // Gerät B: entsperren → hat nichts Eigenes (nur dieselben Standard-Stammdaten) → holt alles ohne Rückfrage
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false });
  await expect(syncResult(page2)).toContainText('heruntergeladen');
  await openBackupSection(page2, 'backupDbCloud');
  await page2.click('#btnCloudCompare');
  await expect(page2.locator('#backupDbCloud .collapse-summary')).toHaveText('Gleicher Stand');
  await page2.click('#btnHeaderHome');
  await expect(page2.locator('#homeKpiEntries')).toHaveText('1');

  // Gerät B löscht den Eintrag → Löschung wird automatisch hochgeladen
  await page2.click('#homeRecentAll');
  await page2.locator('#logbookList > *').first().click();
  await page2.click('#btnEntryDelete');
  await page2.click('#btnConfirmOk');
  await expect(page2.locator('#logbookList > *')).toHaveCount(0);
  await page2.click('#btnHeaderHome');
  await gotoSettingsPage(page2, 'cloud');
  await expect(syncResult(page2)).toHaveText('1 hochgeladen', { timeout: 15000 });
  await expect(page2.locator('#cloudSyncInfo')).not.toContainText('ausstehend');
  await context2.close();

  // Gerät A holt die Löschung: nur nach Häkchen im Abgleich-Dialog (nie vorausgewählt) → Papierkorb
  await clickSync(page);
  await expect(page.locator('#sharedImportModal')).toBeVisible();
  await expect(dialogRow(page, 'In der Cloud gelöscht').locator('input')).not.toBeChecked();
  await dialogRow(page, 'In der Cloud gelöscht').locator('input').check();
  await page.click('#btnSharedImportOk');
  await expect(syncResult(page)).toContainText('1 in den Papierkorb');
  await expectSessions(page, '0');
  await gotoSettingsPage(page, 'trash');
  await expect(page.locator('#trashList > *')).toHaveCount(1);

  // Nochmals: nichts mehr zu tun
  await clickSync(page);
  await expect(syncResult(page)).toHaveText('Alles aktuell');

  // Neuer Eintrag → nach dem Speichern automatisch hochgeladen (ohne die Cloud zu lesen)
  await captureAndSave(page, ['8']);
  await expect.poll(async () => (await sessionDocs(uid)).length, { timeout: 15000 }).toBe(2);
  await page.click('#btnHeaderHome');
  await gotoSettingsPage(page, 'cloud');
  await expect(syncResult(page)).toHaveText('1 hochgeladen');

  // Automatisch aus: Speichern bleibt lokal
  await page.locator('label:has(#inputCloudAutoSync)').click(); // Schiebeschalter
  await expect(page.locator('#inputCloudAutoSync')).not.toBeChecked();
  await captureAndSave(page, ['7']);
  await page.click('#btnHeaderHome');
  await gotoSettingsPage(page, 'cloud');
  await page.waitForTimeout(3500);
  await expect(page.locator('#cloudSyncInfo')).toContainText('1 Änderung ausstehend');
  expect(await sessionDocs(uid)).toHaveLength(2);

  // Wieder an → holt es sofort nach; neu laden: Abgleich beim Start
  await page.locator('label:has(#inputCloudAutoSync)').click(); // Schiebeschalter
  await expect(page.locator('#inputCloudAutoSync')).toBeChecked();
  await expect(page.locator('#cloudSyncInfo')).not.toContainText('ausstehend', { timeout: 15000 });
  expect(await sessionDocs(uid)).toHaveLength(3);
  await page.reload();
  await gotoSettingsPage(page, 'cloud');
  await expect(syncResult(page)).toHaveText('Alles aktuell', { timeout: 15000 });
  await expect(page.locator('#inputCloudAutoSync')).toBeChecked();
});

test('Automatischer Abgleich liest nur Änderungen seit dem letzten Abgleich, „Jetzt abgleichen“ alles', async ({ page, browser }) => {
  const email = `lesezeiger-${Date.now()}@example.com`;
  await createUser(email);
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  // Gerät B: erster Abgleich liest alle Dokumente
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  const queries = [];
  page2.on('request', req => { if (req.url().includes(':runQuery')) queries.push(req.postData() || ''); });
  const filtered = () => queries.filter(q => q.includes('serverTime'));
  await setUpDevice(page2, email, { first: false });
  await expect(syncResult(page2)).toContainText('heruntergeladen');
  expect(queries.length).toBeGreaterThan(0);
  expect(filtered()).toEqual([]);

  // Gerät A: neuer Eintrag, alter Eintrag gelöscht (automatisch hochgeladen)
  await captureAndSave(page, ['8']);
  await page.click('#btnHeaderHome');
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > *').last().click();
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#logbookList > *')).toHaveCount(1);
  await page.click('#btnHeaderHome');
  await gotoSettingsPage(page, 'cloud');
  await expect(page.locator('#cloudSyncInfo')).not.toContainText('ausstehend', { timeout: 15000 });

  // Gerät B: Neustart → automatischer Abgleich fragt nur Dokumente mit neuerer serverTime ab;
  // neuer Eintrag kommt, die Cloud-Löschung wartet auf die Entscheidung (rote Wolke im App-Kopf, Hinweis einmal je Sitzung)
  queries.length = 0;
  await page2.reload();
  await expect(page2.locator('#toast')).toContainText('wartet auf deine Entscheidung', { timeout: 15000 });
  await expect(page2.locator('#syncBadge')).toHaveAttribute('data-state', 'attention');
  await gotoSettingsPage(page2, 'cloud');
  await expect(syncResult(page2)).toContainText('1 heruntergeladen');
  await expect(syncResult(page2)).toContainText('1 Datensatz wartet auf deine Entscheidung');
  await expect(page2.locator('#cloudSyncInfo')).toContainText('1 Datensatz wartet auf deine Entscheidung');
  expect(filtered().length).toBeGreaterThan(0);
  expect(queries.length).toBe(filtered().length);
  await expectSessions(page2, '2');

  // „Jetzt abgleichen“ liest wieder alles und zeigt die Löschung zur Entscheidung
  queries.length = 0;
  await syncWithDialog(page2, { check: ['In der Cloud gelöscht'] });
  await expect(syncResult(page2)).toContainText('1 in den Papierkorb');
  await expectSessions(page2, '1');
  await expect(page2.locator('#syncBadge')).not.toHaveAttribute('data-state', 'attention');
  expect(queries.length).toBe(1); // der Stand danach wird berechnet, nicht noch einmal gelesen
  expect(filtered()).toEqual([]);
  await clickSync(page2);
  await expect(syncResult(page2)).toHaveText('Alles aktuell');
  await expandCloudItem(page2, 'backupDbCloud');
  await expect(page2.locator('#dbCloudSummary')).toHaveText('Alle Daten dieses Geräts sind in der Cloud aktuell.');
  await context2.close();
});

test('App neu laden: schon Gelesenes wird nicht erneut gelesen, nicht Übernommenes nur einzeln', async ({ page }) => {
  const email = `neuladen-${Date.now()}@example.com`;
  const uid = await createUser(email);
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');
  await clickSync(page);
  await expect(syncResult(page)).toHaveText('Alles aktuell');

  // Zahl der gelesenen Dokumente je Neuladen (Abfrage und einzeln gelesene)
  const docsUrl = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records`;
  let read = 0;
  let single = 0;
  page.on('response', async (res) => {
    if (res.request().method() !== 'POST') return;
    if (res.url().includes(':runQuery')) read += (await res.text().catch(() => '')).split('"document"').length - 1;
    if (res.url().includes(':batchGet')) single += (await res.text().catch(() => '')).split('/records/').length - 1;
  });
  const reload = async () => {
    read = 0;
    single = 0;
    const done = page.waitForResponse(res => res.url().includes(':runQuery'));
    await page.reload();
    await done;
    await gotoSettingsPage(page, 'cloud');
    await expect(syncResult(page)).not.toHaveText('', { timeout: 15000 });
  };
  await reload();
  expect(read).toBeLessThanOrEqual(1);
  expect(single).toBe(0);

  // Datensatz einer neueren App-Version: wird nicht übernommen, danach nur er erneut gelesen
  const at = new Date().toISOString();
  await api(`${docsUrl}?documentId=session:neuer`, {
    method: 'POST',
    body: { fields: {
      kind: { stringValue: 'session' }, id: { stringValue: 'neuer' }, updatedAt: { timestampValue: at }, deletedAt: { nullValue: null },
      serverTime: { timestampValue: at }, schemaVersion: { integerValue: '999' }, deviceId: { stringValue: 'x' }, enc: { stringValue: 'x' }
    } }
  });
  await reload();
  await expect(syncResult(page)).toContainText('1 aus neuerer App-Version');
  await reload();
  await expect(syncResult(page)).toContainText('1 aus neuerer App-Version');
  expect(read + single).toBeLessThanOrEqual(2);

  // Nicht lesbarer Datensatz, wöchentliches Lesen fällig: einmal alles, danach wieder nur die offenen
  await api(`${docsUrl}/session:neuer`, { method: 'DELETE' });
  const later = new Date().toISOString();
  await api(`${docsUrl}?documentId=session:kaputt`, {
    method: 'POST',
    body: { fields: {
      kind: { stringValue: 'session' }, id: { stringValue: 'kaputt' }, updatedAt: { timestampValue: later }, deletedAt: { nullValue: null },
      serverTime: { timestampValue: later }, schemaVersion: { integerValue: '1' }, deviceId: { stringValue: 'x' }, enc: { stringValue: 'kaputt' }
    } }
  });
  await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('SchiessTagebuchDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('meta', 'readwrite');
      const store = tx.objectStore('meta');
      const get = store.get('cloudSync');
      get.onsuccess = () => {
        const row = get.result;
        row.value.fullAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
        store.put(row);
      };
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await reload();
  expect(read).toBeGreaterThan(5);
  await reload();
  expect(read + single).toBeLessThanOrEqual(3);
});

test('Wackeliges Netz: wieder online kurz nach dem Abgleich lädt nur hoch und liest erst später', async ({ page, context }) => {
  const email = `wackelig-${Date.now()}@example.com`;
  const uid = await createUser(email);
  await openApp(page);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');
  await page.clock.install();
  const queries = [];
  page.on('request', req => { if (req.url().includes(':runQuery')) queries.push(req.url()); });

  await context.setOffline(true);
  await captureAndSave(page, ['9']);
  await context.setOffline(false);
  await page.clock.runFor(3000);
  await expect.poll(async () => (await sessionDocs(uid)).length, { timeout: 15000 }).toBe(1);
  for (let i = 0; i < 3; i++) {
    await context.setOffline(true);
    await context.setOffline(false);
  }
  await page.clock.runFor(3000);
  expect(queries).toEqual([]);

  await page.clock.runFor(2 * 60 * 1000);
  await expect.poll(() => queries.length, { timeout: 15000 }).toBe(1);
});

test('Kontowechsel: anderes Konto angemeldet → erst Rückfrage, „Nicht abgleichen“ lädt nichts hoch, „Ja, abgleichen“ schon', async ({ page }) => {
  const emailA = `konto-a-${Date.now()}@example.com`;
  const emailB = `konto-b-${Date.now()}@example.com`;
  await createUser(emailA);
  const uidB = await createUser(emailB);

  // Gerät mit Konto A abgeglichen
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, emailA, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  // Abmelden, mit Konto B anmelden und einrichten → keine automatische Übernahme, sondern Rückfrage
  await expandCloudItem(page, 'cloudStatus');
  await page.click('#btnCloudSignOut');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#cloudStepLogin')).toBeVisible();
  await page.fill('#inputCloudEmail', emailB);
  await page.fill('#inputCloudPassword', LOGIN_PASSWORD);
  await page.click('#btnCloudSignIn');
  await expect(page.locator('#cloudStepRules')).toBeVisible();
  await publishRules(await page.inputValue('#cloudRulesText'));
  await page.click('#btnCloudCheckRules');
  await page.fill('#inputCloudPass1', SYNC_PASSWORD);
  await page.fill('#inputCloudPass2', SYNC_PASSWORD);
  await page.click('#btnCloudCreateKey');
  await expect(page.locator('#cloudStepReady')).toBeVisible();
  await expect(page.locator('#confirmTitle')).toHaveText('Anderes Konto angemeldet');
  await expect(page.locator('#confirmMessage')).toContainText(emailB);
  await page.click('#btnConfirmCancel');
  await expect(syncResult(page)).toContainText('Abgleich angehalten: Das Konto weicht vom letzten Abgleich ab');
  expect(await sessionDocs(uidB)).toHaveLength(0);
  // Nach dem Speichern wird auch nichts hochgeladen
  await captureAndSave(page, ['8']);
  await page.waitForTimeout(2500);
  expect(await sessionDocs(uidB)).toHaveLength(0);

  // „Jetzt abgleichen“ fragt erneut; „Ja, abgleichen“ gleicht ab – danach keine Rückfrage mehr
  await page.click('#btnHeaderHome');
  await clickSync(page);
  await expect(page.locator('#confirmTitle')).toHaveText('Anderes Konto angemeldet');
  await page.click('#btnConfirmOk');
  await expect(syncResult(page)).toContainText('hochgeladen');
  expect(await sessionDocs(uidB)).toHaveLength(2);
  await page.click('#btnCloudSync');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(syncResult(page)).not.toContainText('angehalten');
});

test('Abgleich ohne Verbindung: erst wenn das Gerät wieder online ist', async ({ page, context }) => {
  const email = `offline-${Date.now()}@example.com`;
  const uid = await createUser(email);
  await openApp(page);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  await context.setOffline(true);
  await expect(page.locator('#cloudSyncInfo')).toContainText('offline, Abgleich folgt bei Verbindung');
  await captureAndSave(page, ['9']);
  await page.waitForTimeout(3000);
  expect(await sessionDocs(uid)).toHaveLength(0);

  await context.setOffline(false);
  await expect.poll(async () => (await sessionDocs(uid)).length, { timeout: 15000 }).toBe(1);
});

/* ------------------------------ MantisX: gelöschte Sessions auf allen Geräten ------------------------------ */

async function openFeatures(page) {
  await page.click('#btnHeaderHome');
  await openBackupSection(page, 'featureMantis');
  await page.locator('#toggleMantis').check({ force: true });
  await expect(page.locator('#mantisImportCard')).toBeVisible();
}

async function deleteEntry(page, date) {
  await page.click('#btnHeaderHome');
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > button', { hasText: date }).click();
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#logbookList > button', { hasText: date })).toHaveCount(0);
}

test('MantisX: IDs gelöschter Einträge kommen auf alle Geräte – CSV-Import legt sie nirgends erneut an', async ({ page, browser }) => {
  const email = `mantis-${Date.now()}@example.com`;
  const uid = await createUser(email);

  // Gerät A: MantisX-Export importieren, Training vom 30.10. löschen, dann Cloud einrichten
  await openApp(page);
  await openFeatures(page);
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  await page.click('#btnMantisImport');
  await expect(page.locator('#toast')).toContainText('MantisX importiert: 2 neu');
  await deleteEntry(page, '30.10.2026');
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');
  const docs = await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records?pageSize=100`);
  expect(docs.documents.map(d => d.name.split('/').pop())).toContain('mantis:deleted');
  expect(JSON.stringify(docs)).not.toContain('10000100'); // verschlüsselt
  expect(await sessionDocs(uid)).toHaveLength(1);

  // Gerät B: holt Eintrag und Löschliste – der gelöschte Eintrag wird nicht erneut angeboten
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false });
  await expect(syncResult(page2)).toContainText('heruntergeladen');
  // Einstellung „MantisX“ kam über den Abgleich mit (auf Gerät A eingeschaltet)
  await openBackupSection(page2, 'featureMantis');
  await expect(page2.locator('#toggleMantis')).toBeChecked();
  await expect(page2.locator('#mantisImportCard')).toBeVisible();
  await openFeatures(page2);
  await page2.setInputFiles('#inputMantisCsv', mantisFiles());
  await expect(page2.locator('#mantisImportHint')).toContainText('Vorschau: 2 unverändert');
  await expect(page2.locator('#mantisImportDays li').nth(1)).toContainText('30.10.2026 · Training – bereits importiert, gelöscht');
  await expect(page2.locator('#btnMantisImport')).toBeDisabled();
  await page2.click('#btnMantisImportCancel');

  // Gerät B löscht den 12.11. → Löschung und ergänzte Liste werden hochgeladen
  await deleteEntry(page2, '12.11.2026');
  await page2.click('#btnHeaderHome');
  await gotoSettingsPage(page2, 'cloud');
  await expect(page2.locator('#cloudSyncInfo')).not.toContainText('ausstehend', { timeout: 15000 });
  // Einstellungen in der Cloud: MantisX ja, entfernte Einstellung „Nach dem Speichern anbieten“ nicht mehr
  const recordIds = async () => ((await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records?pageSize=100`)).documents || [])
    .map(d => d.name.split('/').pop());
  const ids = await recordIds();
  expect(ids).toContain('setting:mantisEnabled');
  expect(ids).not.toContain('setting:afterSaveOffer');
  await context2.close();

  // Gerät C: Import-Vorschau schon vor dem ersten Abgleich geladen – alles neu; der Abgleich (beim Entsperren) bringt nur
  // die Löschliste (beide Einträge sind gelöscht), die Vorschau zieht nach (zu sehen beim Öffnen der Funktionen)
  const context3 = await browser.newContext({ serviceWorkers: 'block' });
  const page3 = await context3.newPage();
  await openApp(page3);
  await openFeatures(page3);
  await page3.setInputFiles('#inputMantisCsv', mantisFiles());
  await expect(page3.locator('#mantisImportHint')).toContainText('Vorschau: 2 neu');
  await expect(page3.locator('#btnMantisImport')).toBeEnabled();
  await gotoSettingsPage(page3, 'conn-cloud');
  await enterConfigAndSignIn(page3, email);
  await page3.fill('#inputCloudPassUnlock', SYNC_PASSWORD);
  await page3.click('#btnCloudUnlock');
  await expect(page3.locator('#cloudStepReady')).toBeVisible();
  await expect(syncResult(page3)).toContainText('heruntergeladen');
  await openFeatures(page3);
  await expect(page3.locator('#mantisImportHint')).toContainText('Vorschau: 2 unverändert');
  await expect(page3.locator('#mantisImportDays li').nth(0)).toContainText('12.11.2026 · DryFire – bereits importiert, gelöscht');
  await expect(page3.locator('#mantisImportDays li').nth(1)).toContainText('30.10.2026 · Training – bereits importiert, gelöscht');
  await expect(page3.locator('#btnMantisImport')).toBeDisabled();
  await context3.close();

  // Gerät A: Abgleich, Papierkorb leeren – auch der 12.11. gilt als gelöscht (nur über die Löschliste bekannt)
  await page.click('#btnHeaderHome');
  await gotoSettingsPage(page, 'cloud');
  await syncWithDialog(page, { check: ['In der Cloud gelöscht'] });
  await expect(syncResult(page)).toContainText('1 in den Papierkorb');
  await gotoSettingsPage(page, 'trash');
  await page.click('#btnEmptyTrash');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#btnEmptyTrash')).toBeDisabled();
  await openFeatures(page);
  await page.setInputFiles('#inputMantisCsv', mantisFiles());
  const days = page.locator('#mantisImportDays li');
  await expect(days.nth(0)).toContainText('12.11.2026 · DryFire – bereits importiert, gelöscht');
  await expect(days.nth(1)).toContainText('30.10.2026 · Training – bereits importiert, gelöscht');
  await expect(page.locator('#btnMantisImport')).toBeDisabled();
});

/* ------------------------------ Trainingsnachweis: offener Dialog zieht beim Abgleich nach ------------------------------ */

test('Trainingsnachweis: offener Dialog übernimmt Optionen aus dem Abgleich, eigene Änderungen bleiben', async ({ page, context, browser }) => {
  const email = `nachweis-${Date.now()}@example.com`;
  const uid = await createUser(email);
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  // Zeilen der Startseite (homeOptions) kommen mit auf Gerät B
  await page.click('#btnHeaderHome');
  await gotoSettingsPage(page, 'home');
  await page.locator('[data-home-option="trends"] button', { hasText: 'Aus' }).click();
  await expect(page.locator('[data-home-option="trends"] button', { hasText: 'Aus' })).toHaveAttribute('aria-pressed', 'true'); // gespeichert
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false });
  await expect(syncResult(page2)).toContainText('heruntergeladen');
  await gotoSettingsPage(page2, 'home');
  await expect(page2.locator('[data-home-option="trends"] button', { hasText: 'Aus' })).toHaveAttribute('aria-pressed', 'true');
  await page2.click('#btnHeaderHome');
  await expect(page2.locator('#homeRecentList')).toBeVisible();
  await expect(page2.locator('#homeTrendsList')).toBeHidden();

  // Gerät A: Dialog offen, eigene Änderung (Spalte Standaufsicht aus) erstellt, noch nicht gespeichert
  await page.click('#btnHeaderHome');
  await page.click('#homeActivityAll');
  await page.click('#btnOpenRecord');
  await expect(page.locator('#recordModal')).toBeVisible();
  await expect(page.locator('#recordShowResults')).toBeChecked();
  await page.locator('#recordShowSignatureColumn').uncheck();

  // Gerät B: „Ergebnisse anzeigen“ aus und Vorschau öffnen (speichert die Optionen → Cloud)
  await page2.click('#btnHeaderHome');
  await page2.click('#homeActivityAll');
  await page2.click('#btnOpenRecord');
  await page2.locator('#recordShowResults').uncheck();
  await page2.click('#btnRecordPreview');
  await expect(page2.locator('#recordPreview')).toBeVisible();
  const recordIds = async () => ((await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records?pageSize=100`)).documents || [])
    .map(d => d.name.split('/').pop());
  await expect.poll(recordIds, { timeout: 15000 }).toContain('setting:recordOptions');
  await context2.close();

  // Gerät A: automatischer Abgleich (wieder online, spätestens nach 2 min) – Dialog zieht nach, eigene Änderung bleibt
  await page.clock.install();
  await context.setOffline(true);
  await context.setOffline(false);
  await page.clock.fastForward(2 * 60 * 1000);
  await expect(page.locator('#recordShowResults')).not.toBeChecked({ timeout: 15000 });
  await expect(page.locator('#recordShowSignatureColumn')).not.toBeChecked();
  await expect(page.locator('#recordModal')).toBeVisible();

  // Vorschau speichert den zusammengeführten Stand; erneut geöffnet: beide aus
  await page.click('#btnRecordPreview');
  await page.click('#btnRecordBack');
  await page.click('#btnRecordClose');
  await page.click('#btnOpenRecord');
  await expect(page.locator('#recordShowResults')).not.toBeChecked();
  await expect(page.locator('#recordShowSignatureColumn')).not.toBeChecked();
});

const keyringWrapped = async (uid) => (await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/meta/keyring`)).fields.wrapped.stringValue;
const NEW_SYNC_PASSWORD = 'ein ganz neues Sync-Passwort';

test('Sync-Passwort ändern: falsches altes Passwort wird abgelehnt, andere Geräte bleiben entsperrt, neues Gerät braucht das neue Passwort', async ({ page, browser }) => {
  const email = `passwort-${Date.now()}@example.com`;
  const uid = await createUser(email);
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  // Zweites Gerät ist schon entsperrt
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false });

  const before = await keyringWrapped(uid);
  await expandCloudItem(page, 'cloudPassword');
  const change = async (oldPass, new1, new2) => {
    await page.fill('#inputCloudPassOld', oldPass);
    await page.fill('#inputCloudPassNew1', new1);
    await page.fill('#inputCloudPassNew2', new2);
    await page.click('#btnCloudChangePass');
  };
  await change('falsches Passwort!', NEW_SYNC_PASSWORD, NEW_SYNC_PASSWORD);
  await expect(page.locator('#cloudError')).toHaveText('Das Sync-Passwort ist falsch.');
  await change(SYNC_PASSWORD, 'kurz', 'kurz');
  await expect(page.locator('#cloudError')).toContainText('mindestens 10 Zeichen');
  await change(SYNC_PASSWORD, NEW_SYNC_PASSWORD, `${NEW_SYNC_PASSWORD}!`);
  await expect(page.locator('#cloudError')).toContainText('stimmen nicht überein');
  await change(SYNC_PASSWORD, SYNC_PASSWORD, SYNC_PASSWORD);
  await expect(page.locator('#cloudError')).toContainText('identisch');
  expect(await keyringWrapped(uid)).toBe(before); // bisher nichts verändert

  await change(SYNC_PASSWORD, NEW_SYNC_PASSWORD, NEW_SYNC_PASSWORD);
  await expect(page.locator('#toast')).toContainText('Sync-Passwort geändert');
  await expect(page.locator('#cloudError')).toBeHidden();
  await expect(page.locator('#inputCloudPassOld')).toHaveValue('');
  expect(await keyringWrapped(uid)).not.toBe(before);

  // Altes Passwort entsperrt nicht mehr, das neue schon; Daten bleiben lesbar (gleicher Datenschlüssel)
  const context3 = await browser.newContext({ serviceWorkers: 'block' });
  const page3 = await context3.newPage();
  await openCloud(page3);
  await enterConfigAndSignIn(page3, email);
  await page3.fill('#inputCloudPassUnlock', SYNC_PASSWORD);
  await page3.click('#btnCloudUnlock');
  await expect(page3.locator('#cloudError')).toHaveText('Das Sync-Passwort ist falsch.');
  await page3.fill('#inputCloudPassUnlock', NEW_SYNC_PASSWORD);
  await page3.click('#btnCloudUnlock');
  await expect(page3.locator('#cloudStepReady')).toBeVisible();
  await expect(syncResult(page3)).toContainText('heruntergeladen');
  await context3.close();

  // Zweites Gerät (mit dem alten Passwort entsperrt) liest neue Stände weiterhin: Gerät A erfasst einen weiteren Eintrag
  await captureAndSave(page, ['8', '7']);
  await waitUploaded(page);
  await syncWithDialog(page2); // „Jetzt abgleichen“ zeigt immer, was kommt
  await expect(syncResult(page2)).toContainText('heruntergeladen');
  await context2.close();
});

// Stammdaten → Wertungsmodi (aufgeklappt) von überall aus
async function openProfiles(page) {
  await page.click('#btnHeaderHome');
  await page.click('#homeTileMaster');
  if (await page.locator('#masterProfilesBody').isHidden()) await page.click('#masterProfiles .collapse-toggle');
  await expect(page.locator('#masterProfilesBody')).toBeVisible();
}

test('Neues, leeres Gerät (z. B. nach Löschen der Browserdaten): holt alles ohne Rückfrage, geänderter Wertungsmodus bleibt', async ({ page, browser }) => {
  const email = `leer-${Date.now()}@example.com`;
  await createUser(email);

  // Gerät A: Eintrag erfassen, Standard-Wertungsmodus „Ringwertung“ umbenennen, Cloud einrichten
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await openProfiles(page);
  await page.click('#profileList button[aria-label^="Ringwertung"][aria-label$="öffnen"]');
  await page.click('#btnItemEdit');
  await page.fill('#profileFormName', 'Ringwertung Verein');
  await page.click('#btnProfileFormSave');
  await page.click('#btnItemBack');
  await expect(page.locator('#profileList')).toContainText('Ringwertung Verein');
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  // Gerät B startet leer: nichts hochzuladen → automatischer Abgleich holt alles ohne Rückfrage
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false, empty: true });
  await expect(syncResult(page2)).toContainText('heruntergeladen', { timeout: 15000 });
  await expect(syncResult(page2)).not.toContainText('hochgeladen');
  await expectSessions(page2, '1');
  await page2.click('#btnHeaderHome');
  await expect(page2.locator('#homeContent')).toBeVisible();
  await openProfiles(page2);
  await expect(page2.locator('#profileList')).toContainText('Ringwertung Verein');

  // Gerät A: nichts Neues aus der Cloud – die Umbenennung wurde nicht überschrieben
  await clickSync(page);
  await expect(syncResult(page)).toHaveText('Alles aktuell');
  await openProfiles(page);
  await expect(page.locator('#profileList')).toContainText('Ringwertung Verein');
  await context2.close();
});

async function renameProfile(page, name) {
  await openProfiles(page);
  await page.click('#profileList button[aria-label^="Ringwertung"][aria-label$="öffnen"]');
  await page.click('#btnItemEdit');
  await page.fill('#profileFormName', name);
  await page.click('#btnProfileFormSave');
  await page.click('#btnItemBack');
  await expect(page.locator('#profileList')).toContainText(name);
}

async function waitUploaded(page) {
  await page.click('#btnHeaderHome');
  await gotoSettingsPage(page, 'cloud');
  await expect(page.locator('#cloudSyncInfo')).not.toContainText('ausstehend', { timeout: 15000 });
}

test('Beide geändert / in der Cloud gelöscht: nichts wird automatisch entschieden; ohne Häkchen gilt der Stand dieses Geräts überall', async ({ page, browser }) => {
  const email = `konflikt-${Date.now()}@example.com`;
  await createUser(email);
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false });
  await expect(syncResult(page2)).toContainText('heruntergeladen');

  // B benennt den Wertungsmodus um (hochgeladen); A benennt ihn danach ohne neuen Abgleich anders um:
  // das Hochladen prüft vorher die Cloud (anders als beim letzten Abgleich) → wartet auf die Entscheidung
  await renameProfile(page2, 'Ringwertung B');
  await waitUploaded(page2);
  await renameProfile(page, 'Ringwertung A');
  await page.click('#btnHeaderHome');
  await expect(page.locator('#syncBadge')).toHaveAttribute('data-state', 'attention', { timeout: 15000 });
  await expect(page.locator('#toast')).toContainText('1 Datensatz wartet auf deine Entscheidung');
  await gotoSettingsPage(page, 'cloud');
  await expect(page.locator('#cloudSyncInfo')).toContainText('1 Datensatz wartet auf deine Entscheidung');
  // B: der eigene Stand wurde nicht überschrieben
  await clickSync(page2);
  await expect(syncResult(page2)).toHaveText('Alles aktuell');
  await openProfiles(page2);
  await expect(page2.locator('#profileList')).toContainText('Ringwertung B');

  // A: Dialog zeigt „Beide geändert“ (Gerät neuer → nicht vorausgewählt); ohne Häkchen gilt „Ringwertung A“ überall
  await clickSync(page);
  await expect(page.locator('#sharedImportModal')).toBeVisible();
  await page.click('#sharedImportModal [data-category="profile"]');
  const row = dialogRow(page, 'Beide geändert');
  await expect(row).toContainText('Gerät neuer');
  await expect(row).toContainText('Ringwertung B');
  await expect(row.locator('input')).not.toBeChecked();
  await page.click('#btnSharedImportOk');
  await expect(syncResult(page)).toContainText('1 hochgeladen');
  await expect(page.locator('#syncBadge')).toHaveAttribute('data-state', 'ok');
  await page2.click('#btnHeaderHome');
  await clickSync(page2);
  await expect(dialogRow(page2, 'Cloud neuer').locator('input')).toBeChecked();
  await page2.click('#btnSharedImportOk');
  await expect(syncResult(page2)).toContainText('1 heruntergeladen');
  await openProfiles(page2);
  await expect(page2.locator('#profileList')).toContainText('Ringwertung A');

  // A löscht den Eintrag; B (Neustart) wartet; ohne Häkchen bleibt er auf B und kommt in der Cloud wieder
  await page.click('#btnHeaderHome');
  await page.click('#homeRecentAll');
  await page.locator('#logbookList > *').first().click();
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await waitUploaded(page);
  await page2.reload();
  await expect(page2.locator('#syncBadge')).toHaveAttribute('data-state', 'attention', { timeout: 15000 });
  await clickSync(page2);
  await expect(page2.locator('#sharedImportModal')).toBeVisible();
  await expect(dialogRow(page2, 'In der Cloud gelöscht').locator('input')).not.toBeChecked();
  await page2.click('#btnSharedImportOk');
  await expect(syncResult(page2)).toContainText('1 hochgeladen');
  await expectSessions(page2, '1');

  // A: der Eintrag ist in der Cloud wieder da → Dialog schlägt die Übernahme vor (Cloud neuer) → aus dem Papierkorb zurück
  await clickSync(page);
  await expect(page.locator('#sharedImportModal')).toBeVisible();
  await expect(dialogRow(page, 'Cloud neuer').locator('input')).toBeChecked();
  await page.click('#btnSharedImportOk');
  await expect(syncResult(page)).toContainText('1 heruntergeladen');
  await expectSessions(page, '1');
  await clickSync(page);
  await expect(syncResult(page)).toHaveText('Alles aktuell');
  await context2.close();
});

test('Cloud neu aufbauen: Altlasten verschwinden, der Stand dieses Geräts liegt vollständig in der Cloud', async ({ page }) => {
  const email = `neu-hochladen-${Date.now()}@example.com`;
  const uid = await createUser(email);
  await openApp(page);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  const recordIds = async () => ((await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records?pageSize=100`)).documents || [])
    .map(d => d.name.split('/').pop());
  const before = await recordIds();
  expect(before.filter(id => id.startsWith('session:'))).toHaveLength(1);

  // Fehlerhafter Datensatz in der Cloud (nicht von diesem Gerät): kommt beim Neuaufbau nicht wieder
  await api(`${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${uid}/records/session:altlast`, {
    method: 'PATCH',
    body: { fields: { kind: { stringValue: 'session' }, id: { stringValue: 'altlast' }, enc: { stringValue: 'kaputt' } } }
  });
  expect(await recordIds()).toContain('session:altlast');

  // Cloud-Daten löschen steht unten auf der Cloud-Seite (nur bei eingerichteter Cloud)
  await gotoSettingsPage(page, 'cloud');
  await expect(page.locator('#cleanupCloud')).toContainText('Cloud neu aufbauen');
  await page.click('#btnCloudReupload');
  await expect(page.locator('#confirmMessage')).toContainText('Alle Datensätze in der Cloud werden gelöscht');
  await page.click('#btnConfirmOk');
  await gotoSettingsPage(page, 'cloud');
  await expect(syncResult(page)).toContainText(`${before.length} hochgeladen`);

  const after = await recordIds();
  expect(after).not.toContain('session:altlast');
  expect([...after].sort()).toEqual([...before].sort());
  expect(await keyringWrapped(uid)).toBeTruthy(); // Schlüsselbund bleibt
  await expect(page.locator('#cloudStepReady')).toBeVisible();
});

test('Weiteres Gerät verbinden: Link/QR vom eingerichteten Gerät, zweites Gerät übernimmt das Projekt nach Rückfrage und meldet sich an', async ({ page, browser }) => {
  const email = `geraet-${Date.now()}@example.com`;
  await createUser(email);
  await openApp(page);
  await setUpDevice(page, email, { first: true });

  // Gerät A: Link und QR-Code (kein Passwort, keine Daten im Link)
  await gotoSettingsPage(page, 'conn-cloud');
  await page.click('#btnCloudDeviceLink');
  await expect(page.locator('#deviceLinkModal')).toBeVisible();
  await expect(page.locator('#deviceLinkQr svg')).toBeVisible();
  const link = await page.inputValue('#deviceLinkText');
  expect(link).toMatch(/#stb1\./);
  expect(link).not.toContain(LOGIN_PASSWORD);
  expect(link).not.toContain(SYNC_PASSWORD);
  await page.keyboard.press('Escape');
  await expect(page.locator('#deviceLinkModal')).toBeHidden();

  // Gerät A öffnet den eigenen Link: schon verbunden, nichts wird ersetzt
  await page.goto(link);
  await expect(page.locator('#toast')).toContainText(`bereits mit dem Projekt „${PROJECT}“ verbunden`);
  await expect(page.locator('#confirmModal')).toBeHidden();
  expect(new URL(page.url()).hash).toBe('');

  // Gerät B (leer): Link öffnen → Rückfrage → Verbinden → Anmeldung
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  const errors = [];
  page2.on('pageerror', err => errors.push(String(err)));
  await page2.goto(link);
  await expect(page2.locator('#confirmModal')).toBeVisible();
  await expect(page2.locator('#confirmMessage')).toContainText(`Projekt „${PROJECT}“`);
  await page2.click('#btnConfirmCancel');
  await expect(page2.locator('#confirmModal')).toBeHidden();
  await page2.click('#btnWelcomeCloud'); // von der Auswahl der leeren App direkt zum Verbinden
  await expect(page2.locator('#cloudStepConfig')).toBeVisible(); // Abbrechen: nichts übernommen

  await page2.goto(link);
  await page2.click('#btnConfirmOk');
  await expect(page2.locator('#viewBackup')).toBeVisible();
  await expect(page2.locator('#cloudStepLogin')).toBeVisible();
  await expect(page2.locator('#cloudProjectId')).toHaveText(PROJECT);
  expect(new URL(page2.url()).hash).toBe('');
  await page2.fill('#inputCloudEmail', email);
  await page2.fill('#inputCloudPassword', LOGIN_PASSWORD);
  await page2.click('#btnCloudSignIn');
  await page2.fill('#inputCloudPassUnlock', SYNC_PASSWORD);
  await page2.click('#btnCloudUnlock');
  await expect(page2.locator('#cloudStepReady')).toBeVisible();

  // Beschädigter Code: Hinweis, keine Änderung
  await page2.goto(`${APP}#stb1.kaputt`);
  await expect(page2.locator('#toast')).toContainText('beschädigt');
  await expect(page2.locator('#cloudProjectId')).toHaveText(PROJECT);
  expect(errors).toEqual([]);
  await context2.close();
});

test('Wolke im App-Kopf: grün synchron, grau offline mit ausstehender Änderung, danach wieder grün; Tippen öffnet die Cloud-Einstellungen', async ({ page, context }) => {
  const email = `symbol-${Date.now()}@example.com`;
  await createUser(email);
  await openApp(page);
  const badge = page.locator('#syncBadge');
  await expect(badge).toBeHidden(); // Cloud nicht eingerichtet

  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');
  await expect(badge).toBeVisible();
  await expect(badge).toHaveAttribute('data-state', 'ok');
  await expect(page.locator('#syncBadgeOff')).toHaveClass(/hidden/);

  // Offline: grau und durchgestrichen; Eintrag speichern → Änderung bleibt ausstehend (Titel nennt sie, das Symbol zeigt keine Zahl)
  await context.setOffline(true);
  await expect(badge).toHaveAttribute('data-state', 'offline');
  await captureAndSave(page, ['8', '7']);
  await expect(badge).toHaveAttribute('title', /ausstehend/);
  await expect(page.locator('#syncBadgeOff')).not.toHaveClass(/hidden/);
  await expect(badge).toHaveText('');

  // Wieder online: automatischer Abgleich → grün
  await context.setOffline(false);
  await expect(badge).toHaveAttribute('data-state', 'ok', { timeout: 20000 });

  // Tippen: Einstellungen mit geöffnetem Cloud-Abgleich
  await page.click('#btnHeaderHome');
  await badge.click();
  await expect(page.locator('#viewBackup')).toBeVisible();
  await expect(page.locator('#cloudStepReady')).toBeVisible();

  // Abmelden: Einrichtung nicht mehr abgeschlossen → rot
  await expandCloudItem(page, 'cloudStatus');
  await page.click('#btnCloudSignOut');
  await page.click('#btnConfirmOk');
  await expect(badge).toHaveAttribute('data-state', 'attention');
});

// Meta-Wert direkt in die Datenbank schreiben bzw. lesen (Testdaten ohne Bedienung; beim Neustart trägt die App das Änderungsprotokoll nach)
async function writeMeta(page, key, value) {
  await page.evaluate(({ key, value }) => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('meta', 'readwrite');
      tx.objectStore('meta').put({ key, value });
      tx.oncomplete = () => { req.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), { key, value });
}
function readMeta(page, key) {
  return page.evaluate(k => new Promise((resolve, reject) => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const get = req.result.transaction('meta').objectStore('meta').get(k);
      get.onsuccess = () => { req.result.close(); resolve(get.result ? get.result.value : null); };
      get.onerror = () => reject(get.error);
    };
  }), key);
}

test('Kombination mit Messpunkten und Abgleich, Absehen, Kürzel und Scheibenkarte kommen vollständig auf dem zweiten Gerät an', async ({ page, browser }) => {
  const email = `messpunkte-${Date.now()}@example.com`;
  await createUser(email);
  const combo = {
    id: 'cmb_test1', name: 'Test-KK', weaponId: 'w1', caliber: '.22 lr', opticId: 'o1', ammoId: 'a1',
    sightHeightMm: 60, zeroDistanceM: 50, zeroTempC: null, zeroPressureHpa: null, measuredV0: null, remark: '',
    dope: [
      { id: 'dp_a', date: '2026-11-02', distanceM: 100, upMrad: 2.4, clicks: 24, offsetCm: 0, tempC: 8, pressureHpa: 1009.5, humidity: 70, lookAngleDeg: 0, use: true, sessionId: '' },
      { id: 'dp_b', date: '2026-11-02', distanceM: 150, upMrad: 6.13, clicks: 62, offsetCm: -1, tempC: 8, pressureHpa: 1009.5, humidity: 70, lookAngleDeg: 0, use: false, sessionId: '' }
    ],
    truing: { kind: 'v0', v0: 318.5, bcFactor: null, at: '2026-11-03', points: 1, prev: null }
  };

  const shortCodes = { weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, profile: { sp_rings: 'P10' }, ammo: { a1: 'SB124' } };
  const card = { id: 'crd_1', name: 'CS2-K-FSV-1000-P10', rangeId: 'r1', weaponId: 'w1', caliber: '9 mm', distance: '1000m', profileId: 'sp_rings', ammoId: '' };
  const ipscCard = { ...card, id: 'crd_2', name: 'CS2-K-FSV-IPMI', distance: '', profileId: 'sp_ipsc' };

  // Gerät A: Datensätze anlegen (direkt in der Datenbank), Cloud einrichten → hochladen
  await openApp(page);
  await writeMeta(page, 'customCombos', [combo]);
  // Eigenes Absehen und die Optik, die darauf verweist (Datenformat 20)
  const reticle = { id: 'ret_1', name: 'Muster MR-2', unit: 'mrad', step: 1, down: 10, windRows: [{ drop: 2, dots: [1, 2] }], drops: [{ label: '4', value: 1.6 }], verified: true };
  await writeMeta(page, 'customReticles', [reticle]);
  await writeMeta(page, 'customOptics', [{ id: 'opt_r', name: 'Testoptik MR', focalPlane: 'ffp', unit: 'mrad', clickValue: 0.1, reticleId: 'ret_1', reticleName: 'Muster MR-2' }]);
  await writeMeta(page, 'shortCodes', shortCodes);
  const calendarSource = { url: 'https://kalender.invalid/calendar.ics' };
  await writeMeta(page, 'appointmentsEnabled', true);
  await writeMeta(page, 'calendarSource', calendarSource);
  await writeMeta(page, 'targetCards', [card, ipscCard]);
  await page.reload();
  await expect(page.locator('#viewHome')).toBeVisible();
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');

  // Gerät B (leer) holt alles: Messpunkte samt Wetter, Schalter „verwenden“ und Abgleich unverändert
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false, empty: true });
  await expect(syncResult(page2)).toContainText('heruntergeladen', { timeout: 15000 });
  const combos = await readMeta(page2, 'customCombos');
  expect(combos).toHaveLength(1);
  expect(combos[0].dope).toEqual(combo.dope);
  expect(combos[0].truing).toEqual(combo.truing);
  expect((await readMeta(page2, 'customReticles'))[0]).toMatchObject(reticle);
  expect((await readMeta(page2, 'customOptics')).find(o => o.id === 'opt_r')).toMatchObject({ reticleId: 'ret_1', reticleName: 'Muster MR-2' });
  expect(await readMeta(page2, 'shortCodes')).toEqual(shortCodes);
  expect(await readMeta(page2, 'appointmentsEnabled')).toBe(true);
  expect(await readMeta(page2, 'calendarSource')).toEqual(calendarSource);
  expect(await readMeta(page2, 'targetCards')).toEqual([card, ipscCard]);
  await context2.close();
});

test('Demo-Daten geladen: Verbinden ist gesperrt (Einstellungen, Geräte-Link), nach dem Entfernen wieder möglich', async ({ page }) => {
  await openApp(page, { empty: true });
  await gotoSettingsPage(page, 'template');
  await page.click('#btnLoadDemo'); // Datei liegt neben der Webseite
  await expect(page.locator('#homeDemoHint')).toBeVisible();

  await gotoSettingsPage(page, 'cloud');
  await expect(summary(page)).toHaveText('Gesperrt (Demo-Daten)');
  await expect(page.locator('#btnCloudSetup')).toBeHidden();
  await gotoSettingsPage(page, 'conn-cloud');
  await expect(page.locator('#cloudDemoLocked')).toBeVisible();
  await expect(page.locator('#cloudStepConfig')).toBeHidden();
  // Geräte-Link bei offener App: keine Rückfrage, nur der Hinweis
  const link = buildDeviceLink('http://127.0.0.1', { apiKey: 'demo-api-key-schiesstagebuch-0000', authDomain: 'demo-anderes-projekt.firebaseapp.com', projectId: 'demo-anderes-projekt', appId: '1:123456789:web:abcdef0123' });
  await page.evaluate(hash => { location.hash = hash; }, new URL(link).hash);
  await expect(page.locator('#toast')).toContainText('gesperrt, solange Demo-Daten geladen sind');
  await expect(page.locator('#confirmModal')).toBeHidden();

  await page.click('#btnHeaderHome');
  await page.click('#btnHomeRemoveDemo');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#homeWelcome')).toBeVisible();
  await startEmpty(page);
  await gotoSettingsPage(page, 'cloud');
  await page.click('#btnCloudSetup');
  await expect(page.locator('#cloudStepConfig')).toBeVisible();
});

test('GitHub-Ablage: Backup mit dem Sync-Schlüssel; auf einem Gerät ohne Cloud öffnet es das aktuelle Sync-Passwort', async ({ page, browser }) => {
  const email = `ablage-${Date.now()}@example.com`;
  await createUser(email);
  const fake = createGithubFake();
  await openApp(page);
  await useGithubFake(page, fake);
  await captureAndSave(page, ['9', 'T']);
  await openCloud(page);
  await enterConfigAndSignIn(page, email);
  await expect(page.locator('#cloudStepRules')).toBeVisible();

  // Cloud begonnen, aber noch kein Sync-Passwort: kein zweites Passwort anbieten
  await gotoSettingsPage(page, 'conn-github');
  await connectGithub(page, fake);
  await expect(page.locator('#githubStatus')).toHaveText('Verbunden · privat');
  await gotoSettingsPage(page, 'github');
  await expect(page.locator('#githubBackupCloudLocked')).toBeVisible();
  await expect(page.locator('#githubBackupPassword')).toBeHidden();
  await page.click('#btnGithubToCloud');
  await publishRulesAndCreateKey(page);
  await expect(syncResult(page)).toContainText('hochgeladen');

  const saveBackup = async () => {
    // „Jetzt sichern“: Cloud-Abgleich und Backup in einem
    await gotoSettingsPage(page, 'data');
    await page.click('#btnSaveAll');
    await expect(page.locator('#toast')).toContainText('Backup bei GitHub gespeichert · Cloud abgeglichen');
    await expect(page.locator('#dataStatusTitle')).toHaveText('Alle Daten gesichert');
  };
  await saveBackup();
  await gotoSettingsPage(page, 'cloud');
  await expandCloudItem(page, 'cloudPassword');
  await page.fill('#inputCloudPassOld', SYNC_PASSWORD);
  await page.fill('#inputCloudPassNew1', NEW_SYNC_PASSWORD);
  await page.fill('#inputCloudPassNew2', NEW_SYNC_PASSWORD);
  await page.click('#btnCloudChangePass');
  await expect(page.locator('#toast')).toContainText('Sync-Passwort geändert');
  await saveBackup();

  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await openApp(page2, { empty: true });
  await useGithubFake(page2, fake);
  await gotoSettingsPage(page2, 'conn-github');
  await connectGithub(page2, fake);
  await expect(page2.locator('#githubCloud')).toBeVisible();
  await gotoSettingsPage(page2, 'github');
  await page2.click('#btnBackupFinish'); // erst die angebotene Cloud: einrichten oder überspringen
  await page2.click('#btnGithubCloudSkip'); // das Backup öffnet auch ohne Firebase
  await expect(page2.locator('#settingsPageTitle')).toHaveText('GitHub-Backup');
  await page2.fill('#inputGithubBackupPass', SYNC_PASSWORD);
  await page2.click('#btnGithubBackupPassword');
  await expect(page2.locator('#githubBackupMessage')).toHaveText('Das Passwort ist falsch.');
  await page2.fill('#inputGithubBackupPass', NEW_SYNC_PASSWORD);
  await page2.click('#btnGithubBackupPassword');
  await expect(page2.locator('#githubVersions button')).toHaveCount(2);
  await page2.locator('#githubVersions button').last().click(); // gleicher Datenschlüssel: das alte Passwort ist nicht nötig
  await expect(page2.locator('#sharedImportModal')).toBeVisible();
  await page2.click('#btnSharedImportOk');
  await expect(page2.locator('#toast')).toContainText('Backup: ');
  await context2.close();
});

test('Frühere Backups „Vollständig zurücksetzen“: gilt nach dem Abgleich auch auf dem zweiten Gerät', async ({ page, browser }) => {
  const email = `damals-${Date.now()}@example.com`;
  await createUser(email);
  const fake = createGithubFake();
  await openApp(page);
  await useGithubFake(page, fake);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');
  await gotoSettingsPage(page, 'conn-github');
  await connectGithub(page, fake);
  await expect(page.locator('#githubStatus')).toHaveText('Verbunden · privat');
  await gotoSettingsPage(page, 'data');
  await page.click('#btnSaveAll');
  await expect(page.locator('#toast')).toContainText('Backup bei GitHub gespeichert');

  // Danach geändert (Stammdaten und Eintrag), zweites Gerät hat den neuen Stand
  const openEntry = async (p) => {
    await p.click('#btnHeaderHome');
    await p.click('#homeRecentAll');
    await p.locator('#logbookList > *').first().click();
  };
  const rounds = (p) => p.locator('#entryRounds');
  await openEntry(page);
  const before = await rounds(page).textContent();
  await page.click('#btnEntryEdit');
  await page.keyboard.press('5');
  await page.click('#btnSaveSession');
  await expect(rounds(page)).not.toHaveText(before);
  const today = await rounds(page).textContent();
  await renameProfile(page, 'Ringwertung heute');
  await waitUploaded(page);
  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await setUpDevice(page2, email, { first: false, empty: true });
  await expect(syncResult(page2)).toContainText('heruntergeladen');
  await openProfiles(page2);
  await expect(page2.locator('#profileList')).toContainText('Ringwertung heute');
  await openEntry(page2);
  await expect(rounds(page2)).toHaveText(today);

  await page.click('#btnHeaderHome');
  await gotoSettingsPage(page, 'restore');
  await page.locator('#githubVersions button').first().click();
  await expect(page.locator('#sharedImportModal')).toBeVisible();
  await page.getByRole('radio', { name: 'Vollständig zurücksetzen' }).click();
  await expect(page.locator('#sharedImportModeText')).toContainText('auf allen Geräten');
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toast')).toContainText('2 aktualisiert');
  await waitUploaded(page);
  await openProfiles(page);
  await expect(page.locator('#profileList')).not.toContainText('Ringwertung heute');

  await page2.reload(); // Abgleich beim Öffnen, ohne Rückfrage
  await expect(page2.locator('#syncBadge')).toHaveAttribute('data-state', 'ok', { timeout: 15000 });
  await openProfiles(page2);
  await expect(page2.locator('#profileList')).not.toContainText('Ringwertung heute');
  await openEntry(page2);
  await expect(rounds(page2)).toHaveText(before);
  await context2.close();
});

test('Neues Gerät über die GitHub-Ablage: Projekt aus dem Repo, Zugangsdaten eintippen, alles da', async ({ page, browser }) => {
  const email = `neu-${Date.now()}@example.com`;
  await createUser(email);
  const fake = createGithubFake();
  await openApp(page);
  await useGithubFake(page, fake);
  await captureAndSave(page, ['9', 'T']);
  await setUpDevice(page, email, { first: true });
  await expect(syncResult(page)).toContainText('hochgeladen');
  await gotoSettingsPage(page, 'conn-github');
  await connectGithub(page, fake);
  await expect(page.locator('#githubStatus')).toHaveText('Verbunden · privat');
  await expect(page.locator('#githubCloud')).toBeHidden();
  expect(JSON.parse(fake.files['cloud.json']).config.projectId).toBe(PROJECT);
  const stored = Object.values(fake.files).join();
  for (const secret of [email, LOGIN_PASSWORD, SYNC_PASSWORD]) expect(stored).not.toContain(secret);

  const context2 = await browser.newContext({ serviceWorkers: 'block' });
  const page2 = await context2.newPage();
  await openApp(page2, { empty: true });
  await useGithubFake(page2, fake);
  await gotoSettingsPage(page2, 'conn-github');
  await connectGithub(page2, fake);
  await expect(page2.locator('#githubCloud')).toBeVisible();
  await expect(page2.locator('#githubBackup')).toBeHidden();
  const fillIn = async (login, pass) => {
    await page2.fill('#inputGithubCloudEmail', email);
    await page2.fill('#inputGithubCloudLogin', login);
    await page2.fill('#inputGithubCloudPass', pass);
    await page2.click('#btnGithubCloud');
  };
  await page2.click('#btnGithubCloud');
  await expect(page2.locator('#githubCloudMessage')).toContainText('beide Passwörter');
  await fillIn('falsch-falsch', SYNC_PASSWORD);
  await expect(page2.locator('#githubCloudMessage')).toHaveText('E-Mail oder Anmelde-Passwort ist falsch.');
  await fillIn(LOGIN_PASSWORD, 'falsches Sync-Passwort');
  await expect(page2.locator('#githubCloudMessage')).toHaveText('Das Sync-Passwort ist falsch.');
  await fillIn(LOGIN_PASSWORD, SYNC_PASSWORD);
  await expect(page2.locator('#githubCloudDone')).toBeVisible();
  await expect(page2.locator('#githubCloudDoneData')).toHaveText('1 Eintrag');
  await expect(page2.locator('#githubCloudDoneBackup')).toContainText('erfolgt automatisch');
  await expect(page2.locator('#githubCloudDoneCalendar')).toBeHidden(); // Termine nicht eingeschaltet
  await expect(page2.locator('#githubCloud')).toBeHidden();
  await expect(page2.locator('#inputGithubCloudPass')).toHaveValue('');
  await page2.click('#btnGithubCloudHome');
  await expect(page2.locator('#viewHome')).toBeVisible();
  await gotoSettingsPage(page2, 'github');
  await expect(page2.locator('#githubBackupReady')).toBeVisible(); // Schlüssel kommt aus der Cloud, kein weiteres Passwort
  await context2.close();
});
