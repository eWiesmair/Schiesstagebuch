// Einstellungen → Daten & Sicherung: Zustand der Sicherung, „Jetzt sichern“ (alles Eingerichtete auf einmal) und die Orte der Daten.
import { CryptoError } from '../core/crypto.js';
import { describeDataStatus } from '../core/dataStatus.js';
import { plural } from '../core/format.js';
import { describeGithubProblem, GithubError } from '../core/githubStore.js';
import { store } from '../store.js';
import { exportJsonBackup } from './backup.js';
import { currentBackupReminder } from './backupReminder.js';
import { renderCloudSection } from './cloud.js';
import { syncNow } from './cloudSync.js';
import { setSectionSummary } from './collapsible.js';
import { showToast } from './dialogs.js';
import { byId, setButtonText } from './dom.js';
import { githubBackupState, saveGithubBackup } from './githubBackup.js';
import { renderGithubSummary } from './githubBackupCard.js';
import { openSettings } from './settingsLink.js';
import { renderStorageStatus } from './storage.js';

const icon = (paths) => `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const SHIELD = '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>';
const TONES = {
  ok: { cls: 'bg-emerald-500/15 text-emerald-300', icon: icon(`${SHIELD}<path d="M9 12l2 2 4-4"/>`) },
  warn: { cls: 'bg-amber-500/15 text-amber-300', icon: icon('<path d="M12 4l9 16H3zM12 10v4.5M12 17.3v.01"/>') },
  '': { cls: 'bg-white/5 text-slate-300', icon: icon(SHIELD) }
};

let busy = false;
let message = ''; // was bei „Jetzt sichern“ nicht geklappt hat

function currentStatus() {
  return describeDataStatus({
    reminder: currentBackupReminder({ always: true }), lastBackupAt: store.lastBackupAt, entries: store.sessions.length,
    github: githubBackupState(), problem: describeGithubProblem(store.githubStore.problem), cloud: store.cloudActive, demo: store.demoActive
  });
}

/** Pille der Zeile „Daten & Sicherung“; ohne Backup-Erinnerung nie gelb */
export function renderDataStatus() {
  const status = currentStatus();
  setSectionSummary('settingsData', status.pill, status.tone === 'warn' && !store.backupReminderEnabled ? '' : status.tone);
  return status;
}

export function renderDataPage() {
  const status = renderDataStatus();
  const tone = TONES[status.tone];
  byId('dataStatusIcon').className = `shrink-0 w-11 h-11 rounded-full flex items-center justify-center ${tone.cls}`;
  byId('dataStatusIcon').innerHTML = tone.icon;
  byId('dataStatusTitle').textContent = status.title;
  byId('dataStatusText').textContent = status.text;
  byId('btnDataFix').classList.toggle('hidden', !status.fix);
  setButtonText(byId('btnDataFix'), status.fix ? status.fix.label : '');
  byId('btnSaveAll').classList.toggle('hidden', Boolean(status.fix));
  byId('btnSaveAll').disabled = busy;
  setButtonText(byId('btnSaveAll'), busy ? 'Wird gesichert …' : 'Jetzt sichern');
  byId('dataMessage').textContent = message;
  byId('dataMessage').className = `text-xs font-semibold leading-snug text-amber-300${message && !busy ? '' : ' hidden'}`;
  byId('dataDeviceInfo').textContent = `${plural(store.sessions.length, 'Eintrag', 'Einträge')} und alle Stammdaten`;
  byId('toggleBackupReminder').checked = store.backupReminderEnabled;
  renderCloudSection();
  renderGithubSummary();
  renderStorageStatus();
}

const CLOUD_RESULT = {
  ok: 'Cloud abgeglichen', dialog: '', busy: 'Cloud-Abgleich läuft',
  warn: 'Der Cloud-Abgleich meldet Hinweise. Details unter Cloud-Abgleich.', error: 'Cloud-Abgleich fehlgeschlagen. Details unter Cloud-Abgleich.'
};

/**
 * „Jetzt sichern“ (Nutzer 2026-12-26): Backup zu GitHub und Cloud-Abgleich in einem. Ohne GitHub wird es eine Datei, auch mit Cloud,
 * weil die Cloud kein Backup ersetzt. Datei zuerst: Das Teilen-Menü öffnet sich nur unmittelbar nach dem Tippen.
 * Sonst zuerst die Cloud, damit das Backup schon enthält, was von dort kommt.
 */
async function saveAll() {
  if (busy) return;
  busy = true;
  message = '';
  renderDataPage();
  const done = [];
  const problems = [];
  const github = githubBackupState() === 'ready';
  try {
    if (!github) {
      const saved = await exportJsonBackup({ quiet: true });
      if (saved) done.push(saved);
    }
    const cloud = await syncNow();
    if (cloud === 'ok' || cloud === 'busy') done.push(CLOUD_RESULT[cloud]);
    else if (CLOUD_RESULT[cloud]) problems.push(CLOUD_RESULT[cloud]);
    if (github) {
      await saveGithubBackup();
      done.unshift('Backup bei GitHub gespeichert');
    }
  } catch (err) {
    const known = err instanceof GithubError || err instanceof CryptoError;
    if (!known) console.error('Jetzt sichern:', err);
    problems.push(known ? err.message : 'Backup fehlgeschlagen. Bitte versuche es erneut.');
  } finally {
    busy = false;
    message = problems.join(' ');
    renderDataPage();
  }
  if (done.length) showToast(done.join(' · '));
}

export function bindDataPageEvents() {
  byId('btnSaveAll').addEventListener('click', saveAll);
  byId('btnDataFix').addEventListener('click', () => openSettings(currentStatus().fix?.page || 'data'));
}
