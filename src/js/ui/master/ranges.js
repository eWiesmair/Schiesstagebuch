// Stammdaten: Schießstände (Adresse, Kontakt, Distanzen, Öffnungszeiten).
import {
  buildMapsRouteUrl, DEFAULT_RANGE_COUNTRY, displayHomepage, formatRangeAddress, getOpeningNotes, getOpeningRows,
  RANGE_COUNTRIES, RANGE_DISTANCE_OPTIONS, sanitizeRange, sanitizeRangeList, WEEKDAYS
} from '../../core/ranges.js';
import { sortByName } from '../../core/format.js';
import { store } from '../../store.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { renderAllEditorUI } from '../editor.js';
import { applyMasterDataChange } from '../sessions.js';
import { confirmRemoveMaster, contactLinks, createMasterRow, emptyHint, expandMasterSection, setError, setMasterSummary } from './common.js';
import { persist } from '../persist.js';
import { cancelRecordEdit, newRecord, openRecord, recordSaved, registerRecordKind } from '../itemPage.js';

// Textfelder des Formulars (Land, Distanzen und Öffnungszeiten werden eigens behandelt)
const RANGE_FIELDS = {
  name: 'rangeFormName', street: 'rangeFormStreet', zip: 'rangeFormZip', city: 'rangeFormCity',
  homepage: 'rangeFormHomepage', phone: 'rangeFormPhone', email: 'rangeFormEmail', openingNote: 'rangeFormOpeningNote'
};
const TIME_INPUT = 'min-w-0 flex-1 px-2 py-1.5 rounded-lg bg-tactical-900 border border-white/15 focus:border-gold-400 focus:outline-none text-sm font-medium text-white [color-scheme:dark] disabled:opacity-35';
const CHECK_TILE = 'flex items-center gap-2 px-2.5 py-2 rounded-xl border border-white/10 bg-tactical-900 has-[:checked]:border-gold-400 has-[:checked]:bg-gold-500/15 text-sm font-semibold text-slate-200 cursor-pointer select-none';

// Länderliste, Distanz-Checkboxen und Wochentag-Zeilen einmalig aufbauen
function buildRangeFormControls() {
  const country = byId('rangeFormCountry');
  RANGE_COUNTRIES.forEach(c => {
    const o = document.createElement('option');
    o.value = c; o.textContent = c;
    country.appendChild(o);
  });

  const dist = byId('rangeFormDistances');
  RANGE_DISTANCE_OPTIONS.forEach(d => {
    const label = document.createElement('label');
    label.className = CHECK_TILE;
    label.innerHTML = '<input type="checkbox" class="range-dist-cb w-4 h-4 accent-gold-500 shrink-0" />';
    label.querySelector('input').value = d;
    label.append(d);
    dist.appendChild(label);
  });

  const hours = byId('rangeFormHours');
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

// Öffnungszeiten für die Detailseite: jeder Tag eine eigene Zeile, darunter die Hinweise
function openingHoursNode(r) {
  const rows = getOpeningRows(r.openingHours);
  const notes = getOpeningNotes(r);
  if (!rows.length && !notes.length) return null;
  const block = document.createElement('div');
  if (rows.length) {
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-[2rem,auto] gap-x-2 tabular-nums';
    rows.forEach(({ day, label, time }) => {
      const d = document.createElement('span');
      d.className = 'text-slate-400';
      d.textContent = day;
      d.title = label;
      const t = document.createElement('span');
      t.textContent = time;
      grid.append(d, t);
    });
    block.appendChild(grid);
  }
  notes.forEach(n => {
    const p = document.createElement('div');
    p.className = 'text-slate-300 break-words';
    p.textContent = n;
    block.appendChild(p);
  });
  return block;
}

// Detailseite (ui/itemPage.js)
function rangeFacts(r) {
  return [
    ['Adresse', formatRangeAddress(r)], ['Distanzen', r.distances.join(', ')], ['Öffnungszeiten', openingHoursNode(r)],
    ['Homepage', r.homepage ? displayHomepage(r.homepage) : ''], ['Telefon', r.phone], ['E-Mail', r.email],
    ['Öffnen', contactLinks({ route: buildMapsRouteUrl(r), homepage: r.homepage, phone: r.phone, email: r.email, name: r.name })]
  ];
}

export function renderRangeList() {
  const wrap = byId('rangeList');
  wrap.innerHTML = '';
  setMasterSummary('masterRanges', String(store.customRanges.length));
  if (!store.customRanges.length) {
    wrap.appendChild(emptyHint('Noch keine Schießstände. Über „+ Neuer Stand“ anlegen – im Eintrag wählst du ihn dann nur noch aus.'));
    return;
  }
  sortByName(store.customRanges).forEach(r => wrap.appendChild(createMasterRow({
    title: r.name,
    subtitle: formatRangeAddress(r),
    onOpen: () => openRecord('range', r.id)
  })));
}

function openRangeForm(id = null) {
  const r = id ? store.customRanges.find(x => x.id === id) : null;
  store.rangeEditId = r ? r.id : null;
  byId('rangeFormTitle').textContent = r ? 'Schießstand bearbeiten' : 'Neuer Schießstand';
  Object.entries(RANGE_FIELDS).forEach(([key, elId]) => {
    byId(elId).value = r ? r[key] || '' : '';
  });
  byId('rangeFormCountry').value = r ? r.country : DEFAULT_RANGE_COUNTRY;
  byId('rangeFormClosedOnHolidays').checked = Boolean(r && r.closedOnHolidays);
  byId('rangeFormAppointmentOnly').checked = Boolean(r && r.appointmentOnly);
  document.querySelectorAll('.range-dist-cb').forEach(cb => { cb.checked = Boolean(r && r.distances.includes(cb.value)); });
  document.querySelectorAll('#rangeFormHours [data-day]').forEach(row => {
    const d = r && r.openingHours[row.dataset.day];
    row.querySelector('.range-day-cb').checked = Boolean(d);
    row.querySelector('.range-day-from').value = d ? d.from : '';
    row.querySelector('.range-day-to').value = d ? d.to : '';
    syncDayRow(row);
  });
  setError('rangeFormError', '');
  const form = byId('rangeForm');
  expandMasterSection('masterRanges');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  byId('rangeFormName').focus({ preventScroll: true });
}

export function closeRangeForm() {
  store.rangeEditId = null;
  byId('rangeForm').classList.add('hidden');
}

async function saveRangeForm() {
  const existing = store.rangeEditId ? store.customRanges.find(r => r.id === store.rangeEditId) : null;
  const raw = {
    ...Object.fromEntries(Object.entries(RANGE_FIELDS).map(([key, elId]) => [key, byId(elId).value])),
    country: byId('rangeFormCountry').value,
    closedOnHolidays: byId('rangeFormClosedOnHolidays').checked,
    appointmentOnly: byId('rangeFormAppointmentOnly').checked,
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
    store.customRanges = store.customRanges.map(r => (r.id === rec.id ? rec : r));
  } else {
    store.customRanges.push(rec);
  }
  store.customRanges = sanitizeRangeList(store.customRanges);
  recordSaved(rec.id);
  renderRangeList();
  renderAllEditorUI();
  showToast(existing ? 'Schießstand aktualisiert' : `${rec.name} angelegt`);
  await persist('customRanges', store.customRanges);
  // Neuen Namen in alle Einträge übernehmen, die diesen Stand verwenden (über die ID)
  if (existing) {
    await applyMasterDataChange();
    renderAllEditorUI();
  }
}

function confirmRemoveRange(id) {
  const r = store.customRanges.find(x => x.id === id);
  if (!r) return;
  confirmRemoveMaster({
    kind: 'range', id, storeKey: 'customRanges', label: 'Schießstand', name: r.name,
    rerender: () => { renderRangeList(); renderAllEditorUI(); }
  });
}

export function bindRangeEvents() {
  buildRangeFormControls();
  registerRecordKind({
    kind: 'range', label: 'Schießstand', newTitle: 'Neuer Schießstand', formId: 'rangeForm',
    find: (id) => store.customRanges.find(r => r.id === id) || null,
    title: (r) => r.name, facts: rangeFacts,
    open: openRangeForm, close: closeRangeForm, remove: confirmRemoveRange
  });
  byId('btnNewRange').addEventListener('click', () => newRecord('range'));
  byId('btnRangeFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnRangeFormSave').addEventListener('click', saveRangeForm);
  document.querySelectorAll('.range-form-input').forEach(inp => inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveRangeForm(); }
  }));
}
