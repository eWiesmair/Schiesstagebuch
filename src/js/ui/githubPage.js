// Einstellungen → Daten & Sicherung → GitHub: privates Repo verbinden, Termine von dort holen, Zeitplan anlegen (core/githubStore.js).
import {
  describeGithubProblem, GithubError, isGithubToken, NEW_REPO_URL, NEW_TOKEN_URL, newScheduleUrl, parseRepo, SCHEDULE_TEXT
} from '../core/githubStore.js';
import { store } from '../store.js';
import { formatWhen } from '../core/format.js';
import { copyText } from './about.js';
import { calendarStatusText, fetchAppointments, renderFetchButton } from './appointments.js';
import { setSectionSummary } from './collapsible.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { bindGithubBackupEvents, refreshGithubBackup, renderGithubBackup, resetGithubBackup } from './githubBackupCard.js';
import { bindGithubCloud, isCloudSetupPending, renderGithubCloud, resetGithubCloud, shareCloudConfig } from './githubCloud.js';
import {
  bindGithubHint, checkGithub, checkSchedule, connectGithub, disconnectGithub, isGithubCalendarOn, isGithubConnected, saveGithubStore
} from './githubStore.js';
import { switchView } from './router.js';

let busy = false;
let message = { text: '', bad: false }; // Ergebnis der letzten Prüfung

const show = (id, visible) => byId(id).classList.toggle('hidden', !visible);

/** Pille der Zeile „GitHub“ unter „Daten & Sicherung“: letztes Backup, sonst Zustand der Verbindung */
export function renderGithubSummary() {
  const { problem, backup, backupAt } = store.githubStore;
  if (!isGithubConnected()) setSectionSummary('settingsGithub', 'Aus');
  else if (problem) setSectionSummary('settingsGithub', 'Bitte prüfen', 'warn');
  else setSectionSummary('settingsGithub', backup && backupAt ? formatWhen(backupAt) : 'Verbunden', 'ok');
}

export function renderGithubPage() {
  const { repo, calendar, scheduled, problem } = store.githubStore;
  const connected = isGithubConnected();
  renderGithubSummary();
  // Läuft alles, steht die Verbindung unten; oben nur beim Einrichten und wenn sie Hilfe braucht
  byId('githubForm').classList.toggle('order-last', connected && !problem && !isCloudSetupPending());
  show('githubSteps', !connected);
  if (byId('inputGithubRepo') !== document.activeElement && (connected || !byId('inputGithubRepo').value)) byId('inputGithubRepo').value = repo;
  byId('inputGithubToken').placeholder = connected ? 'Gespeichert – zum Ändern neuen einfügen' : 'github_pat_…';
  byId('btnGithubConnectText').textContent = connected ? 'Verbindung testen' : 'Verbinden';
  byId('btnGithubConnect').disabled = busy;
  show('btnGithubDisconnect', connected);
  const text = message.text || describeGithubProblem(problem) || (connected ? 'Verbunden · privat' : '');
  const bad = message.text ? message.bad : Boolean(problem);
  byId('githubStatus').textContent = busy ? 'Bitte warten …' : text;
  byId('githubStatus').className = `text-xs font-semibold leading-snug ${busy ? 'text-slate-400' : bad ? 'text-amber-300' : 'text-emerald-300'}`;

  renderGithubCloud();
  show('githubCalendar', connected && !isCloudSetupPending());
  byId('toggleGithubCalendar').checked = calendar;
  const on = calendar && store.appointmentsEnabled;
  const { url } = store.calendarSource; // ohne Link zeigt die App, was als termine.ics im Repo liegt
  show('githubCalendarOff', calendar && !store.appointmentsEnabled);
  show('githubSchedule', on && Boolean(url) && !scheduled);
  if (connected) byId('githubScheduleLink').href = newScheduleUrl(repo);
  show('githubCalendarReady', on && (scheduled || !url));
  show('githubCalendarNoLink', on && !url);
  byId('githubCalendarStatus').textContent = calendarStatusText();
  renderFetchButton(byId('btnGithubFetch'), 'Termine holen');
  renderGithubBackup();
}

// Eine Anfrage nach der anderen; liefert true, wenn sie geklappt hat
async function request(action) {
  if (busy) return false;
  busy = true;
  message = { text: '', bad: false };
  renderGithubPage();
  try {
    await action();
    return true;
  } catch (err) {
    if (!(err instanceof GithubError)) console.error('GitHub-Ablage:', err);
    message = { text: err instanceof GithubError ? err.message : 'Das hat nicht geklappt. Bitte noch einmal versuchen.', bad: true };
    return false;
  } finally {
    busy = false;
    renderGithubPage();
  }
}

async function onConnect(e) {
  e.preventDefault();
  const repo = parseRepo(byId('inputGithubRepo').value);
  const field = byId('inputGithubToken');
  const typed = field.value.trim();
  const problem = !repo ? 'Bitte das Repo als „name/repo“ eintragen.'
    : !typed && !(isGithubConnected() && repo === store.githubStore.repo) ? 'Bitte den GitHub-Schlüssel einfügen.'
      : typed && !isGithubToken(typed) ? 'Das sieht nicht nach einem GitHub-Schlüssel aus (beginnt mit github_pat_).' : '';
  if (problem) {
    message = { text: problem, bad: true };
    renderGithubPage();
    return;
  }
  const ok = await request(async () => {
    if (typed) await connectGithub({ repo, token: typed }); else await checkGithub();
    await checkSchedule();
    await shareCloudConfig();
    resetGithubCloud();
  });
  if (!ok) return;
  field.value = '';
  byId('inputGithubRepo').value = store.githubStore.repo;
  showToast('Mit GitHub verbunden');
  await refreshGithubBackup();
  await refreshCalendar({ quiet: true });
}

// Termine gleich holen (legt dabei auch den Kalender-Link ab)
async function refreshCalendar(options) {
  if (isGithubCalendarOn() && store.appointmentsEnabled) await fetchAppointments(options);
  renderGithubPage();
}

async function onScheduleDone() {
  if (!(await request(checkSchedule))) return;
  if (!store.githubStore.scheduled) {
    showToast('Der Zeitplan ist noch nicht im Repo.');
    return;
  }
  await refreshCalendar();
}

export function bindGithubEvents() {
  bindGithubHint();
  bindGithubBackupEvents();
  bindGithubCloud(renderGithubPage);
  byId('githubNewRepo').href = NEW_REPO_URL;
  byId('githubNewToken').href = NEW_TOKEN_URL;
  byId('githubForm').addEventListener('submit', onConnect);
  byId('btnGithubDisconnect').addEventListener('click', () => openConfirm(
    'GitHub trennen?', 'Die App vergisst Repo und Schlüssel auf diesem Gerät. Bei GitHub bleibt beides bestehen, dort kannst du es selbst löschen.',
    async () => {
      message = { text: '', bad: false };
      await disconnectGithub();
      resetGithubBackup();
      resetGithubCloud();
      byId('inputGithubRepo').value = '';
      byId('inputGithubToken').value = '';
      renderGithubPage();
    }, { okLabel: 'Trennen' }
  ));
  byId('toggleGithubCalendar').addEventListener('change', async (e) => {
    await saveGithubStore({ calendar: e.target.checked });
    await refreshCalendar({ quiet: true });
  });
  byId('btnGithubToFeatures').addEventListener('click', () => switchView('backup:features', { openSection: 'featureAppointments' }));
  byId('btnGithubCopySchedule').addEventListener('click', async () => {
    showToast(await copyText(SCHEDULE_TEXT) ? 'Zeitplan kopiert' : 'Kopieren nicht möglich');
  });
  byId('btnGithubScheduleDone').addEventListener('click', onScheduleDone);
  byId('btnGithubFetch').addEventListener('click', () => refreshCalendar());
}
