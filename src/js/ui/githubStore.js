// GitHub-Ablage: Verbindung dieses Geräts (Meta githubStore), Kalender von dort lesen, Hinweis-Symbol bei ungültigem Schlüssel.
// Regeln und Zugriff: core/githubStore.js; Einstellungen-Seiten: ui/githubPage.js (Verbindung), ui/githubBackupCard.js, ui/githubCalendar.js.
import { dbGetMeta } from '../core/db.js';
import {
  CALENDAR_FILE, connectRepo, createGithubClient, describeGithubProblem, EMPTY_GITHUB_STORE, GITHUB_STORE_META_KEY, GithubError, hasSchedule,
  isLastingProblem, requestCalendarRun, sanitizeGithubStore, sendCalendarUrl
} from '../core/githubStore.js';
import { store } from '../store.js';
import { registerHeaderHint, renderHeaderHints } from './headerHints.js';
import { persist } from './persist.js';
import { openSettings } from './settingsLink.js';

export async function loadGithubStore() {
  store.githubStore = sanitizeGithubStore(await dbGetMeta(GITHUB_STORE_META_KEY, null));
}

export async function saveGithubStore(patch) {
  store.githubStore = { ...store.githubStore, ...patch };
  await persist(GITHUB_STORE_META_KEY, store.githubStore);
  renderHeaderHints();
}

export const isGithubConnected = () => Boolean(store.githubStore.token);
export const isGithubCalendarOn = () => isGithubConnected() && store.githubStore.calendar;

// Zugriff ausführen und merken, ob der Nutzer etwas beheben muss (vorübergehende Fehler ändern den Merker nicht)
export async function runGithub(action) {
  const { repo, token } = store.githubStore;
  const current = () => store.githubStore.repo === repo && store.githubStore.token === token; // inzwischen getrennt oder neuer Schlüssel?
  try {
    const result = await action(createGithubClient({ repo, token }));
    if (current() && store.githubStore.problem) await saveGithubStore({ problem: '' });
    return result;
  } catch (err) {
    if (!(err instanceof GithubError)) throw err;
    if (current() && isLastingProblem(err.code) && store.githubStore.problem !== err.code) await saveGithubStore({ problem: err.code });
    throw err;
  }
}

/** Repo und Schlüssel prüfen, erst danach speichern; Fehler: GithubError */
export async function connectGithub({ repo, token }) {
  await connectRepo(createGithubClient({ repo, token }));
  const same = store.githubStore.repo === repo;
  await saveGithubStore({ ...(same ? {} : { ...EMPTY_GITHUB_STORE, calendar: true, backup: true }), repo, token, problem: '' });
}
export const checkGithub = () => runGithub(connectRepo);
export const disconnectGithub = () => saveGithubStore({ ...EMPTY_GITHUB_STORE });

/** Liegt der Zeitplan im Repo? */
export async function checkSchedule() {
  const scheduled = await runGithub(hasSchedule);
  if (scheduled !== store.githubStore.scheduled) await saveGithubStore({ scheduled });
  return scheduled;
}

/** Kalender aus der Ablage; null = noch nicht abgeholt. Ein geänderter Link wird vorher dort abgelegt. */
export async function readGithubCalendar(url) {
  return runGithub(async (client) => {
    if (store.githubStore.sentUrl !== url) {
      await sendCalendarUrl(client, url);
      await saveGithubStore({ sentUrl: url });
    }
    return client.readFile(CALENDAR_FILE);
  });
}

/** GitHub den Kalender jetzt holen lassen; liefert { sha, text } der bisherigen Kopie oder null (kein Zeitplan im Repo) */
export async function startGithubCalendarRun(url) {
  if (!store.githubStore.scheduled && !(await checkSchedule())) return null;
  return runGithub(async (client) => {
    const before = await requestCalendarRun(client, url);
    if (store.githubStore.sentUrl !== url) await saveGithubStore({ sentUrl: url });
    return before;
  });
}

/** Kopie des Kalenders, wenn sie eine andere Kennung als sha hat; sonst null */
export const readNewGithubCalendar = (sha) => runGithub(async (client) => {
  const current = await client.readSha(CALENDAR_FILE);
  return current && current !== sha ? client.readFile(CALENDAR_FILE) : null;
});

export function bindGithubHint() {
  registerHeaderHint({
    id: 'github', icon: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M17 6l3 3M15 8l2 2"/>',
    check: () => describeGithubProblem(store.githubStore.problem),
    open: () => openSettings('conn-github')
  });
}
