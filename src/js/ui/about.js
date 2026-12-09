// Über die App: Version und Stand anzeigen, nach Updates suchen, Infos kopieren.
import {
  buildAppInfoText, compareBuilds, DATA_FORMAT_LABEL, describeBuild, describeEnvironment, formatBuildDate,
  getUpdateUrl, normalizeBuildInfo, PAGES_URL, REPO_URL, UPDATE_CHECK_INTERVAL_MS
} from '../core/appinfo.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';

const UPDATE_TIMEOUT_MS = 8000;
const isWebPage = () => /^https?:$/.test(location.protocol);

// Version und Stand dieser App aus <meta name="app-build"> (beim Build eingesetzt)
export function readBuildInfo() {
  const meta = document.querySelector('meta[name="app-build"]');
  return normalizeBuildInfo(meta ? { ...meta.dataset } : {});
}

function isStandalone() {
  return Boolean((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
}

function currentEnvironment() {
  return describeEnvironment({
    userAgent: navigator.userAgent,
    protocol: location.protocol,
    standalone: isStandalone(),
    offlineReady: Boolean(navigator.serviceWorker && navigator.serviceWorker.controller)
  });
}

function updateLabel() {
  const { status, remote } = store.update;
  const date = remote ? formatBuildDate(remote.date) : '';
  switch (status) {
    case 'checking': return 'Wird geprüft …';
    case 'current': return 'Aktuell';
    case 'update': return `Neue Version verfügbar${date ? ` (Stand ${date})` : ''}`;
    case 'ahead': return `Neuer als die Webseite${date ? ` (dort Stand ${date})` : ''}`;
    case 'error': return 'Prüfung nicht möglich (offline?)';
    default: return 'Nicht geprüft';
  }
}

const BADGES = {
  idle: ['Nicht geprüft', 'bg-tactical-800 border-white/15 text-slate-300'],
  checking: ['Prüfe …', 'bg-tactical-800 border-white/15 text-slate-300'],
  current: ['Aktuell', 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'],
  update: ['Update verfügbar', 'bg-sky-500/15 border-sky-500/35 text-sky-300'],
  ahead: ['Neuer als Webseite', 'bg-tactical-800 border-white/15 text-slate-300'],
  error: ['Nicht prüfbar', 'bg-amber-500/15 border-amber-500/35 text-amber-300']
};

export function renderAboutCard() {
  const d = describeBuild(store.buildInfo);
  byId('aboutVersion').textContent = d.version;
  byId('aboutDate').textContent = d.date;
  const change = byId('aboutChange');
  change.textContent = d.change;
  if (d.changeUrl) change.href = d.changeUrl;
  else change.removeAttribute('href');
  byId('aboutUpdate').textContent = updateLabel();
  byId('aboutDataFormat').textContent = DATA_FORMAT_LABEL;
  byId('aboutEnvironment').textContent = currentEnvironment();
  byId('aboutRepoLink').href = REPO_URL;

  const [badgeText, badgeClass] = BADGES[store.update.status] || BADGES.idle;
  const badge = byId('aboutUpdateBadge');
  badge.textContent = badgeText;
  badge.className = `px-2.5 py-1 rounded-lg border text-xs font-bold shrink-0 ${badgeClass}`;

  const hasUpdate = store.update.status === 'update';
  byId('btnCheckUpdate').disabled = store.update.status === 'checking';
  byId('btnApplyUpdate').classList.toggle('hidden', !hasUpdate);
  byId('btnApplyUpdate').textContent = isWebPage() ? 'Neu laden' : 'Webseite öffnen';
  const hint = byId('aboutUpdateHint');
  hint.textContent = hasUpdate && !isWebPage()
    ? 'Diese lokale Datei aktualisiert sich nicht selbst: auf der Webseite die neue Schiesstagebuch.html speichern und die alte ersetzen. Deine Daten gehören zur Datei-Adresse – vorher ein JSON-Backup sichern.'
    : '';
  hint.classList.toggle('hidden', !hint.textContent);
}

export function renderUpdateBanner() {
  const { status, remote } = store.update;
  const show = status === 'update' && remote && store.updateDismissedVersion !== remote.version;
  byId('updateBanner').classList.toggle('hidden', !show);
  if (!show) return;
  const date = formatBuildDate(remote.date);
  byId('updateBannerText').textContent = isWebPage()
    ? `Neue App-Version verfügbar${date ? ` (Stand ${date})` : ''}. Neu laden, um sie zu verwenden.`
    : `Auf der Webseite gibt es eine neuere Version${date ? ` (Stand ${date})` : ''}.`;
  byId('btnUpdateBannerApply').textContent = isWebPage() ? 'Neu laden' : 'Webseite öffnen';
}

function renderHomeAbout() {
  const date = formatBuildDate(store.buildInfo.date);
  byId('homeAboutText').textContent = store.update.status === 'update'
    ? 'Über die App · Update verfügbar'
    : `Über die App${date ? ` · Stand ${date}` : ''}`;
}

export function renderAppInfo() {
  renderHomeAbout();
  renderUpdateBanner();
  if (store.activeView === 'backup') renderAboutCard();
}

async function fetchPublishedBuild() {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), UPDATE_TIMEOUT_MS) : null;
  try {
    const res = await fetch(getUpdateUrl(location), { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return normalizeBuildInfo(await res.json());
  } finally {
    clearTimeout(timer);
  }
}

// silent: automatische Prüfung (kein Toast, Fehler bleiben unauffällig)
export async function checkForUpdate({ silent = false } = {}) {
  if (store.update.status === 'checking') return;
  const previous = store.update;
  store.update = { ...previous, status: 'checking' };
  renderAppInfo();
  try {
    const remote = await fetchPublishedBuild();
    const status = compareBuilds(store.buildInfo, remote);
    store.update = { status: status === 'unknown' ? 'error' : status, remote, checkedAt: Date.now() };
    if (!silent) {
      showToast(status === 'update' ? 'Neue Version verfügbar' : status === 'current' ? 'Die App ist aktuell' : updateLabel());
    }
  } catch (err) {
    // Automatisch und offline: letztes Ergebnis behalten statt Fehler anzuzeigen
    store.update = silent ? { ...previous, checkedAt: Date.now() } : { ...previous, status: 'error', checkedAt: Date.now() };
    if (!silent) showToast('Update-Prüfung nicht möglich – keine Verbindung?');
    else console.warn('Update-Prüfung fehlgeschlagen:', err);
  }
  renderAppInfo();
}

export async function applyUpdate() {
  if (!isWebPage()) {
    window.open(`${PAGES_URL}Schiesstagebuch.html`, '_blank', 'noopener');
    return;
  }
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
  } catch {}
  location.reload();
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  // Ersatzweg für ältere Browser
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  ta.remove();
  return ok;
}

export function getAppInfoText() {
  return buildAppInfoText({
    build: store.buildInfo,
    environment: currentEnvironment(),
    entries: store.sessions.length,
    updateLabel: store.update.status === 'idle' ? '' : updateLabel(),
    userAgent: navigator.userAgent,
    // Lokale Datei: Pfad bleibt privat (enthält oft den Benutzernamen)
    location: isWebPage() ? `${location.host}${location.pathname}` : 'lokale Datei'
  });
}

export async function copyAppInfo() {
  const ok = await copyText(getAppInfoText());
  showToast(ok ? 'App-Infos kopiert' : 'Kopieren nicht möglich');
}

function maybeAutoCheck() {
  if (!isWebPage() || (navigator.onLine === false)) return;
  const last = store.update.checkedAt || 0;
  if (Date.now() - last < UPDATE_CHECK_INTERVAL_MS) return;
  checkForUpdate({ silent: true });
}

export function bindAboutEvents() {
  byId('btnCheckUpdate').addEventListener('click', () => checkForUpdate());
  byId('btnApplyUpdate').addEventListener('click', applyUpdate);
  byId('btnCopyAppInfo').addEventListener('click', copyAppInfo);
  byId('btnUpdateBannerApply').addEventListener('click', applyUpdate);
  byId('btnUpdateBannerLater').addEventListener('click', () => {
    if (store.update.remote) store.updateDismissedVersion = store.update.remote.version;
    renderUpdateBanner();
  });
}

// Beim Start: eigene Version lesen; auf der Webseite automatisch (gedrosselt) nach Updates suchen.
// Als lokale Datei nur auf Knopfdruck – die Datei lädt sonst nichts aus dem Internet.
export function initAppInfo() {
  store.buildInfo = readBuildInfo();
  const version = byId('pngAppVersion');
  if (version) version.textContent = `App-Version ${store.buildInfo.version || 'unbekannt'}`;
  renderAppInfo();
  if (!isWebPage()) return;
  window.addEventListener('load', maybeAutoCheck);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') maybeAutoCheck(); });
}
