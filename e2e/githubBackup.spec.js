import { createGithubFake } from '../tests/githubFake.js';
import { connectGithub, useGithubFake } from './githubHelpers.js';
import { APP_URL, captureHits, expect, expectDbCounts, goHome, openSettingsPage, saveSession, test, visible, startEmpty } from './helpers.js';

// Einstellungen → Daten & Sicherung mit Backup zu GitHub, ohne Cloud-Abgleich (mit Cloud: e2e-firebase/cloud.spec.js). GitHub ist nachgebaut.
test.use({ masterData: 'defaults' });

const PASS = 'mein Backup-Passwort';
const DAY = 86400000;
const message = (page) => page.locator('#githubBackupMessage');
const status = (page) => page.locator('#githubBackupStatus');
const backups = (fake) => fake.commits.filter(c => c.path === 'backup.json');

// Vom GitHub-Backup aus verbinden; danach steht man wieder dort
async function connectFromBackup(page, fake) {
  await openSettingsPage(page, 'github');
  await page.click('#btnBackupConnect');
  await connectGithub(page, fake);
  await expect(page.locator('#settingsPageTitle')).toHaveText('GitHub-Backup');
}

async function unlock(page, pass) {
  await page.fill('#inputGithubBackupPass', pass);
  await page.click('#btnGithubBackupPassword');
}

test('Passwort festlegen, sichern, am nächsten Tag von selbst; neues Gerät öffnet einen älteren Stand', async ({ page, browser }) => {
  const fake = createGithubFake();
  await useGithubFake(page, fake);
  await captureHits(page, ['0', '9']);
  await saveSession(page);
  await goHome(page);
  await openSettingsPage(page, 'github');
  await expect(page.locator('#githubBackup')).toBeHidden();
  await connectFromBackup(page, fake);
  await expect(page.locator('#githubBackupPasswordTitle')).toHaveText('Passwort für das Backup festlegen');
  await unlock(page, 'kurz');
  await expect(message(page)).toContainText('mindestens 10 Zeichen');
  await page.fill('#inputGithubBackupPass2', 'etwas ganz anderes');
  await unlock(page, PASS);
  await expect(message(page)).toContainText('stimmen nicht überein');
  expect(backups(fake)).toHaveLength(0);
  await page.fill('#inputGithubBackupPass2', PASS);
  await unlock(page, PASS);
  await expect(status(page)).toHaveText(/^Zuletzt .* · 1 Eintrag$/);
  await expect(page.locator('#inputGithubBackupPass')).toHaveValue('');
  expect(backups(fake)).toHaveLength(1);
  expect(fake.files['backup.json']).not.toMatch(/sessions|scoringProfiles/);
  await openSettingsPage(page, 'data');
  await expect(page.locator('#dataStatusTitle')).toHaveText('Alle Daten gesichert'); // zählt als Backup
  await expect(page.locator('#settingsRow-github [data-hub-summary]')).toHaveText(/^heute /);
  await goHome(page);

  // Zweiter Eintrag am selben Tag: kein weiteres Backup und kein „Backup fällig“; am nächsten Tag von selbst
  await page.clock.install({ time: Date.now() });
  await page.reload();
  await captureHits(page, ['8']);
  await saveSession(page);
  await page.clock.runFor(30000);
  expect(backups(fake)).toHaveLength(1);
  await page.clock.setSystemTime(Date.now() + DAY);
  await page.reload();
  await expect.poll(async () => {
    await page.clock.runFor(10000);
    return backups(fake).length;
  }).toBe(2);
  await page.clock.runFor(60000);
  expect(backups(fake)).toHaveLength(2);
  await expect(page.locator('#headerHint-backup')).toBeHidden();
  await openSettingsPage(page, 'github');
  await expect(status(page)).toContainText('2 Einträge');
  await openSettingsPage(page, 'data');
  await page.click('#btnSaveAll');
  await expect(page.locator('#toast')).toContainText('Backup bei GitHub gespeichert');
  expect(backups(fake)).toHaveLength(3);

  // Neues, leeres Gerät: Passwort des vorhandenen Backups, dann der älteste Stand über den Abgleich-Dialog
  const page2 = await (await browser.newContext()).newPage();
  await page2.goto(APP_URL);
  await startEmpty(page2);
  await useGithubFake(page2, fake);
  await connectFromBackup(page2, fake);
  await expect(page2.locator('#githubBackupPasswordTitle')).toHaveText('Vorhandenes Backup gefunden');
  await expect(page2.locator('#githubBackupPass2Row')).toBeHidden();
  await unlock(page2, 'falsches Passwort');
  await expect(message(page2)).toHaveText('Das Passwort ist falsch.');
  await unlock(page2, PASS);
  await expect(page2.locator('#settingsPageTitle')).toHaveText('Wiederherstellen'); // gleich zu den Ständen
  await expect(page2.locator('#githubVersions button')).toHaveCount(3);
  await expect(page2.locator('#githubVersions button').last()).toContainText('1 Eintrag');
  await page2.locator('#githubVersions button').last().click();
  await visible(page2, 'sharedImportModal');
  await page2.click('#btnSharedImportOk');
  await expect(page2.locator('#toast')).toContainText('Backup: ');
  await openSettingsPage(page2, 'data');
  await page2.click('#btnSaveAll');
  await expect(page2.locator('#dataStatusTitle')).toHaveText('Alle Daten gesichert');
  await openSettingsPage(page2, 'github');
  await expect(status(page2)).toContainText('· 1 Eintrag');
  await page2.context().close();
});

test('Leere App sichert nicht von selbst; Schalter aus; Fehler erscheinen auf „Daten & Sicherung“', async ({ page }) => {
  const fake = createGithubFake();
  await useGithubFake(page, fake);
  await page.clock.install({ time: Date.now() });
  await connectFromBackup(page, fake);
  await page.fill('#inputGithubBackupPass2', PASS);
  await unlock(page, PASS);
  await expect(page.locator('#githubBackupReady')).toBeVisible(); // der Text darunter steht schon vorher versteckt da
  await expect(status(page)).toHaveText('Kein Backup vorhanden');
  await page.clock.runFor(30000);
  expect(backups(fake)).toHaveLength(0);
  fake.readOnly = true;
  await openSettingsPage(page, 'data');
  await expect(page.locator('#dataStatusTitle')).toHaveText('Keine Daten zu sichern');
  await page.click('#btnSaveAll');
  await expect(page.locator('#dataMessage')).toContainText('Read and write');
  await expect(page.locator('#dataStatusTitle')).toHaveText('Backup fehlgeschlagen');
  await expect(page.locator('#btnSaveAll')).toBeHidden();
  await expect(page.locator('#headerHint-github')).toBeVisible();
  fake.readOnly = false;
  await page.click('#btnDataFix'); // „Beheben“ führt zur Verbindung
  await expect(page.locator('#githubStatus')).toContainText('Read and write');
  await page.click('#btnGithubConnect');
  await expect(page.locator('#githubStatus')).toHaveText('Verbunden · privat');
  await openSettingsPage(page, 'data');
  await page.click('#btnSaveAll');
  await expect(page.locator('#toast')).toContainText('Backup bei GitHub gespeichert');
  await openSettingsPage(page, 'github');
  await expect(status(page)).toContainText('Zuletzt');
  await expect(page.locator('#headerHint-github')).toBeHidden();
  await page.locator('label:has(#toggleGithubBackup)').click();
  await expect(page.locator('#githubBackupReady')).toBeHidden();
  await page.reload();
  await openSettingsPage(page, 'github');
  await expect(page.locator('#toggleGithubBackup')).not.toBeChecked();
});

test('Wiederherstellen: drei Stände, weitere auf Tippen; ein Stand mit anderem Passwort fragt danach', async ({ page, browser }) => {
  const OTHER = 'ein früheres Passwort';
  const fake = createGithubFake();
  await useGithubFake(page, fake);
  await captureHits(page, ['9']);
  await saveSession(page);
  await goHome(page);
  await openSettingsPage(page, 'restore');
  await expect(page.locator('#restoreNoGithub')).toBeVisible(); // ohne GitHub nur der Weg dorthin
  await page.click('#restoreNoGithub');
  await page.click('#btnBackupConnect');
  await connectGithub(page, fake);
  await page.fill('#inputGithubBackupPass2', OTHER);
  await unlock(page, OTHER);
  await expect(status(page)).toContainText('Zuletzt');

  // Gerät ohne das frühere Passwort: neues Backup, neuer Schlüssel
  const contents = (method, body) => fake.handle({ method, body, url: `https://api.github.com/repos/${fake.repo}/contents/backup.json`, headers: { authorization: `Bearer ${fake.token}` } });
  contents('DELETE', JSON.stringify({ sha: JSON.parse(contents('GET').body).sha }));
  const page2 = await (await browser.newContext()).newPage();
  await page2.goto(APP_URL);
  await startEmpty(page2);
  await useGithubFake(page2, fake);
  await connectFromBackup(page2, fake);
  await page2.fill('#inputGithubBackupPass2', PASS);
  await unlock(page2, PASS);
  await expect(status(page2)).toBeVisible();
  await openSettingsPage(page2, 'data');
  for (let i = 0; i < 3; i++) {
    await page2.click('#btnSaveAll');
    await expect.poll(() => backups(fake).length).toBe(2 + i);
    await expect(page2.locator('#btnSaveAll')).toBeEnabled();
  }
  await page2.click('#settingsRow-restore');
  await expect(page2.locator('#githubVersions button')).toHaveCount(3);
  await page2.click('#btnMoreVersions');
  await expect(page2.locator('#githubVersions button')).toHaveCount(4);
  await expect(page2.locator('#btnMoreVersions')).toBeHidden();
  await page2.locator('#githubVersions button').last().click();
  await visible(page2, 'restorePassword');
  await page2.fill('#inputRestorePass', PASS);
  await page2.click('#btnRestorePassword');
  await expect(page2.locator('#restoreMessage')).toHaveText('Das Passwort ist falsch.');
  await page2.fill('#inputRestorePass', OTHER);
  await page2.click('#btnRestorePassword');
  await visible(page2, 'sharedImportModal');
  await expect(page2.locator('#restorePassword')).toBeHidden();
  await page2.click('#btnSharedImportOk');
  await expect(page2.locator('#toast')).toContainText('Backup: ');
  await page2.context().close();
});

test('Früheren Stand öffnen: „Fehlendes ergänzen“ lässt Geändertes, „Vollständig zurücksetzen“ holt es zurück, Rückgängig nimmt es wieder weg', async ({ page }) => {
  const fake = createGithubFake();
  await useGithubFake(page, fake);
  await captureHits(page, ['9']);
  await saveSession(page);
  await goHome(page);
  await connectFromBackup(page, fake);
  await page.fill('#inputGithubBackupPass2', PASS);
  await unlock(page, PASS);
  await expect(status(page)).toContainText('Zuletzt');

  // Seither: Treffer geändert (9 → 8) und ein zweiter angelegt
  const openFirst = async () => {
    await goHome(page);
    await page.click('#homeRecentAll');
    await page.locator('#logbookList > *').last().click();
    await visible(page, 'viewEntry');
  };
  await openFirst();
  await page.click('#btnEntryEdit');
  await page.keyboard.press('8');
  await saveSession(page);
  await expect(page.locator('#entryRounds')).toContainText('R018');
  await goHome(page);
  await captureHits(page, ['7']);
  await saveSession(page);

  await goHome(page);
  await openSettingsPage(page, 'restore');
  await page.locator('#githubVersions button').click();
  await visible(page, 'sharedImportModal');
  const mode = (name) => page.getByRole('radio', { name });
  const row = page.locator('#sharedImportList li[data-status="changed"]');
  await expect(mode('Fehlendes ergänzen')).toHaveAttribute('aria-checked', 'true');
  await expect(row).toContainText('Gerät neuer');
  await expect(row.locator('input')).not.toBeChecked();
  await expect(page.locator('#btnSharedImportOk')).toBeDisabled(); // hier fehlt nichts
  await mode('Vollständig zurücksetzen').click();
  await expect(page.locator('#sharedImportModeText')).toContainText('Später angelegte Daten bleiben erhalten.');
  await expect(row.locator('input')).toBeChecked();
  await mode('Fehlendes ergänzen').click();
  await expect(row.locator('input')).not.toBeChecked();
  await mode('Vollständig zurücksetzen').click();
  await page.click('#btnSharedImportOk');
  await expect(page.locator('#toast')).toContainText('Backup: 0 neu');
  await expectDbCounts(page, { Sessions: '2' }); // der zweite Eintrag bleibt
  await openFirst();
  await expect(page.locator('#entryRounds')).toContainText('R019');

  await goHome(page);
  await openSettingsPage(page, 'restore');
  await page.click('#btnImportUndo');
  await page.click('#btnConfirmOk');
  await expect(page.locator('#toast')).toContainText('Import rückgängig gemacht');
  await openFirst();
  await expect(page.locator('#entryRounds')).toContainText('R018');
});
