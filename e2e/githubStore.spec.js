import { SCHEDULE_FILE, SCHEDULE_TEXT } from '../src/js/core/githubStore.js';
import { createGithubFake } from '../tests/githubFake.js';
import { connectGithub, useGithubFake } from './githubHelpers.js';
import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

// Einstellungen → Verbindungen → GitHub: verbinden, ungültiger Schlüssel, trennen; Funktionen → Termine: Zeitplan, von selbst holen. GitHub ist nachgebaut (tests/githubFake.js).
test.use({ masterData: 'defaults' });

const LINK = 'https://outlook.live.com/owa/calendar/test/cid/calendar.ics';
const LINK_2 = LINK.replace('cid', 'cid2');
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10).replaceAll('-', '');
const ics = (...titles) => ['BEGIN:VCALENDAR', ...titles.flatMap((title, i) => ['BEGIN:VEVENT', `UID:${i}`, `SUMMARY:${title}`, `DTSTART:${day(5 + i)}T090000Z`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
const status = (page) => page.locator('#githubStatus');
const formStatus = (page) => page.locator('#githubFormStatus');
const hint = (page) => page.locator('#headerHint-github');

async function enableAppointments(page) {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAppointments');
  await page.locator('label:has(#toggleAppointments)').click();
  await page.fill('#inputCalendarUrl', LINK);
  await page.press('#inputCalendarUrl', 'Tab');
}

test('Verbinden, Zeitplan anlegen, Termine kommen danach beim Öffnen von selbst; neuer Link; trennen', async ({ page }) => {
  const fake = createGithubFake();
  await useGithubFake(page, fake);
  await openSettingsPage(page, 'conn-github');
  await visible(page, 'githubSteps');
  await expect(page.locator('#githubNewToken')).toHaveAttribute('href', /contents=write/);
  await expect(page.locator('#githubUses')).toBeHidden();
  await connectGithub(page, { repo: `https://github.com/${fake.repo}`, token: fake.token });
  await expect(status(page)).toHaveText('Verbunden · privat');
  await expect(page.locator('#githubRepoInfo')).toContainText(fake.repo);
  await expect(page.locator('#githubForm')).toBeHidden(); // aus der Übersicht verbunden: die Seite bleibt offen
  await expect(page.locator('#inputGithubToken')).toHaveValue(''); // Schlüssel steht nicht mehr im Feld
  await expect(page.locator('#githubSteps')).toBeHidden();
  const use = (key) => page.locator(`#githubUses [data-settings-page="${key}"] [data-hub-summary]`);
  await expect(use('feature-appointments')).toHaveText('Aus'); // „Termine“ noch aus
  await expect(use('github')).toHaveText('Unvollständig'); // Passwort fehlt
  await page.click('#btnGithubTest');
  await expect(page.locator('#toast')).toContainText('Verbindung erfolgreich geprüft');
  expect(fake.files['kalender.json']).toBeUndefined();

  await page.click('#btnSettingsBack');
  await expect(page.locator('#settingsRow-conn-github')).toContainText('Verbunden');
  await enableAppointments(page);
  await expect.poll(() => fake.files['kalender.json']).toContain(LINK);
  await visible(page, 'githubSchedule');
  await expect(page.locator('#featureAppointments .btn-gold:visible')).toHaveCount(1); // nur der nächste Schritt ist golden
  await expect(page.locator('#githubScheduleLink')).toHaveAttribute('href', new RegExp(`^https://github.com/${fake.repo}/new/HEAD\\?filename=`));
  await page.click('#btnGithubScheduleDone');
  await expect(page.locator('#toast')).toContainText('noch nicht im Repository');

  // Datei angelegt, GitHub hat noch nicht geholt
  fake.put(SCHEDULE_FILE, SCHEDULE_TEXT);
  await page.click('#btnGithubScheduleDone');
  await expect(page.locator('#calendarStatus')).toHaveText('GitHub ruft den Kalender ab …');
  await expect(page.locator('#btnFetchAppointments')).toBeDisabled();
  await expect(page.locator('#githubSchedule')).toBeHidden();
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag'));
  await expect(page.locator('#toast')).toContainText('1 Termin geladen', { timeout: 10_000 }); // kommt von selbst
  await expect(page.locator('#btnFetchAppointments')).toBeEnabled();
  await expect(page.locator('#calendarStatus')).toContainText('1 kommender Termin');
  await page.click('#githubCalendar [data-settings-page="conn-github"]');
  await expect(use('feature-appointments')).toHaveText('An');
  await page.click('#btnSettingsBack');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Termine'); // zurück dorthin, woher man kam

  // Stand älter als 6 Stunden: beim Öffnen von selbst, ohne Hinweis
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag', 'Veranstaltung - Vereinsheim - Weihnachtsfeier'));
  await page.reload();
  await expect(page.locator('#homeAppointmentsList > button')).toHaveCount(1); // Stand frisch: nicht noch einmal
  await page.clock.install({ time: Date.now() + 7 * 3600 * 1000 });
  await page.reload();
  await page.click('#homeAppointmentsAll');
  await expect(page.locator('#appointmentsList button')).toHaveCount(2);
  await expect(page.locator('#toast')).not.toContainText('geladen');

  // Neuer Kalender-Link: alte Kopie verschwindet aus der Ablage
  await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAppointments');
  await expect(page.locator('#calendarFileHint')).toContainText('über GitHub geladen');
  await page.fill('#inputCalendarUrl', LINK_2);
  await page.press('#inputCalendarUrl', 'Tab');
  await expect.poll(() => fake.files['kalender.json']).toContain(LINK_2);
  expect(fake.files['termine.ics']).toBeUndefined();

  await openSettingsPage(page, 'conn-github');
  await page.click('#btnGithubDisconnect');
  await page.click('#btnConfirmOk');
  await visible(page, 'githubSteps');
  await page.reload();
  await openSettingsPage(page, 'conn-github');
  await expect(page.locator('#inputGithubRepo')).toHaveValue('');
  expect(Object.keys(fake.files)).toContain('LIESMICH.md'); // bei GitHub bleibt alles
});

test('Termine ohne Kalender-Link: die App zeigt, was als termine.ics im Repo liegt; Link entfernt lässt die Datei liegen', async ({ page }) => {
  const fake = createGithubFake();
  await useGithubFake(page, fake);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAppointments');
  await page.locator('label:has(#toggleAppointments)').click();
  await expect(page.locator('#githubCalendarSwitch')).toBeHidden();
  await page.click('#githubCalendar [data-settings-page="conn-github"]');
  await connectGithub(page, fake);
  await expect(page.locator('#settingsPageTitle')).toHaveText('Termine'); // nach dem Verbinden zurück zur Funktion
  await expect(page.locator('#toggleGithubCalendar')).toBeChecked();
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('noch keine termine.ics');
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag'));
  await visible(page, 'githubCalendarNoLink');
  await expect(page.locator('#githubSchedule')).toBeHidden(); // ohne Link kein Zeitplan nötig
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#calendarStatus')).toContainText('1 kommender Termin');
  await page.reload();
  await expect(page.locator('#homeAppointmentsList > button')).toHaveCount(1);
  expect(fake.files['kalender.json']).toBeUndefined();

  // Mit Link holt GitHub selbst; danach wieder ohne
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAppointments');
  await page.fill('#inputCalendarUrl', LINK);
  await page.press('#inputCalendarUrl', 'Tab');
  await expect.poll(() => fake.files['kalender.json']).toContain(LINK);
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Weihnachtsfeier'));
  await page.fill('#inputCalendarUrl', '');
  await page.press('#inputCalendarUrl', 'Tab');
  await expect.poll(() => fake.files['kalender.json']).toBeUndefined();
  await goHome(page);
  await expect(page.locator('#homeAppointmentsList')).toContainText('Weihnachtsfeier');
});

test('Falsche Angaben und öffentliches Repo werden abgelehnt; abgelaufener Schlüssel meldet sich im App-Kopf', async ({ page }) => {
  const fake = createGithubFake({ isPrivate: false });
  await useGithubFake(page, fake);
  await enableAppointments(page);
  await openSettingsPage(page, 'conn-github');
  await connectGithub(page, { repo: 'ablage', token: fake.token });
  await expect(formStatus(page)).toContainText('name/repo');
  await connectGithub(page, { repo: fake.repo, token: 'geheim' });
  await expect(formStatus(page)).toContainText('github_pat_');
  await connectGithub(page, { repo: fake.repo, token: `${fake.token}X` });
  await expect(formStatus(page)).toContainText('ungültig oder abgelaufen');
  await connectGithub(page, { repo: fake.repo, token: fake.token });
  await expect(formStatus(page)).toContainText('öffentlich');
  await visible(page, 'githubSteps'); // nichts gespeichert
  await expect(hint(page)).toBeHidden();

  fake.isPrivate = true;
  fake.put(SCHEDULE_FILE, SCHEDULE_TEXT);
  await page.click('#btnGithubConnect');
  await expect(status(page)).toHaveText('Verbunden · privat');

  // Schlüssel läuft ab: beim nächsten Start Symbol im App-Kopf, führt zur Seite; neuer Schlüssel behebt es
  const oldToken = fake.token;
  fake.token = 'github_pat_22BBBBBBBBBBBBBBBBBBBB';
  await page.reload();
  await expect(hint(page)).toHaveAttribute('aria-label', /ungültig oder abgelaufen/);
  await hint(page).click();
  await expect(status(page)).toContainText('ungültig oder abgelaufen');
  await page.fill('#inputGithubToken', oldToken);
  await page.click('#btnGithubConnect');
  await expect(formStatus(page)).toContainText('ungültig oder abgelaufen');
  await page.fill('#inputGithubToken', fake.token);
  await page.click('#btnGithubConnect');
  await expect(status(page)).toHaveText('Verbunden · privat');
  await expect(hint(page)).toBeHidden();

  // Schlüssel von Hand wechseln
  await expect(page.locator('#githubForm')).toBeHidden();
  await page.click('#btnGithubEdit');
  await expect(page.locator('#inputGithubRepo')).toHaveValue(fake.repo);
  await page.fill('#inputGithubToken', fake.token);
  await page.click('#btnGithubConnect');
  await expect(page.locator('#githubForm')).toBeHidden();

  // Schlüssel steht nicht im Backup
  await page.click('#btnSettingsBack');
  await openSettingsPage(page, 'file');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  const text = (await import('node:fs')).readFileSync(await download.path(), 'utf8');
  expect(text).toContain('appointmentsEnabled');
  expect(text).not.toContain('github_pat_');
});

test('„Aktualisieren“ lässt GitHub sofort holen: Neues kommt von selbst, auch nach einem Neustart; ohne Änderung ein Hinweis', async ({ page }) => {
  const fake = createGithubFake();
  await page.clock.install();
  await useGithubFake(page, fake);
  await enableAppointments(page);
  await page.click('#githubCalendar [data-settings-page="conn-github"]');
  fake.put(SCHEDULE_FILE, SCHEDULE_TEXT);
  fake.put('kalender.json', JSON.stringify({ url: LINK }));
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag'));
  await connectGithub(page, fake);
  await expect(page.locator('#calendarStatus')).toContainText('1 kommender Termin');
  expect(fake.files['kalender.json']).not.toContain('requestedAt'); // von selbst wird nur gelesen
  await goHome(page);
  await page.click('#homeAppointmentsAll');
  const button = page.locator('#btnAppointmentsRefresh');
  const state = page.locator('#appointmentsStatus');
  const rows = page.locator('#appointmentsList button');
  const requests = () => fake.commits.filter(c => c.path === 'kalender.json' && c.text.includes('requestedAt')).length;
  const savedRun = () => page.evaluate(() => new Promise(resolve => {
    const req = indexedDB.open('SchiessTagebuchDB');
    req.onsuccess = () => {
      const get = req.result.transaction('meta').objectStore('meta').get('appointmentsCache');
      get.onsuccess = () => { req.result.close(); resolve(Boolean(get.result.value.run)); };
    };
  }));

  // Neues gefunden
  await button.click();
  await expect(button).toHaveText('Wird abgerufen …');
  await expect(button).toBeDisabled();
  await expect(state).toContainText('GitHub ruft den Kalender ab … Bisher: Stand');
  await expect.poll(savedRun).toBe(true);
  expect(requests()).toBe(1);
  await page.clock.runFor(6000);
  await expect(button).toBeDisabled();
  await expect(rows).toHaveCount(1); // Liste bleibt
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag', 'Veranstaltung - Vereinsheim - Weihnachtsfeier'));
  await expect(async () => { await page.clock.runFor(5000); await expect(rows).toHaveCount(2, { timeout: 200 }); }).toPass({ timeout: 10_000 });
  await expect(page.locator('#toast')).toContainText('Kalender aktualisiert: 2 Termine geladen');
  await expect(button).toHaveText('Aktualisieren');
  await expect(state).toHaveText(/^Stand /);

  // App beim Warten geschlossen: nach dem Öffnen gleich nachsehen, obwohl der Stand frisch ist
  await button.click();
  await expect.poll(savedRun).toBe(true);
  expect(requests()).toBe(2);
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Sommerfest'));
  await page.reload();
  await expect(page.locator('#homeAppointmentsList')).toContainText('Sommerfest');

  // Nichts Neues: nach 2 Minuten Hinweis, danach geht es wieder
  await page.click('#homeAppointmentsAll');
  await button.click();
  await expect.poll(savedRun).toBe(true);
  await expect(async () => { await page.clock.runFor(30_000); await expect(state).toContainText('Keine Änderung gefunden', { timeout: 200 }); }).toPass({ timeout: 10_000 });
  await expect(button).toBeEnabled();
  await expect(rows).toHaveCount(1);

  // Schlüssel abgelaufen: Hinweis, nichts bleibt gesperrt
  fake.token = 'github_pat_22BBBBBBBBBBBBBBBBBBBB';
  await button.click();
  await expect(page.locator('#toast')).toContainText('ungültig oder abgelaufen');
  await expect(button).toBeEnabled();
});
