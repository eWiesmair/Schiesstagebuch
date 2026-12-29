// Einstellungen → Funktionen → Termine, Bereich „Automatische Aktualisierung“: Kalender über GitHub abrufen, Zeitplan anlegen (ui/githubStore.js).
import { GithubError, newScheduleUrl, SCHEDULE_TEXT } from '../core/githubStore.js';
import { store } from '../store.js';
import { copyText } from './about.js';
import { fetchAppointments, renderAppointmentSettings } from './appointments.js';
import { setSectionSummary } from './collapsible.js';
import { renderConnectionSummaries } from './connections.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { checkSchedule, isGithubCalendarOn, isGithubConnected, saveGithubStore } from './githubStore.js';

const show = (id, visible) => byId(id).classList.toggle('hidden', !visible);

export function renderGithubCalendar() {
  const { repo, calendar, scheduled } = store.githubStore;
  const connected = isGithubConnected();
  const on = isGithubCalendarOn();
  const { url } = store.calendarSource; // ohne Link zeigt die App, was als termine.ics im Repo liegt
  const needsSchedule = on && Boolean(url) && !scheduled;
  show('githubCalendarSwitch', connected);
  byId('toggleGithubCalendar').checked = calendar;
  byId('githubCalendarConnection').textContent = connected ? 'Verbindung anzeigen' : 'Verbinden, um Termine einmal täglich zu aktualisieren';
  show('githubSchedule', needsSchedule);
  // Höchstens ein goldener Knopf je Seite: fehlt der Zeitplan, ist er der nächste Schritt
  byId('btnFetchAppointments').classList.toggle('btn-gold', !needsSchedule);
  byId('btnFetchAppointments').classList.toggle('btn-grey', needsSchedule);
  if (connected) byId('githubScheduleLink').href = newScheduleUrl(repo);
  show('githubCalendarNoLink', on && !url);
  // „Verwendet für“ auf der Verbindungsseite
  const used = on && store.appointmentsEnabled;
  setSectionSummary('githubCalendar', !used ? 'Aus' : needsSchedule ? 'Zeitplan fehlt' : 'An', !used ? '' : needsSchedule ? 'warn' : 'ok');
  renderConnectionSummaries();
}

/** Termine gleich holen (legt dabei auch den Kalender-Link ab) */
export async function refreshGithubCalendar(options) {
  if (isGithubCalendarOn() && store.appointmentsEnabled) await fetchAppointments(options);
  renderAppointmentSettings();
  renderGithubCalendar();
}

let checking = false;
async function onScheduleDone() {
  if (checking) return;
  checking = true;
  try {
    if (await checkSchedule()) await refreshGithubCalendar();
    else showToast('Der Zeitplan ist noch nicht im Repository vorhanden.');
  } catch (err) {
    if (!(err instanceof GithubError)) console.error('Zeitplan prüfen:', err);
    showToast(err instanceof GithubError ? err.message : 'Vorgang fehlgeschlagen. Bitte versuche es erneut.', { ms: 6000 });
  } finally {
    checking = false;
    renderGithubCalendar();
  }
}

export function bindGithubCalendar() {
  byId('toggleGithubCalendar').addEventListener('change', async (e) => {
    await saveGithubStore({ calendar: e.target.checked });
    await refreshGithubCalendar({ quiet: true });
  });
  byId('btnGithubCopySchedule').addEventListener('click', async () => {
    showToast(await copyText(SCHEDULE_TEXT) ? 'Zeitplan kopiert' : 'Kopieren nicht möglich');
  });
  byId('btnGithubScheduleDone').addEventListener('click', onScheduleDone);
}
