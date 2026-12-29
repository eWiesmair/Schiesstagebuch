// Papierkorb: gelöschte Einträge 30 Tage aufbewahren, wiederherstellen oder endgültig löschen.
import { dbGetMeta, dbGetTrash, dbMoveSessionsToTrash, dbRestoreFromTrash, dbSetMeta, dbSetTrash } from '../core/db.js';
import { MANTIS_DELETED_META_KEY, mergeMantisDeletedIds } from '../core/journal.js';
import { addDeletedMantisIds } from '../core/sensorImportPlan.js';
import { summarizeEntry } from '../core/entry.js';
import { formatShortDate, plural } from '../core/format.js';
import { cloneSessionToEditor } from '../core/model.js';
import { addToTrash, daysUntilPurge, pruneTrash, restoreTrashedSession, TRASH_DAYS } from '../core/trash.js';
import { store } from '../store.js';
import { setSectionSummary } from './collapsible.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { prepareSessionForStore, removeStoreSessions, upsertStoreSessions } from './sessionStore.js';

// Beim Start: Papierkorb laden, Abgelaufenes und wieder Vorhandenes entfernen
export async function loadTrash() {
  const raw = await dbGetTrash();
  const trash = pruneTrash(raw, store.sessions.map(s => s.id));
  if (trash.length !== raw.length) await dbSetTrash(trash);
  store.trash = trash;
}

// MantisX-Durchgänge gelöschter Einträge merken: der CSV-Import legt sie nicht erneut an
async function rememberDeletedMantisIds(sessions) {
  try {
    const prev = await dbGetMeta(MANTIS_DELETED_META_KEY, []);
    const next = addDeletedMantisIds(prev, sessions);
    if (next !== prev) await dbSetMeta(MANTIS_DELETED_META_KEY, next);
    store.mantisDeletedIds = mergeMantisDeletedIds(next);
  } catch (err) {
    console.error('MantisX-IDs merken fehlgeschlagen:', err);
  }
}

// Einträge in den Papierkorb verschieben (eine Transaktion); true = erledigt.
// Import rückgängig (ui/importUndo.js): rememberMantis false (MantisX-Import später wiederholbar),
// toTrash false = ohne Papierkorb entfernen (Zurücksetzen nach abgebrochenem Import).
export async function moveSessionsToTrash(ids, { rememberMantis = true, toTrash = true } = {}) {
  const wanted = new Set(ids);
  const sessions = store.sessions.filter(s => wanted.has(s.id));
  if (!sessions.length) return false;
  const trash = toTrash ? addToTrash(store.trash, sessions) : store.trash;
  await dbMoveSessionsToTrash(sessions.map(s => s.id), trash);
  store.trash = trash;
  removeStoreSessions(sessions.map(s => s.id));
  if (rememberMantis) await rememberDeletedMantisIds(sessions);
  return true;
}

const liveIds = () => new Set(store.sessions.map(s => s.id));

/**
 * Einträge aus dem Papierkorb zurück ins Tagebuch (eine Transaktion) – Papierkorb-Liste und „Rückgängig“ nach dem
 * Löschen. Inzwischen wieder vorhandene Einträge (z. B. per Import) behalten ihren aktuellen Stand und verlassen nur
 * den Papierkorb. Liefert die Anzahl wiederhergestellter Einträge.
 */
export async function restoreSessionsFromTrash(ids) {
  const wanted = new Set(ids);
  const live = liveIds();
  const items = store.trash.filter(t => wanted.has(t.id));
  if (!items.length) return 0;
  const sessions = items.filter(t => !live.has(t.id)).map(t => restoreTrashedSession(t)).filter(Boolean);
  const trash = store.trash.filter(t => !wanted.has(t.id));
  if (sessions.length) await dbRestoreFromTrash(sessions.map(prepareSessionForStore), trash);
  else await dbSetTrash(trash);
  store.trash = trash;
  if (sessions.length) upsertStoreSessions(sessions);
  renderTrashSection();
  return sessions.length;
}

async function restoreItem(item) {
  try {
    const restored = await restoreSessionsFromTrash([item.id]);
    showToast(restored ? 'Eintrag wiederhergestellt' : 'Eintrag ist bereits im Tagebuch');
  } catch (err) {
    console.error('Wiederherstellen fehlgeschlagen:', err);
    showToast('Wiederherstellen fehlgeschlagen.');
  }
}

async function saveTrash(trash, message) {
  try {
    await dbSetTrash(trash);
    store.trash = trash;
    renderTrashSection();
    showToast(message);
  } catch (err) {
    console.error('Papierkorb nicht gespeichert:', err);
    showToast('Die Änderung konnte nicht gespeichert werden.');
  }
}

function confirmPurgeItem(item, label) {
  openConfirm(
    'Endgültig löschen?',
    `Der Eintrag „${label}“ wird endgültig gelöscht und kann nicht mehr wiederhergestellt werden.`,
    () => saveTrash(store.trash.filter(t => t.id !== item.id), 'Endgültig gelöscht'),
    { okLabel: 'Endgültig löschen' }
  );
}

export function confirmEmptyTrash() {
  const count = store.trash.length;
  if (!count) return;
  openConfirm(
    'Papierkorb leeren?',
    `${plural(count, 'Eintrag wird', 'Einträge werden')} endgültig gelöscht und ${count === 1 ? 'kann' : 'können'} nicht mehr wiederhergestellt werden.`,
    () => saveTrash([], 'Papierkorb geleert'),
    { okLabel: 'Endgültig löschen' }
  );
}

function trashRow(item) {
  const sum = summarizeEntry(cloneSessionToEditor(item.session), store.scoringProfiles);
  const label = `${sum.date} · ${sum.type}`;
  const days = daysUntilPurge(item);

  const row = document.createElement('div');
  row.className = 'flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 rounded-xl bg-tactical-950 border border-white/10';
  const text = document.createElement('div');
  text.className = 'min-w-[14rem] flex-1';
  const title = document.createElement('div');
  title.className = 'text-sm font-semibold text-white break-words';
  title.textContent = [label, sum.title, sum.primary].filter(Boolean).join(' · ');
  const sub = document.createElement('div');
  sub.className = 'text-[11px] text-slate-400';
  sub.textContent = `Gelöscht am ${formatShortDate(item.deletedAt.slice(0, 10))} · ${days === 1 ? 'noch 1 Tag' : `noch ${days} Tage`}`;
  text.append(title, sub);

  const restore = document.createElement('button');
  restore.type = 'button';
  restore.className = 'ml-auto shrink-0 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-xs font-semibold text-emerald-300 transition active:scale-95';
  restore.textContent = 'Wiederherstellen';
  restore.setAttribute('aria-label', `${label} wiederherstellen`);
  restore.addEventListener('click', () => restoreItem(item));

  const purge = document.createElement('button');
  purge.type = 'button';
  purge.className = 'shrink-0 px-2.5 py-1.5 rounded-lg text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/15 transition';
  purge.textContent = '×';
  purge.title = `${label} endgültig löschen`;
  purge.setAttribute('aria-label', `${label} endgültig löschen`);
  purge.addEventListener('click', () => confirmPurgeItem(item, label));

  row.append(text, restore, purge);
  return row;
}

export function renderTrashSection() {
  const list = byId('trashList');
  if (!list) return;
  const live = liveIds();
  const items = (store.trash || []).filter(t => !live.has(t.id));
  list.replaceChildren(...items.map(trashRow));
  byId('trashEmpty').classList.toggle('hidden', items.length > 0);
  byId('btnEmptyTrash').disabled = items.length === 0;
  byId('trashDays').textContent = String(TRASH_DAYS);
  const count = byId('trashCount');
  count.textContent = String(items.length);
  count.setAttribute('aria-label', `${plural(items.length, 'Eintrag', 'Einträge')} im Papierkorb`);
  count.classList.toggle('hidden', items.length === 0);
  setSectionSummary('backupTrash', items.length ? plural(items.length, 'Eintrag', 'Einträge') : ''); // Zeile unter „Wiederherstellen“
}
