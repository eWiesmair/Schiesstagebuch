// Startseite einer leeren App: Auswahl, wie man beginnt (Daten holen oder neu anfangen). Die Startseite selbst erscheint, sobald
// etwas angelegt ist oder nach „Leer starten“. Die Punkte führen zu den bestehenden Wegen in den Einstellungen.
import { WELCOME_DONE_META_KEY } from '../core/constants.js';
import { dbGetMeta, dbSetMeta } from '../core/db.js';
import { isAppEmpty } from '../core/welcome.js';
import { store } from '../store.js';
import { getCloudContext } from './cloud.js';
import { loadDemo } from './demo.js';
import { byId } from './dom.js';
import { loadMasterTemplate } from './masterShare.js';
import { refreshView, switchView } from './router.js';

let done = false; // „Leer starten“ gewählt (je Gerät)

export async function loadWelcomeState() {
  done = Boolean(await dbGetMeta(WELCOME_DONE_META_KEY, false));
}

export function renderWelcome() {
  const visible = !done && !store.demoActive && isAppEmpty(store);
  byId('homeWelcome').classList.toggle('hidden', !visible);
  byId('homeContent').classList.toggle('hidden', visible);
  byId('btnWelcomeCloud').classList.toggle('hidden', getCloudContext().step === 'unavailable'); // lokale HTML-Datei
}

async function startEmpty() {
  done = true;
  refreshView('home');
  window.scrollTo(0, 0);
  await dbSetMeta(WELCOME_DONE_META_KEY, true);
}

export function bindWelcomeEvents() {
  byId('btnWelcomeGithub').addEventListener('click', () => switchView('backup:github'));
  byId('btnWelcomeCloud').addEventListener('click', () => switchView('backup:cloud', { openSection: 'backupCloud' }));
  byId('btnWelcomeFile').addEventListener('click', () => byId('inputImportJson').click());
  byId('btnWelcomeTemplate').addEventListener('click', loadMasterTemplate);
  byId('btnWelcomeDemo').addEventListener('click', loadDemo);
  byId('btnWelcomeEmpty').addEventListener('click', startEmpty);
}
