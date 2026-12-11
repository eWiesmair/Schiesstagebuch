// Trainingsnachweis: Optionen (Zeitraum, Filter, Inhalt), Vorschau als A4-Blatt und Drucken / PDF.
import { dbSetMeta } from '../core/db.js';
import { sortByName } from '../core/format.js';
import { getTodayIso } from '../core/model.js';
import { hasShooter } from '../core/people.js';
import {
  buildRecordData, buildRecordHtml, buildRecordTitle, describeRecordFilter, filterRecordSessions,
  listRecordLocations, mergeRecordOptions, RECORD_PERIODS, RECORD_TYPES, resolveRecordPeriod, sanitizeRecordOptions, selectedRecordTypes
} from '../core/record.js';
import { getSessionType } from '../core/sessionType.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { gotoMaster } from './master.js';

const CHIP = 'px-2.5 py-2 rounded-xl border text-xs font-semibold transition active:scale-95';
const CHIP_ON = 'bg-gold-500/15 border-gold-400 text-gold-300';
const CHIP_OFF = 'bg-tactical-950 border-white/10 text-slate-300 hover:bg-tactical-800';
const CHECK = 'flex items-center gap-2 px-2.5 py-2 rounded-xl border border-white/10 bg-tactical-950 has-[:checked]:border-gold-400 has-[:checked]:bg-gold-500/15 text-sm font-semibold text-slate-200 cursor-pointer select-none min-w-0';
const TOGGLES = {
  showResults: 'recordShowResults',
  showSignatureColumn: 'recordShowSignatureColumn',
  showShooterDeclaration: 'recordShowShooterDeclaration',
  showClubConfirmation: 'recordShowClubConfirmation'
};

let opts = sanitizeRecordOptions(null);
// Gespeicherter Stand, auf dem der Arbeitsstand opts aufbaut (beim Öffnen bzw. Speichern) – für den Abgleich
let baseOpts = sanitizeRecordOptions(null);
let selectedLocations = null; // Set (Kleinbuchstaben) der gewählten Stände; wird beim Öffnen auf „alle“ gesetzt

const period = () => resolveRecordPeriod(opts.period, getTodayIso(), opts);
const allLocations = () => listRecordLocations(store.sessions);
const selectedClubs = () => store.clubs.filter(c => !opts.excludedClubIds.includes(c.id));

function currentFilter() {
  const { from, to } = period();
  const locations = allLocations().map(l => l.name).filter(n => selectedLocations.has(n.toLowerCase()));
  return { from, to, types: selectedRecordTypes(opts), locations };
}

function chip(label, active, onClick, data) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `${CHIP} ${active ? CHIP_ON : CHIP_OFF}`;
  b.textContent = label;
  Object.assign(b.dataset, data);
  b.setAttribute('aria-pressed', String(active));
  b.addEventListener('click', onClick);
  return b;
}

function checkTile(label, checked, onChange, data = {}) {
  const l = document.createElement('label');
  l.className = CHECK;
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.className = 'w-4 h-4 accent-gold-500 shrink-0';
  cb.checked = checked;
  Object.assign(cb.dataset, data);
  cb.addEventListener('change', () => onChange(cb.checked));
  const span = document.createElement('span');
  span.className = 'truncate';
  span.textContent = label;
  l.append(cb, span);
  return l;
}

function renderRecordModal() {
  const { from, to } = period();
  byId('recordShooterHint').classList.toggle('hidden', hasShooter(store.shooter));

  const periods = byId('recordPeriods');
  periods.innerHTML = '';
  RECORD_PERIODS.forEach(p => periods.appendChild(chip(p.label, opts.period === p.id, () => {
    if (p.id === 'custom') Object.assign(opts, period());
    opts.period = p.id;
    renderRecordModal();
  }, { recordPeriod: p.id })));
  byId('recordFrom').value = from;
  byId('recordTo').value = to;

  // Arten: frei kombinierbar, mit Anzahl im Zeitraum (unabhängig von Art- und Standfilter)
  const allInPeriod = filterRecordSessions(store.sessions, { from, to });
  const types = byId('recordTypes');
  types.innerHTML = '';
  RECORD_TYPES.forEach(t => {
    const n = allInPeriod.filter(s => getSessionType(s) === t.id).length;
    types.appendChild(checkTile(`${t.label} (${n})`, !opts.excludedTypes.includes(t.id), (on) => {
      const excluded = new Set(opts.excludedTypes);
      if (on) excluded.delete(t.id); else excluded.add(t.id);
      opts.excludedTypes = RECORD_TYPES.map(x => x.id).filter(id => excluded.has(id));
      renderRecordModal();
    }, { recordType: t.id }));
  });

  // Stände: Anzahl im gewählten Zeitraum und Art (unabhängig vom Standfilter)
  const inPeriod = filterRecordSessions(store.sessions, { from, to, types: selectedRecordTypes(opts) });
  const locWrap = byId('recordLocations');
  locWrap.innerHTML = '';
  const locs = allLocations();
  if (!locs.length) locWrap.innerHTML = '<p class="text-xs text-slate-400">Noch keine Einträge.</p>';
  locs.forEach(({ name }) => {
    const key = name.toLowerCase();
    const n = inPeriod.filter(s => String(s.location || '').trim().toLowerCase() === key).length;
    locWrap.appendChild(checkTile(`${name || 'Ohne Angabe'} (${n})`, selectedLocations.has(key), (on) => {
      if (on) selectedLocations.add(key); else selectedLocations.delete(key);
      renderRecordCount();
    }, { recordLocation: name }));
  });

  const clubWrap = byId('recordClubs');
  clubWrap.innerHTML = '';
  if (!store.clubs.length) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400 sm:col-span-2';
    p.innerHTML = 'Keine Vereine angelegt. <button type="button" data-goto-master="clubs" class="record-goto-master font-semibold text-gold-400 hover:text-gold-300">Verein anlegen</button>';
    clubWrap.appendChild(p);
  }
  sortByName(store.clubs).forEach(c => clubWrap.appendChild(checkTile(c.name, selectedClubs().includes(c), (on) => {
    const excluded = new Set(opts.excludedClubIds.filter(id => store.clubs.some(x => x.id === id)));
    if (on) excluded.delete(c.id); else excluded.add(c.id);
    opts.excludedClubIds = [...excluded];
  }, { recordClub: c.id })));

  Object.entries(TOGGLES).forEach(([key, id]) => { byId(id).checked = opts[key]; });
  renderRecordCount();
}

function renderRecordCount() {
  const list = filterRecordSessions(store.sessions, currentFilter());
  const { count, ceremonies, shots } = buildRecordData(list, period()).totals;
  byId('recordCount').textContent = [
    `${count} ${count === 1 ? 'Termin' : 'Termine'}`,
    ceremonies ? `+ ${ceremonies} ${ceremonies === 1 ? 'Siegerehrung' : 'Siegerehrungen'}` : '',
    `${shots} Schuss`
  ].filter(Boolean).join(' · ');
}

export function openRecordModal() {
  opts = sanitizeRecordOptions(store.recordOptions);
  baseOpts = { ...opts };
  selectedLocations = new Set(allLocations().map(l => l.name.toLowerCase()));
  renderRecordModal();
  byId('recordModal').classList.remove('hidden');
}

export function closeRecordModal() {
  byId('recordModal').classList.add('hidden');
}

function saveOptions() {
  store.recordOptions = { ...opts };
  baseOpts = { ...opts };
  dbSetMeta('recordOptions', store.recordOptions).catch(err => console.warn('Optionen nicht gespeichert:', err));
}

// Blatt an die Bildschirmbreite anpassen (beim Drucken immer 100 %)
function fitSheet() {
  const sheet = byId('recordSheet');
  const doc = sheet.querySelector('.tn-doc');
  if (!doc) return;
  sheet.style.zoom = '1';
  const scroll = byId('recordScroll');
  const style = getComputedStyle(scroll);
  const avail = scroll.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const zoom = Math.min(1, avail / doc.offsetWidth);
  sheet.style.zoom = String(Math.max(0.3, zoom));
}

let documentTitle = '';

export function openRecordPreview() {
  const filter = currentFilter();
  const sessions = filterRecordSessions(store.sessions, filter);
  if (!sessions.length) return showToast('Keine Einträge für diese Auswahl.');
  saveOptions();
  const data = buildRecordData(sessions, filter, { profiles: store.scoringProfiles, ranges: store.customRanges });
  const periodLabel = opts.period === 'custom' ? '' : RECORD_PERIODS.find(p => p.id === opts.period).label;
  byId('recordSheet').innerHTML = buildRecordHtml(data, {
    ...opts,
    periodLabel,
    filterNote: describeRecordFilter(filter, allLocations())
  }, { shooter: store.shooter, clubs: selectedClubs(), createdIso: getTodayIso() });
  documentTitle = buildRecordTitle(store.shooter, filter.from, filter.to);
  closeRecordModal();
  byId('recordPreview').classList.remove('hidden');
  fitSheet();
}

export function closeRecordPreview() {
  byId('recordPreview').classList.add('hidden');
  byId('recordSheet').innerHTML = '';
}

// Druckdialog des Browsers: nur das Blatt wird gedruckt; der Titel wird zum Vorschlag für den PDF-Dateinamen.
export function printRecord() {
  const oldTitle = document.title;
  const restore = () => {
    document.body.classList.remove('print-record');
    document.title = oldTitle;
    window.removeEventListener('afterprint', restore);
  };
  document.body.classList.add('print-record');
  document.title = documentTitle || oldTitle;
  window.addEventListener('afterprint', restore);
  try {
    window.print();
  } catch (err) {
    console.warn('Drucken nicht möglich:', err);
    restore();
    showToast('Drucken wird hier nicht unterstützt.');
  }
}

export function bindRecordEvents() {
  byId('btnOpenRecord').addEventListener('click', openRecordModal);
  byId('btnRecordClose').addEventListener('click', closeRecordModal);
  byId('recordModal').addEventListener('click', (e) => { if (e.target.id === 'recordModal') closeRecordModal(); });
  byId('btnRecordPreview').addEventListener('click', openRecordPreview);
  byId('btnRecordBack').addEventListener('click', () => { closeRecordPreview(); openRecordModalKeep(); });
  byId('btnRecordPrint').addEventListener('click', printRecord);
  ['recordFrom', 'recordTo'].forEach(id => byId(id).addEventListener('change', () => {
    const { from, to } = period();
    opts.from = byId('recordFrom').value || from;
    opts.to = byId('recordTo').value || to;
    opts.period = 'custom';
    renderRecordModal();
  }));
  byId('btnRecordLocAll').addEventListener('click', () => {
    selectedLocations = new Set(allLocations().map(l => l.name.toLowerCase()));
    renderRecordModal();
  });
  byId('btnRecordLocNone').addEventListener('click', () => {
    selectedLocations = new Set();
    renderRecordModal();
  });
  Object.entries(TOGGLES).forEach(([key, id]) => byId(id).addEventListener('change', (e) => { opts[key] = e.target.checked; }));
  byId('recordModal').addEventListener('click', (e) => {
    const btn = e.target.closest('.record-goto-master');
    if (!btn) return;
    closeRecordModal();
    gotoMaster(btn.dataset.gotoMaster);
  });
  window.addEventListener('resize', () => { if (!byId('recordPreview').classList.contains('hidden')) fitSheet(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!byId('recordPreview').classList.contains('hidden')) closeRecordPreview();
    else closeRecordModal();
  });
}

/**
 * Nach dem Einspielen von Cloud-Ständen (store.recordOptions neu geladen): im offenen Dialog bzw. in der Vorschau
 * unveränderte Optionen übernehmen den neuen Stand, eigene Änderungen bleiben (mergeRecordOptions). Ohne Änderung
 * des gespeicherten Stands passiert nichts.
 */
export function applyIncomingRecordOptions() {
  const incoming = sanitizeRecordOptions(store.recordOptions);
  if (JSON.stringify(incoming) === JSON.stringify(baseOpts)) return;
  opts = mergeRecordOptions(baseOpts, opts, incoming);
  baseOpts = incoming;
  if (!byId('recordModal').classList.contains('hidden')) renderRecordModal();
}

// Zurück aus der Vorschau: Optionen und Standauswahl bleiben erhalten
function openRecordModalKeep() {
  renderRecordModal();
  byId('recordModal').classList.remove('hidden');
}
