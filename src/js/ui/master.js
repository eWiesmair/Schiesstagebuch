// Stammdaten-Ansicht: Waffen, Munition, Optiken, Absehen und Kombinationen (Ballistik), Schießstände, Scheiben, Laser-Scheiben, Wertungsmodi, Scheibenkarten, Kürzel, Schütze und Vereine.
// Die einzelnen Bereiche liegen in master/ (Munition in ammo.js); jede Liste meldet sich dort an (registerMasterKind),
// gezeichnet wird über master/common.js (rerenderMaster: Liste und alles, was ihre Daten mitbenutzt).
import { store } from '../store.js';
import { bindAmmoFormEvents, renderAmmoFormDatalists } from './master/ammo.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { renderAllEditorUI } from './editor.js';
import { registerView, switchView } from './router.js';
import { bindMasterSections, expandMasterSection, registerRenderer, renderMasterLists } from './master/common.js';
import { bindPeopleEvents, renderShooterView } from './master/people.js';
import { renderLaserTargetList } from './master/laserTargets.js';
import { bindProfileEvents } from './master/profiles.js';
import { bindRangeEvents } from './master/ranges.js';
import { bindTargetEvents } from './master/targets.js';
import { bindWeaponEvents, renderWeaponBarrels } from './master/weapons.js';
import { bindCardEvents } from './master/cards.js';
import { bindCodeEvents } from './master/codes.js';
import { bindComboEvents, closeComboForm } from './master/combos.js';
import { bindOpticEvents, closeOpticForm } from './master/optics.js';
import { bindReticleMasterEvents, closeReticleForm } from './master/reticles.js';
import { renderWatchCopy } from './ballistics/watchCopy.js';

// Schalter und Bereiche der Funktion „Ballistik“ (Optiken, Absehen, Kombinationen, Ballistik-Block der Munition)
function renderBallisticsSwitch() {
  const on = store.ballisticsEnabled;
  setSectionSummary('featureBallistics', on ? 'An' : 'Aus', on ? 'ok' : '');
  byId('toggleBallistics').checked = on;
  byId('masterOptics').classList.toggle('hidden', !on);
  byId('masterReticles').classList.toggle('hidden', !on);
  byId('masterCombos').classList.toggle('hidden', !on);
  byId('ammoFormBallistics').classList.toggle('hidden', !on);
  byId('settingsRow-feature-optic-ki').classList.toggle('hidden', !on);
  if (!on) { closeOpticForm(); closeReticleForm(); closeComboForm(); }
  renderWatchCopy();
}

/** Funktion „Ballistik“ umgeschaltet: Bereiche ein-/ausblenden, Listen mit Ballistik-Angaben neu zeichnen */
export function renderBallisticsUI() {
  renderBallisticsSwitch();
  renderWeaponBarrels(); // Laufdaten im offenen Formular
  renderMasterLists(['customOptics', 'customReticles', 'customCombos', 'customWeapons', 'customAmmo']);
}

export function renderMasterView() {
  renderBallisticsSwitch();
  renderMasterLists(); // jede Liste einmal
  renderLaserTargetList();
  renderShooterView();
  renderAmmoFormDatalists();
}

// Aus dem Eintrag direkt zum passenden Stammdaten-Bereich springen
export function gotoMaster(section) {
  switchView('master');
  const id = { weapons: 'masterWeapons', ammo: 'masterAmmo', ranges: 'masterRanges', targets: 'masterTargets', profiles: 'masterProfiles', shooter: 'masterShooter', clubs: 'masterClubs', optics: 'masterOptics', reticles: 'masterReticles', combos: 'masterCombos', cards: 'masterCards', codes: 'masterCodes' }[section];
  const el = id && byId(id);
  if (el) expandMasterSection(id);
  if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

export function bindMasterEvents() {
  registerView('master', { render: renderMasterView });
  registerRenderer('editor', renderAllEditorUI); // Auswahl im Eintrag (Waffe, Munition, Stand, Wertung)
  bindMasterSections();
  bindWeaponEvents();
  bindRangeEvents();
  bindTargetEvents();
  bindProfileEvents();
  bindPeopleEvents();
  bindAmmoFormEvents();
  bindOpticEvents();
  bindReticleMasterEvents();
  bindComboEvents();
  bindCardEvents();
  bindCodeEvents();
  document.querySelectorAll('.goto-master-btn').forEach(btn => btn.addEventListener('click', () => gotoMaster(btn.dataset.gotoMaster)));
}
