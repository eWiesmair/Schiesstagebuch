// Einstellungen → Daten & Sicherung → GitHub-Backup: Schalter, Passwort, letztes Backup (ui/githubBackup.js). Verbunden wird unter
// „Verbindungen“ (ui/githubPage.js).
import { CryptoError, validatePassphrase } from '../core/crypto.js';
import { formatDateTime, formatWhen, plural } from '../core/format.js';
import { GithubError } from '../core/githubStore.js';
import { store } from '../store.js';
import { setSectionSummary } from './collapsible.js';
import { byId, setButtonText } from './dom.js';
import {
  adoptBackupKey, backupKeyState, bindGithubBackup, createBackupKey, githubBackupState, readLatestBackup, requestGithubBackup, saveGithubBackup
} from './githubBackup.js';
import { isCloudOffered, isCloudSetupPending } from './githubCloud.js';
import { isGithubConnected, saveGithubStore } from './githubStore.js';
import { openSettings } from './settingsLink.js';

const EMPTY = { busy: false, error: '', latest: undefined };
// latest: letztes Backup der Ablage (undefined = noch nicht nachgesehen)
let state = { ...EMPTY };

const show = (id, visible) => byId(id).classList.toggle('hidden', !visible);

// Welches Passwort wird gebraucht? 'existing' | 'new' | ''
function passwordMode(keyState) {
  if (keyState !== 'none' || state.latest === undefined) return '';
  return state.latest ? 'existing' : 'new';
}

const PASSWORD_TEXT = {
  existing: ['Vorhandenes Backup gefunden', 'Gib das zugehörige Passwort ein. Mit Cloud-Abgleich ist es dein Sync-Passwort.', 'Entsperren'],
  new: ['Passwort für das Backup festlegen', 'Mindestens 10 Zeichen. Das Passwort lässt sich nicht zurücksetzen und ist zum Öffnen des Backups erforderlich. Bewahre es sicher auf.', 'Festlegen']
};

/** Pille der Zeile „GitHub-Backup“: letztes Backup, sonst Zustand */
export function renderGithubSummary() {
  const { problem, backupAt } = store.githubStore;
  const mode = githubBackupState();
  if (mode === 'off') setSectionSummary('settingsGithub', 'Aus');
  else if (problem) setSectionSummary('settingsGithub', 'Bitte prüfen', 'warn');
  else if (mode === 'locked') setSectionSummary('settingsGithub', 'Unvollständig', 'warn');
  else setSectionSummary('settingsGithub', backupAt ? formatWhen(backupAt) : 'An', 'ok');
}

export function renderGithubBackup() {
  renderGithubSummary();
  const { backup, backupAt, backupEntries } = store.githubStore;
  const { demoActive } = store;
  const connected = isGithubConnected();
  const visible = connected && !isCloudSetupPending();
  show('githubBackupConnect', !connected);
  show('githubBackupPending', connected && isCloudOffered());
  show('githubBackupConnection', connected);
  show('githubBackup', visible);
  if (!visible) return;
  byId('toggleGithubBackup').checked = backup;
  const keyState = backupKeyState();
  const mode = backup && !demoActive ? passwordMode(keyState) : '';
  show('githubBackupDemo', backup && demoActive);
  show('githubBackupCloudLocked', backup && !demoActive && keyState === 'cloudLocked');
  show('githubBackupPassword', Boolean(mode));
  if (mode) {
    const [title, hint, action] = PASSWORD_TEXT[mode];
    byId('githubBackupPasswordTitle').textContent = title;
    byId('githubBackupPasswordHint').textContent = hint;
    setButtonText(byId('btnGithubBackupPassword'), action);
    show('githubBackupPass2Row', mode === 'new');
  }
  const ready = backup && !demoActive && ['cloud', 'own'].includes(keyState);
  show('githubBackupReady', ready);
  byId('githubBackupStatus').textContent = backupAt ? `Zuletzt ${formatDateTime(backupAt)} · ${plural(backupEntries, 'Eintrag', 'Einträge')}` : 'Kein Backup vorhanden';
  byId('btnGithubBackupPassword').disabled = state.busy;
  byId('githubBackupMessage').textContent = state.busy ? 'Bitte warten …' : state.error;
  byId('githubBackupMessage').className = `px-1 text-xs font-semibold leading-snug ${state.busy ? 'text-slate-400' : 'text-amber-300'}`;
  show('githubBackupMessage', state.busy || Boolean(state.error));
  if (backup && !demoActive && keyState === 'none' && state.latest === undefined && !state.busy && !state.error) request(loadLatest);
}

// Eine Aktion nach der anderen; liefert true, wenn sie geklappt hat
async function request(action) {
  if (state.busy) return false;
  const mine = state; // nach dem Trennen gilt ein neuer Stand
  Object.assign(mine, { busy: true, error: '' });
  renderGithubBackup();
  try {
    await action();
    return true;
  } catch (err) {
    const known = err instanceof GithubError || err instanceof CryptoError;
    if (!known) console.error('Backup in der GitHub-Ablage:', err);
    mine.error = err instanceof CryptoError && err.code === 'wrong-passphrase' ? 'Das Passwort ist falsch.'
      : known ? err.message : 'Vorgang fehlgeschlagen. Bitte versuche es erneut.';
    return false;
  } finally {
    mine.busy = false;
    renderGithubBackup();
  }
}

async function loadLatest() {
  const latest = await readLatestBackup();
  if (latest && !latest.file) throw new GithubError('unreadable');
  state.latest = latest;
}

/** Neu verbunden oder Verbindung geprüft: nachsehen, ob schon ein Backup da ist, und bei Bedarf sichern */
export async function refreshGithubBackup() {
  Object.assign(state, { error: '', latest: undefined });
  renderGithubBackup();
  requestGithubBackup();
}

export function resetGithubBackup() {
  state = { ...EMPTY };
  clearPasswords();
}

function clearPasswords() {
  byId('inputGithubBackupPass').value = '';
  byId('inputGithubBackupPass2').value = '';
}

async function onPassword(e) {
  e.preventDefault();
  const mode = passwordMode(backupKeyState());
  const pass = byId('inputGithubBackupPass').value;
  const ok = await request(async () => {
    if (mode === 'existing') {
      await adoptBackupKey(state.latest.file, pass);
    } else {
      const weak = validatePassphrase(pass).replace('Sync-Passwort', 'Passwort');
      if (weak) throw new CryptoError('weak-passphrase', weak);
      if (pass !== byId('inputGithubBackupPass2').value) throw new CryptoError('weak-passphrase', 'Die beiden Passwörter stimmen nicht überein.');
      await loadLatest(); // inzwischen von einem anderen Gerät gesichert? Dann gilt dessen Passwort
      if (state.latest) return;
      await createBackupKey(pass);
      if (store.sessions.length) await saveGithubBackup();
    }
  });
  if (!ok) return;
  clearPasswords();
  if (mode === 'existing' && store.settingsPage === 'github') openSettings('restore'); // neues Gerät: gleich die Stände zum Öffnen zeigen
}

export function bindGithubBackupEvents() {
  bindGithubBackup(() => renderGithubBackup());
  byId('toggleGithubBackup').addEventListener('change', async (e) => {
    await saveGithubStore({ backup: e.target.checked, backupFailedAt: '' });
    renderGithubBackup();
    requestGithubBackup();
  });
  byId('githubBackupPassword').addEventListener('submit', onPassword);
}
