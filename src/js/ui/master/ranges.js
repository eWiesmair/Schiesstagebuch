// Stammdaten: Schießstände (Adresse, Kontakt, Distanzen, Öffnungszeiten).
import {
  buildMapsRouteUrl, DEFAULT_RANGE_COUNTRY, displayHomepage, formatRangeAddress, getOpeningNotes, getOpeningRows, phoneHref,
  RANGE_COUNTRIES, RANGE_DISTANCE_OPTIONS, sanitizeRange, sanitizeRangeList, WEEKDAYS
} from '../../core/ranges.js';
import { store } from '../../store.js';
import { openConfirm, showToast } from '../dialogs.js';
import { markDirty } from '../draft.js';
import { renderAllEditorUI } from '../editor.js';
import { createMasterRow, emptyHint, persist, setError } from './common.js';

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

export function bindRangeEvents() {
  buildRangeFormControls();
  document.getElementById('btnNewRange').addEventListener('click', () => openRangeForm());
  document.getElementById('btnRangeFormCancel').addEventListener('click', closeRangeForm);
  document.getElementById('btnRangeFormSave').addEventListener('click', saveRangeForm);
  document.querySelectorAll('.range-form-input').forEach(inp => inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveRangeForm(); }
  }));
}
