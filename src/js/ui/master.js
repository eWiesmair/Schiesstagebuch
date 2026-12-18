// Stammdaten-Ansicht: Waffen, Munition, Optiken und Kombinationen (Ballistik), Schießstände, Scheiben, Laser-Scheiben, Wertungsmodi, Schütze und Vereine.
// Die einzelnen Bereiche liegen in master/ (Munition in ammo.js).
import { bindAmmoFormEvents, renderAmmoFormDatalists, renderAmmoList } from './master/ammo.js';
import { byId } from './dom.js';
import { switchView } from './editor.js';
import { bindMasterSections, expandMasterSection } from './master/common.js';
import { bindPeopleEvents, renderClubList, renderShooterView } from './master/people.js';
import { renderLaserTargetList } from './master/laserTargets.js';
import { bindProfileEvents, renderProfileList } from './master/profiles.js';
import { bindRangeEvents, renderRangeList } from './master/ranges.js';
import { bindTargetEvents, renderTargetList } from './master/targets.js';
import { bindWeaponEvents, renderWeaponList } from './master/weapons.js';
import { bindComboEvents } from './master/combos.js';
import { bindOpticEvents, renderBallisticsUI } from './master/optics.js';

export function renderMasterView() {
  renderWeaponList();
  renderAmmoList();
  renderBallisticsUI(); // Optiken und Ballistik-Angaben (nur mit Funktion „Ballistik“)
  renderRangeList();
  renderTargetList();
  renderLaserTargetList();
  renderProfileList();
  renderShooterView();
  renderClubList();
  renderAmmoFormDatalists();
}

// Aus der Aktivität direkt zum passenden Stammdaten-Bereich springen
export function gotoMaster(section) {
  switchView('master');
  const id = { weapons: 'masterWeapons', ammo: 'masterAmmo', ranges: 'masterRanges', targets: 'masterTargets', profiles: 'masterProfiles', shooter: 'masterShooter', clubs: 'masterClubs', optics: 'masterOptics', combos: 'masterCombos' }[section];
  const el = id && byId(id);
  if (el) expandMasterSection(id);
  if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

export function bindMasterEvents() {
  bindMasterSections();
  bindWeaponEvents();
  bindRangeEvents();
  bindTargetEvents();
  bindProfileEvents();
  bindPeopleEvents();
  bindAmmoFormEvents();
  bindOpticEvents();
  bindComboEvents();
  document.querySelectorAll('.goto-master-btn').forEach(btn => btn.addEventListener('click', () => gotoMaster(btn.dataset.gotoMaster)));
}
