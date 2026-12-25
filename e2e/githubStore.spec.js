import { SCHEDULE_FILE, SCHEDULE_TEXT } from '../src/js/core/githubStore.js';
import { createGithubFake } from '../tests/githubFake.js';
import { connectGithub, useGithubFake } from './githubHelpers.js';
import { expect, goHome, openFeature, openSettingsPage, test, visible } from './helpers.js';

// Einstellungen → GitHub-Ablage: verbinden, Zeitplan, Termine von selbst holen, ungültiger Schlüssel. GitHub ist nachgebaut (tests/githubFake.js).
test.use({ masterData: 'defaults' });

const LINK = 'https://outlook.live.com/owa/calendar/test/cid/calendar.ics';
const LINK_2 = LINK.replace('cid', 'cid2');
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10).replaceAll('-', '');
const ics = (...titles) => ['BEGIN:VCALENDAR', ...titles.flatMap((title, i) => ['BEGIN:VEVENT', `UID:${i}`, `SUMMARY:${title}`, `DTSTART:${day(5 + i)}T090000Z`, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
const status = (page) => page.locator('#githubStatus');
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
  await openSettingsPage(page, 'github');
  await visible(page, 'githubSteps');
  await expect(page.locator('#githubNewToken')).toHaveAttribute('href', /contents=write/);
  await expect(page.locator('#githubCalendar')).toBeHidden();
  await connectGithub(page, { repo: `https://github.com/${fake.repo}`, token: fake.token });
  await expect(status(page)).toHaveText('Verbunden · privat');
  await expect(page.locator('#inputGithubRepo')).toHaveValue(fake.repo);
  await expect(page.locator('#inputGithubToken')).toHaveValue(''); // Schlüssel steht nicht mehr im Feld
  await expect(page.locator('#githubSteps')).toBeHidden();
  await expect(page.locator('#githubCalendarOff')).toBeVisible(); // „Termine“ noch aus
  expect(fake.files['kalender.json']).toBeUndefined();

  await page.click('#btnSettingsBack');
  await expect(page.locator('#settingsRow-github')).toContainText('Verbunden');
  await enableAppointments(page);
  await expect.poll(() => fake.files['kalender.json']).toContain(LINK);
  await openSettingsPage(page, 'github');
  await visible(page, 'githubSchedule');
  await expect(page.locator('#githubScheduleLink')).toHaveAttribute('href', new RegExp(`^https://github.com/${fake.repo}/new/HEAD\\?filename=`));
  await page.click('#btnGithubScheduleDone');
  await expect(page.locator('#toast')).toContainText('noch nicht im Repo');

  // Datei angelegt, GitHub hat noch nicht geholt
  fake.put(SCHEDULE_FILE, SCHEDULE_TEXT);
  await page.click('#btnGithubScheduleDone');
  await expect(page.locator('#toast')).toContainText('GitHub holt den Kalender gerade');
  await expect(page.locator('#githubSchedule')).toBeHidden();
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag'));
  await page.click('#btnGithubFetch');
  await expect(page.locator('#toast')).toContainText('1 Termin geholt');
  await expect(page.locator('#githubCalendarStatus')).toContainText('1 kommender Termin');

  // Stand älter als 6 Stunden: beim Öffnen von selbst, ohne Hinweis
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag', 'Veranstaltung - Vereinsheim - Weihnachtsfeier'));
  await page.reload();
  await expect(page.locator('#homeAppointmentsList > button')).toHaveCount(1); // Stand frisch: nicht noch einmal
  await page.clock.install({ time: Date.now() + 7 * 3600 * 1000 });
  await page.reload();
  await page.click('#homeAppointmentsAll');
  await expect(page.locator('#appointmentsList button')).toHaveCount(2);
  await expect(page.locator('#toast')).not.toContainText('geholt');

  // Neuer Kalender-Link: alte Kopie verschwindet aus der Ablage
  await goHome(page);
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAppointments');
  await expect(page.locator('#calendarFileHint')).toContainText('GitHub-Ablage');
  await page.fill('#inputCalendarUrl', LINK_2);
  await page.press('#inputCalendarUrl', 'Tab');
  await expect.poll(() => fake.files['kalender.json']).toContain(LINK_2);
  expect(fake.files['termine.ics']).toBeUndefined();

  await openSettingsPage(page, 'github');
  await page.click('#btnGithubDisconnect');
  await page.click('#btnConfirmOk');
  await visible(page, 'githubSteps');
  await page.reload();
  await openSettingsPage(page, 'github');
  await expect(page.locator('#inputGithubRepo')).toHaveValue('');
  expect(Object.keys(fake.files)).toContain('LIESMICH.md'); // bei GitHub bleibt alles
});

test('Termine ohne Kalender-Link: die App zeigt, was als termine.ics im Repo liegt; Link entfernt lässt die Datei liegen', async ({ page }) => {
  const fake = createGithubFake();
  await useGithubFake(page, fake);
  await openSettingsPage(page, 'github');
  await connectGithub(page, fake);
  await page.click('#btnGithubToFeatures');
  if (await page.locator('#toggleAppointments').isHidden()) await openFeature(page, 'featureAppointments');
  await page.locator('label:has(#toggleAppointments)').click();
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('noch keine termine.ics');
  fake.put('termine.ics', ics('Veranstaltung - Vereinsheim - Reinigungstag'));
  await page.click('#btnSettingsBack');
  await openSettingsPage(page, 'github');
  await visible(page, 'githubCalendarNoLink');
  await expect(page.locator('#githubSchedule')).toBeHidden(); // ohne Link kein Zeitplan nötig
  await page.click('#btnGithubFetch');
  await expect(page.locator('#githubCalendarStatus')).toContainText('1 kommender Termin');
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
  await openSettingsPage(page, 'github');
  await connectGithub(page, { repo: 'ablage', token: fake.token });
  await expect(status(page)).toContainText('name/repo');
  await connectGithub(page, { repo: fake.repo, token: 'geheim' });
  await expect(status(page)).toContainText('github_pat_');
  await connectGithub(page, { repo: fake.repo, token: `${fake.token}X` });
  await expect(status(page)).toContainText('ungültig oder abgelaufen');
  await connectGithub(page, { repo: fake.repo, token: fake.token });
  await expect(status(page)).toContainText('öffentlich');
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
  await expect(status(page)).toContainText('ungültig oder abgelaufen');
  await page.fill('#inputGithubToken', fake.token);
  await page.click('#btnGithubConnect');
  await expect(status(page)).toHaveText('Verbunden · privat');
  await expect(hint(page)).toBeHidden();

  // Schlüssel steht nicht im Backup
  await page.click('#btnSettingsBack');
  await openSettingsPage(page, 'data');
  await page.click('#backupJson .collapse-toggle');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportJson')]);
  const text = (await import('node:fs')).readFileSync(await download.path(), 'utf8');
  expect(text).toContain('appointmentsEnabled');
  expect(text).not.toContain('github_pat_');
});
