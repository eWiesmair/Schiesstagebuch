// GitHub-Ablage: Firebase-Konfiguration für weitere Geräte (Nutzer 2026-12-25). Ein eingerichtetes Gerät legt sie im Repo ab, ein neues
// bietet damit an, den Cloud-Abgleich in einem Schritt einzurichten. E-Mail und Passwörter tippt der Nutzer selbst, sie kommen nie ins Repo.
import { plural } from '../core/format.js';
import { GithubError, readCloudConfig, sendCloudConfig } from '../core/githubStore.js';
import { store } from '../store.js';
import { getCloudContext, setUpCloudDevice } from './cloud.js';
import { byId } from './dom.js';
import { isGithubConnected, runGithub, saveGithubStore } from './githubStore.js';
import { switchView } from './router.js';

const EMPTY = { remote: undefined, loading: null, busy: false, error: '', skipped: false, done: false };
// remote: Konfiguration aus dem Repo (undefined = noch nicht nachgesehen, null = keine); loading: laufende Abfrage (Promise)
let state = { ...EMPTY };
let renderPage = () => {};
let onSkipped = () => {};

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

/** Wird die Cloud aus dem Repo gerade angeboten bzw. eingerichtet? */
export const isCloudOffered = () => state.busy || isOffered();
/** Zuerst die Cloud einrichten (oder noch nicht nachgesehen)? Solange bietet die App kein eigenes Backup-Passwort an. */
export const isCloudSetupPending = () => isCloudOffered() || (canSetUp() && !getCloudContext().config && state.remote === undefined);

export function renderGithubCloud() {
  show('githubCloud', isCloudOffered());
  show('githubCloudDone', state.done && store.cloudActive);
  byId('btnGithubCloud').disabled = state.busy;
  byId('btnGithubCloudSkip').disabled = state.busy;
  byId('githubCloudMessage').textContent = state.busy ? 'Bitte warten, deine Daten werden geladen …' : state.error;
  byId('githubCloudMessage').className = `text-xs font-semibold leading-snug ${state.busy ? 'text-slate-400' : 'text-amber-300'}${state.busy || state.error ? '' : ' hidden'}`;
  byId('githubCloudDoneData').textContent = plural(store.sessions.length, 'Eintrag', 'Einträge');
  show('githubCloudDoneCalendar', store.appointmentsEnabled);
  show('githubCloudDoneBackup', store.githubStore.backup);
  loadCloudOffer();
}

/** Einmal nachsehen, ob im Repo eine Cloud-Einrichtung liegt */
export async function loadCloudOffer() {
  if (canSetUp() && state.remote === undefined && !state.loading) state.loading = load(state);
  await state.loading;
}

async function load(mine) { // nach dem Trennen gilt ein neuer Stand
  try {
    mine.remote = await runGithub(readCloudConfig);
  } catch (err) {
    if (!(err instanceof GithubError)) console.error('GitHub-Ablage:', err);
    mine.remote = null; // Grund steht schon bei der Verbindung; „Verbindung testen“ sieht erneut nach
  }
  mine.loading = null;
  renderPage();
}

/** Neu verbunden, geprüft oder getrennt: frisch nachsehen */
export function resetGithubCloud() {
  state = { ...EMPTY };
  clearInputs();
}

/** „Fertig eingerichtet“ gilt nur, bis die Seite verlassen wird */
export function resetGithubCloudDone() {
  state.done = false;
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

/** render: Seite neu zeichnen; skipped: „Ohne Cloud weiter“ */
export function bindGithubCloud({ render, skipped }) {
  renderPage = render;
  onSkipped = skipped;
  byId('githubCloud').addEventListener('submit', onSubmit);
  byId('btnGithubCloudSkip').addEventListener('click', () => {
    state.skipped = true;
    renderPage();
    onSkipped();
  });
  byId('btnGithubCloudHome').addEventListener('click', () => {
    state.done = false;
    switchView('home');
  });
}
