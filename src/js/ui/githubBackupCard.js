// Einstellungen → GitHub-Ablage, Karte „Backup automatisch sichern“: Passwort, Jetzt sichern, Ältere Stände (ui/githubBackup.js).
import { CryptoError, validatePassphrase } from '../core/crypto.js';
import { formatDateTime, plural } from '../core/format.js';
import { GithubError } from '../core/githubStore.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import {
  adoptBackupKey, backupKeyState, bindGithubBackup, createBackupKey, openBackupFile, openBackupVersion, readBackupVersions, readLatestBackup,
  requestGithubBackup, saveGithubBackup
} from './githubBackup.js';
import { isCloudSetupPending } from './githubCloud.js';
import { isGithubConnected, saveGithubStore } from './githubStore.js';
import { switchView } from './router.js';

const EMPTY = { busy: false, error: '', latest: undefined, versions: null, locked: null };
// latest: letztes Backup der Ablage (undefined = noch nicht nachgesehen); versions: aufgeklappte Liste; locked: Stand mit anderem Passwort
let state = { ...EMPTY };

const show = (id, visible) => byId(id).classList.toggle('hidden', !visible);

// Welches Passwort wird gebraucht? 'version' (ein Stand mit anderem Passwort) | 'existing' | 'new' | ''
function passwordMode(keyState) {
  if (state.locked) return 'version';
  if (keyState !== 'none' || state.latest === undefined) return '';
  return state.latest ? 'existing' : 'new';
}

const PASSWORD_TEXT = {
  version: ['Dieser Stand braucht ein anderes Passwort', 'Gib das Passwort ein, das damals gegolten hat.', 'Öffnen'],
  existing: ['Hier liegt schon ein Backup', 'Gib das Passwort dazu ein. Mit Cloud-Abgleich ist es dein Sync-Passwort.', 'Entsperren'],
  new: ['Passwort für das Backup festlegen', 'Mindestens 10 Zeichen. Ohne das Passwort lässt sich das Backup nicht öffnen, es kann nicht zurückgesetzt werden. Bitte gut aufbewahren.', 'Festlegen']
};

export function renderGithubBackup() {
  const { backup, backupAt, backupEntries } = store.githubStore;
  const { demoActive } = store;
  const visible = isGithubConnected() && !isCloudSetupPending();
  show('githubBackup', visible);
  if (!visible) return;
  byId('toggleGithubBackup').checked = backup;
  const keyState = backupKeyState();
  const mode = backup && !demoActive ? passwordMode(keyState) : '';
  show('githubBackupDemo', backup && demoActive);
  show('githubBackupCloudLocked', backup && !demoActive && keyState === 'cloudLocked');
  show('githubBackupPassword', Boolean(mode));
  if (mode) {
    [byId('githubBackupPasswordTitle').textContent, byId('githubBackupPasswordHint').textContent, byId('btnGithubBackupPassword').textContent] = PASSWORD_TEXT[mode];
    show('githubBackupPass2Row', mode === 'new');
  }
  const ready = backup && !demoActive && ['cloud', 'own'].includes(keyState);
  show('githubBackupReady', ready);
  byId('githubBackupStatus').textContent = backupAt ? `Zuletzt ${formatDateTime(backupAt)} · ${plural(backupEntries, 'Eintrag', 'Einträge')}` : 'Noch nicht gesichert';
  byId('btnGithubVersions').setAttribute('aria-expanded', String(Boolean(state.versions)));
  renderVersions(ready ? state.versions : null);
  for (const id of ['btnGithubBackup', 'btnGithubVersions', 'btnGithubBackupPassword']) byId(id).disabled = state.busy;
  byId('githubBackupMessage').textContent = state.busy ? 'Bitte warten …' : state.error;
  byId('githubBackupMessage').className = `text-xs font-semibold leading-snug ${state.busy ? 'text-slate-400' : 'text-amber-300'}`;
  show('githubBackupMessage', state.busy || Boolean(state.error));
  if (backup && !demoActive && keyState === 'none' && state.latest === undefined && !state.busy && !state.error) request(loadLatest);
}

function renderVersions(versions) {
  const list = byId('githubVersions');
  show('githubVersions', Boolean(versions));
  list.replaceChildren(...(versions || []).map(({ sha, savedAt, entries }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] text-left hover:bg-white/5 disabled:opacity-40 transition border-b border-white/10 last:border-b-0';
    btn.disabled = state.busy;
    const text = document.createElement('span');
    text.className = 'min-w-0 flex-1 text-xs text-slate-200';
    text.textContent = [formatDateTime(savedAt), entries === null ? '' : plural(entries, 'Eintrag', 'Einträge')].filter(Boolean).join(' · ');
    const open = document.createElement('span');
    open.className = 'shrink-0 text-xs font-semibold text-gold-300';
    open.textContent = 'Öffnen ›';
    btn.append(text, open);
    btn.addEventListener('click', () => request(async () => { state.locked = await openBackupVersion(sha); }));
    return btn;
  }));
  if (versions && !versions.length) list.textContent = 'Noch keine Stände.';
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
      : known ? err.message : 'Das hat nicht geklappt. Bitte noch einmal versuchen.';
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

const loadVersions = async () => { state.versions = await readBackupVersions(); };

/** Neu verbunden oder Verbindung geprüft: nachsehen, ob schon ein Backup da ist, und bei Bedarf sichern */
export async function refreshGithubBackup() {
  Object.assign(state, { error: '', latest: undefined, versions: null, locked: null });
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
    if (mode === 'version') {
      await openBackupFile(state.locked, pass);
      state.locked = null;
    } else if (mode === 'existing') {
      await adoptBackupKey(state.latest.file, pass);
      await loadVersions(); // neues Gerät: gleich die Stände zum Öffnen zeigen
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
  if (ok) clearPasswords();
}

export function bindGithubBackupEvents() {
  bindGithubBackup(() => renderGithubBackup());
  byId('toggleGithubBackup').addEventListener('change', async (e) => {
    await saveGithubStore({ backup: e.target.checked, backupFailedAt: '' });
    state.locked = null;
    renderGithubBackup();
    requestGithubBackup();
  });
  byId('githubBackupPassword').addEventListener('submit', onPassword);
  byId('btnGithubToCloud').addEventListener('click', () => switchView('backup:cloud', { openSection: 'backupCloud' }));
  byId('btnGithubBackup').addEventListener('click', async () => {
    const ok = await request(async () => {
      await saveGithubBackup();
      if (state.versions) await loadVersions();
    });
    if (ok) showToast('Backup liegt in der GitHub-Ablage');
  });
  byId('btnGithubVersions').addEventListener('click', () => {
    if (!state.versions) return request(loadVersions);
    Object.assign(state, { versions: null, locked: null, error: '' });
    renderGithubBackup();
  });
}
