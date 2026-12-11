// Einstellungen → Funktionen → „MantisX-Export importieren“ (nur bei freigeschaltetem MantisX):
// beide CSV-Dateien wählen, Waffe je MantisX-Waffe zuordnen, Vorschau je Tag, dann importieren.
// Die Vorschau rechnet bei jedem Zeichnen mit dem aktuellen Stand (Einträge, Papierkorb, gelöschte MantisX-IDs) –
// auch nach einem eingehenden Cloud-Abgleich oder Backup-Import bei offener Vorschau.
import { dbPutSessions } from '../core/db.js';
import { formatShortDate } from '../core/format.js';
import {
  describeMantisPlan, matchMantisWeapon, parseMantisCsv, planMantisImport, readMantisSessions
} from '../core/mantisImport.js';
import { SESSION_TYPES } from '../core/constants.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { refreshSessionsFromDb } from './sessions.js';

// Geladene Dateien und gewählte Waffen (Name in MantisX → Waffen-ID, '' = ohne Waffe)
const pending = { sessions: null, shots: null, weaponByFirearm: new Map() };
let lastPlan = null;

export function resetMantisImport() {
  pending.sessions = null;
  pending.shots = null;
  pending.weaponByFirearm = new Map();
  lastPlan = null;
  renderMantisImport();
}

async function readFiles(fileList) {
  const files = [...(fileList || [])];
  for (const file of files) {
    let parsed = null;
    try { parsed = parseMantisCsv(await file.text()); } catch (err) { console.error('MantisX-CSV:', err); }
    if (!parsed) { showToast(`Keine MantisX-CSV: ${file.name}`); continue; }
    pending[parsed.kind] = { name: file.name, rows: parsed.rows };
  }
  renderMantisImport();
}

const weaponFor = (firearm) => {
  const id = pending.weaponByFirearm.get(firearm);
  return id ? store.customWeapons.find(w => w.id === id) || null : null;
};

function fileLine(label, file, count) {
  return file ? `${label}: ${file.name} (${count(file.rows)})` : `${label}: fehlt`;
}

function renderWeapons(items) {
  const wrap = byId('mantisImportWeapons');
  const firearms = [...new Set(items.map(i => i.firearm))];
  wrap.replaceChildren(...firearms.map(firearm => {
    if (!pending.weaponByFirearm.has(firearm)) {
      const match = matchMantisWeapon(store.customWeapons, firearm);
      pending.weaponByFirearm.set(firearm, match ? match.id : '');
    }
    const label = document.createElement('label');
    label.className = 'grid grid-cols-[1fr_1.2fr] items-center gap-2';
    const name = document.createElement('span');
    name.className = 'min-w-0 truncate text-[11px] text-slate-300';
    name.textContent = firearm || 'Ohne Waffe in MantisX';
    const select = document.createElement('select');
    select.dataset.firearm = firearm;
    select.className = 'min-w-0 px-2 py-1.5 rounded-lg bg-tactical-900 border border-white/15 text-xs text-white';
    select.setAttribute('aria-label', `Waffe für ${firearm || 'Sessions ohne Waffe'}`);
    const none = new Option('– ohne Waffe –', '');
    select.append(none, ...store.customWeapons.map(w => new Option(w.name, w.id)));
    select.value = pending.weaponByFirearm.get(firearm) || '';
    label.append(name, select);
    return label;
  }));
}

function describeDay(day) {
  const type = SESSION_TYPES[day.sessionType].label;
  const head = `${formatShortDate(day.date)} · ${type}${day.weaponName ? ` · ${day.weaponName}` : ''}`;
  const runs = (n) => `${n} ${n === 1 ? 'Durchgang' : 'Durchgänge'}`;
  const detail = [];
  if (day.action === 'blocked') detail.push('im Editor offen – erst speichern oder schließen');
  else if (day.action === 'unchanged') {
    if (day.deleted) detail.push('schon importiert, gelöscht');
    else detail.push(day.removed ? `schon importiert (${day.removed} entfernt)` : 'schon importiert');
  }
  else {
    detail.push(day.action === 'new' ? `neu, ${runs(day.added)}` : `ergänzt: +${runs(day.added)}`);
    if (day.replaced) detail.push(`${day.replaced} von Hand eingetragene ersetzt`);
    if (day.unchanged) detail.push(`${day.unchanged} schon importiert`);
  }
  if (day.skipped) detail.push(`${day.skipped} über dem Höchstwert von 30 entfallen`);
  return { head, detail: detail.join(', '), muted: day.action === 'unchanged' };
}

export function renderMantisImport() {
  const card = byId('mantisImportCard');
  card.classList.toggle('hidden', !store.mantisEnabled);
  byId('mantisImportLocked').classList.toggle('hidden', store.mantisEnabled);
  // Status im Kopf der (zugeklappten) Funktion sowie in der Einstellungen-Übersicht
  setSectionSummary('featureMantis', store.mantisEnabled ? 'Aktiviert' : 'Aus', store.mantisEnabled ? 'ok' : '');
  setSectionSummary('backupFeatures', store.mantisEnabled ? 'MantisX' : '');
  const preview = byId('mantisImportPreview');
  const loaded = Boolean(pending.sessions || pending.shots);
  preview.classList.toggle('hidden', !loaded);
  if (!loaded) return;

  byId('mantisImportFiles').replaceChildren(...[
    fileLine('Sessions', pending.sessions, rows => `${rows.length} Sessions`),
    fileLine('Schüsse', pending.shots, rows => `${rows.length} Schüsse`)
  ].map(text => Object.assign(document.createElement('div'), { textContent: text })));

  const hint = byId('mantisImportHint');
  const days = byId('mantisImportDays');
  const btn = byId('btnMantisImport');
  if (!pending.sessions) {
    hint.textContent = 'Die Datei …-sessions.csv fehlt noch (Übung, Art und Waffe stehen nur dort).';
    byId('mantisImportWeapons').replaceChildren();
    days.replaceChildren();
    btn.disabled = true;
    lastPlan = null;
    return;
  }
  const items = readMantisSessions(pending.sessions.rows, pending.shots ? pending.shots.rows : []);
  renderWeapons(items);
  lastPlan = planMantisImport(items, store.sessions, {
    // IDs aus gelöschten Einträgen (auch nach dem Leeren des Papierkorbs nicht erneut importieren)
    weaponFor, editorId: store.state.id || '', trash: store.trash, deletedIds: store.mantisDeletedIds
  });
  hint.textContent = (pending.shots ? '' : 'Ohne …-shots.csv: Score aus der Session-Liste, ohne Ziehzeiten und Fehlerbilder. ')
    + `Vorschau: ${describeMantisPlan(lastPlan.stats)}.`;
  days.replaceChildren(...lastPlan.days.slice().reverse().map(day => {
    const { head, detail, muted } = describeDay(day);
    const li = document.createElement('li');
    li.className = muted ? 'text-slate-500' : 'text-slate-300';
    const b = document.createElement('span');
    b.className = 'font-semibold';
    b.textContent = head;
    li.append(b, document.createTextNode(` – ${detail}`));
    return li;
  }));
  btn.disabled = !lastPlan.toWrite.length;
}

async function runImport() {
  if (!lastPlan || !lastPlan.toWrite.length) return;
  const { stats, toWrite } = lastPlan;
  try {
    await dbPutSessions(toWrite); // alles oder nichts
    await refreshSessionsFromDb();
    resetMantisImport();
    showToast(`MantisX importiert: ${describeMantisPlan(stats)}`);
  } catch (err) {
    console.error('MantisX-Import fehlgeschlagen:', err);
    showToast('Import fehlgeschlagen – es wurde nichts geändert.');
  }
}

export function bindMantisImportEvents() {
  byId('inputMantisCsv').addEventListener('change', async (e) => {
    await readFiles(e.target.files);
    e.target.value = ''; // dieselbe Datei erneut wählbar
  });
  byId('mantisImportWeapons').addEventListener('change', (e) => {
    const firearm = e.target.dataset && e.target.dataset.firearm;
    if (firearm === undefined) return;
    pending.weaponByFirearm.set(firearm, e.target.value);
    renderMantisImport();
  });
  byId('btnMantisImport').addEventListener('click', runImport);
  byId('btnMantisImportCancel').addEventListener('click', resetMantisImport);
}
