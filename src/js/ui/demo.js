// Demo-Daten: laden (Einstellungen → Daten & Sicherung → Vorlage und Demo-Daten und Startseite der leeren App), Hinweis (dort und auf der Startseite), Entfernen.
// Nur in einer leeren App ohne Cloud; solange sie geladen sind, ist der Cloud-Abgleich gesperrt (ui/cloud.js).
// Entfernen löscht alles auf diesem Gerät, auch selbst Angelegtes und Importiertes (Nutzer, 2026-12-25).
// Danach startet die App jeweils neu: Laden und Neuzeichnen laufen wie beim normalen Start.
import { getDemoUrl } from '../core/appinfo.js';
import { CLOUD_CONFIG_META_KEY } from '../core/cloudSetup.js';
import { DEMO_META_KEY, IMPORT_UNDO_META_KEY } from '../core/constants.js';
import { dbClearAll, dbDeleteMeta, dbGetAllSessions, dbGetMeta, dbPutSessionsAndMeta } from '../core/db.js';
import { buildDemoData, demoBlockedReason, isDemoFile } from '../core/demo.js';
import { getTodayIso } from '../core/model.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { clearDraft } from './draft.js';

const LOAD_BUTTONS = ['btnLoadDemo', 'btnWelcomeDemo'];

export async function loadDemoState() {
  store.demoActive = Boolean(await dbGetMeta(DEMO_META_KEY, null));
}

// Einträge und Cloud-Verbindung frisch aus der Datenbank (ein anderer Tab kann inzwischen gespeichert haben)
async function blockedReason() {
  return demoBlockedReason({ ...store, sessions: await dbGetAllSessions(), cloud: await dbGetMeta(CLOUD_CONFIG_META_KEY, null) });
}

function restart() {
  store.isDirty = false; // sonst fragt der Browser beim Neuladen nach
  clearDraft();
  location.reload();
}

/** Seite „Vorlage und Demo-Daten“: Knopf mit Begründung, falls gesperrt; solange geladen: Hinweis mit „Entfernen“. */
export async function renderDemoImport() {
  byId('demoImportBox').classList.toggle('hidden', !store.demoActive);
  byId('btnLoadDemo').classList.toggle('hidden', store.demoActive);
  byId('demoText').classList.toggle('hidden', store.demoActive);
  const reason = store.demoActive ? '' : await blockedReason();
  byId('btnLoadDemo').disabled = Boolean(reason);
  byId('demoBlockedHint').textContent = reason;
  byId('demoBlockedHint').classList.toggle('hidden', !reason);
}

async function fetchDemo() {
  if (navigator.onLine === false) return showToast('Zum Laden der Demo-Daten ist eine Internetverbindung erforderlich.');
  try {
    const res = await fetch(getDemoUrl(location), { cache: 'no-store' });
    if (!res.ok) return showToast(res.status === 404 ? 'Keine Demo-Daten verfügbar.' : 'Demo-Daten konnten nicht geladen werden.');
    const parsed = await res.json();
    return isDemoFile(parsed) ? parsed : showToast('Demo-Daten sind ungültig.');
  } catch (err) {
    console.warn('Demo-Daten nicht geladen:', err);
    return showToast('Zum Laden der Demo-Daten ist eine Internetverbindung erforderlich.');
  }
}

export async function loadDemo() {
  LOAD_BUTTONS.forEach(id => { byId(id).disabled = true; });
  try {
    const parsed = await fetchDemo();
    if (!parsed) return;
    const reason = await blockedReason(); // inzwischen etwas angelegt oder die Cloud verbunden
    if (reason) return showToast(`Demo-Daten: ${reason}`);
    const loadedAt = new Date().toISOString();
    const { sessions, meta } = buildDemoData(parsed, getTodayIso(), loadedAt);
    await dbPutSessionsAndMeta(sessions, { ...meta, [DEMO_META_KEY]: { loadedAt } });
    await dbDeleteMeta(IMPORT_UNDO_META_KEY); // „Rückgängig“ einer vorher geladenen Vorlage passt nicht mehr
    restart();
  } catch (err) {
    console.error('Demo-Daten nicht gespeichert:', err);
    showToast('Demo-Daten konnten nicht gespeichert werden.');
  } finally {
    byId('btnWelcomeDemo').disabled = false;
    await renderDemoImport();
  }
}

function confirmRemoveDemo() {
  openConfirm(
    'Demo-Daten entfernen?',
    'Alle Daten auf diesem Gerät werden gelöscht, auch eigene und importierte Einträge, Stammdaten und Einstellungen. Dieser Vorgang lässt sich nicht rückgängig machen.',
    async () => {
      try {
        await dbClearAll();
        restart();
      } catch (err) {
        console.error('Demo-Daten nicht entfernt:', err);
        showToast('Die Demo-Daten konnten nicht entfernt werden.');
      }
    },
    { okLabel: 'Alles löschen' }
  );
}

export function bindDemoEvents() {
  byId('btnLoadDemo').addEventListener('click', loadDemo);
  byId('btnRemoveDemo').addEventListener('click', confirmRemoveDemo);
  byId('btnHomeRemoveDemo').addEventListener('click', confirmRemoveDemo);
}
