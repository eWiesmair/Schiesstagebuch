// Nachweis-Seite: Trainingsnachweis (Einstieg) sowie Behördenkontakte & Kontrollen (Liste, Formular).
import {
  AUTHORITY_RESULTS, AUTHORITY_TYPES, authorityResultLabel, authorityTypeLabel, isFollowUpDue, listAuthorities,
  sanitizeAuthorityEntry, sanitizeAuthorityLog, summarizeAuthorityLog
} from '../core/authority.js';
import { formatShortDate, plural } from '../core/format.js';
import { getTodayIso } from '../core/model.js';
import { hasShooter } from '../core/people.js';
import { summarizeRecentRecord } from '../core/record.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId, fillSelect } from './dom.js';
import { confirmRemoveMaster, createMasterRow, emptyHint, setError } from './master/common.js';
import { persist } from './persist.js';
import { cancelRecordEdit, newRecord, openRecord, recordSaved, registerRecordKind } from './itemPage.js';

const FIELDS = {
  date: 'authorityFormDate', type: 'authorityFormType', authority: 'authorityFormAuthority', subject: 'authorityFormSubject',
  person: 'authorityFormPerson', reference: 'authorityFormReference', result: 'authorityFormResult',
  followUp: 'authorityFormFollowUp', note: 'authorityFormNote'
};
const RESULT_STYLE = {
  ok: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  issue: 'bg-red-500/15 border-red-500/35 text-red-300',
  pending: 'bg-amber-500/15 border-amber-500/35 text-amber-300'
};

let editId = null;

export function renderProofView() {
  const today = getTodayIso();
  const recent = summarizeRecentRecord(store.sessions, today);
  byId('proofRecordCount').textContent = `${plural(recent.count, 'Termin', 'Termine')}`;
  byId('proofRecordMonths').textContent = `${recent.activeMonths} / ${recent.months}`;
  byId('proofShooterHint').classList.toggle('hidden', hasShooter(store.shooter));
  renderAuthorityList();
}

function renderSummary() {
  const box = byId('authoritySummary');
  box.innerHTML = '';
  const today = getTodayIso();
  const sum = summarizeAuthorityLog(store.authorityLog, today);
  const lines = [];
  if (sum.lastCheck) {
    lines.push(['text-slate-300', `Letzte Kontrolle / Überprüfung: ${formatShortDate(sum.lastCheck.date)} – ${sum.lastCheck.authority}`]);
  }
  if (sum.nextFollowUp) {
    const due = isFollowUpDue(sum.nextFollowUp, today);
    lines.push([due ? 'text-amber-300 font-semibold' : 'text-slate-300',
      `${due ? '⚠ Frist fällig' : 'Nächste Frist'}: ${formatShortDate(sum.nextFollowUp.followUp)} – ${sum.nextFollowUp.subject || sum.nextFollowUp.authority}${sum.dueCount > 1 ? ` (${sum.dueCount} fällig)` : ''}`]);
  }
  lines.forEach(([cls, text]) => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    box.appendChild(p);
  });
  box.classList.toggle('hidden', !lines.length);
}

function badge(text, cls) {
  const span = document.createElement('span');
  span.className = `px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${cls}`;
  span.textContent = text;
  return span;
}

// Detailseite (ui/itemPage.js)
function authorityFacts(e) {
  const due = e.followUp && isFollowUpDue(e, getTodayIso());
  return [
    ['Datum', formatShortDate(e.date)], ['Art', authorityTypeLabel(e.type)], ['Behörde / Stelle', e.authority],
    ['Anlass / Betreff', e.subject], ['Sachbearbeiter / Kontrollorgan', e.person], ['Geschäftszahl', e.reference],
    ['Ergebnis', e.result ? badge(authorityResultLabel(e.result), RESULT_STYLE[e.result]) : ''],
    ['Frist / Wiedervorlage', e.followUp
      ? badge(`${due ? '⚠ ' : ''}${formatShortDate(e.followUp)}`, due ? 'bg-amber-500/15 border-amber-500/35 text-amber-300' : 'bg-tactical-900 border-white/10 text-slate-300')
      : ''],
    ['Notiz', e.note]
  ];
}

// Listenzeile: Behörde, Ergebnis und (fällige) Frist in einer Zeile
function authoritySubtitle(e, today) {
  const due = e.followUp && isFollowUpDue(e, today);
  return [
    e.authority, e.result ? authorityResultLabel(e.result) : '',
    e.followUp ? `${due ? '⚠ ' : ''}Frist ${formatShortDate(e.followUp)}` : ''
  ].filter(Boolean).join(' · ');
}

function renderAuthorityList() {
  renderSummary();
  const wrap = byId('authorityList');
  wrap.innerHTML = '';
  if (!store.authorityLog.length) {
    wrap.appendChild(emptyHint('Noch keine Einträge. Über „+ Neuer Eintrag“ z. B. eine Verwahrungskontrolle, eine Verlässlichkeitsprüfung oder ein Schreiben der Behörde festhalten.'));
    return;
  }
  const today = getTodayIso();
  store.authorityLog.forEach(e => wrap.appendChild(createMasterRow({
    title: `${formatShortDate(e.date)} · ${authorityTypeLabel(e.type, true)}`,
    subtitle: authoritySubtitle(e, today),
    label: `Eintrag vom ${formatShortDate(e.date)}`,
    onOpen: () => openRecord('authority', e.id)
  })));
}

function fillSuggestions() {
  const dl = byId('authoritySuggestions');
  dl.innerHTML = '';
  listAuthorities(store.authorityLog).forEach(name => {
    const o = document.createElement('option');
    o.value = name;
    dl.appendChild(o);
  });
}

function openAuthorityForm(id = null) {
  const e = id ? store.authorityLog.find(x => x.id === id) : null;
  editId = e ? e.id : null;
  byId('authorityFormTitle').textContent = e ? 'Eintrag bearbeiten' : 'Neuer Eintrag';
  Object.entries(FIELDS).forEach(([key, elId]) => { byId(elId).value = e ? e[key] || '' : ''; });
  if (!e) {
    byId('authorityFormDate').value = getTodayIso();
    byId('authorityFormType').value = 'check';
  }
  fillSuggestions();
  setError('authorityFormError', '');
  const form = byId('authorityForm');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  byId('authorityFormAuthority').focus({ preventScroll: true });
}

export function closeAuthorityForm() {
  editId = null;
  byId('authorityForm').classList.add('hidden');
}

async function saveAuthorityForm() {
  const raw = Object.fromEntries(Object.entries(FIELDS).map(([key, id]) => [key, byId(id).value]));
  if (!raw.date) return setError('authorityFormError', 'Bitte das Datum angeben.');
  if (!raw.authority.trim()) return setError('authorityFormError', 'Bitte die Behörde bzw. Stelle angeben.');
  const existing = editId ? store.authorityLog.find(x => x.id === editId) : null;
  const rec = sanitizeAuthorityEntry({ ...raw, id: existing ? existing.id : undefined, updatedAt: new Date().toISOString() });
  if (!rec) return setError('authorityFormError', 'Bitte ein gültiges Datum angeben.');
  store.authorityLog = sanitizeAuthorityLog(existing
    ? store.authorityLog.map(x => (x.id === rec.id ? rec : x))
    : [...store.authorityLog, rec]);
  recordSaved(rec.id);
  renderAuthorityList();
  showToast(existing ? 'Eintrag aktualisiert' : 'Eintrag gespeichert');
  await persist('authorityLog', store.authorityLog);
}

function confirmRemoveAuthority(id) {
  const e = store.authorityLog.find(x => x.id === id);
  if (!e) return;
  confirmRemoveMaster({
    kind: 'authority', id, storeKey: 'authorityLog', label: 'Behördenkontakt',
    name: `${authorityTypeLabel(e.type)} vom ${formatShortDate(e.date)} (${e.authority})`,
    rerender: renderAuthorityList
  });
}


export function bindProofEvents() {
  fillSelect(byId('authorityFormType'), AUTHORITY_TYPES.map(t => [t.id, t.label]));
  fillSelect(byId('authorityFormResult'), AUTHORITY_RESULTS.map(r => [r.id, r.label]));
  registerRecordKind({
    kind: 'authority', label: 'Behördenkontakt', newTitle: 'Neuer Eintrag', formId: 'authorityForm',
    listView: 'proof', header: 'Nachweis',
    find: (id) => store.authorityLog.find(x => x.id === id) || null,
    title: (e) => `${formatShortDate(e.date)} · ${authorityTypeLabel(e.type, true)}`, facts: authorityFacts,
    open: openAuthorityForm, close: closeAuthorityForm, remove: confirmRemoveAuthority
  });
  byId('btnNewAuthority').addEventListener('click', () => newRecord('authority'));
  byId('btnAuthorityFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnAuthorityFormSave').addEventListener('click', saveAuthorityForm);
  document.querySelectorAll('.authority-form-input').forEach(inp => inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveAuthorityForm(); }
  }));
}
