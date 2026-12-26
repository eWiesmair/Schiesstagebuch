// Tagebuch im Speicher: Einträge laden, verknüpfen, Kennzahlen nachführen, ersetzen/entfernen und die Ansichten,
// die davon abhängen, neu zeichnen. Die Abläufe des Editors (speichern, laden, neu, löschen) stehen in editorSession.js.
import { dbGetAllSessions, dbGetMeta, dbPutSessions, dbSetMeta } from '../core/db.js';
import { linkAllSessions, linkSessionRefs } from '../core/refs.js';
import { fillImportName } from '../core/sensorImportPlan.js';
import { linkSessionTarget } from '../core/scoringSplit.js';
import { clampFutureTimestamps, upgradeSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { fillDatalist } from './dom.js';
import { saveDraftToLocal } from './draft.js';
import { renderHeaderHints } from './headerHints.js';
import { refreshView } from './router.js';

const masterData = () => ({ weapons: store.customWeapons, ammo: store.customAmmo, ranges: store.customRanges });

// Neueste zuerst; am selben Tag zuletzt bearbeitete zuerst
function compareNewestFirst(a, b) {
  const d = (b.date || '').localeCompare(a.date || '');
  if (d !== 0) return d;
  return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
}

// Einen Eintrag vor dem Schreiben auf den Stand der Stammdaten bringen (Verknüpfung) und
// Zeitstempel in der Zukunft kürzen – so muss danach nicht das ganze Tagebuch neu geladen werden.
export function prepareSessionForStore(session) {
  linkSessionRefs(session, masterData());
  linkSessionTarget(session, store.targets);
  clampFutureTimestamps(session);
  upgradeSessionSummary(session);
  return session;
}

// Einträge mit den Stammdaten verknüpfen (IDs ergänzen, Namen nachführen), veraltete Kennzahlen neu berechnen
// (SUMMARY_VERSION) und Änderungen zurückschreiben. Der Bearbeitungsstand (updatedAt) bleibt dabei unverändert –
// außer er liegt in der Zukunft (z. B. aus einer älteren Importdatei): dann auf "jetzt", sonst gälte der Eintrag
// nach jedem Backup weiter als ungesichert. Geänderte Einträge gehen über das Journal einmalig in die Cloud.
async function normalizeStoredSessions() {
  const nowIso = new Date().toISOString();
  const changed = new Set(linkAllSessions(store.sessions, masterData()));
  for (const s of store.sessions) {
    if (linkSessionTarget(s, store.targets)) changed.add(s);
    if (clampFutureTimestamps(s, nowIso)) changed.add(s);
    if (upgradeSessionSummary(s)) changed.add(s);
  }
  if (!changed.size) return;
  try {
    await dbPutSessions([...changed]);
  } catch (err) {
    console.warn('Verknüpfung/Kennzahlen der Einträge nicht gespeichert:', err);
  }
}

// Einmal je Gerät: Import-Einträgen ohne „Übung / Programm“ die Quelle als Namen geben (siehe fillImportName).
// Danach nie wieder – ein später von Hand gelöschter Name bleibt leer.
export async function fillImportNamesOnce() {
  try {
    if (await dbGetMeta('importNamesFilled', false)) return;
    const changed = store.sessions.filter(fillImportName);
    if (changed.length) await dbPutSessions(changed);
    await dbSetMeta('importNamesFilled', true);
    if (changed.length) renderSessionViews();
  } catch (err) {
    console.warn('Namen der Import-Einträge nicht nachgetragen:', err);
  }
}

// Nach einer Änderung an Waffen, Munition, Schießständen oder Scheiben: Einträge, Entwurf und Ansicht nachführen.
export async function applyMasterDataChange() {
  const master = masterData();
  const link = (s) => [linkSessionRefs(s, master), linkSessionTarget(s, store.targets)].some(Boolean);
  if (link(store.state)) saveDraftToLocal();
  if (store.viewState) link(store.viewState);
  await refreshSessionsFromDb();
}

// Alle Einträge aus IndexedDB laden und verknüpfen – nur beim Start, nach Stammdaten-Änderungen und nach
// Import/Cloud-Einspielen. Einzelne Speicher-/Löschvorgänge ändern store.sessions direkt (siehe unten).
export async function refreshSessionsFromDb() {
  store.sessions = await dbGetAllSessions();
  await normalizeStoredSessions();
  store.sessions.sort(compareNewestFirst);
  renderSessionViews();
}

// Gespeicherte Einträge (bereits in IndexedDB geschrieben) im Speicher ersetzen bzw. ergänzen
export function upsertStoreSessions(sessions) {
  const byId = new Map((sessions || []).filter(s => s && s.id).map(s => [s.id, s]));
  if (!byId.size) return;
  store.sessions = store.sessions.filter(s => !byId.has(s.id)).concat([...byId.values()]);
  store.sessions.sort(compareNewestFirst);
  renderSessionViews();
}

// Gelöschte Einträge (bereits aus IndexedDB entfernt) aus dem Speicher nehmen
export function removeStoreSessions(ids) {
  const gone = new Set(ids || []);
  if (!gone.size) return;
  store.sessions = store.sessions.filter(s => !gone.has(s.id));
  renderSessionViews();
}

// Ansichten, die vom Tagebuch abhängen, neu zeichnen
export function renderSessionViews() {
  // Vorschläge für den Bewerbsnamen aus den bisherigen Einträgen
  fillDatalist('competitionNameDatalist', store.sessions.map(s => String(s.competitionName || '').trim()).sort());
  refreshView('home', 'logbook', 'stats', 'backup');
  renderHeaderHints(); // z. B. Reinigung fällig
}
