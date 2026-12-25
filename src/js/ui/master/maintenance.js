// Waffen-Wartung: Karte auf der Detailseite der Waffe, Fenster „Wartung eintragen“, Angaben im Waffen-Formular und das
// Symbol „Reinigung fällig“ im App-Kopf. Rechnen und Texte: core/maintenance.js.
import { normalizeCaliber } from '../../core/ammo.js';
import { cleanIsoDate, formatCount, formatShortDate, plural } from '../../core/format.js';
import {
  approxShots, describeInterval, describeSince, describeTotals, getMaintenanceStatus, getWeaponsDueForCleaning, MAINTENANCE_TYPES,
  maintenanceTypeLabel, MAX_CLEAN_MONTHS, MAX_CLEAN_SHOTS, MAX_SHOTS_BEFORE, toCount
} from '../../core/maintenance.js';
import { getTodayIso } from '../../core/model.js';
import { createId } from '../../core/util.js';
import { sanitizeWeapon } from '../../core/weapons.js';
import { store } from '../../store.js';
import { deleteWithUndo, showToast } from '../dialogs.js';
import { addLine, byId, setChipOn } from '../dom.js';
import { registerHeaderHint, renderHeaderHints } from '../headerHints.js';
import { confirmLeaveRecord, currentRecordId, openRecord } from '../itemPage.js';
import { hideModal, showModal } from '../modal.js';
import { persist } from '../persist.js';
import { switchView } from '../router.js';
import { expandMasterSection, renderMasterLists, setError } from './common.js';

const BROOM_ICON = '<path d="M12 3v7M7 10h10l1 4H6zM6 14l-1 7h14l-1-7M9.7 17.5V21M14.3 17.5V21"/>';

const findWeapon = (id) => store.customWeapons.find(w => w.id === id) || null;

/** Waffen, deren Reinigung heute fällig ist */
export const weaponsDue = () => getWeaponsDueForCleaning(store.customWeapons, store.sessions, getTodayIso());

/* ---------------------------- Karte (Detailseite) ---------------------------- */

function addDiv(parent, cls, text) {
  const el = document.createElement('div');
  el.className = cls;
  if (text !== undefined) el.textContent = text;
  parent.appendChild(el);
  return el;
}

// Kachel je Kaliber: Schüsse, Einträge und Zeit seit der letzten Reinigung
function counterTile(grid, c, label, today) {
  const tile = addDiv(grid, `rounded-xl bg-tactical-950 border p-3 ${c.due ? 'border-amber-400/45' : 'border-white/10'}`);
  tile.dataset.caliber = c.caliber;
  if (label) addDiv(tile, 'text-xs font-bold text-gold-300 break-words', label);
  if (!c.cleanedAt) {
    addDiv(tile, 'mt-1 text-xs text-slate-400', 'Noch keine Reinigung eingetragen');
    return;
  }
  const shots = addDiv(tile, `font-condensed text-2xl font-bold leading-tight ${c.due ? 'text-amber-300' : 'text-white'}`, approxShots(c.shots));
  const unit = document.createElement('span');
  unit.className = 'text-sm';
  unit.textContent = ' Schuss';
  shots.appendChild(unit);
  addDiv(tile, 'text-xs text-slate-400', `${plural(c.entries, 'Eintrag', 'Einträge')} · ${describeSince(c.cleanedAt, today)}`);
  if (c.withoutShots) addDiv(tile, 'text-[11px] text-slate-400', `davon ${c.withoutShots} ohne Schusszahl`);
}

function historyRow(list, weapon, m) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'w-full flex items-center gap-3 py-2 min-h-[44px] text-left';
  row.dataset.maintenance = m.id;
  row.setAttribute('aria-label', `${maintenanceTypeLabel(m.type)} vom ${formatShortDate(m.date)} bearbeiten`);
  const scope = weapon.calibers.length > 1 || m.caliber ? m.caliber || 'Alle Kaliber' : '';
  const text = addDiv(row, 'flex-1 min-w-0');
  addDiv(text, 'text-sm font-bold text-white', maintenanceTypeLabel(m.type));
  addDiv(text, 'text-xs text-slate-400 break-words', [formatShortDate(m.date), scope, m.note].filter(Boolean).join(' · '));
  const since = addDiv(row, 'shrink-0 text-right');
  addDiv(since, 'text-sm font-semibold text-slate-200', approxShots(m.shotsSince));
  addDiv(since, 'text-[11px] text-slate-400', 'Schuss seither');
  const chevron = addDiv(row, 'shrink-0 text-lg leading-none text-slate-500', '›');
  chevron.setAttribute('aria-hidden', 'true');
  row.addEventListener('click', () => openMaintenanceDialog(weapon.id, m.id));
  list.appendChild(row);
}

/** Karte „Wartung“ zeichnen (host: Bereich der Detailseite, ui/itemPage.js) */
export function renderMaintenanceCard(weapon, host) {
  const today = getTodayIso();
  const status = getMaintenanceStatus(weapon, store.sessions, today);
  host.innerHTML = '';
  const card = document.createElement('section');
  card.id = 'maintenanceCard';
  card.className = 'rounded-2xl bg-tactical-900 border border-white/10 p-4 sm:p-5 space-y-3';
  const head = addDiv(card, 'flex items-center justify-between gap-2');
  const h = document.createElement('h2');
  h.className = 'text-base font-bold text-white';
  h.textContent = 'Wartung';
  head.appendChild(h);
  if (status.due) addDiv(head, 'shrink-0 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/35', '⚠ Reinigung fällig').id = 'maintenanceDue';

  if (status.counters.some(c => c.cleanedAt)) {
    addDiv(card, 'text-[11px] font-bold uppercase tracking-wider text-slate-400', 'Seit letzter Reinigung');
    const grid = addDiv(card, `grid gap-2 ${status.counters.length > 1 ? 'grid-cols-2' : ''}`);
    grid.id = 'maintenanceCounters';
    status.counters.forEach(c => counterTile(grid, c, status.counters.length > 1 ? c.caliber : '', today));
  } else {
    addLine(card, 'Noch keine Reinigung eingetragen. Ab der ersten zählt die App die Schüsse seither.', 'text-xs text-slate-400');
  }
  addLine(card, describeTotals(status.counters), 'text-xs text-slate-300');
  if (status.unassigned.entries) {
    addLine(card, `${plural(status.unassigned.entries, 'Eintrag', 'Einträge')} ohne passendes Kaliber (${approxShots(status.unassigned.shots)} Schuss) nicht mitgezählt.`, 'text-xs text-amber-300');
  }
  const interval = describeInterval(weapon);
  if (interval) addLine(card, `Hinweis nach ${interval}${status.counters.length > 1 ? ', je Kaliber' : ''}`, 'text-xs text-slate-400');

  const add = document.createElement('button');
  add.type = 'button';
  add.id = 'btnMaintenanceAdd';
  add.className = 'w-full py-2.5 px-3 rounded-xl bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/35 text-sm font-bold text-gold-300 transition active:scale-95';
  add.textContent = '+ Wartung eintragen';
  add.addEventListener('click', () => openMaintenanceDialog(weapon.id));
  card.appendChild(add);
  if (status.history.length) {
    const list = addDiv(card, 'divide-y divide-white/[0.06]');
    list.id = 'maintenanceHistory';
    status.history.forEach(m => historyRow(list, weapon, m));
  }
  host.appendChild(card);
}

// Geänderte Wartung einer Waffe: ersetzen, speichern, Karte, Liste und Hinweise neu zeichnen
function saveMaintenance(weaponId, change) {
  const weapon = findWeapon(weaponId);
  if (!weapon) return false;
  const next = sanitizeWeapon({ ...weapon, maintenance: change(weapon.maintenance || []) });
  store.customWeapons = store.customWeapons.map(w => (w.id === weaponId ? next : w));
  if (currentRecordId() === weaponId && byId('maintenanceCard')) renderMaintenanceCard(next, byId('itemCard'));
  renderMasterLists(['customWeapons']);
  renderHeaderHints();
  return persist('customWeapons', store.customWeapons);
}

/* ------------------------ Fenster „Wartung eintragen“ ------------------------ */

const dialog = { weaponId: null, id: null, type: 'cleaning', caliber: '' };

function chip(text, on, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chip px-2 text-sm break-words';
  btn.textContent = text;
  setChipOn(btn, on);
  btn.addEventListener('click', onClick);
  return btn;
}

function renderDialogChoices() {
  byId('maintenanceTypes').replaceChildren(...MAINTENANCE_TYPES.map(t => chip(t.label, t.id === dialog.type, () => { dialog.type = t.id; renderDialogChoices(); })));
  const { calibers } = findWeapon(dialog.weaponId);
  // gespeichertes Kaliber, das die Waffe nicht mehr hat, bleibt wählbar (sonst ginge es beim Speichern verloren)
  const known = !dialog.caliber || calibers.some(c => normalizeCaliber(c) === normalizeCaliber(dialog.caliber));
  const options = known ? calibers : [...calibers, dialog.caliber];
  byId('maintenanceCaliberField').classList.toggle('hidden', options.length < 2);
  byId('maintenanceCalibers').replaceChildren(...['', ...options].map(c => chip(c || 'Alle Kaliber', normalizeCaliber(c) === normalizeCaliber(dialog.caliber),
    () => { dialog.caliber = c; renderDialogChoices(); })));
}

function openMaintenanceDialog(weaponId, id = null) {
  const weapon = findWeapon(weaponId);
  if (!weapon) return;
  const rec = id ? (weapon.maintenance || []).find(m => m.id === id) : null;
  Object.assign(dialog, { weaponId, id: rec ? rec.id : null, type: rec ? rec.type : 'cleaning', caliber: rec ? rec.caliber : '' });
  byId('maintenanceModalTitle').textContent = rec ? 'Wartung bearbeiten' : 'Wartung eintragen';
  byId('maintenanceWeapon').textContent = weapon.name;
  byId('maintenanceDate').value = rec ? rec.date : getTodayIso();
  byId('maintenanceDate').max = getTodayIso();
  byId('maintenanceNote').value = rec ? rec.note : '';
  byId('btnMaintenanceDelete').classList.toggle('hidden', !rec);
  setError('maintenanceError', '');
  renderDialogChoices();
  showModal('maintenanceModal', { dismiss: closeMaintenanceDialog });
}

function closeMaintenanceDialog() {
  hideModal('maintenanceModal');
}

async function saveMaintenanceDialog() {
  const date = cleanIsoDate(byId('maintenanceDate').value);
  if (!date) return setError('maintenanceError', 'Bitte ein Datum angeben.');
  if (date > getTodayIso()) return setError('maintenanceError', 'Das Datum liegt in der Zukunft.');
  const { weaponId, id, type, caliber } = dialog;
  const rec = { id: id || `m_${createId()}`, date, type, caliber, note: byId('maintenanceNote').value };
  closeMaintenanceDialog();
  if (await saveMaintenance(weaponId, list => (id ? list.map(m => (m.id === id ? rec : m)) : [rec, ...list]))) {
    showToast(`${maintenanceTypeLabel(type)} ${id ? 'aktualisiert' : 'eingetragen'}`);
  }
}

function deleteMaintenance() {
  const { weaponId, id } = dialog;
  const rec = ((findWeapon(weaponId) || {}).maintenance || []).find(m => m.id === id);
  if (!rec) return;
  closeMaintenanceDialog();
  deleteWithUndo({
    title: 'Wartung löschen?',
    message: `„${maintenanceTypeLabel(rec.type)}“ vom ${formatShortDate(rec.date)} wird gelöscht.`,
    done: 'Wartung gelöscht',
    undone: 'Wartung wiederhergestellt',
    remove: () => saveMaintenance(weaponId, list => list.filter(m => m.id !== id)),
    undo: () => saveMaintenance(weaponId, list => [...list.filter(m => m.id !== id), rec])
  });
}

/* ------------------------------ Waffen-Formular ------------------------------ */

let formCalibers = [];
let formShotsBefore = new Map(); // Kaliber (normalisiert, '' = ohne) → Eingabetext

/** Felder füllen (Waffe oder null = neu); die Zeilen je Kaliber zeichnet renderShotsBeforeFields */
export function fillMaintenanceForm(weapon) {
  byId('weaponFormCleanShots').value = (weapon && weapon.cleanAfterShots) || '';
  byId('weaponFormCleanMonths').value = (weapon && weapon.cleanAfterMonths) || '';
  formShotsBefore = new Map(((weapon && weapon.shotsBefore) || []).map(b => [normalizeCaliber(b.caliber), String(b.shots)]));
}

/** Feld „Schuss vor der App“ je Kaliber der Waffe (ohne Kaliber: ein Feld); Eingaben bleiben beim Neuzeichnen erhalten */
export function renderShotsBeforeFields(calibers) {
  // erstes Kaliber ergänzt: die Zahl ohne Kaliber gilt dafür weiter
  if (calibers.length === 1 && formShotsBefore.has('') && !formShotsBefore.has(normalizeCaliber(calibers[0]))) {
    formShotsBefore.set(normalizeCaliber(calibers[0]), formShotsBefore.get(''));
    formShotsBefore.delete('');
  }
  formCalibers = calibers.length ? [...calibers] : [''];
  const wrap = byId('weaponFormShotsBefore');
  wrap.classList.toggle('grid-cols-2', formCalibers.length > 1);
  wrap.replaceChildren(...formCalibers.map((caliber, i) => {
    const key = normalizeCaliber(caliber);
    const cell = document.createElement('div');
    cell.className = 'min-w-0 space-y-1';
    if (formCalibers.length > 1) addDiv(cell, 'text-xs font-semibold text-gold-300 truncate', caliber);
    const affix = addDiv(cell, 'field-affix');
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.id = `weaponShotsBefore-${i}`;
    input.maxLength = 7;
    input.autocomplete = 'off';
    input.placeholder = '0';
    input.className = 'field-input bg-tactical-900 pr-16';
    input.value = formShotsBefore.get(key) || '';
    input.setAttribute('aria-label', `Schuss vor der App${caliber ? ` ${caliber}` : ''}`);
    input.addEventListener('input', () => { formShotsBefore.set(key, input.value); setError('weaponFormError', ''); });
    affix.appendChild(input);
    const suffix = document.createElement('span');
    suffix.className = 'field-suffix';
    suffix.textContent = 'Schuss';
    affix.appendChild(suffix);
    return cell;
  }));
}

/** Angaben aus dem Formular: { values } (leer = null bzw. entfällt) oder { error } */
export function readMaintenanceForm() {
  // „1.200“ und „1200“; '' und 0 = keine Angabe; undefined = ungültig
  const read = (text, max) => {
    const s = String(text || '').trim().replace(/[.\s](?=\d{3}$)/, '');
    if (!s || /^0+$/.test(s)) return null;
    const n = toCount(s, max);
    return n === null ? undefined : n;
  };
  const cleanAfterShots = read(byId('weaponFormCleanShots').value, MAX_CLEAN_SHOTS);
  if (cleanAfterShots === undefined) return { error: `„Reinigung fällig nach“: bitte eine ganze Zahl bis ${formatCount(MAX_CLEAN_SHOTS)} Schuss angeben.` };
  const cleanAfterMonths = read(byId('weaponFormCleanMonths').value, MAX_CLEAN_MONTHS);
  if (cleanAfterMonths === undefined) return { error: `„Reinigung fällig nach“: bitte eine ganze Zahl bis ${MAX_CLEAN_MONTHS} Monate angeben.` };
  const shotsBefore = formCalibers.map(caliber => ({ caliber, shots: read(formShotsBefore.get(normalizeCaliber(caliber)), MAX_SHOTS_BEFORE) }));
  if (shotsBefore.some(b => b.shots === undefined)) return { error: '„Schuss vor der App“: bitte eine ganze Zahl angeben.' };
  return { values: { cleanAfterShots, cleanAfterMonths, shotsBefore } };
}

/* ------------------------------- Symbol im Kopf ------------------------------- */

// Eine Waffe: gleich deren Seite; mehrere: Liste der Waffen (dort steht „Reinigung fällig“)
function openDueWeapons() {
  const due = weaponsDue();
  if (!due.length) return renderHeaderHints();
  confirmLeaveRecord(() => {
    if (due.length === 1) {
      if (store.activeView === 'item') switchView('master'); // Zurück führt zur Liste, nicht in das verlassene Formular
      openRecord('weapon', due[0].id);
      return;
    }
    switchView('master');
    expandMasterSection('masterWeapons');
    setTimeout(() => byId('masterWeapons').scrollIntoView({ block: 'start' }), 50);
  });
}

export function bindMaintenanceEvents() {
  registerHeaderHint({
    id: 'cleaning', icon: BROOM_ICON, open: openDueWeapons,
    check: () => {
      const due = weaponsDue();
      return due.length ? { count: due.length, label: `Reinigung fällig: ${due.map(w => w.name).join(', ')}` } : null;
    }
  });
  byId('btnMaintenanceClose').addEventListener('click', closeMaintenanceDialog);
  byId('btnMaintenanceCancel').addEventListener('click', closeMaintenanceDialog);
  byId('btnMaintenanceSave').addEventListener('click', saveMaintenanceDialog);
  byId('btnMaintenanceDelete').addEventListener('click', deleteMaintenance);
  ['weaponFormCleanShots', 'weaponFormCleanMonths'].forEach(id => byId(id).addEventListener('input', () => setError('weaponFormError', '')));
}
