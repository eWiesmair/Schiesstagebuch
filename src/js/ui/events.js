// Navigation (Home, Kopfzeile, Ballistik-Einstieg) und Escape für die ganze App.
// Die Bedienelemente der einzelnen Bereiche verbindet jeder Bereich selbst (bind…Events, Liste in main.js).
import { store } from '../store.js';
import { loadMasterTemplate } from './masterShare.js';
import { bindBallisticsEvents } from './ballistics.js';
import { dismissTopModal } from './modal.js';
import { byId } from './dom.js';
import { registerView, switchView } from './router.js';
import { renderHomeView } from './home.js';
import { newRecord, openRecordEditor, recordBack } from './itemPage.js';
import { gotoMaster } from './master.js';
import { openCaptureFromHome, startNewSession } from './editorSession.js';

export function bindNavigationEvents() {
  registerView('home', { render: renderHomeView });
  // Navigation: Logo links oben -> Home-Screen, von dort in die Bereiche
  [
    ['btnHeaderHome', 'home'], ['homeTileLogbook', 'logbook'], ['homeRowLogbook', 'logbook'],
    ['homeTileMaster', 'master'], ['homeTileStats', 'stats'], ['homeTileProof', 'proof'],
    ['homeTileBackup', 'backup'], ['homeTrendLink', 'stats'], ['homeRecentAll', 'logbook']
  ].forEach(([id, view]) => byId(id).addEventListener('click', () => switchView(view)));
  byId('homeTileEditor').addEventListener('click', openCaptureFromHome);
  // Ballistik: ohne Kombination direkt zu Stammdaten → Kombinationen
  byId('homeTileBallistics').addEventListener('click', () => {
    if (store.customCombos.length) switchView('ballistics');
    else gotoMaster('combos');
  });
  // Kombination aus dem Rechner anlegen/bearbeiten: Datensatz-Seite im Bearbeiten-Modus, Zurück führt zum Rechner
  bindBallisticsEvents((comboId) => {
    if (comboId) openRecordEditor('combo', comboId);
    else newRecord('combo');
  }, () => switchView('backup:features', { openSection: 'backupFeatures' }));
  byId('homeAboutLink').addEventListener('click', () => {
    switchView('backup:about');
  });
  byId('btnHeaderNewSession').addEventListener('click', startNewSession);
  byId('btnLogbookNewSession').addEventListener('click', startNewSession);

  // Startseite, neue App ohne Wertungsmodi: Vorlage laden oder zu den Wertungsmodi
  byId('btnHomeLoadTemplate').addEventListener('click', loadMasterTemplate);
  byId('btnHomeCreateProfile').addEventListener('click', () => gotoMaster('profiles'));

  // Escape: oberstes offenes Fenster schließen (gleiche Reihenfolge wie die Zurück-Taste, ui/backButton.js);
  // ist keines offen, auf der Datensatz-Seite wie deren Zurück-Knopf (Formular → Details → Liste)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!dismissTopModal() && store.activeView === 'item') recordBack();
  });
}
