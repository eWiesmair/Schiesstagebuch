// Unterseite der Einstellungen von irgendwo öffnen und sich merken, woher man kam („Zurück“ bei Seiten mit anywhere in ui/settingsNav.js).
// Eigene Datei, damit auch Module, die settingsNav selbst einbindet, ohne Import-Kreis hierher verweisen können.
import { store } from '../store.js';
import { switchView } from './router.js';

const ORIGINS = ['backup', 'home', 'master', 'appointments']; // nur Ansichten, in die man ohne Verlust zurückspringt
const cameFrom = new Map(); // Seite → Ansicht, von der aus sie zuletzt geöffnet wurde (Name für switchView)

export function openSettings(page) {
  const { activeView } = store;
  const openPage = { backup: store.settingsPage, master: store.masterPage }[activeView];
  const from = openPage ? `${activeView}:${openPage}` : activeView;
  if (from !== `backup:${page}`) {
    if (ORIGINS.includes(activeView)) cameFrom.set(page, from); else cameFrom.delete(page);
  }
  switchView(`backup:${page}`);
}

/** Ansicht, von der aus die Seite geöffnet wurde, oder '' */
export const settingsOrigin = (page) => cameFrom.get(page) || '';

/** „Zurück“ ist benutzt: vergessen, sonst liefen zwei Seiten, die aufeinander verweisen, im Kreis */
export const forgetOrigin = (page) => cameFrom.delete(page);
