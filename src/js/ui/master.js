// Stammdaten-Ansicht: Waffen, Munition, Schießstände und Wertungsmodi.
// Die einzelnen Bereiche liegen in master/ (Munition in ammo.js).
import { bindAmmoFormEvents, renderAmmoFormDatalists, renderAmmoList } from './ammo.js';
import { byId } from './dom.js';
import { switchView } from './editor.js';
import { bindProfileEvents, renderProfileList } from './master/profiles.js';
import { bindRangeEvents, renderRangeList } from './master/ranges.js';
import { bindWeaponEvents, renderWeaponList } from './master/weapons.js';

export function renderMasterView() {
  renderWeaponList();
  renderAmmoList();
  renderRangeList();
  renderProfileList();
  renderAmmoFormDatalists();
}

// Aus der Aktivität direkt zum passenden Stammdaten-Bereich springen
export function gotoMaster(section) {
  switchView('master');
  const id = { weapons: 'masterWeapons', ammo: 'masterAmmo', ranges: 'masterRanges', profiles: 'masterProfiles' }[section];
  const el = id && byId(id);
  if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

export function bindMasterEvents() {
  bindWeaponEvents();
  bindRangeEvents();
  bindProfileEvents();
  bindAmmoFormEvents();
  document.querySelectorAll('.goto-master-btn').forEach(btn => btn.addEventListener('click', () => gotoMaster(btn.dataset.gotoMaster)));
}
