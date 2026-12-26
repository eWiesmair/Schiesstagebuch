// Funktion „Termine“ (Nutzer 2026-12-25): Termine aus dem Kalender – holen (Link oder Datei), Zeilen auf der
// Startseite, Liste nach Monaten, einzelner Termin, Eintrag starten. Regeln: core/appointments.js, Kalenderdatei: core/ics.js.
// Geholt wird direkt über den Link oder aus der GitHub-Ablage (ui/githubStore.js), sonst per Kalenderdatei.
// Die App schreibt nichts in den Kalender. Der Link ist eine geteilte Einstellung (calendarSource); die geholten Termine sind
// nur ein Zwischenspeicher dieses Geräts (Meta appointmentsCache), jedes Gerät holt sie selbst.
import {
  APPOINTMENT_DAYS, buildCalendarInstructions, createStateFromAppointment, describeAppointment, describeDaysUntil, describePlannedEntry, EVENT_TYPE, findSessionForAppointment,
  homeAppointments, normalizeCalendarUrl, sanitizeAppointments, upcomingAppointments
} from '../core/appointments.js';
import { dbGetMeta } from '../core/db.js';
import { describeCard } from '../core/cards.js';
import { formatDateTime, plural } from '../core/format.js';
import { GithubError } from '../core/githubStore.js';
import { isIcs, parseIcs } from '../core/ics.js';
import { getTodayIso } from '../core/model.js';
import { store } from '../store.js';
import { cardRefs } from './cardLink.js';
import { setSectionSummary } from './collapsible.js';
import { showToast } from './dialogs.js';
import { addLine, byId } from './dom.js';
import { confirmDiscard, openInEditor } from './editorChange.js';
import { openEntryView } from './entryView.js';
import { isGithubCalendarOn, readGithubCalendar } from './githubStore.js';
import { emptyHint, groupHeading } from './master/common.js';
import { persist } from './persist.js';
import { refreshView, registerView, switchView } from './router.js';

const REFRESH_MS = 6 * 3600 * 1000; // von selbst neu holen, wenn der Stand älter ist
let openId = ''; // Termin auf der Detailseite

/* ---------------------------------- Holen ---------------------------------- */

// Zwischenspeicher: { url, events, fetchedAt, blocked }; url: Link, zu dem die Termine gehören
export async function loadAppointmentsCache() {
  const raw = await dbGetMeta('appointmentsCache', null);
  store.appointments = { url: (raw && raw.url) || '', events: sanitizeAppointments(raw && raw.events), fetchedAt: (raw && raw.fetchedAt) || '', blocked: Boolean(raw && raw.blocked) };
}

// Anderer Link (hier geändert oder vom Cloud-Abgleich): Termine des alten Kalenders gelten nicht mehr
const cache = () => (store.appointments.url === store.calendarSource.url ? store.appointments : { events: [], fetchedAt: '', blocked: false });

async function saveCache(patch) {
  store.appointments = { ...cache(), ...patch, url: store.calendarSource.url };
  await persist('appointmentsCache', store.appointments);
  renderAppointmentSettings();
  refreshView('home', 'appointments');
}

// Text einer Kalenderdatei übernehmen; liefert die Anzahl kommender Termine oder null (keine Kalenderdatei)
async function applyIcs(text, patch = {}) {
  if (!isIcs(text)) return null;
  const from = getTodayIso();
  const to = new Date(Date.parse(from) + APPOINTMENT_DAYS * 86400000).toISOString().slice(0, 10);
  const events = sanitizeAppointments(parseIcs(text, { from, to }));
  await saveCache({ ...patch, events, fetchedAt: new Date().toISOString() });
  return events.length;
}

const countText = (n) => (n ? `${plural(n, 'Termin', 'Termine')} geholt` : 'Kalender gelesen – keine kommenden Termine');

const REQUEST = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' };
// Antwortet der Server, auch wenn die App die Antwort nicht lesen darf?
const isReachable = (url) => fetch(url, { ...REQUEST, mode: 'no-cors' }).then(() => true, () => false);

/**
 * Termine über den Link holen. quiet: von selbst (Start, Rückkehr zur App), ohne Hinweise. Lässt der Kalender-Server den Browser
 * die Antwort nicht lesen (CORS), bleibt der Weg über die heruntergeladene Datei; von selbst wird dann nicht weiter probiert.
 */
export async function fetchAppointments({ quiet = false } = {}) {
  const say = (text) => { if (!quiet) showToast(text, { ms: 6000 }); };
  const { url } = store.calendarSource;
  if (navigator.onLine === false) return say('Termine nur mit Internet abrufbar.');
  if (isGithubCalendarOn()) return say(await fetchFromGithub(url));
  let text;
  try {
    const res = await fetch(url, REQUEST);
    if (!res.ok) return say(`Kalender nicht erreichbar (Fehler ${res.status}) – Kalender-Link prüfen.`);
    text = await res.text();
  } catch {
    if (!(await isReachable(url))) return say('Kalender nicht erreichbar – Internet und Link prüfen.');
    if (url === store.calendarSource.url) await saveCache({ blocked: true });
    return say('Direkt laden ging nicht. Bitte die Kalenderdatei herunterladen und hier wählen.');
  }
  if (url !== store.calendarSource.url) return undefined; // Link inzwischen geändert
  const count = await applyIcs(text, { blocked: false });
  return say(count === null ? 'Der Link führt zu keiner Kalenderdatei (.ics).' : countText(count));
}

// Aus der GitHub-Ablage holen; liefert den Hinweistext
async function fetchFromGithub(url) {
  try {
    const text = await readGithubCalendar(url);
    if (url !== store.calendarSource.url) return '';
    if (text === null) {
      if (!url) return 'In der GitHub-Ablage liegt noch keine termine.ics.';
      return store.githubStore.scheduled ? 'GitHub holt den Kalender gerade. Bitte in ein paar Minuten noch einmal.'
        : 'Es fehlt noch der Zeitplan: Einstellungen → GitHub-Ablage.';
    }
    const count = await applyIcs(text);
    return count === null ? 'In der GitHub-Ablage liegt keine Kalenderdatei.' : countText(count);
  } catch (err) {
    if (err instanceof GithubError) return err.message;
    throw err;
  }
}

/** Von selbst holen: eingeschaltet, Stand zu alt und GitHub-Ablage verbunden oder ein Link, den dieses Gerät direkt laden kann */
export function refreshAppointmentsIfStale() {
  const { fetchedAt, blocked } = cache();
  if (!store.appointmentsEnabled || !(isGithubCalendarOn() || (store.calendarSource.url && !blocked)) || navigator.onLine === false) return;
  if (fetchedAt && Date.now() - Date.parse(fetchedAt) < REFRESH_MS) return;
  fetchAppointments({ quiet: true });
}

async function readCalendarFile(input) {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  const count = await applyIcs(await file.text());
  showToast(count === null ? 'Das ist keine Kalenderdatei (.ics).' : countText(count));
}

/* --------------------------------- Anzeige --------------------------------- */

const listAppointments = () => upcomingAppointments(cache().events, getTodayIso())
  .map(e => describeAppointment(e, store.shortCodes, cardRefs(), store.scoringProfiles));

const formatDay = (date, options) => new Date(`${date}T12:00:00`).toLocaleDateString('de-AT', options);
const timeText = (a) => a.time || 'ganztägig';
const dateParts = (a) => ({ day: a.date.slice(8), month: formatDay(a.date, { month: 'short' }).replace('.', '').slice(0, 3) });
// Überschrift: Name, sonst Kombination aus dem Schlüssel, sonst Stand
function titleOf(a) {
  if (a.name) return a.name;
  const card = a.entries.length === 1 && a.entries[0].card;
  if (card) return describeCard(card, cardRefs()).split(' · ').slice(0, 3).join(' · ');
  return a.place || a.typeLabel;
}

function openAppointment(id) {
  openId = id;
  switchView('appointments:detail');
}

const findDone = (a, entry) => findSessionForAppointment(store.sessions, a, entry, store.customWeapons);

/** Zeile eines Termins (Startseite und Liste): Angaben für createAppointmentRow */
function appointmentRow(a) {
  const today = getTodayIso();
  const isToday = a.date === today;
  const single = a.entries.length === 1; // sonst wählt man den Eintrag beim Termin
  const done = isToday && a.entries.length > 0 && a.entries.every(e => findDone(a, e));
  const title = titleOf(a);
  const problem = a.problem || a.noteProblems[0] || '';
  const place = problem.replace(/^\S+ (?=„)/, '') || // kurz: „XYZ“ unbekannt
    (a.place !== title ? a.place : '');
  return {
    ...dateParts(a), isToday, problem: Boolean(problem), highlight: a.highlight,
    label: isToday ? `Heute · ${a.typeLabel}` : a.typeLabel, title,
    subtitle: [formatDay(a.date, { weekday: 'short' }).replace('.', ''), timeText(a), place].filter(Boolean).join(' · '),
    action: done ? 'Erfasst ›' : isToday && single ? 'Starten ›' : isToday ? 'Ansehen ›' : describeDaysUntil(a.date, today),
    // Am Tag selbst gleich den Eintrag starten (Nutzer 2026-12-25), schon erfasst: den Eintrag zeigen
    onClick: () => (isToday && single ? openOrStart(a, a.entries[0], store.activeView) : openAppointment(a.id))
  };
}

/** Zeilen der Startseite: null = Funktion aus; [] = keine Termine (Hinweis in emptyText) */
export function homeAppointmentRows() {
  if (!store.appointmentsEnabled) return null;
  return homeAppointments(listAppointments()).map(appointmentRow);
}

/** Hinweis, wenn keine Termine da sind */
export const appointmentsEmptyText = () => (cache().fetchedAt
  ? `Stand ${formatDateTime(cache().fetchedAt)}` : 'Kalender-Link unter Einstellungen → Funktionen einfügen');

function addSpan(parent, cls, text = '') {
  const n = document.createElement('span');
  n.className = cls;
  n.textContent = text;
  parent.appendChild(n);
  return n;
}

// Inhalt einer Terminzeile: Tag, Art/Titel/Angaben, rechts der Stand; wrap: Titel und Angaben umbrechen statt kürzen
function fillAppointmentRow(row, r, { wrap = false } = {}) {
  const cut = wrap ? 'break-words' : 'truncate';
  const date = addSpan(row, 'w-10 shrink-0 text-center');
  addSpan(date, 'block text-lg font-bold text-white leading-none', r.day);
  addSpan(date, 'block text-[10px] text-slate-400 uppercase mt-0.5', r.month);
  const mid = addSpan(row, 'flex-1 min-w-0');
  // Farbe der Art wie im Tagebuch: Bewerb und Siegerehrung gold (Nutzer 2026-12-26)
  addSpan(mid, `block text-[10px] font-bold tracking-wider uppercase ${r.isToday ? 'text-gold-300' : r.highlight ? 'text-gold-400' : 'text-slate-400'}`, r.label);
  addSpan(mid, `block text-sm font-bold text-white ${cut}`, r.title);
  if (r.subtitle) addSpan(mid, `block text-xs ${cut} ${r.problem ? 'text-amber-300' : 'text-slate-400'}`, r.subtitle);
  addSpan(row, 'shrink-0 text-xs font-semibold text-gold-300', r.action);
}

export function createAppointmentRow(r) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = `w-full flex items-center gap-3 px-3 py-2.5 text-left transition touch-manipulation ${r.isToday ? 'bg-gold-500/10 hover:bg-gold-500/15' : 'hover:bg-tactical-850'}`;
  fillAppointmentRow(row, r);
  row.addEventListener('click', r.onClick);
  return row;
}

function renderList() {
  const list = listAppointments();
  const { fetchedAt } = cache();
  byId('appointmentsStatus').textContent = fetchedAt ? `Stand ${formatDateTime(fetchedAt)}` : '';
  const months = new Map();
  list.forEach(a => {
    const key = a.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(a);
  });
  byId('appointmentsList').replaceChildren(...(months.size ? [...months.values()].map(items => {
    const section = document.createElement('section');
    section.className = 'space-y-1.5';
    const box = document.createElement('div');
    box.className = 'rounded-2xl bg-tactical-900 border border-white/10 divide-y divide-white/[0.06] overflow-hidden';
    box.append(...items.map(a => createAppointmentRow(appointmentRow(a))));
    section.append(groupHeading(formatDay(items[0].date, { month: 'long', year: 'numeric' })), box);
    return section;
  }) : [emptyHint(fetchedAt ? 'Keine kommenden Termine im Kalender.' : 'Noch keine Termine geholt. Den Kalender-Link fügst du unter Einstellungen → Funktionen → Termine ein.')]));
}

// Zeile „Bezeichnung  Wert“ in einem Kasten
function addFact(box, label, value) {
  const row = document.createElement('div');
  row.className = 'flex gap-3 px-3.5 py-2';
  addSpan(row, 'w-20 shrink-0 pt-px text-xs text-slate-400', label);
  addSpan(row, 'flex-1 min-w-0 text-sm text-slate-100 whitespace-pre-line break-words', value);
  box.appendChild(row);
}

function renderDetail(a) {
  const box = byId('appointmentDetail');
  box.replaceChildren();
  const today = getTodayIso();
  const title = titleOf(a);
  const head = document.createElement('div');
  head.className = 'flex items-center gap-3 px-3 py-2.5';
  fillAppointmentRow(head, { ...dateParts(a), highlight: a.highlight, label: a.typeLabel, title, subtitle: a.place !== title ? a.place : '', action: describeDaysUntil(a.date, today) }, { wrap: true });
  box.appendChild(head);
  addFact(box, 'Wann', `${formatDay(a.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${timeText(a)}`);
  if (a.otherLocation) addFact(box, 'Ort laut Kalender', a.otherLocation);
  if (a.problem) addFact(box, 'Titel im Kalender', a.title || '–');
  if (a.noteText) addFact(box, 'Notiz', a.noteText);

  const hints = byId('appointmentProblems');
  hints.replaceChildren();
  const codeHint = 'oder das Kürzel unter Stammdaten → Kürzel anlegen.';
  if (a.problem) addLine(hints, `${a.problem}. Im Kalender ausbessern ${a.type && a.type !== EVENT_TYPE ? codeHint : '(Typ - Schießstand - Name).'}`);
  a.noteProblems.forEach(p => addLine(hints, `${p}. In der Notiz ausbessern${/unbekannt|bekannt/.test(p) && !p.startsWith('Wertung') ? ` ${codeHint}` : '.'}`));
  hints.classList.toggle('hidden', !hints.childElementCount);

  renderPlannedEntries(a);
  const { fetchedAt } = cache();
  byId('appointmentSource').textContent = fetchedAt ? `Aus dem Kalender · Stand ${formatDateTime(fetchedAt)}` : 'Aus dem Kalender';
}

// Ein Eintrag: seine Angaben und der Knopf darunter; mehrere (Schlüssel in der Notiz): je eine Zeile zum Starten
function renderPlannedEntries(a) {
  const single = a.entries.length === 1;
  const box = byId('appointmentEntries');
  box.replaceChildren();
  if (single) describePlannedEntry(a, a.entries[0]).forEach(({ label, value }) => addFact(box, label, value));
  else a.entries.forEach((entry, i) => box.appendChild(createEntryRow(a, entry, i)));
  byId('appointmentEntriesTitle').textContent = single ? 'Vorbereitet für den Eintrag' : 'Einträge';
  byId('appointmentEntriesSection').classList.toggle('hidden', !box.childElementCount);
  byId('btnAppointmentStart').classList.toggle('hidden', !single);
  if (single) byId('btnAppointmentStart').textContent = findDone(a, a.entries[0]) ? 'Eintrag öffnen' : 'Eintrag starten';
}

function createEntryRow(a, entry, index) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-tactical-850 transition touch-manipulation';
  const mid = addSpan(row, 'flex-1 min-w-0');
  addSpan(mid, 'block text-sm font-bold text-white break-words', entry.label || `Eintrag ${index + 1}`);
  addSpan(mid, 'block text-xs text-slate-400 break-words', describePlannedEntry(a, entry).map(f => f.value).join(' · '));
  addSpan(row, 'shrink-0 text-xs font-semibold text-gold-300', findDone(a, entry) ? 'Erfasst ›' : 'Starten ›');
  row.addEventListener('click', () => openOrStart(a, entry, 'appointments'));
  return row;
}

const openAppointmentRecord = () => listAppointments().find(a => a.id === openId) || null;

function showPage(page) {
  const a = page === 'detail' ? openAppointmentRecord() : null;
  byId('appointmentsListPage').classList.toggle('hidden', Boolean(a));
  byId('appointmentsDetailPage').classList.toggle('hidden', !a);
  if (a) renderDetail(a); else renderList();
}

/* ------------------------------ Eintrag starten ------------------------------ */

// Schon erfasst: Eintrag zeigen (from: Ansicht für „Zurück“), sonst starten
function openOrStart(a, entry, from) {
  const done = findDone(a, entry);
  if (done) openEntryView(done.id, from); else startEntry(a, entry);
}

function startEntry(a, entry) {
  confirmDiscard(() => {
    store.editReturnEntryId = null;
    const state = createStateFromAppointment(a, cardRefs(), { profiles: store.scoringProfiles, sessions: store.sessions, entry });
    openInEditor(state, { tab: 'setup', toast: `${a.typeLabel} aus dem Kalender vorbereitet` });
  }, {
    title: 'Ungespeicherter Eintrag',
    message: 'Es ist noch ein ungespeicherter Eintrag offen. Fortsetzen oder verwerfen und mit dem Termin beginnen?',
    okLabel: 'Verwerfen & neu', cancelLabel: 'Fortsetzen', onCancel: () => switchView('editor')
  });
}

/* ------------------------------- Einstellungen ------------------------------- */

/** Stand der geholten Termine (auch für Einstellungen → GitHub-Ablage) */
export function calendarStatusText() {
  const { fetchedAt, events } = cache();
  return fetchedAt
    ? `Stand ${formatDateTime(fetchedAt)} · ${plural(upcomingAppointments(events, getTodayIso()).length, 'kommender Termin', 'kommende Termine')}` : 'Noch keine Termine geholt.';
}

/** Einstellungen → Funktionen → Termine */
export function renderAppointmentSettings() {
  const on = store.appointmentsEnabled;
  const { url } = store.calendarSource;
  const { blocked } = cache();
  setSectionSummary('featureAppointments', on ? 'Aktiviert' : 'Aus', on ? 'ok' : '');
  byId('toggleAppointments').checked = on;
  byId('appointmentsSetup').classList.toggle('hidden', !on);
  if (byId('inputCalendarUrl') !== document.activeElement) byId('inputCalendarUrl').value = url;
  byId('btnFetchAppointments').disabled = !url && !isGithubCalendarOn();
  byId('calendarDownload').classList.toggle('hidden', !url);
  if (url) byId('calendarDownload').href = url;
  byId('calendarFileHint').textContent = isGithubCalendarOn() ? 'Kommt aus deiner GitHub-Ablage. Falls das einmal nicht geht: Datei herunterladen, dann hier wählen.' : blocked
    ? 'Direkt laden geht auf diesem Gerät nicht: Datei herunterladen, dann hier wählen. Von selbst geht es über Einstellungen → GitHub-Ablage.'
    : 'Falls „Termine holen“ nicht geht: Datei herunterladen, dann hier wählen.';
  byId('calendarStatus').textContent = calendarStatusText();
}

async function onUrlChange(input) {
  const raw = input.value.trim();
  const url = normalizeCalendarUrl(raw);
  byId('calendarUrlError').classList.toggle('hidden', !raw || Boolean(url));
  if (raw && !url) return;
  input.value = url;
  if (url === store.calendarSource.url) return;
  store.calendarSource = { url };
  await persist('calendarSource', store.calendarSource);
  renderAppointmentSettings();
  if (isGithubCalendarOn()) fetchAppointments({ quiet: true }); // Link gleich in der Ablage hinterlegen bzw. entfernen
}

export function bindAppointmentEvents() {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshAppointmentsIfStale(); });
  registerView('appointments', {
    open: showPage, page: (name) => (name === 'detail' ? name : null),
    render: () => showPage(byId('appointmentsDetailPage').classList.contains('hidden') ? null : 'detail')
  });
  byId('homeAppointmentsAll').addEventListener('click', () => switchView('appointments'));
  byId('btnAppointmentsRefresh').addEventListener('click', () => (!isGithubCalendarOn() && (cache().blocked || !store.calendarSource.url)
    ? switchView('backup:features', { openSection: 'featureAppointments' }) : fetchAppointments()));
  byId('btnAppointmentBack').addEventListener('click', () => switchView('appointments'));
  byId('btnAppointmentStart').addEventListener('click', () => {
    const a = openAppointmentRecord();
    if (a) openOrStart(a, a.entries[0], 'appointments');
  });
  byId('inputCalendarUrl').addEventListener('change', (e) => onUrlChange(e.target));
  byId('btnFetchAppointments').addEventListener('click', () => fetchAppointments());
  byId('inputCalendarFile').addEventListener('change', (e) => readCalendarFile(e.target));
  const text = byId('calendarInstructionsText');
  byId('btnCopyCalendarInstructions').addEventListener('click', async () => {
    text.value = buildCalendarInstructions(store.shortCodes, store.customRanges);
    try {
      await navigator.clipboard.writeText(text.value);
      showToast('Auftrag kopiert – in Gemini einfügen');
    } catch {
      text.classList.remove('hidden');
      text.select();
      showToast('Kopieren nicht erlaubt – Text markieren und kopieren');
    }
  });
  byId('btnShowCalendarInstructions').addEventListener('click', () => {
    text.value = buildCalendarInstructions(store.shortCodes, store.customRanges);
    text.classList.toggle('hidden');
  });
}
