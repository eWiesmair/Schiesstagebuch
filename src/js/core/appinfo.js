// Über die App: Version, Stand, Update-Prüfung und Umgebung (reine Funktionen, ohne DOM).
import { BACKUP_SCHEMA_VERSION } from './backup.js';
import { DB_VERSION, SESSION_SCHEMA_VERSION } from './constants.js';
import { detectBrowser } from './storage.js';

export const REPO_URL = 'https://github.com/eWiesmair/Schiesstagebuch';
export const PAGES_URL = 'https://ewiesmair.github.io/Schiesstagebuch/';
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * Bringt Build-Angaben (aus <meta name="app-build"> oder version.json) in eine feste Form.
 * Nicht eingesetzte Platzhalter oder Unsinn ergeben leere Felder.
 */
export function normalizeBuildInfo(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const version = clean(src.version);
  const commit = clean(src.commit);
  const date = clean(src.date);
  const pr = String(src.pr ?? '').trim();
  return {
    version: /^[0-9a-f]{12}$/.test(version) ? version : '',
    commit: /^[0-9a-f]{7,40}$/.test(commit) ? commit : '',
    date: Number.isFinite(Date.parse(date)) ? date : '',
    pr: /^\d+$/.test(pr) ? pr : ''
  };
}

// Kalenderdatum des Stands (Datum des Commits, wie es dort steht) als TT.MM.JJJJ
export function formatBuildDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean(date));
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

const shortCommit = (commit) => clean(commit).slice(0, 7);

export function describeBuild(info) {
  const b = normalizeBuildInfo(info);
  return {
    version: b.version || 'unbekannt',
    date: formatBuildDate(b.date) || 'unbekannt',
    change: b.commit ? `${shortCommit(b.commit)}${b.pr ? ` (PR #${b.pr})` : ''}` : 'unbekannt',
    changeUrl: b.pr ? `${REPO_URL}/pull/${b.pr}` : b.commit ? `${REPO_URL}/commit/${b.commit}` : ''
  };
}

// Wo liegt die version.json der veröffentlichten App? Webseite: daneben; lokale Datei: GitHub-Seite.
export function getUpdateUrl(loc) {
  const protocol = String(loc && loc.protocol || '');
  if (/^https?:$/.test(protocol) && loc.href) return new URL('version.json', loc.href).href;
  return `${PAGES_URL}version.json`;
}

// Stammdaten-Vorlage (public/vorlagen/stammdaten.json): neben der Webseite, sonst (lokale Datei) von der GitHub-Seite.
// Wird nur auf Knopfdruck geladen (Einstellungen → Daten & Sicherung → Vorlage und Demo-Daten → „Vorlage laden“), braucht Internet.
const MASTER_TEMPLATE_PATH = 'vorlagen/stammdaten.json';
// Demo-Daten (public/vorlagen/demo.json, erzeugt mit scripts/demo.mjs): gleicher Weg, Knopf „Demo-Daten laden“
const DEMO_PATH = 'vorlagen/demo.json';

function publishedFileUrl(loc, path) {
  const protocol = String(loc && loc.protocol || '');
  if (/^https?:$/.test(protocol) && loc.href) return new URL(path, loc.href).href;
  return `${PAGES_URL}${path}`;
}

export const getMasterTemplateUrl = (loc) => publishedFileUrl(loc, MASTER_TEMPLATE_PATH);
export const getDemoUrl = (loc) => publishedFileUrl(loc, DEMO_PATH);

/**
 * Vergleicht diese App mit der veröffentlichten:
 * 'current' gleiche Version, 'update' veröffentlichte ist anders und nicht älter,
 * 'ahead' diese App ist neuer als die veröffentlichte, 'unknown' Vergleich nicht möglich.
 */
export function compareBuilds(local, remote) {
  const a = normalizeBuildInfo(local);
  const b = normalizeBuildInfo(remote);
  if (!b.version || !a.version) return 'unknown';
  if (a.version === b.version) return 'current';
  if (a.date && b.date && Date.parse(b.date) < Date.parse(a.date)) return 'ahead';
  return 'update';
}

// Umgebung als Einzelangaben (je eine Zeile in „Über die App“); offline: null bei lokaler Datei
export function environmentParts({ userAgent = '', protocol = '', standalone = false, offlineReady = false } = {}) {
  const file = protocol === 'file:';
  return {
    browser: detectBrowser(userAgent),
    mode: file ? 'lokale Datei' : standalone ? 'als App installiert' : 'im Browser',
    offline: file ? null : offlineReady ? 'bereit' : 'noch nicht aktiv'
  };
}

export function describeEnvironment(env = {}) {
  const { browser, mode, offline } = environmentParts(env);
  const parts = [browser, mode];
  if (offline) parts.push(offline === 'bereit' ? 'offline bereit' : 'Offline-Cache noch nicht aktiv');
  return parts.join(' · ');
}

// Datenformat als Einzelangaben (je eine Zeile in „Über die App“)
export const DATA_FORMAT_PARTS = [
  ['Einträge', `v${SESSION_SCHEMA_VERSION}`],
  ['Backup', `v${BACKUP_SCHEMA_VERSION}`],
  ['Datenbank', `v${DB_VERSION}`]
];

export const DATA_FORMAT_LABEL = DATA_FORMAT_PARTS.map(([name, v]) => `${name} ${v}`).join(' · ');

// Text für „Angaben kopieren“ (z. B. für eine Fehlermeldung)
export function buildAppInfoText({ build, environment, entries, updateLabel, userAgent, location }) {
  const d = describeBuild(build);
  return [
    'Schießtagebuch – App-Info',
    `Version: ${d.version}`,
    `Stand: ${d.date}`,
    `Änderung: ${d.change}`,
    `Update: ${updateLabel || 'nicht geprüft'}`,
    `Datenformat: ${DATA_FORMAT_LABEL}`,
    `Einträge: ${Number.isFinite(entries) ? entries : '–'}`,
    `Umgebung: ${environment}`,
    `Adresse: ${location || '–'}`,
    `Browser: ${userAgent || '–'}`
  ].join('\n');
}
