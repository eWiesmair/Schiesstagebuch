// Stammdaten: Waffen (Name, Kaliber, Waffenart; mit Funktion „Ballistik“ Laufdaten je Kaliber; Wartung: maintenance.js).
import { normalizeCaliber } from '../../core/ammo.js';
import { applyWeaponToState, describeBarrel, getBarrel, groupWeaponsByType, parseBarrelLength, parseTwist, sanitizeCalibers, sanitizeWeapon, sanitizeWeaponList, WEAPON_TYPES } from '../../core/weapons.js';
import { store } from '../../store.js';
import { byId } from '../dom.js';
import { markDirty } from '../draft.js';
import { createMasterRow, emptyHint, groupHeading, registerMasterKind, renderChoiceButtons, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { shortCodeFact } from './codes.js';
import { formatPlain } from '../../core/format.js';
import { bindMaintenanceEvents, fillMaintenanceForm, readMaintenanceForm, renderMaintenanceCard, renderShotsBeforeFields, weaponsDue } from './maintenance.js';
import { renderHeaderHints } from '../headerHints.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';

const WEAPON_ICON_PATHS = {
  pistol: ['0 0 120 70', 'M10 14h84c4 0 7 2 8 5l3 3h-5v5l-4 3v5l8 27c1 3-1 5-4 5H80c-3 0-5-2-6-5l-7-22H48l-3 7c-1 2-3 3-5 3H30c-3 0-5-2-5-5v-8H14l-4-4V14zm26 19v10h11l3-10H36z'],
  ar: ['0 0 175 70', 'M4 26h14v-3h4v3h38v-4h50v-6h14v6h10l34 2v22h-6l-8-11h-26v6l5 16h-10l-7-14h-12l-5 20H88l4-20H64v-4H22v3h-4v-3H4v-7z'],
  precision: ['0 0 185 70', 'M4 27h12v-2h58v-4h4v-8H68v-4h18v-2h24v2h18v4h-10v8h12v4l46 2v22h-8l-8-10h-22l-5 15h-10l3-15h-12v10H92V37H38l-6 13h-6l6-13H16v-2H4v-8z']
};

let weaponFormType = 'pistol';
let weaponFormCalibers = [];
// Laufdaten im Formular je Kaliber (normalisiert): { length, twist, dir } als Eingabetext
let weaponFormBarrels = new Map();
const INPUT_CLASS = 'field-input bg-tactical-900';

function weaponIconSvg(icon) {
  const [viewBox, d] = WEAPON_ICON_PATHS[icon] || WEAPON_ICON_PATHS.pistol;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('class', 'w-10 h-6 text-gold-400 shrink-0');
  svg.setAttribute('fill', 'currentColor');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.appendChild(path);
  return svg;
}

function renderWeaponTypeButtons() {
  renderChoiceButtons('weapon-type-btn', 'weaponType', weaponFormType);
}

// Kaliber im Waffen-Formular als Chips (mit ✕ entfernbar)
function renderWeaponCaliberChips() {
  const wrap = byId('weaponFormCaliberChips');
  wrap.innerHTML = '';
  weaponFormCalibers.forEach((c, i) => {
    const chip = document.createElement('span');
    chip.className = 'inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg bg-gold-500/15 border border-gold-500/35 text-xs font-semibold text-gold-300';
    chip.textContent = c;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'px-1.5 rounded-md text-gold-300 hover:text-red-300 hover:bg-red-500/15';
    x.textContent = '✕';
    x.setAttribute('aria-label', `Kaliber ${c} entfernen`);
    x.addEventListener('click', () => { weaponFormCalibers.splice(i, 1); renderWeaponCaliberChips(); });
    chip.appendChild(x);
    wrap.appendChild(chip);
  });
  wrap.classList.toggle('hidden', !weaponFormCalibers.length);
  renderWeaponBarrels();
  renderShotsBeforeFields(weaponFormCalibers);
}

// Laufdaten-Zeilen je Kaliber (Funktion „Ballistik“); Eingaben bleiben beim Neuzeichnen erhalten
// auch beim Umschalten der Funktion „Ballistik“ (ui/master.js)
export function renderWeaponBarrels() {
  const rows = byId('weaponFormBarrelRows');
  rows.innerHTML = '';
  byId('weaponFormBarrels').classList.toggle('hidden', !store.ballisticsEnabled || !weaponFormCalibers.length);
  if (weaponFormCalibers.length) {
    const head = document.createElement('div');
    head.className = 'grid grid-cols-[1fr_1fr_5.5rem] gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400';
    ['Länge (mm)', 'Drall (1:x″)', 'Richtung'].forEach(t => {
      const span = document.createElement('span');
      span.textContent = t;
      head.appendChild(span);
    });
    rows.appendChild(head);
  }
  weaponFormCalibers.forEach((caliber, i) => {
    const key = normalizeCaliber(caliber);
    if (!weaponFormBarrels.has(key)) weaponFormBarrels.set(key, { length: '', twist: '', dir: 'right' });
    const data = weaponFormBarrels.get(key);
    const row = document.createElement('div');
    row.className = 'space-y-1';
    const title = document.createElement('div');
    title.className = 'text-xs font-semibold text-gold-300';
    title.textContent = caliber;
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-[1fr_1fr_5.5rem] gap-2';
    const input = (field, label, placeholder) => {
      const el = document.createElement('input');
      el.type = 'text';
      el.id = `weaponBarrel${field}-${i}`;
      el.maxLength = 16;
      el.autocomplete = 'off';
      el.placeholder = placeholder;
      el.className = INPUT_CLASS;
      el.value = data[field.toLowerCase()];
      el.setAttribute('aria-label', `${label} ${caliber}`);
      el.addEventListener('input', () => { data[field.toLowerCase()] = el.value; setError('weaponFormError', ''); });
      return el;
    };
    const dir = document.createElement('select');
    dir.id = `weaponBarrelDir-${i}`;
    dir.className = INPUT_CLASS.replace('px-3', 'px-2');
    dir.setAttribute('aria-label', `Drall-Richtung ${caliber}`);
    dir.append(new Option('rechts', 'right'), new Option('links', 'left'));
    dir.value = data.dir;
    dir.addEventListener('change', () => { data.dir = dir.value; });
    grid.append(input('Length', 'Lauflänge', 'Lauflänge, z. B. 457'), input('Twist', 'Drall', 'Drall, z. B. 1:16'), dir);
    row.append(title, grid);
    rows.appendChild(row);
  });
}

// Laufdaten aus dem Formular: { barrels } oder { error }
function readWeaponBarrels() {
  const barrels = [];
  for (const caliber of weaponFormCalibers) {
    const data = weaponFormBarrels.get(normalizeCaliber(caliber));
    if (!data) continue;
    const length = parseBarrelLength(data.length);
    if (!length) return { error: `Lauflänge für ${caliber}: Bitte gib sie in mm oder Zoll an (z. B. 457 oder 18″).` };
    const twist = parseTwist(data.twist);
    if (!twist) return { error: `Drall für ${caliber}: Bitte gib ihn als 1:16 (Zoll je Umdrehung) an.` };
    barrels.push({ caliber, lengthMm: length.value, twistIn: twist.value, twistDir: data.dir });
  }
  return { barrels };
}

// Eingabefeld übernehmen; true, wenn etwas hinzugefügt wurde
function addWeaponFormCaliber() {
  const input = byId('weaponFormCaliber');
  const next = sanitizeCalibers([...weaponFormCalibers, input.value]);
  const added = next.length > weaponFormCalibers.length;
  weaponFormCalibers = next;
  input.value = '';
  renderWeaponCaliberChips();
  return added;
}

function renderWeaponList() {
  const wrap = byId('weaponList');
  wrap.innerHTML = '';
  const due = new Set(weaponsDue().map(w => w.id));
  setMasterSummary('masterWeapons', due.size ? '⚠ Reinigung' : String(store.customWeapons.length), due.size ? 'warn' : '');
  renderHeaderHints();
  if (!store.customWeapons.length) {
    wrap.appendChild(emptyHint('Noch keine Waffen angelegt. Tippe auf „+ Neue Waffe“. Im Eintrag wählst du sie dann aus.'));
    return;
  }
  groupWeaponsByType(store.customWeapons).forEach(g => {
    wrap.appendChild(groupHeading(g.label));
    g.items.forEach(w => wrap.appendChild(createMasterRow({
      icon: weaponIconSvg(w.icon),
      title: w.name,
      subtitle: [due.has(w.id) ? '⚠ Reinigung fällig' : '', ...w.calibers.map(c => {
        const barrel = store.ballisticsEnabled ? describeBarrel(getBarrel(w, c)) : '';
        return barrel ? `${c} (${barrel})` : c;
      })].filter(Boolean).join(' · '),
      onOpen: () => openRecord('weapon', w.id)
    })));
  });
}

function openWeaponForm(id = null) {
  const w = id ? store.customWeapons.find(x => x.id === id) : null;
  weaponFormType = w ? w.icon : 'pistol';
  byId('weaponFormName').value = w ? w.name : '';
  weaponFormCalibers = w ? [...w.calibers] : [];
  weaponFormBarrels = new Map((w && w.barrels ? w.barrels : []).map(b => [normalizeCaliber(b.caliber), {
    length: formatPlain(b.lengthMm), twist: b.twistIn === null ? '' : `1:${formatPlain(b.twistIn)}`, dir: b.twistDir
  }]));
  fillMaintenanceForm(w);
  byId('weaponFormCaliber').value = '';
  renderWeaponCaliberChips();
  setError('weaponFormError', '');
  renderWeaponTypeButtons();
  byId('weaponForm').classList.remove('hidden');
  byId('weaponFormName').focus({ preventScroll: true });
}

function closeWeaponForm() {
  byId('weaponForm').classList.add('hidden');
}

async function saveWeaponForm() {
  addWeaponFormCaliber(); // noch nicht übernommenes Kaliber im Eingabefeld mitnehmen
  const { barrels, error } = readWeaponBarrels();
  if (error) return setError('weaponFormError', error);
  const wear = readMaintenanceForm();
  if (wear.error) return setError('weaponFormError', wear.error);
  const existing = store.customWeapons.find(x => x.id === currentRecordId());
  const rec = sanitizeWeapon({
    id: currentRecordId() || undefined,
    name: byId('weaponFormName').value,
    calibers: weaponFormCalibers,
    icon: weaponFormType,
    barrels,
    maintenance: existing && existing.maintenance, // Wartungen stehen nicht im Formular
    ...wear.values
  });
  if (!rec) return setError('weaponFormError', 'Bitte gib einen Namen an.');
  await saveMasterRecord({
    storeKey: 'customWeapons', rec, label: 'Waffe', errorId: 'weaponFormError', sanitizeList: sanitizeWeaponList,
    // Name und Waffenart in alle Einträge übernehmen, die diese Waffe verwenden (über die ID)
    relink: true,
    // Kaliber des gerade bearbeiteten Eintrags anpassen, falls es die Waffe nicht mehr hat
    beforeStore: (old) => {
      if (!old || store.state.weaponId !== old.id) return;
      const before = store.state.weaponCaliber;
      applyWeaponToState(store.state, rec);
      if (store.state.weaponCaliber !== before) markDirty();
    }
  });
}

// Detailseite (ui/itemPage.js)
function weaponFacts(w) {
  const type = WEAPON_TYPES.find(t => t.id === w.icon);
  return [
    ['Waffenart', type ? type.label : ''], shortCodeFact('weapon', w.id),
    [w.calibers.length === 1 ? 'Kaliber' : 'Kaliber (Wechselsystem)', w.calibers.join(' · ')],
    ...(store.ballisticsEnabled ? w.calibers.map(c => [`Lauf ${c}`, describeBarrel(getBarrel(w, c))]) : [])
  ];
}

export function bindWeaponEvents() {
  registerMasterKind({
    kind: 'weapon', storeKey: 'customWeapons', label: 'Waffe', listView: 'master:weapons', newTitle: 'Neue Waffe', formId: 'weaponForm',
    name: (w) => w.name, title: (w) => w.name, facts: weaponFacts, extra: (w) => weaponIconSvg(w.icon), card: renderMaintenanceCard,
    render: renderWeaponList, open: openWeaponForm, close: closeWeaponForm, save: saveWeaponForm
  });
  bindMaintenanceEvents();
  byId('btnNewWeapon').addEventListener('click', () => newRecord('weapon'));
  byId('btnWeaponFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnWeaponFormSave').addEventListener('click', saveWeaponForm);
  document.querySelectorAll('.weapon-type-btn').forEach(btn => btn.addEventListener('click', () => {
    weaponFormType = btn.dataset.weaponType;
    renderWeaponTypeButtons();
  }));
  // Enter im Kaliber-Feld fügt das Kaliber hinzu; leeres Feld: Enter speichert wie überall (ui/itemPage.js)
  byId('weaponFormCaliber').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.value.trim()) return;
    e.preventDefault();
    e.stopPropagation();
    addWeaponFormCaliber();
  });
  byId('btnWeaponAddCaliber').addEventListener('click', () => {
    addWeaponFormCaliber();
    byId('weaponFormCaliber').focus();
  });
}
