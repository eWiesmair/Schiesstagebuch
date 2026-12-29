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
import { addLine, byId, fillDatalist, fillSelect } from './dom.js';
import { createMasterRow, emptyHint, registerMasterKind, saveMasterRecord, setError } from './master/common.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from './itemPage.js';
import { registerHeaderHint, renderHeaderHints } from './headerHints.js';
import { registerView, switchView } from './router.js';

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
    addLine(box, text, cls);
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
  renderHeaderHints();
  const wrap = byId('authorityList');
  wrap.innerHTML = '';
  if (!store.authorityLog.length) {
    wrap.appendChild(emptyHint('Noch keine Einträge vorhanden. Tippe auf „+ Neuer Eintrag“, um zum Beispiel eine Verwahrungskontrolle, eine Verlässlichkeitsprüfung oder ein Schreiben der Behörde zu erfassen.'));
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

function openAuthorityForm(id = null) {
  const e = id ? store.authorityLog.find(x => x.id === id) : null;
  Object.entries(FIELDS).forEach(([key, elId]) => { byId(elId).value = e ? e[key] || '' : ''; });
  if (!e) {
    byId('authorityFormDate').value = getTodayIso();
    byId('authorityFormType').value = 'check';
  }
  fillDatalist('authoritySuggestions', listAuthorities(store.authorityLog));
  setError('authorityFormError', '');
  const form = byId('authorityForm');
  form.classList.remove('hidden');
  byId('authorityFormAuthority').focus({ preventScroll: true });
}

function closeAuthorityForm() {
  byId('authorityForm').classList.add('hidden');
}

async function saveAuthorityForm() {
  const raw = Object.fromEntries(Object.entries(FIELDS).map(([key, id]) => [key, byId(id).value]));
  if (!raw.date) return setError('authorityFormError', 'Bitte gib das Datum an.');
  if (!raw.authority.trim()) return setError('authorityFormError', 'Bitte gib die Behörde oder Stelle an.');
  const rec = sanitizeAuthorityEntry({ ...raw, id: currentRecordId() || undefined, updatedAt: new Date().toISOString() });
  if (!rec) return setError('authorityFormError', 'Bitte gib ein gültiges Datum an.');
  await saveMasterRecord({
    storeKey: 'authorityLog', rec, label: 'Behördenkontakt', errorId: 'authorityFormError', sanitizeList: sanitizeAuthorityLog,
    uniqueName: false, createdText: () => 'Eintrag gespeichert', updatedText: 'Eintrag aktualisiert'
  });
}

const dueFollowUps = () => store.authorityLog.filter(e => isFollowUpDue(e, getTodayIso()));

// Symbol im App-Kopf: eine Frist → gleich der Eintrag, mehrere → Nachweis
function openDueFollowUps() {
  const due = dueFollowUps();
  if (due.length !== 1 || store.activeView === 'item') switchView('proof'); // Zurück führt zur Liste, nicht in ein verlassenes Formular
  if (due.length === 1) openRecord('authority', due[0].id);
  else setTimeout(() => byId('authoritySummary').scrollIntoView({ block: 'center' }), 50);
}

export function bindProofEvents() {
  registerView('proof', { render: renderProofView });
  registerHeaderHint({
    id: 'authority', icon: '<path d="M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M12 13v3M12 18.5v.01"/>', open: openDueFollowUps,
    check: () => {
      const due = dueFollowUps();
      return due.length ? `Behörden-Frist fällig: ${due.map(e => `${formatShortDate(e.followUp)} ${e.subject || e.authority}`).join(', ')}` : '';
    }
  });
  fillSelect(byId('authorityFormType'), AUTHORITY_TYPES.map(t => [t.id, t.label]));
  fillSelect(byId('authorityFormResult'), AUTHORITY_RESULTS.map(r => [r.id, r.label]));
  registerMasterKind({
    kind: 'authority', storeKey: 'authorityLog', label: 'Behördenkontakt', newTitle: 'Neuer Eintrag', formId: 'authorityForm',
    listView: 'proof', header: 'Nachweis',
    name: (e) => `${authorityTypeLabel(e.type)} vom ${formatShortDate(e.date)} (${e.authority})`,
    title: (e) => `${formatShortDate(e.date)} · ${authorityTypeLabel(e.type, true)}`, facts: authorityFacts,
    render: renderAuthorityList, open: openAuthorityForm, close: closeAuthorityForm, save: saveAuthorityForm
  });
  byId('btnNewAuthority').addEventListener('click', () => newRecord('authority'));
  byId('btnAuthorityFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnAuthorityFormSave').addEventListener('click', saveAuthorityForm);
}
