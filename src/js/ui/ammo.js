// Munition: Auswahl im Setup der Aktivität (Liste & Formular in den Stammdaten: master/ammo.js).
import { describeAmmoDetails, findAmmoForState, normalizeCaliber } from '../core/ammo.js';
import { getAmmoForWeapon as selectAmmoForWeapon, sortAmmo } from '../core/masterdata.js';
import { store } from '../store.js';
import { addCurrentOption, addOption, byId, CURRENT_OPTION, fillSelect } from './dom.js';
import { markDirty } from './draft.js';
import { renderDatalists } from './editor.js';
import { persist } from './persist.js';

/* ---------- Munitions-Datensätze: Auswahl und Kaliber-Filter ---------- */
// Munition der aktuellen Aktivität (über die ID, ältere Einträge über die Bezeichnung)
const currentAmmo = () => findAmmoForState(store.customAmmo, store.state);

export function getSortedAmmo() {
  return sortAmmo(store.customAmmo);
}

// Gruppiert (bereits sortierte) Datensätze nach Kaliber: [{ caliber, items }]
export function groupAmmoByCaliber(list) {
  const groups = [];
  const byKey = new Map();
  list.forEach(a => {
    const key = normalizeCaliber(a.caliber);
    if (!byKey.has(key)) {
      const g = { caliber: a.caliber || 'Ohne Kaliber', items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    byKey.get(key).items.push(a);
  });
  return groups;
}

export async function persistCustomAmmo() {
  await persist('customAmmo', store.customAmmo);
  renderDatalists();
}

// Munition der Aktivität setzen (null = keine)
export function selectAmmoById(id) {
  const rec = id ? store.customAmmo.find(a => a.id === id) : null;
  if (id && !rec) return;
  const next = rec ? rec.name : '';
  const nextId = rec ? rec.id : '';
  if (store.state.ammo !== next || store.state.ammoId !== nextId) {
    store.state.ammo = next;
    store.state.ammoId = nextId;
    markDirty();
  }
  renderAmmoPresetsUI();
}

const getAmmoForWeapon = () => selectAmmoForWeapon(store.customAmmo, store.customWeapons, store.state);

// Nach einem Waffenwechsel: Munition aus den Stammdaten, die nicht zum neuen Kaliber passt, entfernen
export function clearMismatchedAmmo() {
  const current = currentAmmo();
  if (!current) return;
  const { filtered, list } = getAmmoForWeapon();
  if (filtered && !list.some(a => a.id === current.id)) {
    store.state.ammo = '';
    store.state.ammoId = '';
  }
}

// Auswahlliste im Setup: nur Munition, die zur gewählten Waffe passt
export function renderAmmoPresetsUI() {
  const { weaponCaliber, filtered, list } = getAmmoForWeapon();
  const current = currentAmmo();
  const currentName = (store.state.ammo || '').trim();
  const total = store.customAmmo.length;

  const select = byId('selectAmmoPreset');
  fillSelect(select, [], { first: ['', !total
    ? '— Noch keine Munition in den Stammdaten —'
    : (list.length ? '— Keine Munition —' : `— Keine Munition für ${weaponCaliber} —`)] });

  let selectedId = '';
  const appendOption = (parent, a) => {
    addOption(parent, a.id, a.name);
    if (current && a.id === current.id) selectedId = a.id;
  };
  if (filtered) {
    list.forEach(a => appendOption(select, a));
  } else {
    groupAmmoByCaliber(list).forEach(g => {
      const og = document.createElement('optgroup');
      og.label = `Kaliber ${g.caliber}`;
      g.items.forEach(a => appendOption(og, a));
      select.appendChild(og);
    });
  }

  // Munition aus einem Eintrag, die nicht (mehr) in den Stammdaten steht oder nicht zur Waffe passt
  if (currentName && !selectedId) {
    selectedId = addCurrentOption(select, currentName, current ? 'passt nicht zur Waffe' : 'nicht in den Stammdaten');
  }
  select.value = selectedId;

  const infoEl = byId('ammoInfo');
  // Nur Daten der gewählten Munition – keine Bedienhinweise (Stammdaten-Knopf steht im Kartenkopf)
  infoEl.textContent = current && selectedId !== CURRENT_OPTION ? describeAmmoDetails(current) : '';
  infoEl.classList.toggle('hidden', !infoEl.textContent);

  const warnEl = byId('ammoCaliberWarning');
  const mismatch = Boolean(current && filtered && !list.some(a => a.id === current.id));
  warnEl.textContent = mismatch ? `⚠ Kaliber der Munition (${current.caliber}) passt nicht zur Waffe (${weaponCaliber}).` : '';
  warnEl.classList.toggle('hidden', !mismatch);
}
