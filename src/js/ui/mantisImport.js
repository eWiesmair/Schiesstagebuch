// Einstellungen → Funktionen: CSV-Import je Export, jeweils nur bei freigeschalteter Funktion:
// - „MantisX“ (Sensor): beide CSV-Dateien wählen, Waffe je MantisX-Waffe zuordnen, Vorschau je Tag, importieren.
// - „Laser Academy“ (Laser-Trockentraining): gleicher Ablauf, eigene Karte und eigene DryFire-Einträge (nie im selben
//   Eintrag wie MantisX-Sensor-Daten); unbekannte Scheiben werden vor dem Import gemeldet (Umgang: Schüsse mit Punkten,
//   Zeit und Rohlage werden trotzdem gespeichert), Tutorials standardmäßig übersprungen.
// Die Vorschau rechnet bei jedem Zeichnen mit dem aktuellen Stand (Einträge, Papierkorb, gelöschte IDs) –
// auch nach einem eingehenden Cloud-Abgleich oder Backup-Import bei offener Vorschau.
import { dbPutSessions } from '../core/db.js';
import { formatShortDate } from '../core/format.js';
import {
  describeMantisPlan, MANTIS_SOURCE_LABELS, matchMantisWeapon, parseMantisCsv, planMantisImport, readMantisSessions
} from '../core/mantisImport.js';
import { findUnknownLaserTargets, readLaserSessions } from '../core/laserImport.js';
import { SESSION_TYPES } from '../core/constants.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { runImportWithUndo, showImportToast } from './importUndo.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { refreshSessionsFromDb } from './sessions.js';

/**
 * Eine Import-Karte. ids: Präfix der Element-IDs (mantis | laser), Knöpfe btn<Name>Import(Cancel), Datei input<Name>Csv.
 * enabled(): Funktion freigeschaltet (Store); feature: ID der Klapp-Karte unter Funktionen.
 */
function createCsvImport({ source, prefix, name, feature, enabled }) {
  const label = MANTIS_SOURCE_LABELS[source];
  const id = (part) => byId(`${prefix}${part}`);
  // Geladene Dateien ({ name, rows }) und gewählte Waffen (Name im Export → Waffen-ID, '' = ohne Waffe)
  const pending = { sessions: null, shots: null, weaponByFirearm: new Map(), skipTutorials: true };
  let lastPlan = null;

  function reset() {
    pending.sessions = null;
    pending.shots = null;
    pending.weaponByFirearm = new Map();
    pending.skipTutorials = true;
    lastPlan = null;
    render();
  }

  async function readFiles(fileList) {
    for (const file of [...(fileList || [])]) {
      let parsed = null;
      try { parsed = parseMantisCsv(await file.text()); } catch (err) { console.error(`${label}-CSV:`, err); }
      if (!parsed) { showToast(`Keine CSV von ${label}: ${file.name}`); continue; }
      if (parsed.source !== source) {
        const other = MANTIS_SOURCE_LABELS[parsed.source];
        showToast(`${file.name} stammt aus ${other} – bitte unter „${other}“ importieren.`);
        continue;
      }
      pending[parsed.kind] = { name: file.name, rows: parsed.rows };
    }
    render();
  }

  const weaponFor = (firearm) => {
    const wid = pending.weaponByFirearm.get(firearm);
    return wid ? store.customWeapons.find(w => w.id === wid) || null : null;
  };

  const fileLine = (text, file, count) => (file ? `${text}: ${file.name} (${count(file.rows)})` : `${text}: fehlt`);

  function renderWeapons(items) {
    const wrap = id('ImportWeapons');
    const firearms = [...new Set(items.map(i => i.firearm))];
    wrap.replaceChildren(...firearms.map(firearm => {
      if (!pending.weaponByFirearm.has(firearm)) {
        const match = matchMantisWeapon(store.customWeapons, firearm);
        pending.weaponByFirearm.set(firearm, match ? match.id : '');
      }
      const row = document.createElement('label');
      row.className = 'grid grid-cols-[1fr_1.2fr] items-center gap-2';
      const span = document.createElement('span');
      span.className = 'min-w-0 truncate text-[11px] text-slate-300';
      span.textContent = firearm || `Ohne Waffe in ${label}`;
      const select = document.createElement('select');
      select.dataset.firearm = firearm;
      select.className = 'min-w-0 px-2 py-1.5 rounded-lg bg-tactical-900 border border-white/15 text-xs text-white';
      select.setAttribute('aria-label', `Waffe für ${firearm || 'Sessions ohne Waffe'}`);
      select.append(new Option('– ohne Waffe –', ''), ...store.customWeapons.map(w => new Option(w.name, w.id)));
      select.value = pending.weaponByFirearm.get(firearm) || '';
      row.append(span, select);
      return row;
    }));
  }

  /**
   * Laser Academy: unbekannte Scheiben vor dem Import melden (mit Umgang) und „Tutorials überspringen“ (nur wenn es
   * Tutorials gibt). unknown = null → beides ausgeblendet.
   */
  function renderLaserExtras(unknown, tutorials) {
    if (source !== 'laser') return;
    const box = byId('laserNewTargets');
    const list = unknown || [];
    box.classList.toggle('hidden', !list.length);
    if (list.length) {
      const head = document.createElement('div');
      head.className = 'font-semibold text-gold-300';
      head.textContent = list.length === 1 ? 'Neue Scheibe im Export' : `${list.length} neue Scheiben im Export`;
      const lines = list.map(t => Object.assign(document.createElement('div'), {
        textContent: `Scheibe ${t.id}: aufgestellt in ${t.sessions} ${t.sessions === 1 ? 'Session' : 'Sessions'} (${t.shots} Schüsse)`
      }));
      const how = document.createElement('div');
      how.className = 'text-slate-300';
      how.textContent = 'So wird importiert: Alle Schüsse werden mit Punkten, Zeit und Lage gespeichert. '
        + 'Die App kennt alle Scheiben, die die Laser Academy bisher anbietet – diese ist neu. Bitte die Kennung melden: '
        + 'Sobald sie eingebaut ist, erscheint sie samt Treffern auch für diesen Import.';
      box.replaceChildren(head, ...lines, how);
    }
    byId('laserTutorialsWrap').classList.toggle('hidden', !(unknown && tutorials));
    byId('laserTutorialsLabel').textContent = `Tutorials überspringen (${tutorials})`;
    byId('inputLaserSkipTutorials').checked = pending.skipTutorials;
  }

  function render() {
    const on = enabled();
    id('ImportCard').classList.toggle('hidden', !on);
    id('ImportLocked').classList.toggle('hidden', on);
    // Status im Kopf der (zugeklappten) Funktion
    setSectionSummary(feature, on ? 'Aktiviert' : 'Aus', on ? 'ok' : '');
    const preview = id('ImportPreview');
    const loaded = Boolean(pending.sessions || pending.shots);
    preview.classList.toggle('hidden', !loaded);
    if (!loaded) return;

    id('ImportFiles').replaceChildren(...[
      fileLine('Sessions', pending.sessions, rows => `${rows.length} Sessions`),
      fileLine('Schüsse', pending.shots, rows => `${rows.length} Schüsse`)
    ].map(text => Object.assign(document.createElement('div'), { textContent: text })));

    const hint = id('ImportHint');
    const days = id('ImportDays');
    const btn = byId(`btn${name}Import`);
    const laser = source === 'laser';
    const stop = (text) => {
      hint.textContent = text;
      id('ImportWeapons').replaceChildren();
      renderLaserExtras(null, 0);
      days.replaceChildren();
      btn.disabled = true;
      lastPlan = null;
    };
    if (!pending.sessions) return stop('Die Datei …-sessions.csv fehlt noch (Übung, Art und Waffe stehen nur dort).');
    if (laser && !pending.shots) return stop('Die Datei …-shots.csv fehlt noch (Schüsse, Punkte und Trefferlagen stehen nur dort).');
    const all = laser
      ? readLaserSessions(pending.sessions.rows, pending.shots.rows)
      : readMantisSessions(pending.sessions.rows, pending.shots ? pending.shots.rows : []);
    const tutorials = laser ? all.filter(i => i.tutorial).length : 0;
    const items = laser && pending.skipTutorials ? all.filter(i => !i.tutorial) : all;
    renderWeapons(items);
    renderLaserExtras(laser ? findUnknownLaserTargets(items) : null, tutorials);
    lastPlan = planMantisImport(items, store.sessions, {
      // IDs aus gelöschten Einträgen (auch nach dem Leeren des Papierkorbs nicht erneut importieren)
      source, weaponFor, editorId: store.state.id || '', trash: store.trash, deletedIds: store.mantisDeletedIds
    });
    hint.textContent = (pending.shots ? '' : 'Ohne …-shots.csv: Score aus der Session-Liste, ohne Ziehzeiten, Fehlerbilder und Einzelschüsse. ')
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
      // Schnappschuss davor (E4): „Rückgängig“ im Hinweis und unter Daten & Sicherung → Importieren
      const undo = await runImportWithUndo(label, async () => {
        await dbPutSessions(toWrite); // alles oder nichts
        await refreshSessionsFromDb();
      }, { trashNew: false }); // Rückgängig entfernt neue Einträge ohne Papierkorb: dieselbe CSV bleibt importierbar
      reset();
      showImportToast(`${label} importiert: ${describeMantisPlan(stats)}`, undo);
    } catch (err) {
      console.error(`${label}-Import fehlgeschlagen:`, err);
      showToast('Import fehlgeschlagen – es wurde nichts geändert.');
    }
  }

  function bind() {
    byId(`input${name}Csv`).addEventListener('change', async (e) => {
      await readFiles(e.target.files);
      e.target.value = ''; // dieselbe Datei erneut wählbar
    });
    id('ImportWeapons').addEventListener('change', (e) => {
      const firearm = e.target.dataset && e.target.dataset.firearm;
      if (firearm === undefined) return;
      pending.weaponByFirearm.set(firearm, e.target.value);
      render();
    });
    if (source === 'laser') {
      byId('inputLaserSkipTutorials').addEventListener('change', (e) => {
        pending.skipTutorials = e.target.checked;
        render();
      });
    }
    byId(`btn${name}Import`).addEventListener('click', runImport);
    byId(`btn${name}ImportCancel`).addEventListener('click', reset);
  }

  return { reset, render, bind };
}

function describeDay(day) {
  const type = SESSION_TYPES[day.sessionType].label;
  const head = `${formatShortDate(day.date)} · ${type}${day.weaponName ? ` · ${day.weaponName}` : ''}`;
  const runs = (n) => `${n} ${n === 1 ? 'Durchgang' : 'Durchgänge'}`;
  const detail = [];
  if (day.action === 'blocked') detail.push('im Editor offen – erst speichern oder schließen');
  else if (day.action === 'filled') detail.push('schon importiert');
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
  const atRuns = (n) => `${n} ${n === 1 ? 'Durchgang' : 'Durchgängen'}`;
  if (day.filled) detail.push(`Einzelschüsse bei ${atRuns(day.filled)} nachgetragen`);
  if (day.fillBlocked) detail.push(`Einzelschüsse bei ${atRuns(day.fillBlocked)} nicht nachgetragen (im Editor offen)`);
  return { head, detail: detail.join(', '), muted: day.action === 'unchanged' };
}

const mantisImport = createCsvImport({ source: 'mantisx', prefix: 'mantis', name: 'Mantis', feature: 'featureMantis', enabled: () => store.mantisEnabled });
const laserImport = createCsvImport({ source: 'laser', prefix: 'laser', name: 'Laser', feature: 'featureLaser', enabled: () => store.laserEnabled });

export const resetMantisImport = () => mantisImport.reset();
export const renderMantisImport = () => mantisImport.render();
export const resetLaserImport = () => laserImport.reset();
export const renderLaserImport = () => laserImport.render();

export function bindMantisImportEvents() {
  mantisImport.bind();
  laserImport.bind();
}
