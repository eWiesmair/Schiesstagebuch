// Einstellungen → Daten & Sicherung → Dieses Gerät: gespeicherte Daten dieses Geräts (Anzahl je Liste, Datensätze im
// Änderungsprotokoll) und Vergleich lokal ↔ Cloud („Cloud-Stand prüfen“). Stand und Prüfen: ui/cloudSync.js.
import { SYNC_KIND_LABELS, SYNC_KINDS, summarizeLocalJournal, waitingKeys } from '../core/cloudSync.js';
import { dbGetJournal } from '../core/db.js';
import { formatCount, formatDateTime, plural } from '../core/format.js';
import { MASTER_LIST_KEYS } from '../core/masterLists.js';
import { hasShooter } from '../core/people.js';
import { getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { getCompareState, onCompareChange, updatePending } from './cloudSync.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';

// Gespeicherte Daten: Tagebuch und Schütze, dazu je Stammdaten-Liste (core/masterLists.js) ein Feld data-db-count
export function renderDbCounts() {
  byId('backupCountSessions').textContent = formatCount(store.sessions.length);
  byId('backupCountShots').textContent = formatCount(store.sessions.reduce((acc, s) => acc + getSessionSummary(s).totalShots, 0));
  MASTER_LIST_KEYS.forEach(key => { document.querySelector(`[data-db-count="${key}"]`).textContent = formatCount(store[key].length); });
  byId('backupCountShooter').textContent = hasShooter(store.shooter) ? 'erfasst' : 'leer';
}

export function renderDbSections() {
  if (!byId('backupDbLocal')) return;
  renderDbLocal();
  renderDbCloud();
}

// Anzahl Datensätze (inkl. Einstellungen) als Kurzinfo von „Gespeicherte Daten“; der letzte Abgleich steht nur unter „Jetzt abgleichen“
async function renderDbLocal() {
  const { records, pending } = summarizeLocalJournal(await dbGetJournal());
  updatePending(pending);
  setSectionSummary('backupDbLocal', `${records} Datensätze`);
}

function cell(text, className = '') {
  const td = document.createElement('td');
  td.className = `px-2 py-1.5 text-right tabular-nums ${className}`;
  td.textContent = text;
  return td;
}

function compareRow(label, s, bold = false) {
  const tr = document.createElement('tr');
  if (bold) tr.className = 'bg-tactical-950 font-semibold';
  const th = document.createElement('th');
  th.scope = 'row';
  th.className = 'px-2.5 py-1.5 text-left font-semibold text-slate-300';
  th.textContent = label;
  tr.append(
    th,
    cell(String(s.local)),
    cell(String(s.cloud), s.cloud < s.local ? 'text-amber-300' : ''),
    cell(s.upload ? String(s.upload) : '–', s.upload ? 'text-amber-300' : 'text-slate-500'),
    cell(s.download ? String(s.download) : '–', s.download ? 'text-sky-300' : 'text-slate-500')
  );
  tr.lastChild.classList.add('pr-2.5');
  return tr;
}

// Ergebnis eines Vergleichs als Satz
function describeCompare(cmp) {
  const up = cmp.upload.length;
  const down = cmp.download.length;
  const wait = waitingKeys(cmp).length;
  if (!up && !down && !wait) {
    return cmp.totals.local
      ? { text: 'Alle Daten dieses Geräts sind in der Cloud aktuell.', tone: 'ok' }
      : { text: 'Auf diesem Gerät und in der Cloud sind keine Daten vorhanden.', tone: '' };
  }
  const parts = [];
  if (up) parts.push(`${plural(up, 'Datensatz ist', 'Datensätze sind')} hier neuer oder fehlen in der Cloud`);
  if (down) parts.push(`${plural(down, 'Datensatz ist', 'Datensätze sind')} in der Cloud neuer oder fehlen hier`);
  if (wait) parts.push(`${plural(wait, 'Datensatz wartet', 'Datensätze warten')} auf deine Entscheidung (auf beiden Seiten geändert oder in der Cloud gelöscht)`);
  return { text: `${parts.join('; ')}. „Jetzt abgleichen“ (Cloud-Abgleich) bringt beide auf den gleichen Stand.`, tone: 'warn' };
}

function renderDbCloud() {
  const { ready, busy, compareBusy, compare, error, projectId } = getCompareState(); // compare nur eingerichtet
  // nicht eingerichtet: Menüpunkt ist ausgeblendet (renderCloudSection)
  byId('btnCloudCompare').disabled = !ready || compareBusy || busy;
  byId('btnCloudCompare').querySelector('span').textContent = compareBusy ? 'Wird geprüft …' : 'Cloud-Stand prüfen';

  byId('dbCloudTableWrap').classList.toggle('hidden', !compare);
  byId('dbCloudSummary').classList.toggle('hidden', !compare);
  byId('dbCloudChecked').classList.toggle('hidden', !compare);
  if (compare) {
    const { cmp } = compare;
    const rows = SYNC_KINDS.filter(kind => cmp.byKind[kind]).map(kind => compareRow(SYNC_KIND_LABELS[kind], cmp.byKind[kind]));
    Object.keys(cmp.byKind).filter(kind => !SYNC_KINDS.includes(kind)).forEach(kind => rows.push(compareRow(kind, cmp.byKind[kind])));
    rows.push(compareRow('Gesamt', cmp.totals, true));
    byId('dbCloudRows').replaceChildren(...rows);
    const summary = describeCompare(cmp);
    const el = byId('dbCloudSummary');
    el.textContent = summary.text;
    el.className = `text-xs font-semibold ${summary.tone === 'ok' ? 'text-emerald-300' : summary.tone === 'warn' ? 'text-amber-300' : 'text-slate-300'}`;
    byId('dbCloudChecked').textContent = `Geprüft: ${formatDateTime(compare.at)} · Projekt ${projectId}${cmp.newerApp ? ` · ${cmp.newerApp} Datensätze aus einer neueren App-Version` : ''}`;
  }
  byId('dbCloudError').textContent = error;
  byId('dbCloudError').classList.toggle('hidden', !error);

  let summaryText = 'Nicht geprüft';
  let tone = '';
  if (compare) {
    const diff = compare.cmp.upload.length + compare.cmp.download.length + waitingKeys(compare.cmp).length;
    summaryText = diff ? `${diff} Unterschiede` : 'Gleicher Stand';
    tone = diff ? 'warn' : 'ok';
  }
  setSectionSummary('backupDbCloud', summaryText, tone);
}

// Abgleich und Prüfen melden ihre Änderungen (cloudSync.js importiert diese Ansicht nicht); part 'cloud': nur der Vergleich
export function bindDbViewEvents() {
  onCompareChange((part) => (part === 'cloud' ? renderDbCloud() : renderDbSections()));
}
