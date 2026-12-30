// Funktion „Termine“ (Nutzer 2026-12-25): Termine aus dem Kalender – holen (Link oder Datei), Zeilen auf der
// Startseite, Liste nach Monaten, einzelner Termin, Eintrag starten. Regeln: core/appointments.js, Kalenderdatei: core/ics.js.
// Geholt wird direkt über den Link oder aus der GitHub-Ablage (ui/githubStore.js), sonst per Kalenderdatei.
// Die App schreibt nichts in den Kalender. Der Link ist eine geteilte Einstellung (calendarSource); die geholten Termine sind
// nur ein Zwischenspeicher dieses Geräts (Meta appointmentsCache), jedes Gerät holt sie selbst.
import {
  APPOINTMENT_DAYS, APPOINTMENT_PAST_DAYS, buildCalendarInstructions, createStateFromAppointment, describeAppointment, describeDaysUntil, describePlannedEntry, EVENT_TYPE,
  findSessionForAppointment,
  normalizeCalendarUrl, sanitizeAppointments, upcomingAppointments
} from '../core/appointments.js';
import { dbGetMeta } from '../core/db.js';
import { describeCard } from '../core/cards.js';
import { formatDateTime, plural } from '../core/format.js';
import { GithubError, isLastingProblem } from '../core/githubStore.js';
import { isIcs, parseIcs } from '../core/ics.js';
import { getTodayIso } from '../core/model.js';
import { store } from '../store.js';
import { cardRefs } from './cardLink.js';
import { setSectionSummary } from './collapsible.js';
import { showToast } from './dialogs.js';
import { addLine, byId } from './dom.js';
import { confirmDiscard, openInEditor } from './editorChange.js';
import { openEntryView } from './entryView.js';
import { isGithubCalendarOn, readGithubCalendar, readNewGithubCalendar, startGithubCalendarRun } from './githubStore.js';
import { emptyHint, groupHeading } from './master/common.js';
import { bindInstructionsCard } from './kiInstructions.js';
import { persist } from './persist.js';
import { refreshView, registerView, switchView } from './router.js';

const REFRESH_MS = 6 * 3600 * 1000; // von selbst neu holen, wenn der Stand älter ist
const RUN_POLL_MS = 5000;           // nach „Aktualisieren“: so oft nachsehen, ob GitHub etwas Neues abgelegt hat …
const RUN_WAIT_MS = 2 * 60 * 1000;  // … und so lange
let openId = ''; // Termin auf der Detailseite

/* ---------------------------------- Holen ---------------------------------- */

const sanitizeRun = (raw) => (raw && Number.isFinite(raw.at) ? { at: raw.at, sha: typeof raw.sha === 'string' ? raw.sha : null } : null);

// Zwischenspeicher: { url, events, fetchedAt, blocked, run, note }; url: Link, zu dem die Termine gehören; run: GitHub holt gerade ({ at, sha })
// oder null; note: Ergebnis eines Laufs ohne neue Termine, steht bis zum nächsten Holen oder Neustart statt des Stands
export async function loadAppointmentsCache() {
  const raw = await dbGetMeta('appointmentsCache', null);
  store.appointments = {
    url: (raw && raw.url) || '', events: sanitizeAppointments(raw && raw.events), fetchedAt: (raw && raw.fetchedAt) || '',
    blocked: Boolean(raw && raw.blocked), run: sanitizeRun(raw && raw.run), note: ''
  };
}

// Anderer Link (hier geändert oder vom Cloud-Abgleich): Termine des alten Kalenders gelten nicht mehr
const cache = () => (store.appointments.url === store.calendarSource.url ? store.appointments : { events: [], fetchedAt: '', blocked: false, run: null, note: '' });

async function saveCache(patch) {
  store.appointments = { ...cache(), ...patch, url: store.calendarSource.url };
  await persist('appointmentsCache', store.appointments);
  refreshCalendarViews();
}

function refreshCalendarViews() {
  renderAppointmentSettings();
  refreshView('home', 'appointments', 'backup');
}

// Text einer Kalenderdatei übernehmen; liefert die Anzahl kommender Termine oder null (keine Kalenderdatei)
async function applyIcs(text, patch = {}) {
  if (!isIcs(text)) return null;
  const today = getTodayIso();
  const addDays = (n) => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
  const [from, to] = [addDays(-APPOINTMENT_PAST_DAYS), addDays(APPOINTMENT_DAYS)]; // vergangene nur für Fotos von früher, die Liste zeigt sie nicht
  const events = sanitizeAppointments(parseIcs(text, { from, to }));
  await saveCache({ note: '', events, fetchedAt: new Date().toISOString(), ...patch });
  return upcomingAppointments(events, today).length;
}

const countText = (n) => (n ? `${plural(n, 'Termin', 'Termine')} geladen` : 'Kalender gelesen, keine kommenden Termine');
const NO_ICS_TEXT = 'Bei GitHub ist keine Kalenderdatei vorhanden.';

const REQUEST = { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' };
// Antwortet der Server, auch wenn die App die Antwort nicht lesen darf?
const isReachable = (url) => fetch(url, { ...REQUEST, mode: 'no-cors' }).then(() => true, () => false);

/**
 * Termine über den Link holen. quiet: von selbst (Start, Rückkehr zur App), ohne Hinweise, aus der GitHub-Ablage nur lesen; auf Knopfdruck holt
 * GitHub den Kalender neu. Lässt der Kalender-Server den Browser die Antwort nicht lesen (CORS), bleibt der Weg über die heruntergeladene Datei; von selbst wird dann nicht weiter probiert.
 */
export async function fetchAppointments({ quiet = false } = {}) {
  const say = (text) => { if (!quiet && text) showToast(text, { ms: 6000 }); };
  const { url } = store.calendarSource;
  if (navigator.onLine === false) return say('Zum Abrufen der Termine ist eine Internetverbindung erforderlich.');
  if (isGithubCalendarOn()) return say(await (quiet || !url ? fetchFromGithub(url) : fetchFreshFromGithub(url)));
  let text;
  try {
    const res = await fetch(url, REQUEST);
    if (!res.ok) return say(`Kalender nicht erreichbar (Fehler ${res.status}). Bitte prüfe den Kalender-Link.`);
    text = await res.text();
  } catch {
    if (!(await isReachable(url))) return say('Kalender nicht erreichbar. Bitte prüfe Internetverbindung und Link.');
    if (url === store.calendarSource.url) await saveCache({ blocked: true });
    return say('Direkter Abruf nicht möglich. Bitte lade die Kalenderdatei herunter und wähle sie hier aus.');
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
      if (!url) return 'Bei GitHub ist noch keine termine.ics vorhanden.';
      return store.githubStore.scheduled ? 'GitHub ruft den Kalender derzeit ab. Bitte versuche es in einigen Minuten erneut.'
        : 'Der Zeitplan fehlt noch: Einstellungen → Funktionen → Termine.';
    }
    const count = await applyIcs(text);
    return count === null ? NO_ICS_TEXT : countText(count);
  } catch (err) {
    if (err instanceof GithubError) return err.message;
    throw err;
  }
}

/* GitHub holt jetzt (Nutzer 2026-12-26): Lauf anstoßen und nachsehen, bis sich termine.ics ändert. Ob ein Lauf ohne neue Datei nichts fand oder
   fehlschlug, sieht die App nicht. Der offene Lauf steht im Zwischenspeicher, damit sie nach einem Neustart weiter nachsieht. */
let starting = false; // Anstoß läuft gerade
let polling = false;
let pollTimer = 0;

/** Holt GitHub gerade? Dann sind die Knöpfe zum Holen gesperrt */
export const isCalendarRunPending = () => starting || Boolean(cache().run);

// Liefert den Hinweistext; '' = GitHub läuft, der Stand zeigt es
async function fetchFreshFromGithub(url) {
  if (isCalendarRunPending()) return '';
  starting = true;
  refreshCalendarViews();
  try {
    const before = await startGithubCalendarRun(url);
    if (!before) return await fetchFromGithub(url);
    if (url !== store.calendarSource.url) return '';
    const { fetchedAt } = cache();
    const run = { at: Date.now(), sha: before.sha };
    // Bisherige Kopie gleich zeigen; der Stand bleibt, bis das Ergebnis da ist
    if (before.text === null || await applyIcs(before.text, { run, ...(fetchedAt ? { fetchedAt } : {}) }) === null) await saveCache({ run, note: '' });
    planPoll();
    return '';
  } catch (err) {
    if (err instanceof GithubError) return err.message;
    throw err;
  } finally {
    starting = false;
    refreshCalendarViews();
  }
}

function planPoll() {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(pollCalendarRun, RUN_POLL_MS);
}

async function pollCalendarRun() {
  const { run } = cache();
  if (!run || polling) return;
  clearTimeout(pollTimer);
  if (!store.appointmentsEnabled || !isGithubCalendarOn()) {
    await saveCache({ run: null });
    return;
  }
  polling = true;
  try {
    await checkCalendarRun(run);
  } finally {
    polling = false;
  }
  if (cache().run) planPoll();
}

async function checkCalendarRun(run) {
  const { url } = store.calendarSource;
  let text = null;
  let problem = null;
  try {
    text = await readNewGithubCalendar(run.sha);
  } catch (err) {
    if (!(err instanceof GithubError)) console.error('Kalender aus der GitHub-Ablage:', err);
    problem = err instanceof GithubError ? err : new GithubError('busy');
  }
  if (url !== store.calendarSource.url || cache().run !== run) return; // Link inzwischen geändert
  if (text !== null) {
    const count = await applyIcs(text, { run: null });
    if (count === null) await endRun(NO_ICS_TEXT);
    else showToast(count ? `Kalender aktualisiert: ${countText(count)}` : 'Kalender aktualisiert, keine kommenden Termine', { ms: 6000 });
  } else if (problem && isLastingProblem(problem.code)) await endRun(problem.message);
  else if (Date.now() - run.at >= RUN_WAIT_MS) {
    if (problem) await endRun(problem.message);
    else if (!run.sha) await endRun('Noch kein Kalender vorhanden. Bitte prüfe im Repository den Bereich „Actions“.');
    else await endRun('Keine Änderung gefunden. Falls Termine fehlen, prüfe im Repository den Bereich „Actions“.', { fetchedAt: new Date().toISOString() });
  }
}

const endRun = (note, patch = {}) => saveCache({ ...patch, note, run: null });

/** Von selbst holen: eingeschaltet, Stand zu alt und GitHub-Ablage verbunden oder ein Link, den dieses Gerät direkt laden kann */
export function refreshAppointmentsIfStale() {
  const { fetchedAt, blocked, run } = cache();
  if (run) {
    pollCalendarRun(); // App war weg: gleich weiter nachsehen
    return;
  }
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
  .map(e => describeAppointment(e, store.shortCodes, cardRefs()));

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

// Eintrag zum Termin, auch der begonnene, noch nicht gespeicherte im Editor (nur mit fester Verknüpfung)
function findEntry(a, entry) {
  const draft = store.state && !store.state.id && store.state.appointment ? [store.state] : [];
  return findSessionForAppointment([...draft, ...store.sessions], a, entry, cardRefs(), { otherIds: cache().events.map(e => e.id) });
}
// Im Editor offen und nicht gespeichert: dort weiter
const isOpenInEditor = (s) => Boolean(s) && (s === store.state || (store.isDirty && s.id === store.state.id));
// Stand eines Eintrags am Termin: 'new' | 'open' (im Editor) | 'done'
function entryStatus(a, entry) {
  const found = findEntry(a, entry);
  return !found ? 'new' : isOpenInEditor(found) ? 'open' : 'done';
}
const ENTRY_ACTIONS = { new: 'Starten ›', open: 'Fortsetzen ›', done: 'Erfasst ›' };
const ENTRY_BUTTONS = { new: 'Eintrag starten', open: 'Eintrag fortsetzen', done: 'Eintrag öffnen' };

/** Zeile eines Termins (Startseite und Liste): Angaben für createAppointmentRow */
function appointmentRow(a) {
  const today = getTodayIso();
  const isToday = a.date === today;
  const single = a.entries.length === 1; // sonst wählt man den Eintrag beim Termin
  const done = isToday && a.entries.length > 0 && a.entries.every(e => entryStatus(a, e) === 'done');
  const title = titleOf(a);
  const problem = a.problem || a.noteProblems[0] || '';
  const place = problem.replace(/^\S+ (?=„)/, '') || // kurz: „XYZ“ unbekannt
    (a.place !== title ? a.place : '');
  return {
    ...dateParts(a), isToday, problem: Boolean(problem), highlight: a.highlight,
    label: isToday ? `Heute · ${a.typeLabel}` : a.typeLabel, title,
    subtitle: [formatDay(a.date, { weekday: 'short' }).replace('.', ''), timeText(a), place].filter(Boolean).join(' · '),
    action: done ? ENTRY_ACTIONS.done : isToday && single ? ENTRY_ACTIONS[entryStatus(a, a.entries[0])] : isToday ? 'Ansehen ›' : describeDaysUntil(a.date, today),
    // Am Tag selbst gleich den Eintrag starten (Nutzer 2026-12-25), begonnen: dort weiter, schon erfasst: den Eintrag zeigen
    onClick: () => (isToday && single ? openOrStart(a, a.entries[0], store.activeView) : openAppointment(a.id))
  };
}

/** Zeilen der Startseite: die nächsten Termine der Reihe nach, so viele wie eingestellt; null = Funktion aus; [] = keine Termine (Hinweis in emptyText) */
export function homeAppointmentRows() {
  if (!store.appointmentsEnabled) return null;
  return listAppointments().slice(0, store.homeOptions.appointments).map(appointmentRow);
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
  const status = byId('appointmentsStatus');
  const running = runStatusText();
  status.textContent = running || (fetchedAt ? `Stand ${formatDateTime(fetchedAt)}` : '');
  status.classList.toggle('text-gold-300', Boolean(running));
  status.classList.toggle('text-slate-400', !running);
  renderFetchButton(byId('btnAppointmentsRefresh'), 'Aktualisieren');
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
  }) : [emptyHint(fetchedAt ? 'Keine kommenden Termine im Kalender.' : 'Noch keine Termine geladen. Füge den Kalender-Link unter Einstellungen → Funktionen → Termine ein.')]));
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
  a.noteProblems.forEach(p => addLine(hints, `${p}. In der Notiz ausbessern${/unbekannt|bekannt/.test(p) ? ` ${codeHint}` : '.'}`));
  if (a.noteHint) addLine(hints, a.noteHint); // nur hier, nicht in der Liste: Der Eintrag geht trotzdem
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
  if (single) byId('btnAppointmentStart').textContent = ENTRY_BUTTONS[entryStatus(a, a.entries[0])];
}

function createEntryRow(a, entry, index) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-tactical-850 transition touch-manipulation';
  const mid = addSpan(row, 'flex-1 min-w-0');
  addSpan(mid, 'block text-sm font-bold text-white break-words', entry.label || `Eintrag ${index + 1}`);
  addSpan(mid, 'block text-xs text-slate-400 break-words', describePlannedEntry(a, entry).map(f => f.value).join(' · '));
  addSpan(row, 'shrink-0 text-xs font-semibold text-gold-300', ENTRY_ACTIONS[entryStatus(a, entry)]);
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

// Im Editor offen: dort weiter; schon erfasst: Eintrag zeigen (from: Ansicht für „Zurück“); nur sonst neu starten (Nutzer 2026-12-30)
function openOrStart(a, entry, from) {
  const found = findEntry(a, entry);
  if (!found) startEntry(a, entry);
  else if (isOpenInEditor(found)) switchView('editor');
  else openEntryView(found.id, from);
}

function startEntry(a, entry) {
  confirmDiscard(() => {
    store.editReturnEntryId = null;
    const state = createStateFromAppointment(a, cardRefs(), { sessions: store.sessions, entry });
    openInEditor(state, { tab: 'setup', toast: `${a.typeLabel} aus dem Kalender vorbereitet` });
  }, {
    title: 'Ungespeicherter Eintrag',
    message: 'Es ist noch ein ungespeicherter Eintrag offen. Fortsetzen oder verwerfen und mit dem Termin beginnen?',
    okLabel: 'Verwerfen & neu', cancelLabel: 'Fortsetzen', onCancel: () => switchView('editor')
  });
}

/* ------------------------------- Einstellungen ------------------------------- */

// Lauf bei GitHub: läuft gerade bzw. Ergebnis ohne neue Termine; '' = nichts zu sagen
function runStatusText() {
  const { fetchedAt, note } = cache();
  if (isCalendarRunPending()) return `GitHub ruft den Kalender ab …${fetchedAt ? ` Bisher: Stand ${formatDateTime(fetchedAt)}` : ''}`;
  return note;
}

/** Knopf zum Holen: gesperrt, solange GitHub holt */
export function renderFetchButton(button, label, disabled = false) {
  const pending = isCalendarRunPending();
  button.disabled = pending || disabled;
  (button.querySelector('span') || button).textContent = pending ? 'Wird abgerufen …' : label;
}

/** Stand der geholten Termine */
function calendarStatusText() {
  const { fetchedAt, events } = cache();
  return runStatusText() || (fetchedAt
    ? `Stand ${formatDateTime(fetchedAt)} · ${plural(upcomingAppointments(events, getTodayIso()).length, 'kommender Termin', 'kommende Termine')}` : 'Noch keine Termine geladen.');
}

/** Einstellungen → Funktionen → Termine */
export function renderAppointmentSettings() {
  const on = store.appointmentsEnabled;
  const { url } = store.calendarSource;
  const { blocked } = cache();
  setSectionSummary('featureAppointments', on ? 'An' : 'Aus', on ? 'ok' : '');
  byId('toggleAppointments').checked = on;
  byId('appointmentsSetup').classList.toggle('hidden', !on);
  if (byId('inputCalendarUrl') !== document.activeElement) byId('inputCalendarUrl').value = url;
  renderFetchButton(byId('btnFetchAppointments'), 'Termine aktualisieren', !url && !isGithubCalendarOn());
  byId('calendarDownload').classList.toggle('hidden', !url);
  if (url) byId('calendarDownload').href = url;
  byId('calendarFileHint').textContent = isGithubCalendarOn() ? 'Der Kalender wird über GitHub geladen. Falls dies nicht möglich ist, lade die Datei herunter und wähle sie hier aus.' : blocked
    ? 'Der direkte Abruf ist auf diesem Gerät nicht möglich. Lade die Datei herunter und wähle sie hier aus oder verwende GitHub.'
    : 'Falls die Aktualisierung nicht möglich ist, lade die Datei herunter und wähle sie hier aus.';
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
  refreshCalendarViews(); // auch „Automatische Aktualisierung“ (ui/githubCalendar.js): Zeitplan nötig?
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
    ? switchView('backup:feature-appointments') : fetchAppointments()));
  byId('btnAppointmentBack').addEventListener('click', () => switchView('appointments'));
  byId('btnAppointmentStart').addEventListener('click', () => {
    const a = openAppointmentRecord();
    if (a) openOrStart(a, a.entries[0], 'appointments');
  });
  byId('inputCalendarUrl').addEventListener('change', (e) => onUrlChange(e.target));
  byId('btnFetchAppointments').addEventListener('click', () => fetchAppointments());
  byId('inputCalendarFile').addEventListener('change', (e) => readCalendarFile(e.target));
  bindInstructionsCard({ copy: 'btnCopyCalendarInstructions', show: 'btnShowCalendarInstructions', text: 'calendarInstructionsText' },
    () => buildCalendarInstructions(store.shortCodes, store.customRanges), 'Auftrag kopiert. Füge ihn in deiner KI-App ein.');
}
