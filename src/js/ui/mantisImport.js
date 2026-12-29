// Einstellungen → Funktionen → Mantis DryFire: CSV-Import je Export, jeweils nur bei freigeschalteter Funktion:
// - „MantisX“ (Sensor): beide CSV-Dateien wählen, Waffe je MantisX-Waffe zuordnen, Vorschau je Tag, importieren.
// - „Laser Academy“ (Laser-Trockentraining): gleicher Ablauf, eigene Karte und eigene DryFire-Einträge (nie im selben
//   Eintrag wie MantisX-Sensor-Daten); unbekannte Scheiben werden vor dem Import gemeldet (Umgang: Schüsse mit Punkten,
//   Zeit und Rohlage werden trotzdem gespeichert), Tutorials standardmäßig übersprungen.
// Die Vorschau rechnet bei jedem Zeichnen mit dem aktuellen Stand (Einträge, Papierkorb, gelöschte IDs) –
// auch nach einem eingehenden Cloud-Abgleich oder Backup-Import bei offener Vorschau.
import { dbPutSessions } from '../core/db.js';
import { plural } from '../core/format.js';
import { findUnknownLaserTargets, readLaserSessions } from '../core/laserImport.js';
import { readMantisSessions } from '../core/mantisImport.js';
import { MANTIS_SOURCE_LABELS, parseMantisCsv } from '../core/sensorCsv.js';
import { describeImportDay, describeMantisPlan, matchMantisWeapon, planMantisImport } from '../core/sensorImportPlan.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { runImportWithUndo, showImportToast } from './importUndo.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { refreshSessionsFromDb } from './sessionStore.js';

/**
 * Eine Import-Karte; alles, was die beiden Programme unterscheidet, kommt als Angabe herein.
 * - source: Programm (MANTIS_SOURCE_LABELS); prefix: Präfix der Element-IDs (mantis | laser), Knöpfe
 *   btn<Name>Import(Cancel), Datei input<Name>Csv; feature: ID der Klapp-Karte unter Funktionen; enabled(): freigeschaltet
 * - read(sessionRows, shotRows): Sessions → Durchgänge
 * - needsShots: Hinweis, wenn die Schuss-Datei fehlt (Pflicht), sonst withoutShots: Hinweis vor der Vorschau
 * - extras (optional): { reset(), select(items), render(items|null), bind(render) } – eigene Auswahl und Anzeige
 *   zwischen Waffen und Vorschau; render(null) blendet sie aus
 */
function createCsvImport({ source, prefix, name, feature, enabled, read, needsShots = '', withoutShots = '', extras = null }) {
  const label = MANTIS_SOURCE_LABELS[source];
  const id = (part) => byId(`${prefix}${part}`);
  // Geladene Dateien ({ name, rows }) und gewählte Waffen (Name im Export → Waffen-ID, '' = ohne Waffe)
  const pending = { sessions: null, shots: null, weaponByFirearm: new Map() };
  let lastPlan = null;

  function reset() {
    pending.sessions = null;
    pending.shots = null;
    pending.weaponByFirearm = new Map();
    if (extras) extras.reset();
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
    const stop = (text) => {
      hint.textContent = text;
      id('ImportWeapons').replaceChildren();
      if (extras) extras.render(null);
      days.replaceChildren();
      btn.disabled = true;
      lastPlan = null;
    };
    if (!pending.sessions) return stop('Die Datei …-sessions.csv fehlt noch (Übung, Art und Waffe stehen nur dort).');
    if (needsShots && !pending.shots) return stop(needsShots);
    const all = read(pending.sessions.rows, pending.shots ? pending.shots.rows : []);
    const items = extras ? extras.select(all) : all;
    renderWeapons(items);
    if (extras) extras.render(all);
    lastPlan = planMantisImport(items, store.sessions, {
      // IDs aus gelöschten Einträgen (auch nach dem Leeren des Papierkorbs nicht erneut importieren)
      source, weaponFor, editorId: store.state.id || '', trash: store.trash, deletedIds: store.mantisDeletedIds
    });
    hint.textContent = (pending.shots ? '' : withoutShots)
      + `Vorschau: ${describeMantisPlan(lastPlan.stats)}.`;
    days.replaceChildren(...lastPlan.days.slice().reverse().map(day => {
      const { head, detail, muted } = describeImportDay(day);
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
      // Schnappschuss davor (E4): „Rückgängig“ im Hinweis und unter Daten & Sicherung → Wiederherstellen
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
    if (extras) extras.bind(render);
    byId(`btn${name}Import`).addEventListener('click', runImport);
    byId(`btn${name}ImportCancel`).addEventListener('click', reset);
  }

  return { reset, render, bind };
}

/**
 * Laser Academy: „Tutorials überspringen“ (nur wenn es Tutorials gibt, Standard an) und unbekannte Scheiben vor dem
 * Import melden (mit Umgang).
 */
function createLaserExtras() {
  let skipTutorials = true;
  const select = (all) => (skipTutorials ? all.filter(i => !i.tutorial) : all);

  function render(all) {
    const unknown = all ? findUnknownLaserTargets(select(all)) : [];
    const tutorials = all ? all.filter(i => i.tutorial).length : 0;
    byId('laserNewTargets').classList.toggle('hidden', !unknown.length);
    if (unknown.length) renderUnknownTargets(unknown);
    byId('laserTutorialsWrap').classList.toggle('hidden', !tutorials);
    byId('laserTutorialsLabel').textContent = `Tutorials überspringen (${tutorials})`;
    byId('inputLaserSkipTutorials').checked = skipTutorials;
  }

  function renderUnknownTargets(list) {
    const line = (textContent, props = {}) => Object.assign(document.createElement('div'), { textContent, ...props });
    byId('laserNewTargets').replaceChildren(
      line(list.length === 1 ? 'Neue Scheibe im Export' : `${list.length} neue Scheiben im Export`, { className: 'font-semibold text-gold-300' }),
      ...list.map(t => line(`Scheibe ${t.id}: aufgestellt in ${plural(t.sessions, 'Session', 'Sessions')} (${t.shots} Schüsse)`)),
      line('So wird importiert: Alle Schüsse werden mit Punkten, Zeit und Lage gespeichert. '
        + 'Die App kennt alle Scheiben, die die Laser Academy bisher anbietet – diese ist neu. Bitte die Kennung melden: '
        + 'Sobald sie eingebaut ist, erscheint sie samt Treffern auch für diesen Import.', { className: 'text-slate-300' })
    );
  }

  return {
    reset: () => { skipTutorials = true; },
    select,
    render,
    bind: (rerender) => byId('inputLaserSkipTutorials').addEventListener('change', (e) => {
      skipTutorials = e.target.checked;
      rerender();
    })
  };
}

const mantisImport = createCsvImport({
  source: 'mantisx', prefix: 'mantis', name: 'Mantis', feature: 'featureMantis', enabled: () => store.mantisEnabled,
  read: readMantisSessions,
  withoutShots: 'Ohne …-shots.csv: Score aus der Session-Liste, ohne Ziehzeiten, Fehlerbilder und Einzelschüsse. '
});
const laserImport = createCsvImport({
  source: 'laser', prefix: 'laser', name: 'Laser', feature: 'featureLaser', enabled: () => store.laserEnabled,
  read: readLaserSessions,
  needsShots: 'Die Datei …-shots.csv fehlt noch (Schüsse, Punkte und Trefferlagen stehen nur dort).',
  extras: createLaserExtras()
});

// Kopf des Hauptpunkts „Mantis DryFire“: aktiviert, sobald eine der beiden Funktionen an ist
function renderDryFireSummary() {
  const on = store.mantisEnabled || store.laserEnabled;
  setSectionSummary('featureDryFire', on ? 'Aktiviert' : 'Aus', on ? 'ok' : '');
}

export function renderMantisImport() {
  mantisImport.render();
  renderDryFireSummary();
}

export function renderLaserImport() {
  laserImport.render();
  renderDryFireSummary();
}

export function bindMantisImportEvents() {
  mantisImport.bind();
  laserImport.bind();
}
