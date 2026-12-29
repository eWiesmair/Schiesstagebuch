// GitHub-Ablage (ohne DOM): eigenes, privates Repo des Nutzers als Ablage (Nutzer 2026-12-25). GitHub holt darin nach Zeitplan den
// veröffentlichten Outlook-Kalender ab, die App liest ihn dort (direkt sperrt Microsoft das Laden im Browser).
// Hier: Einstellungen prüfen, Zugriff über die REST-API (docs.github.com/rest/repos/contents), Zeitplan-Datei, Texte.
import { bytesToBase64, sanitizeKeyring } from './crypto.js';
import { sanitizeFirebaseConfig } from './firebaseConfig.js';
import { cleanText } from './format.js';

// { repo, token, calendar, sentUrl, scheduled, problem,
//   backup (Schalter), backupKey ({ key, keyring }, nur ohne Cloud-Abgleich), backupAt, backupEntries, backupFailedAt (erster Fehlschlag seither),
//   sentCloud (Firebase-Projekt, dessen Konfiguration dieses Gerät abgelegt hat) }
// – nur auf diesem Gerät, nie in Backup oder Cloud
export const GITHUB_STORE_META_KEY = 'githubStore';
export const CALENDAR_LINK_FILE = 'kalender.json'; // schreibt die App: { url, requestedAt (nur nach „Aktualisieren“) }
export const CALENDAR_FILE = 'termine.ics';        // schreibt der Zeitplan
export const SCHEDULE_FILE = '.github/workflows/termine.yml';
export const CLOUD_FILE = 'cloud.json';            // schreibt die App: { config } für weitere Geräte
const INFO_FILE = 'LIESMICH.md';
const API = 'https://api.github.com';

const INFO_TEXT = `# Ablage des Schießtagebuchs

Dieses private Repo gehört zur App „Schießtagebuch“ (Einstellungen → Verbindungen → GitHub). Bitte privat lassen.

- \`${CALENDAR_LINK_FILE}\`: Link des veröffentlichten Kalenders, schreibt die App
- \`${CALENDAR_FILE}\`: Kopie des Kalenders, schreibt der Zeitplan
- \`${SCHEDULE_FILE}\`: Zeitplan, holt den Kalender einmal am Tag
- \`backup.json\`: verschlüsseltes Backup, schreibt die App
- \`${CLOUD_FILE}\`: Firebase-Projekt des Cloud-Abgleichs für weitere Geräte (keine Passwörter), schreibt die App
`;

/** Zeitplan (GitHub Actions). Der Link wird nur als Wert übergeben, nie als Befehl; DTSTAMP ist die Abrufzeit und zählt nicht als Änderung. */
export const SCHEDULE_TEXT = `# Schießtagebuch: holt den Kalender (Link in ${CALENDAR_LINK_FILE}) und legt ihn als ${CALENDAR_FILE} ab.
name: Termine holen
on:
  schedule:
    - cron: '17 3 * * *'
  push:
    paths: ['${CALENDAR_LINK_FILE}', '${SCHEDULE_FILE}']
  workflow_dispatch:
permissions:
  contents: write
concurrency: termine
jobs:
  holen:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
      - name: Kalender holen
        shell: bash
        run: |
          url=$(jq -r '.url // ""' ${CALENDAR_LINK_FILE} 2>/dev/null || true)
          if [ -z "$url" ]; then echo 'Noch kein Kalender-Link'; exit 0; fi
          curl -fsSL --proto '=https' --max-time 60 --retry 2 --max-filesize 5000000 -o neu.ics -- "$url"
          grep -q 'BEGIN:VCALENDAR' neu.ics
          if [ -f ${CALENDAR_FILE} ] && cmp -s <(grep -v '^DTSTAMP' ${CALENDAR_FILE}) <(grep -v '^DTSTAMP' neu.ics); then echo 'Nichts Neues'; exit 0; fi
          mv neu.ics ${CALENDAR_FILE}
          git config user.name 'github-actions[bot]'
          git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
          git add ${CALENDAR_FILE}
          git commit -qm 'Termine aktualisiert'
          git pull -q --rebase
          git push -q
`;

/* ------------------------------ Einstellungen ------------------------------ */

/** „name/repo“ oder Adresse auf github.com → „name/repo“; ungültig → '' */
export function parseRepo(raw) {
  const text = cleanText(raw, 300).replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/[?#].*$/, '');
  const [owner = '', name = ''] = text.split('/');
  const repo = name.replace(/\.git$/i, '');
  return /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner) && /^[\w.-]{1,100}$/.test(repo) && !/^\.{1,2}$/.test(repo) ? `${owner}/${repo}` : '';
}

const parseToken = (raw) => {
  const token = String(raw || '').trim();
  return /^[\w-]{20,300}$/.test(token) ? token : '';
};
export const isGithubToken = (raw) => Boolean(parseToken(raw));

export const EMPTY_GITHUB_STORE = { repo: '', token: '', calendar: false, sentUrl: '', scheduled: false, problem: '', backup: false, backupKey: null, backupAt: '', backupEntries: 0, backupFailedAt: '', sentCloud: '' };

const isoOr = (raw) => (Number.isFinite(Date.parse(raw)) ? String(raw) : '');
function parseBackupKey(raw) {
  const keyring = sanitizeKeyring(raw && raw.keyring);
  return keyring && raw.key && typeof raw.key === 'object' ? { key: raw.key, keyring } : null;
}

export function sanitizeGithubStore(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const repo = parseRepo(src.repo);
  const token = parseToken(src.token);
  if (!repo || !token) return { ...EMPTY_GITHUB_STORE };
  return {
    repo, token, calendar: src.calendar === true, sentUrl: typeof src.sentUrl === 'string' ? src.sentUrl : '',
    scheduled: src.scheduled === true, problem: isLastingProblem(src.problem) ? src.problem : '',
    backup: src.backup !== false, // verbunden heißt: sichert von selbst, bis es jemand ausschaltet
    backupKey: parseBackupKey(src.backupKey), backupAt: isoOr(src.backupAt),
    backupEntries: Number.isInteger(src.backupEntries) ? src.backupEntries : 0, backupFailedAt: isoOr(src.backupFailedAt),
    sentCloud: typeof src.sentCloud === 'string' ? src.sentCloud : ''
  };
}

/* ---------------------------------- Texte ---------------------------------- */

// Fehler, die der Nutzer beheben muss: bleiben gemerkt und stehen als Symbol im App-Kopf
const PROBLEM_TEXT = {
  key: 'Der GitHub-Schlüssel ist ungültig oder abgelaufen. Bitte erstelle einen neuen und füge ihn ein.',
  denied: 'Der GitHub-Schlüssel hat keine Schreibberechtigung. Er benötigt für dieses Repository die Berechtigung „Contents: Read and write“.',
  missing: 'Repository nicht gefunden oder der GitHub-Schlüssel gilt nicht dafür.',
  public: 'Dieses Repository ist öffentlich. Bitte verwende ein privates.'
};
const PASSING_TEXT = {
  offline: 'GitHub ist nicht erreichbar. Bitte prüfe die Internetverbindung.',
  limit: 'GitHub nimmt derzeit keine weiteren Anfragen an. Bitte versuche es später erneut.',
  busy: 'GitHub antwortet derzeit nicht korrekt. Bitte versuche es später erneut.',
  cloud: 'Die Cloud ist derzeit nicht erreichbar. Sie stellt den Schlüssel für das Backup bereit.',
  unreadable: 'Dieses Backup ist beschädigt oder stammt von einer neueren App-Version.'
};

export class GithubError extends Error {
  constructor(code) {
    super(PROBLEM_TEXT[code] || PASSING_TEXT[code]);
    this.name = 'GithubError';
    this.code = code;
  }
}
export const isLastingProblem = (code) => Object.hasOwn(PROBLEM_TEXT, String(code));
export const describeGithubProblem = (code) => PROBLEM_TEXT[code] || '';

/* --------------------------------- Adressen --------------------------------- */

const link = (path, params) => `https://github.com/${path}?${new URLSearchParams(params)}`;
/** Neues Repo, Name und „privat“ vorausgefüllt */
export const NEW_REPO_URL = link('new', { name: 'schiesstagebuch-ablage', visibility: 'private', description: 'Ablage der App Schießtagebuch' });
/** Neuer Schlüssel (fine-grained token), Berechtigung und längste Laufzeit vorausgefüllt; das Repo wählt der Nutzer */
export const NEW_TOKEN_URL = link('settings/personal-access-tokens/new', { name: 'Schießtagebuch', description: 'Nur für das Repo schiesstagebuch-ablage', expires_in: '366', contents: 'write' });
/** Zeitplan-Datei im Repo anlegen, Name und Inhalt vorausgefüllt (der Schlüssel darf Zeitpläne bewusst nicht schreiben) */
export const newScheduleUrl = (repo) => link(`${repo}/new/HEAD`, { filename: SCHEDULE_FILE, value: SCHEDULE_TEXT });

/* ---------------------------------- Zugriff ---------------------------------- */

const encodeText = (text) => bytesToBase64(new TextEncoder().encode(text));
const encodePath = (path) => path.split('/').map(encodeURIComponent).join('/');

function errorOf(status, body) {
  if (status === 401) return new GithubError('key');
  if (status === 429 || (status === 403 && /rate limit/i.test(body))) return new GithubError('limit');
  if (status === 403) return new GithubError('denied');
  if (status === 404) return new GithubError('missing');
  return new GithubError('busy');
}

/** Zugriff auf das Repo; Fehler sind GithubError mit code. fetch wird für Tests übergeben. */
export function createGithubClient({ repo, token }, fetchFn = (...args) => globalThis.fetch(...args)) {
  async function request(path, { method = 'GET', accept = 'application/vnd.github+json', body = null, allow = [] } = {}) {
    let res;
    try {
      res = await fetchFn(`${API}/repos/${repo}${path}`, {
        method, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { Accept: accept, Authorization: `Bearer ${token}` },
        ...(body ? { body: JSON.stringify(body) } : {})
      });
    } catch {
      throw new GithubError('offline');
    }
    if (!res.ok && !allow.includes(res.status)) throw errorOf(res.status, await res.text().catch(() => ''));
    return res;
  }
  const contents = (path) => `/contents/${encodePath(path)}`;

  /** Repo vorhanden und privat? */
  async function check() {
    const info = await (await request('')).json();
    if (info.private !== true) throw new GithubError('public');
  }

  // Datei oder null (gibt es nicht). 404 heißt auch „kein Zugriff“: dann meldet check() den Grund
  async function read(path, accept, ref = '') {
    const res = await request(`${contents(path)}${ref ? `?ref=${ref}` : ''}`, { accept, allow: [404] });
    if (res.status !== 404) return res;
    await check();
    return null;
  }

  /** Inhalt oder null; ref: älterer Stand (Commit) */
  async function readFile(path, ref) {
    const res = await read(path, 'application/vnd.github.raw+json', ref);
    return res ? res.text() : null;
  }
  /** Letzte Commits einer Datei, neuester zuerst */
  const history = async (path) => (await request(`/commits?path=${encodeURIComponent(path)}&per_page=30`)).json();
  /** Kennung des Inhalts oder null (gibt es nicht) */
  const readSha = async (path) => {
    const res = await read(path);
    return res ? (await res.json()).sha : null;
  };

  // Schreiben braucht die Kennung des letzten Stands; hat sich die Datei dazwischen geändert, einmal mit dem neuen Stand wiederholen
  async function change(path, method, body, retry = true) {
    const sha = await readSha(path);
    if (method === 'DELETE' && !sha) return;
    const res = await request(contents(path), { method, body: { ...body, ...(sha ? { sha } : {}) }, allow: [409, 422] });
    if (res.ok) return;
    if (!retry) throw new GithubError('busy');
    await change(path, method, body, false);
  }
  const writeFile = (path, text, message) => change(path, 'PUT', { message, content: encodeText(text) });
  const removeFile = (path, message) => change(path, 'DELETE', { message });

  return { check, readFile, readSha, history, writeFile, removeFile };
}

/** Repo prüfen und die Beschreibung ablegen (zeigt zugleich, dass der Schlüssel schreiben darf) */
export async function connectRepo(client) {
  await client.check();
  if (await client.readFile(INFO_FILE) !== INFO_TEXT) await client.writeFile(INFO_FILE, INFO_TEXT, 'Ablage eingerichtet');
}

const readUrl = (text) => {
  try { return String(JSON.parse(text).url || ''); } catch { return ''; }
};

/**
 * Kalender-Link ablegen. Bei neuem Link verschwindet die alte Kopie, sonst zeigte die App bis zum nächsten Lauf den alten Kalender.
 * Ohne Link holt der Zeitplan nichts mehr; termine.ics bleibt, sie kann von Hand abgelegt sein.
 */
export async function sendCalendarUrl(client, url) {
  if (!url) return client.removeFile(CALENDAR_LINK_FILE, 'Kalender-Link entfernt');
  if (readUrl(await client.readFile(CALENDAR_LINK_FILE)) === url) return undefined;
  await client.removeFile(CALENDAR_FILE, 'Kalender-Link geändert');
  return client.writeFile(CALENDAR_LINK_FILE, `${JSON.stringify({ url }, null, 2)}\n`, 'Kalender-Link geändert');
}

/**
 * GitHub den Kalender jetzt holen lassen (Nutzer 2026-12-26): Jede Änderung an kalender.json startet den Zeitplan, daher genügt ein Zeitstempel darin.
 * So braucht der Schlüssel kein weiteres Recht („Actions: write“) und der Zeitplan im Repo keine Änderung.
 * Liefert Kennung und Inhalt der bisherigen Kopie; hat termine.ics später eine andere Kennung, ist etwas Neues da.
 */
export async function requestCalendarRun(client, url, now = new Date()) {
  if (readUrl(await client.readFile(CALENDAR_LINK_FILE)) !== url) {
    await sendCalendarUrl(client, url); // neuer Link: startet den Zeitplan ebenso
    return { sha: null, text: null };
  }
  const sha = await client.readSha(CALENDAR_FILE);
  const text = sha ? await client.readFile(CALENDAR_FILE) : null;
  await client.writeFile(CALENDAR_LINK_FILE, `${JSON.stringify({ url, requestedAt: now.toISOString() }, null, 2)}\n`, 'Kalender jetzt holen');
  return { sha, text };
}

/** Firebase-Konfiguration für weitere Geräte: kein Geheimnis (docs/Firebase-Einrichtung.md), geschützt wird über Anmeldung und Regeln */
export async function readCloudConfig(client) {
  try {
    return sanitizeFirebaseConfig(JSON.parse(await client.readFile(CLOUD_FILE))?.config).config;
  } catch (err) {
    if (err instanceof SyntaxError) return null;
    throw err;
  }
}
export async function sendCloudConfig(client, config) {
  const text = `${JSON.stringify({ config }, null, 2)}\n`;
  if (await client.readFile(CLOUD_FILE) !== text) await client.writeFile(CLOUD_FILE, text, 'Cloud-Projekt für weitere Geräte');
}

export const hasSchedule = async (client) => Boolean(await client.readFile(SCHEDULE_FILE));
