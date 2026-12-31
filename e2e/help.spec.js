// Hilfe: Anleitung und Schnittstelle an jeder Funktion, Zurück führt dorthin, woher man kam (Nutzer 2026-12-29)
import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

const title = (page) => page.locator('#settingsPageTitle');
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

const FEATURES = [
  ['featureBallistics', 'Ballistik', ['Anleitung: Ballistik']],
  ['featureAppointments', 'Termine', ['Anleitung: Kalender verbinden', 'Anleitung: Termine eintragen', 'Termin-Schlüssel']],
  ['featureKi', 'KI-Trefferauswertung', ['Anleitung: KI-Trefferauswertung', 'Treffer-Link']],
  ['featureAmmoKi', 'KI-Munitionsdaten', ['Anleitung: KI-Munitionsdaten', 'Munitions-Link']],
  ['featureOpticKi', 'KI-Optikdaten', ['Anleitung: KI-Optikdaten', 'Optik-Link', 'Absehen-Link']],
  ['featureMantis', 'MantisX', ['Anleitung: MantisX', 'CSV-Dateien']],
  ['featureLaser', 'Laser Academy', ['Anleitung: Laser Academy', 'CSV-Dateien']],
  ['garminIpsc', 'Garmin: IPSC', ['Anleitung: Garmin IPSC', 'Uhr-Link']],
  ['garminBallistics', 'Garmin: Ballistik', ['Anleitung: Garmin Ballistik', 'Ballistik-Text STB1']]
];

test('Jede Funktion führt zu ihrer Hilfe und zurück', async ({ page }) => {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureBallistics');
  await page.locator('#toggleBallistics').check({ force: true }); // sonst fehlen KI-Optikdaten und Garmin → Ballistik
  for (const [id, name, pages] of FEATURES) {
    await openFeature(page, id);
    const rows = page.locator(`#${id} [data-settings-page^="info-"], #${id} [data-settings-page^="api-"]`);
    await expect(rows).toHaveCount(pages.length);
    for (const [i, heading] of pages.entries()) {
      await rows.nth(i).click();
      await expect(title(page)).toHaveText(heading);
      expect(await fits(page), heading).toBe(true);
      await page.click('#btnSettingsBack');
      await expect(title(page)).toHaveText(name);
    }
  }
});

test('Verbindungen: jede Seite führt zu ihrer Anleitung, „Zurück“ läuft nicht im Kreis', async ({ page }) => {
  for (const [key, name, heading] of [
    ['connections', 'Verbindungen', 'Anleitung: Verbindungen'], ['conn-github', 'GitHub', 'Anleitung: GitHub'], ['conn-cloud', 'Cloud', 'Anleitung: Cloud'],
    ['github', 'GitHub-Backup', 'Anleitung: GitHub'], ['cloud', 'Cloud-Abgleich', 'Anleitung: Cloud']
  ]) {
    await openSettingsPage(page, key);
    await expect(title(page)).toHaveText(name);
    expect(await fits(page), name).toBe(true);
    await page.locator('#settingsPages > section:not(.hidden) [data-settings-page^="info-"]').click();
    await expect(title(page)).toHaveText(heading);
    expect(await fits(page), heading).toBe(true);
    await page.click('#btnSettingsBack');
    await expect(title(page)).toHaveText(name);
  }
  // Vom Backup zur Verbindung, dort in die Anleitung und Schritt für Schritt zurück
  await openSettingsPage(page, 'github');
  await page.click('#btnBackupConnect');
  await page.click('#connGithub [data-settings-page="info-github"]');
  for (const name of ['GitHub', 'GitHub-Backup', 'Daten & Sicherung']) {
    await page.click('#btnSettingsBack');
    await expect(title(page)).toHaveText(name);
  }
  // Vom Startbildschirm aus führt „Zurück“ wieder dorthin
  await goHome(page);
  if (await page.locator('#btnWelcomeGithub').isVisible()) {
    await page.click('#btnWelcomeGithub');
    await expect(title(page)).toHaveText('GitHub');
    await page.click('#btnSettingsBack');
    await visible(page, 'homeWelcome');
  }
});

test('Daten & Sicherung: Anleitung zum Sichern und zum Teilen, Schnittstelle, „Zurück“ führt an die Ausgangsseite', async ({ page }) => {
  for (const [key, name, headings] of [
    ['data', 'Daten & Sicherung', ['Anleitung: Datensicherung']], ['restore', 'Wiederherstellen', ['Anleitung: Datensicherung']], ['device', 'Dieses Gerät', ['Anleitung: Datensicherung']],
    ['file', 'Backup-Datei', ['Anleitung: Datensicherung']], ['share', 'Teilen', ['Anleitung: Teilen', 'Stammdaten-Datei']]
  ]) {
    await openSettingsPage(page, key);
    await expect(title(page)).toHaveText(name);
    expect(await fits(page), name).toBe(true);
    const rows = page.locator('#settingsPages > section:not(.hidden)').locator('[data-settings-page^="info-"], [data-settings-page^="api-"]');
    await expect(rows).toHaveCount(headings.length);
    for (const [i, heading] of headings.entries()) {
      await rows.nth(i).click();
      await expect(title(page)).toHaveText(heading);
      expect(await fits(page), heading).toBe(true);
      await page.click('#btnSettingsBack');
      await expect(title(page)).toHaveText(name);
    }
  }
  // Von der Backup-Datei zum Wiederherstellen und wieder zurück
  await openSettingsPage(page, 'file');
  await page.click('#backupJson [data-settings-page="restore"]');
  await expect(title(page)).toHaveText('Wiederherstellen');
  await page.click('#btnSettingsBack');
  await expect(title(page)).toHaveText('Backup-Datei');
});

test('Schnittstellen unter „Über die App“: Übersicht, Beispiel kopieren, Zurück zur Übersicht', async ({ page }) => {
  await page.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
  // Erst über die Funktion öffnen: „Zurück“ darf danach nicht dort landen, wenn man über die Übersicht kommt
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureKi');
  await page.click('#featureKi [data-settings-page="api-shot"]');
  await visible(page, 'apiShot');
  await openSettingsPage(page, 'about');
  await page.click('#aboutCard [data-settings-page="api"]');
  await expect(title(page)).toHaveText('Schnittstellen');
  for (const [key, heading] of [['shot', 'Treffer-Link'], ['ammo', 'Munitions-Link'], ['optic', 'Optik-Link'], ['reticle', 'Absehen-Link'], ['watch', 'Uhr-Link'], ['card', 'Karten-Link'], ['stb1', 'Ballistik-Text STB1'], ['key', 'Termin-Schlüssel'], ['share', 'Stammdaten-Datei'], ['csv', 'CSV-Dateien']]) {
    await page.click(`#apiOverview [data-settings-page="api-${key}"]`);
    await expect(title(page)).toHaveText(heading);
    expect(await fits(page), heading).toBe(true);
    if (key === 'shot') {
      await page.click('#apiShot [data-copy-example]');
      await expect(page.locator('#toast')).toContainText('Beispiel kopiert');
      expect(await page.evaluate(() => window.copied)).toMatch(/^https:.*Schiesstagebuch\.html#treffer\?v=1&scheibe=praezision&kal=9&serie=2&t=-12\.5,30;40,-5;3,-8$/);
    }
    await page.click('#btnSettingsBack');
    await expect(title(page)).toHaveText('Schnittstellen');
  }
  await page.click('#btnSettingsBack');
  await expect(title(page)).toHaveText('Über die App');
});

test('Startseite: Anleitung und zurück', async ({ page }) => {
  await openSettingsPage(page, 'home');
  await page.click('#settingsHome [data-settings-page="info-home"]');
  await expect(title(page)).toHaveText('Anleitung: Startseite');
  expect(await fits(page)).toBe(true);
  await page.click('#btnSettingsBack');
  await expect(title(page)).toHaveText('Startseite');
});

test('Scheibenkarten in den Stammdaten: Anleitung und Karten-Link, Zurück zu den Stammdaten', async ({ page }) => {
  await page.click('#homeTileMaster');
  await page.click('#masterCards .collapse-toggle');
  for (const [key, heading] of [['info-cards', 'Anleitung: Scheibenkarten'], ['api-card', 'Karten-Link']]) {
    await page.click(`#masterCards [data-settings-page="${key}"]`);
    await expect(title(page)).toHaveText(heading);
    await page.click('#btnSettingsBack');
    await visible(page, 'viewMaster');
    await visible(page, 'masterCardsBody');
  }
});
