import { backToList, expect, goHome, openFeature, openSettingsPage, saveSession, test, visible, newItem, openMasterPage } from './helpers.js';

// Funktion „Termine“: Kalender-Link (ICS), Startseite, Liste, Termin, Eintrag starten; Datei als Ersatz für den Link.
test.use({ masterData: 'defaults' });

const URL = 'https://outlook.live.com/owa/calendar/test/cid/calendar.ics';
const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};
const ics = (...events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.flatMap(([uid, offset, title]) => [
  'BEGIN:VEVENT', `UID:${uid}`, `SUMMARY:${title}`, `DTSTART;TZID=W. Europe Standard Time:${day(offset)}T090000`, 'END:VEVENT'
]), 'END:VCALENDAR'].join('\r\n');
const serve = (page, body) => page.route(URL, route => route.fulfill({ body, contentType: 'text/calendar', headers: { 'Access-Control-Allow-Origin': '*' } }));
const home = (page) => page.locator('#homeAppointmentsList > button');

// Stand „FSV Musterstadt“ mit Kürzel FSV, Funktion eingeschaltet, Link eingetragen
async function setup(page, { url = URL } = {}) {
  await page.click('#homeTileMaster');
  await newItem(page, 'ranges');
  await page.fill('#rangeFormName', 'FSV Musterstadt');
  await page.click('#btnRangeFormSave');
  await backToList(page);
  await openMasterPage(page, 'codes');
  await page.click('#btnAdoptCodes');
  await goHome(page);
  await expect(page.locator('#homeAppointments')).toBeHidden(); // anfangs aus
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAppointments');
  await page.locator('label:has(#toggleAppointments)').click();
  await page.fill('#inputCalendarUrl', url);
  await page.press('#inputCalendarUrl', 'Tab');
}

test('Startseite zeigt so viele Termine wie eingestellt, auch Bewerb und Training am selben Tag', async ({ page }) => {
  await serve(page, ics(['b', 1, 'Bewerb - FSV - Vereinscup'], ['t', 1, 'Training - FSV'], ['c', 5, 'Training - FSV'], ['d', 9, 'Bewerb - FSV - Wintercup']));
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('4 Termine geladen');
  await goHome(page);
  await expect(home(page)).toHaveCount(3); // Standard
  await expect(home(page).nth(0)).toContainText('Vereinscup');
  await expect(home(page).nth(1)).toContainText('Training');
  await expect(home(page).nth(1)).toContainText('Morgen');

  const choose = async (text) => {
    await openSettingsPage(page, 'home');
    const btn = page.locator('[data-home-option="appointments"] button', { hasText: text });
    await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await goHome(page);
  };
  await choose('1');
  await expect(home(page)).toHaveCount(1);
  await choose('5');
  await expect(home(page)).toHaveCount(4); // mehr gibt es nicht
  await choose('Aus');
  await page.reload();
  await visible(page, 'homeAppointmentsAll'); // Überschrift mit „Alle ›“ bleibt
  await expect(page.locator('#homeAppointmentsList')).toBeHidden();
  await expect(home(page)).toHaveCount(0);
});

test('Termine über den Link: Startseite, Liste, Termin mit Hinweis, Eintrag starten; Verschobenes wird nicht doppelt', async ({ page }) => {
  await serve(page, ics(['t', 4, 'Training - FSV'], ['b', 20, 'Bewerb - FSV - IPSC Wintercup'], ['x', 40, 'Bewerb - XYZ - Landescup'], ['alt', -3, 'Training - FSV']));
  await setup(page, { url: URL.replace('.ics', '.html') });
  await expect(page.locator('#inputCalendarUrl')).toHaveValue(URL); // Outlooks Ansicht → Kalenderdatei
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('3 Termine geladen');
  await expect(page.locator('#calendarStatus')).toContainText('3 kommende Termine');

  await goHome(page);
  await expect(home(page)).toHaveCount(3);
  await expect(home(page).nth(0)).toContainText('in 4 Tagen');
  await expect(home(page).nth(1)).toContainText('IPSC Wintercup');
  await page.click('#homeAppointmentsAll');
  await visible(page, 'viewAppointments');
  const rows = page.locator('#appointmentsList button');
  await expect(rows).toHaveCount(3);
  await rows.nth(2).click();
  await expect(page.locator('#appointmentProblems')).toContainText('Schießstand „XYZ“ unbekannt');
  await expect(page.locator('#appointmentDetail')).toContainText('Bewerb - XYZ - Landescup'); // Titel im Kalender nur, wenn etwas nicht passt
  await page.goBack();
  await rows.nth(1).click();
  await expect(page.locator('#appointmentDetail')).toContainText('IPSC Wintercup');
  await expect(page.locator('#appointmentDetail')).not.toContainText('Titel im Kalender');
  await expect(page.locator('#appointmentProblems')).toBeHidden();
  await page.click('#btnAppointmentStart');
  await visible(page, 'viewEditor');
  await expect(page.locator('#inputCompetitionName')).toHaveValue('IPSC Wintercup');
  await expect(page.locator('#selectRange option:checked')).toHaveText(/FSV Musterstadt/);

  // Verschoben: gleiche Kennung, neuer Tag – nach dem Neuladen noch da
  await page.unroute(URL);
  await serve(page, ics(['b', 25, 'Bewerb - FSV - IPSC Wintercup']));
  await goHome(page);
  await page.click('#homeAppointmentsAll');
  await page.click('#btnAppointmentsRefresh');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('in 25 Tagen');
  await page.reload();
  await expect(home(page)).toHaveCount(1);
});

test('Am Tag selbst startet die Zeile den Eintrag, danach öffnet sie ihn', async ({ page }) => {
  await serve(page, ics(['h', 0, 'Bewerb - FSV - Heutecup']));
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('1 Termin geladen');
  await goHome(page);
  await expect(home(page)).toContainText('Starten');
  await home(page).click();
  await visible(page, 'viewEditor');
  await expect(page.locator('#inputCompetitionName')).toHaveValue('Heutecup');
  await saveSession(page);
  await goHome(page);
  await expect(home(page)).toContainText('Erfasst');
  await home(page).click();
  await visible(page, 'viewEntry');
});

test('Ein Termin, ein Eintrag: Begonnenes wird fortgesetzt, auch nach Änderungen am Eintrag; neu erst nach dem Löschen', async ({ page }) => {
  await serve(page, ics(['h', 0, 'Bewerb - FSV - Heutecup'], ['z', 0, 'Bewerb - FSV - Zweitcup']));
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('2 Termine geladen');
  await goHome(page);
  const row = home(page).filter({ hasText: 'Heutecup' });
  const other = home(page).filter({ hasText: 'Zweitcup' });
  const name = page.locator('#inputCompetitionName');
  await row.click();
  await visible(page, 'viewEditor');
  await goHome(page);
  await expect(row).toContainText('Fortsetzen'); // auch ohne Eingabe
  await row.click();
  await name.fill('Umbenannt');
  await name.press('Tab');
  await goHome(page);
  await page.reload();
  await expect(row).toContainText('Fortsetzen');
  await expect(other).toContainText('Starten');
  await row.click(); // ohne Rückfrage dort weiter
  await visible(page, 'viewEditor');
  await expect(name).toHaveValue('Umbenannt');
  await expect(page.locator('#confirmModal')).toBeHidden();

  // Gespeichert, danach Tag und Art geändert: bleibt der Eintrag dieses Termins
  await page.click('#tabBtnSetup');
  await page.click('[data-session-type="training"]');
  await page.fill('#inputDate', '2026-01-02');
  await page.press('#inputDate', 'Tab');
  await saveSession(page);
  await goHome(page);
  await expect(row).toContainText('Erfasst');
  await expect(other).toContainText('Starten'); // gleicher Tag und Stand, eigener Eintrag
  await page.click('#homeAppointmentsAll');
  await page.locator('#appointmentsList button', { hasText: 'Heutecup' }).click();
  await visible(page, 'viewEntry');

  // Beim Bearbeiten wieder „Fortsetzen“; ein anderer Termin fragt vorher nach
  await page.click('#btnEntryEdit');
  await visible(page, 'viewEditor');
  await page.click('#tabBtnSetup');
  await page.click('[data-session-type="competition"]');
  await goHome(page);
  await expect(row).toContainText('Fortsetzen');
  await other.click();
  await expect(page.locator('#confirmModal')).toContainText('Ungespeicherter Eintrag');
  await page.locator('#confirmModal').getByRole('button', { name: 'Fortsetzen', exact: true }).click();
  await visible(page, 'viewEditor');
  await page.click('#btnSaveAsCopy'); // Kopie gehört nicht zum Termin
  await expect(page.locator('#toast')).toContainText('Als neuer Eintrag gespeichert');
  await goHome(page);
  await expect(row).toContainText('Erfasst');

  await row.click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('02.01.2026');
  await page.click('#btnEntryDelete');
  await page.click('#btnConfirmOk');
  await goHome(page);
  await expect(row).toContainText('Starten');
});

test('Kürzel in der Notiz: mehrere Einträge zum Starten, erfasste werden erkannt', async ({ page }) => {
  await serve(page, ics(['k', 0, 'Bewerb - FSV - Krampus\r\nDESCRIPTION:Bewerb 2: CS2-9-FSV-25-P10\\nBewerb 4: CS2-9-FSV-50-P10 6x5\\nAblauf: 3x10\\nNennschluss 1.12.\\nMunition: XX']));
  await page.click('#homeTileMaster');
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'CZ Shadow 2');
  await page.fill('#weaponFormCaliber', '9 mm');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await goHome(page);
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('1 Termin geladen');
  await goHome(page);
  await expect(home(page)).toContainText('Ansehen');
  await home(page).click();
  const entries = page.locator('#appointmentEntries button');
  await expect(entries).toHaveCount(2);
  await expect(entries).toContainText(['3 Runden × 10 Schuss', '6 Runden × 5 Schuss']);
  await expect(page.locator('#btnAppointmentStart')).toBeHidden();
  await expect(page.locator('#appointmentProblems')).toContainText('Munition „XX“ unbekannt');
  await expect(page.locator('#appointmentDetail')).toContainText('Nennschluss 1.12.');
  await entries.nth(1).click();
  await visible(page, 'viewEditor');
  await expect(page.locator('#inputCompetitionName')).toHaveValue('Krampus - Bewerb 4');
  await saveSession(page);
  await goHome(page);
  await home(page).click();
  await expect(entries).toContainText(['Starten', 'Erfasst']);
  await entries.nth(1).click();
  await visible(page, 'viewEntry');
  await expect(page.locator('#entryDetails')).toContainText('6 Runden × 5 Schuss');
  await expect(page.locator('#entryDetails')).toContainText('50m');
});

test('Notiz ohne Zeilenumbrüche: durchgängige Schlüssel, zwei gleiche werden einzeln erfasst, Kommentar bleibt Notiz', async ({ page }) => {
  await serve(page, ics(['n', 0, 'Bewerb - FSV - Neujahr\r\nDESCRIPTION:CS2-9-FSV-25-P10-2x5 CS2-9-FSV-25-P10-2x5 /* Nennschluss 29.12. */'], ['o', 3, 'Bewerb - FSV - Cup\r\nDESCRIPTION:CS2-9-FSV-25-P10 Gehörschutz']));
  await page.click('#homeTileMaster');
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'CZ Shadow 2');
  await page.fill('#weaponFormCaliber', '9 mm');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await goHome(page);
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('2 Termine geladen');
  await goHome(page);
  await home(page).first().click();
  const entries = page.locator('#appointmentEntries button');
  await expect(entries).toContainText(['2 Runden × 5 Schuss', '2 Runden × 5 Schuss']);
  await expect(page.locator('#appointmentProblems')).toBeHidden();
  await expect(page.locator('#appointmentDetail')).toContainText('Nennschluss 29.12.');
  await expect(page.locator('#appointmentDetail')).not.toContainText('/*');
  for (const state of [['Erfasst', 'Starten'], ['Erfasst', 'Erfasst']]) {
    await entries.filter({ hasText: 'Starten' }).first().click();
    await visible(page, 'viewEditor');
    await saveSession(page);
    await goHome(page);
    await page.click('#homeAppointmentsAll');
    await page.locator('#appointmentsList button').first().click();
    await expect(entries).toContainText(state);
  }
  // Text ohne Kommentarzeichen: Hinweis nur beim Termin, die Liste zeigt weiter den Stand
  await page.click('#btnAppointmentBack');
  const other = page.locator('#appointmentsList button').nth(1);
  await expect(other).toContainText('FSV Musterstadt');
  await other.click();
  await expect(page.locator('#appointmentProblems')).toContainText('/* Gehörschutz */');
  await expect(page.locator('#btnAppointmentStart')).toBeVisible();
});

test('Veranstaltung: steht nur da, mit Ort und Notiz aus dem Kalender; auch am Tag selbst kein Eintrag', async ({ page }) => {
  await serve(page, ics(['v', 0, 'Veranstaltung - FSV - Weihnachtsfeier\r\nDESCRIPTION:Beginn 18:00\\nBuffet'], ['r', 9, 'Veranstaltung - Gasthaus Huber - Reinigungstag']));
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('2 Termine geladen');
  await goHome(page);
  await expect(home(page)).toContainText(['Heute · VeranstaltungWeihnachtsfeier', 'Reinigungstag']);
  await expect(home(page).first()).toContainText('FSV Musterstadt');
  await home(page).first().click();
  await visible(page, 'viewAppointments');
  await expect(page.locator('#appointmentDetail')).toContainText('Beginn 18:00\nBuffet');
  await expect(page.locator('#btnAppointmentStart')).toBeHidden();
  await page.click('#btnAppointmentBack');
  await expect(page.locator('#appointmentsList button').nth(1)).toContainText('Gasthaus Huber');
});

test('Link nicht direkt ladbar: Kalenderdatei wählen; falscher Link und falsche Datei; KI-Auftrag', async ({ page }) => {
  // Abruf vom Kalender-Server abgelehnt (CORS): fetch schlägt fehl, ohne echten Netzfehler in der Konsole
  await page.evaluate(() => { window.fetch = (url, { mode }) => (mode === 'no-cors' ? Promise.resolve() : Promise.reject(new TypeError('Failed to fetch'))); });
  await setup(page, { url: 'http://unsicher.example/calendar.ics' });
  await expect(page.locator('#calendarUrlError')).toBeVisible();
  await expect(page.locator('#btnFetchAppointments')).toBeDisabled();
  await page.fill('#inputCalendarUrl', URL);
  await page.press('#inputCalendarUrl', 'Tab');
  await expect(page.locator('#calendarUrlError')).toBeHidden();
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('Direkter Abruf nicht möglich');
  await expect(page.locator('#calendarFileHint')).toContainText('auf diesem Gerät nicht möglich');
  await expect(page.locator('#calendarDownload')).toHaveAttribute('href', URL);

  const choose = (body) => page.setInputFiles('#inputCalendarFile', { name: 'calendar.ics', mimeType: 'text/calendar', buffer: Buffer.from(body) });
  await choose('<html>');
  await expect(page.locator('#toast')).toContainText('keine Kalenderdatei');
  await choose(ics(['w', 2, 'Weiterbildung - FSV - Kurs']));
  await expect(page.locator('#toast')).toContainText('1 Termin geladen');
  await page.click('#btnShowCalendarInstructions');
  await expect(page.locator('#calendarInstructionsText')).toHaveValue(/- FSV = FSV Musterstadt/);
  await goHome(page);
  await expect(home(page)).toContainText('Weiterbildung');
});

test('Anleitung: eigene Seite, der Schalter bleibt dabei wie er ist, Zurück führt zur Funktion', async ({ page }) => {
  await openSettingsPage(page, 'features');
  await openFeature(page, 'featureAppointments');
  await page.click('#featureAppointments [data-settings-page="info-calendar"]');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Anleitung: Kalender verbinden');
  await visible(page, 'settingsInfoCalendar');
  await page.click('#btnSettingsBack');
  await page.click('#featureAppointments [data-settings-page="info-appointments"]');
  await expect(page.locator('#settingsPageTitle')).toHaveText('Anleitung: Termine eintragen');
  await visible(page, 'settingsInfoAppointments');
  await expect(page.locator('#settingsInfoAppointments')).toContainText('DP-9-DS-25-P10/AB=3x10');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.click('#btnSettingsBack');
  await visible(page, 'featureAppointments');
  await expect(page.locator('#toggleAppointments')).not.toBeChecked();
});

test('Weiterbildung ohne Schießstand: kein Hinweis, der Eintrag bekommt den Namen', async ({ page }) => {
  await serve(page, ics(['w', 5, 'Weiterbildung - Jagdkurs']));
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('1 Termin geladen');
  await goHome(page);
  await expect(home(page)).toContainText('Jagdkurs');
  await expect(home(page)).not.toContainText('unbekannt');
  await home(page).click();
  await expect(page.locator('#appointmentProblems')).toBeHidden();
  await page.click('#btnAppointmentStart');
  await visible(page, 'viewEditor');
  await expect(page.locator('#inputCompetitionName')).toHaveValue('Jagdkurs');
});

test('Foto mit Scheibenkarte findet den Termin: Eintrag starten, bei zwei gleichen Schlüsseln fragen, Foto von gestern', async ({ page }) => {
  const K25 = 'CS2-9-FSV-25-P10';
  const K50 = 'CS2-9-FSV-50-P10';
  await serve(page, ics(
    ['h', 0, `Bewerb - FSV - Wintercup\r\nDESCRIPTION:Bewerb 1: ${K25}-3x5\\nBewerb 2: ${K25}-1x5\\nBewerb 3: ${K50}-2x5`],
    ['g', -1, `Bewerb - FSV - Vortagscup\r\nDESCRIPTION:${K25}-4x5`], ['a', -20, 'Bewerb - FSV - Altcup']
  ));
  await page.click('#homeTileMaster');
  await newItem(page, 'weapons');
  await page.fill('#weaponFormName', 'CZ Shadow 2');
  await page.fill('#weaponFormCaliber', '9 mm');
  await page.click('#btnWeaponFormSave');
  await backToList(page);
  await goHome(page);
  await setup(page);
  await page.click('#btnFetchAppointments');
  await expect(page.locator('#toast')).toContainText('1 Termin geladen'); // vergangene bleiben am Gerät, zählen und stehen aber nirgends
  await goHome(page);
  await expect(home(page)).toHaveCount(1);

  const photo = (key, extra = '') => page.evaluate((h) => { location.hash = h; }, `#treffer?v=1&scheibe=praezision&karte=${key}${extra}&t=0,0;0,-40;60,0;10,10;-5,20`);
  const note = page.locator('#plotNote');
  const choices = page.locator('#cardPickList button');
  const apply = async () => {
    await page.click('#btnPlotApply');
    await expect(page.locator('#shotPlotModal')).toBeHidden();
  };
  const expectEntry = async (name, rounds) => {
    await page.click('#tabBtnSetup');
    await expect(page.locator('#inputCompetitionName')).toHaveValue(name);
    await page.click('#tabBtnHits');
    await expect(page.locator('[id^="uiRoundRow_"]')).toHaveCount(rounds);
  };

  // Schlüssel einmal am Termin: gleich starten
  await photo(K50);
  await expect(note).toContainText(`Karte ${K50}: Eintrag „Wintercup - Bewerb 3“ aus dem Termin gestartet.`);
  await expect(page.locator('#btnPlotNewEntry')).toHaveText('Stattdessen Training ohne Termin');
  await apply();
  await expectEntry('Wintercup - Bewerb 3', 2);

  // Schlüssel zweimal: fragen; der offene Eintrag geht ohne Frage weiter, solange eine Runde frei ist
  await photo(K25);
  await expect(page.locator('#cardPickTitle')).toHaveText('Zu welchem Eintrag gehört das Foto?');
  await expect(choices).toContainText(['Wintercup - Bewerb 1', 'Wintercup - Bewerb 2']);
  await choices.nth(0).click();
  await expect(note).toContainText('Der vorher offene Eintrag ist gespeichert');
  await apply();
  await photo(K25);
  await expect(note).toContainText('Eintrag „Wintercup - Bewerb 1“ geöffnet');
  await expect(note).toBeInViewport({ ratio: 1 }); // nicht vom letzten „Übernehmen“ nach unten gescrollt
  await page.locator('#btnPlotNewEntry', { hasText: 'Anderen Eintrag wählen' }).click();
  await expect(choices).toContainText(['1 von 3 Runden belegt', 'noch nicht begonnen']);
  await choices.nth(1).click();
  await apply();
  await expectEntry('Wintercup - Bewerb 2', 1);
  await photo(K25); // Bewerb 2 ist voll
  await expect(choices).toContainText(['Fortsetzen', '1 von 1 Runden belegt']);
  await page.click('#btnCardPickNone');
  await expect(note).toContainText('neuer Eintrag angelegt');
  await page.click('#btnPlotClose');

  // Foto von gestern: der Termin von gestern
  const iso = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  await photo(K25, `&datum=${iso}`);
  await expect(note).toContainText('Eintrag „Vortagscup“ aus dem Termin gestartet');
  await page.click('#btnPlotClose');
  await expectEntry('Vortagscup', 4);

  // Am Termin sind alle drei erfasst; der QR-Code fragt ebenso
  await goHome(page);
  await expect(home(page)).toContainText('Erfasst'); // alle drei
  await home(page).click();
  await expect(page.locator('#appointmentEntries button')).toContainText(['Erfasst', 'Erfasst', 'Erfasst']);
  await page.evaluate((key) => { location.hash = `#start?karte=${key}`; }, K25);
  await expect(page.locator('#cardPickTitle')).toHaveText('Welchen Eintrag öffnen?');
  await choices.nth(0).click();
  await expect(page.locator('#toast')).toContainText('Eintrag „Wintercup - Bewerb 1“ geöffnet');
});
