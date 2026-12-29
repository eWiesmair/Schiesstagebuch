// Einstellungen → Verbindungen → GitHub: privates Repo und Schlüssel eintragen, prüfen, trennen (core/githubStore.js).
// Verwendet wird die Verbindung beim Backup (ui/githubBackupCard.js) und bei den Terminen (ui/githubCalendar.js).
import {
  describeGithubProblem, GithubError, isGithubToken, NEW_REPO_URL, NEW_TOKEN_URL, parseRepo
} from '../core/githubStore.js';
import { store } from '../store.js';
import { renderConnectionSummaries } from './connections.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { bindGithubBackupEvents, refreshGithubBackup, renderGithubBackup, resetGithubBackup } from './githubBackupCard.js';
import { bindGithubCalendar, refreshGithubCalendar, renderGithubCalendar } from './githubCalendar.js';
import {
  bindGithubCloud, isCloudSetupPending, loadCloudOffer, renderGithubCloud, resetGithubCloud, resetGithubCloudDone, shareCloudConfig
} from './githubCloud.js';
import { bindGithubHint, checkGithub, checkSchedule, connectGithub, disconnectGithub, isGithubConnected } from './githubStore.js';
import { switchView } from './router.js';
import { forgetOrigin, settingsOrigin } from './settingsLink.js';

const PAGE = 'conn-github';

let busy = false;
let editing = false; // „Schlüssel ändern“ getippt
let message = { text: '', bad: false }; // Ergebnis der letzten Prüfung

const show = (id, visible) => byId(id).classList.toggle('hidden', !visible);
const tone = (color) => `text-xs font-semibold leading-snug ${color}`;

/** Beide Seiten zu GitHub: Verbindung und Backup */
export function renderGithubPage() {
  renderConnection();
  renderGithubCloud();
  renderGithubBackup();
  renderConnectionSummaries();
}

function renderConnection() {
  const { repo, problem } = store.githubStore;
  const connected = isGithubConnected();
  const pending = isCloudSetupPending();
  const formOpen = !connected || editing || Boolean(problem);
  show('githubSteps', !connected);

  // Steht unten schon, woran es liegt, bleibt der Hinweis in der Karte weg
  show('githubConnected', connected);
  const failed = formOpen && message.bad;
  byId('githubStatus').textContent = !connected ? '' : busy && !formOpen ? 'Bitte warten …' : failed ? 'Bitte prüfen'
    : describeGithubProblem(problem) || (message.bad && message.text) || 'Verbunden · privat';
  byId('githubStatus').className = tone(busy && !formOpen ? 'text-slate-400' : failed || problem || message.bad ? 'text-amber-300' : 'text-emerald-300');
  byId('githubRepoInfo').textContent = `Privates Repository: ${repo}`;
  byId('btnGithubTest').disabled = busy;
  show('btnGithubEdit', !formOpen);

  show('githubForm', formOpen);
  byId('githubFormTitle').textContent = connected ? 'Neuen Schlüssel eintragen' : '3. Eintragen';
  if (byId('inputGithubRepo') !== document.activeElement && (connected || !byId('inputGithubRepo').value)) byId('inputGithubRepo').value = repo;
  byId('inputGithubToken').placeholder = 'github_pat_…';
  byId('btnGithubConnect').disabled = busy;
  show('githubRenewToken', connected);
  const formText = !formOpen ? '' : busy ? 'Bitte warten …' : message.text;
  byId('githubFormStatus').textContent = formText;
  byId('githubFormStatus').className = `${tone(busy ? 'text-slate-400' : 'text-amber-300')}${formText ? '' : ' hidden'}`;

  show('githubUses', connected && !pending);
  show('githubLeave', connected && !pending);
}

/** Seite geöffnet: Formular und „Fertig eingerichtet“ vom letzten Mal nicht mehr zeigen */
export function openGithubConnection() {
  editing = false;
  if (!busy) message = { text: '', bad: false };
  resetGithubCloudDone();
}

// Eine Anfrage nach der anderen; liefert true, wenn sie geklappt hat
async function request(action) {
  if (busy) return false;
  busy = true;
  message = { text: '', bad: false };
  renderGithubPage();
  try {
    await action();
    editing = false;
    return true;
  } catch (err) {
    if (!(err instanceof GithubError)) console.error('GitHub-Ablage:', err);
    message = { text: err instanceof GithubError ? err.message : 'Vorgang fehlgeschlagen. Bitte versuche es erneut.', bad: true };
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
  const known = isGithubConnected();
  const problem = !repo ? 'Bitte gib das Repository als „name/repository“ ein.'
    : !typed && !(known && repo === store.githubStore.repo) ? 'Bitte füge den GitHub-Schlüssel ein.'
      : typed && !isGithubToken(typed) ? 'Ungültiger GitHub-Schlüssel. Er beginnt mit github_pat_.' : '';
  if (problem) {
    message = { text: problem, bad: true };
    renderGithubPage();
    return;
  }
  if (!(await verify(() => (typed ? connectGithub({ repo, token: typed }) : checkGithub())))) return;
  field.value = '';
  byId('inputGithubRepo').value = store.githubStore.repo;
  showToast('Mit GitHub verbunden');
  if (!known) {
    await loadCloudOffer();
    continueSetup();
  }
  await refreshGithubCalendar({ quiet: true });
}

// Verbinden bzw. prüfen und gleich nachsehen, was im Repo liegt
async function verify(connect) {
  const ok = await request(async () => {
    await connect();
    await checkSchedule();
    await shareCloudConfig();
    resetGithubCloud();
  });
  if (ok) refreshGithubBackup();
  return ok;
}

async function onTest() {
  if (!(await verify(checkGithub))) return;
  showToast('Verbindung erfolgreich geprüft');
  await refreshGithubCalendar({ quiet: true });
}

// Frisch verbunden: zurück zu der Funktion, von der man kam; vom Startbildschirm weiter zum Backup, um Daten zu holen.
// Aus der Übersicht „Verbindungen“ und solange die Cloud angeboten wird, bleibt die Seite stehen.
function continueSetup() {
  if (store.activeView !== 'backup' || store.settingsPage !== PAGE || isCloudSetupPending()) return;
  const origin = settingsOrigin(PAGE);
  if (!origin || origin === 'backup:connections') return;
  forgetOrigin(PAGE);
  switchView(origin.startsWith('backup:') ? origin : 'backup:github');
}

export function bindGithubEvents() {
  bindGithubHint();
  bindGithubBackupEvents();
  bindGithubCalendar();
  bindGithubCloud({ render: renderGithubPage, skipped: continueSetup });
  byId('githubNewRepo').href = NEW_REPO_URL;
  byId('githubNewToken').href = NEW_TOKEN_URL;
  byId('githubRenewToken').href = NEW_TOKEN_URL;
  byId('githubForm').addEventListener('submit', onConnect);
  byId('btnGithubTest').addEventListener('click', onTest);
  byId('btnGithubEdit').addEventListener('click', () => {
    editing = true;
    message = { text: '', bad: false };
    renderGithubPage();
    byId('inputGithubToken').focus();
  });
  byId('btnGithubDisconnect').addEventListener('click', () => openConfirm(
    'GitHub trennen?', 'Repository und Schlüssel werden von diesem Gerät entfernt. Bei GitHub bleiben beide bestehen und können dort gelöscht werden.',
    async () => {
      message = { text: '', bad: false };
      await disconnectGithub();
      resetGithubBackup();
      resetGithubCloud();
      byId('inputGithubRepo').value = '';
      byId('inputGithubToken').value = '';
      renderGithubPage();
      renderGithubCalendar();
    }, { okLabel: 'Trennen' }
  ));
}
