// Stammdaten: Waffen, Munition, Schießstände und Wertungsmodi anlegen, bearbeiten, löschen.
import { dbSetMeta } from '../core/db.js';
import {
  applyProfileToState, applyWeaponToState, describeProfile, findProfileForState, groupWeaponsByType, sanitizeCalibers,
  sanitizeScoringProfile, sanitizeWeapon, sanitizeWeaponList
} from '../core/masterdata.js';
import {
  buildMapsRouteUrl, DEFAULT_RANGE_COUNTRY, displayHomepage, formatRangeAddress, getOpeningNotes, getOpeningRows, phoneHref,
  RANGE_COUNTRIES, RANGE_DISTANCE_OPTIONS, sanitizeRange, sanitizeRangeList, WEEKDAYS
} from '../core/ranges.js';
import { store } from '../store.js';
import { closeAmmoForm, openAmmoForm, renderAmmoFormDatalists, renderAmmoList, saveAmmoForm, setAmmoFormError, updateAmmoFormPreview } from './ammo.js';
import { writeBackupToLinkedFile } from './backup.js';
import { openConfirm, showToast } from './dialogs.js';
import { markDirty } from './draft.js';
import { renderAllEditorUI, switchView } from './editor.js';

const WEAPON_ICON_PATHS = {
  pistol: ['0 0 120 70', 'M10 14h84c4 0 7 2 8 5l3 3h-5v5l-4 3v5l8 27c1 3-1 5-4 5H80c-3 0-5-2-6-5l-7-22H48l-3 7c-1 2-3 3-5 3H30c-3 0-5-2-5-5v-8H14l-4-4V14zm26 19v10h11l3-10H36z'],
  ar: ['0 0 175 70', 'M4 26h14v-3h4v3h38v-4h50v-6h14v6h10l34 2v22h-6l-8-11h-26v6l5 16h-10l-7-14h-12l-5 20H88l4-20H64v-4H22v3h-4v-3H4v-7z'],
  precision: ['0 0 185 70', 'M4 27h12v-2h58v-4h4v-8H68v-4h18v-2h24v2h18v4h-10v8h12v4l46 2v22h-8l-8-10h-22l-5 15h-10l3-15h-12v10H92V37H38l-6 13h-6l6-13H16v-2H4v-8z']
};
const CHOICE_BASE = 'p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition active:scale-95';
const CHOICE_ON = 'bg-gold-500/15 border-gold-400 text-gold-300';
const CHOICE_OFF = 'bg-tactical-900 border-white/10 text-slate-300 hover:bg-tactical-800';

let weaponFormType = 'pistol';
let weaponFormCalibers = [];
let profileFormMode = 'rings';   // 'rings' | 'ipsc-minor' | 'ipsc-major'
let profileFormTarget = 'target';

/* ------------------------------ Hilfen ----------------------------------- */

function setError(id, message) {
  const el = document.getElementById(id);
  el.textContent = message || '';
  el.classList.toggle('hidden', !message);
}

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

// Listenzeile mit Titel, Untertitel, optionalen Details, Bearbeiten und Löschen
export function createMasterRow({ icon, title, subtitle, details, onEdit, onRemove, removeTitle }) {
  const row = document.createElement('div');
  row.className = 'flex items-center gap-3 px-3 py-2.5 rounded-xl bg-tactical-950 border border-white/10';
  if (icon) row.appendChild(icon);
  const text = document.createElement('div');
  text.className = 'min-w-0 flex-1';
  const t = document.createElement('div');
  t.className = 'text-sm font-semibold text-white truncate';
  t.textContent = title;
  text.appendChild(t);
  if (subtitle) {
    const st = document.createElement('div');
    st.className = 'text-[11px] text-slate-400 truncate';
    st.textContent = subtitle;
    text.appendChild(st);
  }
  if (details) text.appendChild(details);
  row.appendChild(text);
  const mk = (label, cls, aria, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `shrink-0 px-2.5 py-1.5 rounded-lg text-sm transition ${cls}`;
    b.textContent = label;
    b.setAttribute('aria-label', aria);
    b.title = aria;
    b.addEventListener('click', fn);
    return b;
  };
  row.appendChild(mk('✎', 'text-slate-400 hover:text-gold-300 hover:bg-white/5', `${title} bearbeiten`, onEdit));
  if (onRemove) row.appendChild(mk('×', 'text-slate-400 hover:text-red-400 hover:bg-red-500/15', removeTitle || `${title} löschen`, onRemove));
  return row;
}

// Zwischenüberschrift einer Gruppe (z. B. Waffenart, Kaliber)
export function groupHeading(text) {
  const heading = document.createElement('div');
  heading.className = 'pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400';
  heading.textContent = text;
  return heading;
}

function emptyHint(text) {
  const p = document.createElement('p');
  p.className = 'text-xs text-slate-400 leading-relaxed';
  p.textContent = text;
  return p;
}

async function persist(key, value) {
  try {
    await dbSetMeta(key, value);
    if (store.backupFileHandle) await writeBackupToLinkedFile(true);
  } catch (err) {
    console.error('Stammdaten speichern fehlgeschlagen:', err);
    showToast('Konnte nicht dauerhaft gespeichert werden.');
  }
}

/* ------------------------------- Waffen ---------------------------------- */

function renderWeaponTypeButtons() {
  document.querySelectorAll('.weapon-type-btn').forEach(btn => {
    btn.className = `weapon-type-btn ${CHOICE_BASE} ${btn.dataset.weaponType === weaponFormType ? CHOICE_ON : CHOICE_OFF}`;
  });
}

// Kaliber im Waffen-Formular als Chips (mit ✕ entfernbar)
function renderWeaponCaliberChips() {
  const wrap = document.getElementById('weaponFormCaliberChips');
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
}

// Eingabefeld übernehmen; true, wenn etwas hinzugefügt wurde
function addWeaponFormCaliber() {
  const input = document.getElementById('weaponFormCaliber');
  const next = sanitizeCalibers([...weaponFormCalibers, input.value]);
  const added = next.length > weaponFormCalibers.length;
  weaponFormCalibers = next;
  input.value = '';
  renderWeaponCaliberChips();
  return added;
}

export function renderWeaponList() {
  const wrap = document.getElementById('weaponList');
  wrap.innerHTML = '';
  if (!store.customWeapons.length) {
    wrap.appendChild(emptyHint('Noch keine Waffen. Über „+ Neue Waffe“ anlegen – in der Aktivität wählst du sie dann nur noch aus.'));
    return;
  }
  groupWeaponsByType(store.customWeapons).forEach(g => {
    wrap.appendChild(groupHeading(g.label));
    g.items.forEach(w => wrap.appendChild(createMasterRow({
      icon: weaponIconSvg(w.icon),
      title: w.name,
      subtitle: w.calibers.join(' · '),
      onEdit: () => openWeaponForm(w.id),
      onRemove: () => confirmRemoveWeapon(w.id)
    })));
  });
}

export function openWeaponForm(id = null) {
  const w = id ? store.customWeapons.find(x => x.id === id) : null;
  store.weaponEditId = w ? w.id : null;
  weaponFormType = w ? w.icon : 'pistol';
  document.getElementById('weaponFormTitle').textContent = w ? 'Waffe bearbeiten' : 'Neue Waffe';
  document.getElementById('weaponFormName').value = w ? w.name : '';
  weaponFormCalibers = w ? [...w.calibers] : [];
  document.getElementById('weaponFormCaliber').value = '';
  renderWeaponCaliberChips();
  setError('weaponFormError', '');
  renderWeaponTypeButtons();
  document.getElementById('weaponForm').classList.remove('hidden');
  document.getElementById('weaponFormName').focus({ preventScroll: true });
}

export function closeWeaponForm() {
  store.weaponEditId = null;
  document.getElementById('weaponForm').classList.add('hidden');
}

export async function saveWeaponForm() {
  const existing = store.weaponEditId ? store.customWeapons.find(w => w.id === store.weaponEditId) : null;
  addWeaponFormCaliber(); // noch nicht übernommenes Kaliber im Eingabefeld mitnehmen
  const rec = sanitizeWeapon({
    id: existing ? existing.id : undefined,
    name: document.getElementById('weaponFormName').value,
    calibers: weaponFormCalibers,
    icon: weaponFormType
  });
  if (!rec) return setError('weaponFormError', 'Bitte einen Namen angeben.');
  if (store.customWeapons.some(w => w.id !== rec.id && w.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('weaponFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  if (existing) {
    // Die gerade bearbeitete Aktivität mitziehen (Name, Icon, Kaliber)
    if ((store.state.weaponName || '').trim().toLowerCase() === existing.name.toLowerCase()) {
      applyWeaponToState(store.state, rec);
      markDirty();
    }
    store.customWeapons = store.customWeapons.map(w => (w.id === rec.id ? rec : w));
  } else {
    store.customWeapons.push(rec);
  }
  store.customWeapons = sanitizeWeaponList(store.customWeapons);
  closeWeaponForm();
  renderWeaponList();
  renderAllEditorUI();
  showToast(existing ? 'Waffe aktualisiert' : `${rec.name} angelegt`);
  await persist('customWeapons', store.customWeapons);
}

function confirmRemoveWeapon(id) {
  const w = store.customWeapons.find(x => x.id === id);
  if (!w) return;
  openConfirm('Waffe löschen?', `„${w.name}“ aus den Stammdaten löschen? Gespeicherte Aktivitäten behalten ihre Angaben.`, async () => {
    store.customWeapons = store.customWeapons.filter(x => x.id !== id);
    if (store.weaponEditId === id) closeWeaponForm();
    renderWeaponList();
    renderAllEditorUI();
    showToast('Waffe gelöscht');
    await persist('customWeapons', store.customWeapons);
  });
}

/* ---------------------------- Schießstände ------------------------------- */

// Textfelder des Formulars (Land, Distanzen und Öffnungszeiten werden eigens behandelt)
const RANGE_FIELDS = {
  name: 'rangeFormName', street: 'rangeFormStreet', zip: 'rangeFormZip', city: 'rangeFormCity',
  homepage: 'rangeFormHomepage', phone: 'rangeFormPhone', email: 'rangeFormEmail', openingNote: 'rangeFormOpeningNote'
};
const TIME_INPUT = 'min-w-0 flex-1 px-2 py-1.5 rounded-lg bg-tactical-900 border border-white/15 focus:border-gold-400 focus:outline-none text-sm font-medium text-white [color-scheme:dark] disabled:opacity-35';
const CHECK_TILE = 'flex items-center gap-2 px-2.5 py-2 rounded-xl border border-white/10 bg-tactical-900 has-[:checked]:border-gold-400 has-[:checked]:bg-gold-500/15 text-sm font-semibold text-slate-200 cursor-pointer select-none';

// Länderliste, Distanz-Checkboxen und Wochentag-Zeilen einmalig aufbauen
function buildRangeFormControls() {
  const country = document.getElementById('rangeFormCountry');
  RANGE_COUNTRIES.forEach(c => {
    const o = document.createElement('option');
    o.value = c; o.textContent = c;
    country.appendChild(o);
  });

  const dist = document.getElementById('rangeFormDistances');
  RANGE_DISTANCE_OPTIONS.forEach(d => {
    const label = document.createElement('label');
    label.className = CHECK_TILE;
    label.innerHTML = '<input type="checkbox" class="range-dist-cb w-4 h-4 accent-gold-500 shrink-0" />';
    label.querySelector('input').value = d;
    label.append(d);
    dist.appendChild(label);
  });

  const hours = document.getElementById('rangeFormHours');
  WEEKDAYS.forEach(({ id, short, label: dayLabel }) => {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-2';
    row.dataset.day = id;
    row.innerHTML = `
      <label class="${CHECK_TILE} w-[4.5rem] shrink-0" title="${dayLabel}">
        <input type="checkbox" class="range-day-cb w-4 h-4 accent-gold-500 shrink-0" />${short}
      </label>
      <input type="time" class="range-day-from ${TIME_INPUT}" aria-label="${dayLabel} von" />
      <span class="text-slate-500 text-sm">–</span>
      <input type="time" class="range-day-to ${TIME_INPUT}" aria-label="${dayLabel} bis" />`;
    const cb = row.querySelector('.range-day-cb');
    cb.addEventListener('change', () => {
      // Beim Ankreuzen die Zeiten des zuletzt angekreuzten Vortags übernehmen
      if (cb.checked && !row.querySelector('.range-day-from').value && !row.querySelector('.range-day-to').value) {
        const prev = [...hours.children].slice(0, [...hours.children].indexOf(row)).reverse()
          .find(r => r.querySelector('.range-day-cb').checked);
        if (prev) {
          row.querySelector('.range-day-from').value = prev.querySelector('.range-day-from').value;
          row.querySelector('.range-day-to').value = prev.querySelector('.range-day-to').value;
        }
      }
      syncDayRow(row);
    });
    hours.appendChild(row);
  });
}

function syncDayRow(row) {
  const on = row.querySelector('.range-day-cb').checked;
  row.querySelectorAll('input[type="time"]').forEach(inp => { inp.disabled = !on; });
}

function readRangeHours() {
  const out = {};
  document.querySelectorAll('#rangeFormHours [data-day]').forEach(row => {
    if (!row.querySelector('.range-day-cb').checked) return;
    out[row.dataset.day] = { from: row.querySelector('.range-day-from').value, to: row.querySelector('.range-day-to').value };
  });
  return out;
}

function rangeLink(label, href, title, external = true) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = label;
  a.title = title;
  if (external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  a.className = 'px-2 py-1 rounded-lg bg-gold-500/10 border border-gold-500/20 text-[11px] font-semibold text-gold-300 hover:text-gold-200 hover:bg-gold-500/20 transition';
  a.addEventListener('click', (e) => e.stopPropagation());
  return a;
}

function rangeDetails(r) {
  const box = document.createElement('div');
  box.className = 'mt-1.5 space-y-1.5';
  const text = (t, cls = 'text-[11px] text-slate-400 break-words') => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = t;
    box.appendChild(p);
  };
  if (r.distances.length) text(`Distanzen: ${r.distances.join(', ')}`);

  // Öffnungszeiten: jeder Tag eine eigene Zeile, darunter die Hinweise
  const rows = getOpeningRows(r.openingHours);
  const notes = getOpeningNotes(r);
  if (rows.length || notes.length) {
    const block = document.createElement('div');
    block.className = 'text-[11px] text-slate-400';
    const head = document.createElement('div');
    head.className = 'font-semibold text-slate-300';
    head.textContent = 'Öffnungszeiten';
    block.appendChild(head);
    if (rows.length) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-[2rem,auto] gap-x-2 tabular-nums';
      rows.forEach(({ day, label, time }) => {
        const d = document.createElement('span');
        d.textContent = day;
        d.title = label;
        const t = document.createElement('span');
        t.className = 'text-slate-200';
        t.textContent = time;
        grid.append(d, t);
      });
      block.appendChild(grid);
    }
    notes.forEach(n => {
      const p = document.createElement('div');
      p.className = 'break-words';
      p.textContent = n;
      block.appendChild(p);
    });
    box.appendChild(block);
  }
  const links = document.createElement('div');
  links.className = 'flex flex-wrap gap-1.5';
  const route = buildMapsRouteUrl(r);
  if (route) links.appendChild(rangeLink('Navigation ↗', route, `Route zu ${r.name} in Google Maps`));
  if (r.homepage) links.appendChild(rangeLink('Homepage ↗', r.homepage, displayHomepage(r.homepage)));
  if (phoneHref(r.phone)) links.appendChild(rangeLink(`☎ ${r.phone}`, phoneHref(r.phone), `${r.phone} anrufen`, false));
  if (r.email) links.appendChild(rangeLink('E-Mail', `mailto:${r.email}`, r.email, false));
  if (links.childElementCount) box.appendChild(links);
  return box.childElementCount ? box : null;
}

export function renderRangeList() {
  const wrap = document.getElementById('rangeList');
  wrap.innerHTML = '';
  if (!store.customRanges.length) {
    wrap.appendChild(emptyHint('Noch keine Schießstände. Über „+ Neuer Stand“ anlegen – in der Aktivität wählst du ihn dann nur noch aus.'));
    return;
  }
  store.customRanges.forEach(r => wrap.appendChild(createMasterRow({
    title: r.name,
    subtitle: formatRangeAddress(r),
    details: rangeDetails(r),
    onEdit: () => openRangeForm(r.id),
    onRemove: () => confirmRemoveRange(r.id)
  })));
}

export function openRangeForm(id = null) {
  const r = id ? store.customRanges.find(x => x.id === id) : null;
  store.rangeEditId = r ? r.id : null;
  document.getElementById('rangeFormTitle').textContent = r ? 'Schießstand bearbeiten' : 'Neuer Schießstand';
  Object.entries(RANGE_FIELDS).forEach(([key, elId]) => {
    document.getElementById(elId).value = r ? r[key] || '' : '';
  });
  document.getElementById('rangeFormCountry').value = r ? r.country : DEFAULT_RANGE_COUNTRY;
  document.getElementById('rangeFormClosedOnHolidays').checked = Boolean(r && r.closedOnHolidays);
  document.getElementById('rangeFormAppointmentOnly').checked = Boolean(r && r.appointmentOnly);
  document.querySelectorAll('.range-dist-cb').forEach(cb => { cb.checked = Boolean(r && r.distances.includes(cb.value)); });
  document.querySelectorAll('#rangeFormHours [data-day]').forEach(row => {
    const d = r && r.openingHours[row.dataset.day];
    row.querySelector('.range-day-cb').checked = Boolean(d);
    row.querySelector('.range-day-from').value = d ? d.from : '';
    row.querySelector('.range-day-to').value = d ? d.to : '';
    syncDayRow(row);
  });
  setError('rangeFormError', '');
  const form = document.getElementById('rangeForm');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  document.getElementById('rangeFormName').focus({ preventScroll: true });
}

export function closeRangeForm() {
  store.rangeEditId = null;
  document.getElementById('rangeForm').classList.add('hidden');
}

export async function saveRangeForm() {
  const existing = store.rangeEditId ? store.customRanges.find(r => r.id === store.rangeEditId) : null;
  const raw = {
    ...Object.fromEntries(Object.entries(RANGE_FIELDS).map(([key, elId]) => [key, document.getElementById(elId).value])),
    country: document.getElementById('rangeFormCountry').value,
    closedOnHolidays: document.getElementById('rangeFormClosedOnHolidays').checked,
    appointmentOnly: document.getElementById('rangeFormAppointmentOnly').checked,
    distances: [...document.querySelectorAll('.range-dist-cb:checked')].map(cb => cb.value),
    openingHours: readRangeHours()
  };
  const badDay = WEEKDAYS.find(({ id }) => {
    const d = raw.openingHours[id];
    return d && d.from && d.to && d.from >= d.to;
  });
  if (badDay) return setError('rangeFormError', `${badDay.label}: „Bis“ muss nach „Von“ liegen.`);
  const email = raw.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('rangeFormError', 'Bitte eine gültige E-Mail-Adresse angeben.');
  const rec = sanitizeRange({ ...raw, id: existing ? existing.id : undefined });
  if (!rec) return setError('rangeFormError', 'Bitte einen Namen angeben.');
  if (raw.homepage.trim() && !rec.homepage) return setError('rangeFormError', 'Bitte eine gültige Homepage angeben (z. B. www.verein.at).');
  if (store.customRanges.some(r => r.id !== rec.id && r.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('rangeFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  if (existing) {
    // Die gerade bearbeitete Aktivität mitziehen (Name)
    if ((store.state.location || '').trim().toLowerCase() === existing.name.toLowerCase() && store.state.location !== rec.name) {
      store.state.location = rec.name;
      markDirty();
    }
    store.customRanges = store.customRanges.map(r => (r.id === rec.id ? rec : r));
  } else {
    store.customRanges.push(rec);
  }
  store.customRanges = sanitizeRangeList(store.customRanges);
  closeRangeForm();
  renderRangeList();
  renderAllEditorUI();
  showToast(existing ? 'Schießstand aktualisiert' : `${rec.name} angelegt`);
  await persist('customRanges', store.customRanges);
}

function confirmRemoveRange(id) {
  const r = store.customRanges.find(x => x.id === id);
  if (!r) return;
  openConfirm('Schießstand löschen?', `„${r.name}“ aus den Stammdaten löschen? Gespeicherte Aktivitäten behalten ihre Angabe.`, async () => {
    store.customRanges = store.customRanges.filter(x => x.id !== id);
    if (store.rangeEditId === id) closeRangeForm();
    renderRangeList();
    renderAllEditorUI();
    showToast('Schießstand gelöscht');
    await persist('customRanges', store.customRanges);
  });
}

/* ----------------------------- Wertungsmodi ------------------------------ */

function renderProfileFormButtons() {
  document.querySelectorAll('.profile-mode-btn').forEach(btn => {
    btn.className = `profile-mode-btn ${CHOICE_BASE} ${btn.dataset.profileMode === profileFormMode ? CHOICE_ON : CHOICE_OFF}`;
  });
  document.querySelectorAll('.profile-target-btn').forEach(btn => {
    btn.className = `profile-target-btn ${CHOICE_BASE} ${btn.dataset.targetType === profileFormTarget ? CHOICE_ON : CHOICE_OFF}`;
  });
  document.getElementById('profileFormShowXWrap').classList.toggle('hidden', profileFormMode !== 'rings');
}

export function renderProfileList() {
  const wrap = document.getElementById('profileList');
  wrap.innerHTML = '';
  const current = findProfileForState(store.scoringProfiles, store.state);
  store.scoringProfiles.forEach(p => wrap.appendChild(createMasterRow({
    title: p.name + (current && current.id === p.id ? '  ✓' : ''),
    subtitle: describeProfile(p),
    onEdit: () => openProfileForm(p.id),
    onRemove: store.scoringProfiles.length > 1 ? () => confirmRemoveProfile(p.id) : null
  })));
}

export function openProfileForm(id = null) {
  const p = id ? store.scoringProfiles.find(x => x.id === id) : null;
  store.profileEditId = p ? p.id : null;
  profileFormMode = p ? (p.mode === 'ipsc' ? `ipsc-${p.ipscFactor}` : 'rings') : 'rings';
  profileFormTarget = p ? p.targetType : 'target';
  document.getElementById('profileFormTitle').textContent = p ? 'Wertungsmodus bearbeiten' : 'Neuer Wertungsmodus';
  document.getElementById('profileFormName').value = p ? p.name : '';
  document.getElementById('profileFormSort').checked = p ? p.sortRoundHitsDesc : true;
  document.getElementById('profileFormShowX').checked = p ? p.showXCount : true;
  setError('profileFormError', '');
  renderProfileFormButtons();
  document.getElementById('profileForm').classList.remove('hidden');
  document.getElementById('profileFormName').focus({ preventScroll: true });
}

export function closeProfileForm() {
  store.profileEditId = null;
  document.getElementById('profileForm').classList.add('hidden');
}

export async function saveProfileForm() {
  const existing = store.profileEditId ? store.scoringProfiles.find(p => p.id === store.profileEditId) : null;
  const isIpsc = profileFormMode !== 'rings';
  const rec = sanitizeScoringProfile({
    id: existing ? existing.id : undefined,
    name: document.getElementById('profileFormName').value,
    mode: isIpsc ? 'ipsc' : 'rings',
    ipscFactor: profileFormMode === 'ipsc-major' ? 'major' : 'minor',
    targetType: profileFormTarget,
    sortRoundHitsDesc: document.getElementById('profileFormSort').checked,
    showXCount: !isIpsc && document.getElementById('profileFormShowX').checked
  });
  if (!rec) return setError('profileFormError', 'Bitte einen Namen angeben.');
  if (store.scoringProfiles.some(p => p.id !== rec.id && p.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('profileFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  const usedNow = existing && findProfileForState(store.scoringProfiles, store.state)?.id === existing.id;
  store.scoringProfiles = existing
    ? store.scoringProfiles.map(p => (p.id === rec.id ? rec : p))
    : [...store.scoringProfiles, rec];
  if (usedNow) {
    applyProfileToState(store.state, rec);
    markDirty();
  }
  closeProfileForm();
  renderProfileList();
  renderAllEditorUI();
  showToast(existing ? 'Wertungsmodus aktualisiert' : `${rec.name} angelegt`);
  await persist('scoringProfiles', store.scoringProfiles);
}

function confirmRemoveProfile(id) {
  const p = store.scoringProfiles.find(x => x.id === id);
  if (!p || store.scoringProfiles.length <= 1) return;
  openConfirm('Wertungsmodus löschen?', `„${p.name}“ löschen? Gespeicherte Aktivitäten behalten ihre Wertung.`, async () => {
    store.scoringProfiles = store.scoringProfiles.filter(x => x.id !== id);
    if (store.profileEditId === id) closeProfileForm();
    renderProfileList();
    renderAllEditorUI();
    showToast('Wertungsmodus gelöscht');
    await persist('scoringProfiles', store.scoringProfiles);
  });
}

/* ------------------------------ Ansicht ---------------------------------- */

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
  const el = id && document.getElementById(id);
  if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

export function bindMasterEvents() {
  document.getElementById('btnNewWeapon').addEventListener('click', () => openWeaponForm());
  document.getElementById('btnWeaponFormCancel').addEventListener('click', closeWeaponForm);
  document.getElementById('btnWeaponFormSave').addEventListener('click', saveWeaponForm);
  document.querySelectorAll('.weapon-type-btn').forEach(btn => btn.addEventListener('click', () => {
    weaponFormType = btn.dataset.weaponType;
    renderWeaponTypeButtons();
  }));
  document.getElementById('weaponFormName').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveWeaponForm(); }
  });
  // Enter im Kaliber-Feld fügt das Kaliber hinzu (leeres Feld: speichern)
  document.getElementById('weaponFormCaliber').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (e.target.value.trim()) addWeaponFormCaliber();
    else saveWeaponForm();
  });
  document.getElementById('btnWeaponAddCaliber').addEventListener('click', () => {
    addWeaponFormCaliber();
    document.getElementById('weaponFormCaliber').focus();
  });

  buildRangeFormControls();
  document.getElementById('btnNewRange').addEventListener('click', () => openRangeForm());
  document.getElementById('btnRangeFormCancel').addEventListener('click', closeRangeForm);
  document.getElementById('btnRangeFormSave').addEventListener('click', saveRangeForm);
  document.querySelectorAll('.range-form-input').forEach(inp => inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveRangeForm(); }
  }));

  document.getElementById('btnNewProfile').addEventListener('click', () => openProfileForm());
  document.getElementById('btnProfileFormCancel').addEventListener('click', closeProfileForm);
  document.getElementById('btnProfileFormSave').addEventListener('click', saveProfileForm);
  document.querySelectorAll('.profile-mode-btn').forEach(btn => btn.addEventListener('click', () => {
    const wasIpsc = profileFormMode !== 'rings';
    profileFormMode = btn.dataset.profileMode;
    const isIpsc = profileFormMode !== 'rings';
    if (isIpsc && !wasIpsc && profileFormTarget === 'target') profileFormTarget = 'ipsc';
    if (!isIpsc && wasIpsc && profileFormTarget === 'ipsc') profileFormTarget = 'target';
    renderProfileFormButtons();
  }));
  document.querySelectorAll('.profile-target-btn').forEach(btn => btn.addEventListener('click', () => {
    profileFormTarget = btn.dataset.targetType;
    renderProfileFormButtons();
  }));

  document.getElementById('btnNewAmmo').addEventListener('click', () => openAmmoForm());
  document.getElementById('btnAmmoFormClose').addEventListener('click', closeAmmoForm);
  document.getElementById('btnAmmoFormCancel').addEventListener('click', closeAmmoForm);
  document.getElementById('btnAmmoFormSave').addEventListener('click', saveAmmoForm);
  document.querySelectorAll('.ammo-form-input').forEach(inp => {
    inp.addEventListener('input', () => { setAmmoFormError(''); updateAmmoFormPreview(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveAmmoForm(); } });
  });

  document.querySelectorAll('.goto-master-btn').forEach(btn => btn.addEventListener('click', () => gotoMaster(btn.dataset.gotoMaster)));
}
