// GitHub-Ablage: Firebase-Konfiguration für weitere Geräte (Nutzer 2026-12-25). Ein eingerichtetes Gerät legt sie im Repo ab, ein neues
// bietet damit an, den Cloud-Abgleich in einem Schritt einzurichten. E-Mail und Passwörter tippt der Nutzer selbst, sie kommen nie ins Repo.
import { plural } from '../core/format.js';
import { GithubError, readCloudConfig, sendCloudConfig } from '../core/githubStore.js';
import { store } from '../store.js';
import { getCloudContext, setUpCloudDevice } from './cloud.js';
import { byId } from './dom.js';
import { isGithubConnected, runGithub, saveGithubStore } from './githubStore.js';
import { switchView } from './router.js';

const EMPTY = { remote: undefined, loading: false, busy: false, error: '', skipped: false, done: false };
// remote: Konfiguration aus dem Repo (undefined = noch nicht nachgesehen, null = keine)
let state = { ...EMPTY };
let renderPage = () => {};

const show = (id, visible) => byId(id).classList.toggle('hidden', !visible);

/** Eingerichtetes Gerät: Konfiguration im Repo ablegen, wenn sie dort noch nicht so liegt */
export async function shareCloudConfig() {
  const { config } = getCloudContext();
  if (!isGithubConnected() || !store.cloudActive || store.githubStore.sentCloud === config.projectId) return;
  await runGithub((client) => sendCloudConfig(client, config));
  await saveGithubStore({ sentCloud: config.projectId });
}

// Gerät ohne Cloud-Abgleich (auch: Einrichten begonnen, aber noch nicht entsperrt)
function canSetUp() {
  const { step } = getCloudContext();
  return isGithubConnected() && !store.cloudActive && !store.demoActive && step !== 'unavailable' && !state.skipped;
}
function isOffered() {
  const { config } = getCloudContext();
  return canSetUp() && Boolean(state.remote) && (!config || config.projectId === state.remote.projectId);
}

/** Zuerst den Cloud-Abgleich einrichten? Solange zeigt die Seite weder Termine noch Backup. */
export const isCloudSetupPending = () => state.busy || isOffered() || (canSetUp() && !getCloudContext().config && state.remote === undefined);

export function renderGithubCloud() {
  const offered = state.busy || isOffered();
  show('githubCloud', offered);
  show('githubCloudDone', state.done && store.cloudActive);
  byId('btnGithubCloud').disabled = state.busy;
  byId('btnGithubCloudSkip').disabled = state.busy;
  byId('githubCloudMessage').textContent = state.busy ? 'Bitte warten, deine Daten werden geladen …' : state.error;
  byId('githubCloudMessage').className = `text-xs font-semibold leading-snug ${state.busy ? 'text-slate-400' : 'text-amber-300'}${state.busy || state.error ? '' : ' hidden'}`;
  byId('githubCloudDoneData').textContent = plural(store.sessions.length, 'Eintrag', 'Einträge');
  show('githubCloudDoneCalendar', store.appointmentsEnabled);
  show('githubCloudDoneBackup', store.githubStore.backup);
  if (canSetUp() && state.remote === undefined && !state.loading) load();
}

async function load() {
  const mine = state; // nach dem Trennen gilt ein neuer Stand
  mine.loading = true;
  try {
    mine.remote = await runGithub(readCloudConfig);
  } catch (err) {
    if (!(err instanceof GithubError)) console.error('GitHub-Ablage:', err);
    mine.remote = null; // Grund steht schon bei der Verbindung; „Verbindung testen“ sieht erneut nach
  }
  mine.loading = false;
  renderPage();
}

/** Neu verbunden, geprüft oder getrennt: frisch nachsehen */
export function resetGithubCloud() {
  state = { ...EMPTY };
  clearInputs();
}

function clearInputs() {
  for (const id of ['inputGithubCloudEmail', 'inputGithubCloudLogin', 'inputGithubCloudPass']) byId(id).value = '';
}

async function onSubmit(e) {
  e.preventDefault();
  if (state.busy || !state.remote) return;
  const mine = state;
  const value = (id) => byId(id).value;
  if (!value('inputGithubCloudEmail').trim() || !value('inputGithubCloudLogin') || !value('inputGithubCloudPass')) {
    mine.error = 'Bitte E-Mail und beide Passwörter eingeben.';
    renderPage();
    return;
  }
  Object.assign(mine, { busy: true, error: '' });
  renderPage();
  mine.error = await setUpCloudDevice({
    config: mine.remote, email: value('inputGithubCloudEmail'), password: value('inputGithubCloudLogin'), passphrase: value('inputGithubCloudPass')
  });
  mine.busy = false;
  if (!mine.error) {
    mine.done = true;
    clearInputs();
  }
  renderPage();
}

export function bindGithubCloud(render) {
  renderPage = render;
  byId('githubCloud').addEventListener('submit', onSubmit);
  byId('btnGithubCloudSkip').addEventListener('click', () => {
    state.skipped = true;
    renderPage();
  });
  byId('btnGithubCloudHome').addEventListener('click', () => {
    state.done = false;
    switchView('home');
  });
}
