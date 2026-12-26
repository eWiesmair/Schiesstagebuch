// Startseite einer leeren App: Auswahl, wie man beginnt (Daten holen oder neu anfangen). Die Startseite selbst erscheint, sobald
// etwas angelegt ist oder nach „Leer starten“ (gilt bis zum nächsten Öffnen, Nutzer 2026-12-26). Die Punkte führen zu den bestehenden Wegen in den Einstellungen.
import { isAppEmpty } from '../core/welcome.js';
import { store } from '../store.js';
import { getCloudContext } from './cloud.js';
import { loadDemo } from './demo.js';
import { byId } from './dom.js';
import { loadMasterTemplate } from './masterShare.js';
import { refreshView, switchView } from './router.js';

let done = false; // „Leer starten“ gewählt; nicht gespeichert: solange die App leer ist, kommt die Auswahl beim nächsten Öffnen wieder

export function renderWelcome() {
  const visible = !done && !store.demoActive && isAppEmpty(store);
  byId('homeWelcome').classList.toggle('hidden', !visible);
  byId('homeContent').classList.toggle('hidden', visible);
  byId('btnWelcomeCloud').classList.toggle('hidden', getCloudContext().step === 'unavailable'); // lokale HTML-Datei
}

function startEmpty() {
  done = true;
  refreshView('home');
  window.scrollTo(0, 0);
}

export function bindWelcomeEvents() {
  byId('btnWelcomeGithub').addEventListener('click', () => switchView('backup:github'));
  byId('btnWelcomeCloud').addEventListener('click', () => switchView('backup:cloud', { openSection: 'backupCloud' }));
  byId('btnWelcomeFile').addEventListener('click', () => byId('inputImportJson').click());
  byId('btnWelcomeTemplate').addEventListener('click', loadMasterTemplate);
  byId('btnWelcomeDemo').addEventListener('click', loadDemo);
  byId('btnWelcomeEmpty').addEventListener('click', startEmpty);
}
