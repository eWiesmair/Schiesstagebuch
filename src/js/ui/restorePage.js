// Einstellungen → Daten & Sicherung → Wiederherstellen: frühere Stände aus der GitHub-Ablage (ui/githubBackup.js) und Backup-Datei.
// Papierkorb und „Import rückgängig“ auf derselben Seite zeichnen ui/trash.js und ui/importUndo.js. Eingespielt wird immer
// über den Abgleich-Dialog (ui/backup.js restoreBackup).
import { CryptoError } from '../core/crypto.js';
import { formatWhen, plural } from '../core/format.js';
import { GithubError } from '../core/githubStore.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { openBackupFile, openBackupVersion, readBackupVersions } from './githubBackup.js';
import { isGithubConnected } from './githubStore.js';

const SHOWN = 3; // so viele Stände stehen gleich da
const EMPTY = { busy: false, error: '', versions: null, all: false, locked: null };
// versions: Stände der Ablage (null = noch nicht geladen); all: alle zeigen; locked: Stand, der ein anderes Passwort braucht
let state = { ...EMPTY };

const show = (id, visible) => byId(id).classList.toggle('hidden', !visible);

/** Seite geöffnet: Stände frisch holen */
export function openRestorePage() {
  state = { ...EMPTY };
  byId('inputRestorePass').value = '';
  if (isGithubConnected() && !store.demoActive) request(async (mine) => { mine.versions = await readBackupVersions(); });
}

export function renderRestorePage() {
  const { busy, error, versions, all, locked } = state;
  const connected = isGithubConnected();
  show('restoreNoGithub', !connected);
  const text = connected && store.demoActive ? 'Stände von GitHub: gesperrt, solange Demo-Daten geladen sind.'
    : busy ? 'Bitte warten …' : error || (versions && !versions.length ? 'Bei GitHub liegt noch kein Stand.' : '');
  byId('restoreMessage').textContent = text;
  byId('restoreMessage').className = `px-3.5 py-3 text-xs font-semibold leading-snug border-b border-white/10 ${error && !busy ? 'text-amber-300' : 'text-slate-400'}${text ? '' : ' hidden'}`;
  const list = connected && versions ? versions : [];
  byId('githubVersions').replaceChildren(...(all ? list : list.slice(0, SHOWN)).map(versionRow));
  show('githubVersions', list.length > 0);
  show('btnMoreVersions', !all && list.length > SHOWN);
  show('restorePassword', Boolean(locked));
  byId('btnRestorePassword').disabled = busy;
}

function versionRow({ sha, savedAt, entries }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'w-full flex items-center gap-3 px-3.5 py-3 min-h-[44px] text-left hover:bg-white/5 disabled:opacity-40 transition border-b border-white/10';
  btn.disabled = state.busy;
  const text = document.createElement('span');
  text.className = 'min-w-0 flex-1';
  const when = document.createElement('span');
  when.className = 'block text-sm font-semibold text-slate-100';
  when.textContent = formatWhen(savedAt, new Date(), { time: true });
  const sub = document.createElement('span');
  sub.className = 'block text-[11px] text-slate-400 leading-snug';
  sub.textContent = [entries === null ? '' : plural(entries, 'Eintrag', 'Einträge'), 'GitHub'].filter(Boolean).join(' · ');
  text.append(when, sub);
  const open = document.createElement('span');
  open.className = 'shrink-0 text-xs font-semibold text-gold-300';
  open.textContent = 'Öffnen ›';
  btn.append(text, open);
  btn.addEventListener('click', () => request(async (mine) => {
    mine.locked = null;
    mine.locked = await openBackupVersion(sha);
  }));
  return btn;
}

// Eine Aktion nach der anderen; mine: Stand dieser Seite (beim erneuten Öffnen gilt ein neuer)
async function request(action) {
  if (state.busy) return false;
  const mine = state;
  Object.assign(mine, { busy: true, error: '' });
  renderRestorePage();
  try {
    await action(mine);
    return true;
  } catch (err) {
    const known = err instanceof GithubError || err instanceof CryptoError;
    if (!known) console.error('Stände aus der GitHub-Ablage:', err);
    mine.error = err instanceof CryptoError && err.code === 'wrong-passphrase' ? 'Das Passwort ist falsch.'
      : known ? err.message : 'Das hat nicht geklappt. Bitte noch einmal versuchen.';
    return false;
  } finally {
    mine.busy = false;
    renderRestorePage();
  }
}

export function bindRestorePageEvents() {
  byId('btnMoreVersions').addEventListener('click', () => { state.all = true; renderRestorePage(); });
  byId('restorePassword').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.locked) return;
    const ok = await request(async (mine) => {
      await openBackupFile(mine.locked, byId('inputRestorePass').value);
      mine.locked = null;
    });
    if (ok) byId('inputRestorePass').value = '';
  });
  byId('btnRestorePasswordCancel').addEventListener('click', () => {
    Object.assign(state, { locked: null, error: '' });
    byId('inputRestorePass').value = '';
    renderRestorePage();
  });
}
