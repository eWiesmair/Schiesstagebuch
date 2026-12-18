// Navigation (Home, Kopfzeile, Ballistik-Einstieg) und Escape für die ganze App.
// Die Bedienelemente der einzelnen Bereiche verbindet jeder Bereich selbst (bind…Events, Liste in main.js).
import { store } from '../store.js';
import { closeAmmoForm } from './master/ammo.js';
import { loadMasterTemplate } from './backup.js';
import { bindBallisticsEvents } from './ballistics.js';
import { closeTopOverlay } from './backButton.js';
import { byId } from './dom.js';
import { switchView } from './editor.js';
import { gotoMaster } from './master.js';
import { closeComboForm, openComboForm } from './master/combos.js';
import { closeOpticForm } from './master/optics.js';
import { closeClubForm, closeShooterForm } from './master/people.js';
import { closeProfileForm } from './master/profiles.js';
import { closeRangeForm } from './master/ranges.js';
import { closeTargetForm } from './master/targets.js';
import { closeWeaponForm } from './master/weapons.js';
import { closeAuthorityForm } from './proof.js';
import { openCaptureFromHome, startNewSession } from './sessions.js';

export function bindNavigationEvents() {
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
  bindBallisticsEvents((comboId) => {
    gotoMaster('combos');
    openComboForm(comboId || null);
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
  // ist keines offen, die offenen Formulare der aktuellen Ansicht
  const VIEW_FORMS = {
    master: [['weaponForm', closeWeaponForm], ['ammoForm', closeAmmoForm], ['opticForm', closeOpticForm], ['comboForm', closeComboForm],
      ['rangeForm', closeRangeForm], ['targetForm', closeTargetForm], ['profileForm', closeProfileForm], ['shooterForm', closeShooterForm],
      ['clubForm', closeClubForm]],
    proof: [['authorityForm', closeAuthorityForm]]
  };
  const closeOpenForms = () => (VIEW_FORMS[store.activeView] || []).forEach(([id, close]) => {
    if (!byId(id).classList.contains('hidden')) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!closeTopOverlay()) closeOpenForms();
  });
}
