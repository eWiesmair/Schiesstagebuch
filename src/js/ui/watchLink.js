// Schüsse von der Uhr (Link „#uhr?…“, core/watchLink.js): Fenster mit den Schüssen je Stage, dann neuer Eintrag, Eintrag vom selben Tag
// oder verwerfen. Gespeichert wird nichts von allein. Dazu Einstellungen → Funktionen → Garmin → IPSC: Link einfügen, Beispiel ansehen (nur mit Demo-Daten).
import { getEntryDayLabel, summarizeEntry } from '../core/entry.js';
import { formatShortDate, plural } from '../core/format.js';
import { cloneSessionToEditor, getTodayIso } from '../core/model.js';
import { getSessionType } from '../core/sessionType.js';
import { countStages, formatDuration, stageWords } from '../core/stages.js';
import {
  applyWatchShots, buildWatchLink, createStateFromWatch, describeOverwrite, extractWatchLink, findWatchEntries, getWatchDay, parseWatchLink, sumShots
} from '../core/watchLink.js';
import { store } from '../store.js';
import { deleteWithUndo, showToast } from './dialogs.js';
import { byId, setChipOn } from './dom.js';
import { markDirty } from './draft.js';
import { commitEditorChange, confirmDiscard, openInEditor } from './editorChange.js';
import { hideModal, showModal } from './modal.js';
import { switchView } from './router.js';

const closeWatchModal = () => hideModal('watchModal');
const shotsText = (link) => plural(sumShots(link), 'Schuss', 'Schuss');

/** Link von der Uhr übernehmen: zeigt immer erst das Fenster. */
export function openWatchLink(hash) {
  const link = parseWatchLink(hash);
  if (!link.ok) return showToast(link.error, { ms: 6000 });
  const { day, note } = getWatchDay(link, getTodayIso());
  const entries = findWatchEntries({ state: store.state, isDirty: store.isDirty, sessions: store.sessions, day });
  showWatchModal({ link, day, note, entries, type: entries.length ? getSessionType(entries[0].entry) : 'training' });
}

function showWatchModal(ask) {
  const { link, day, note, entries } = ask;
  byId('watchNote').textContent = [note, link.dropped ? `${plural(link.dropped, 'weitere Stage passt', 'weitere Stages passen')} nicht in einen Eintrag und ${link.dropped === 1 ? 'fehlt' : 'fehlen'}.` : ''].filter(Boolean).join(' ');
  byId('watchNote').classList.toggle('hidden', !byId('watchNote').textContent);
  const render = () => {
    const as = { sessionType: ask.type, scoringMode: 'ipsc' };
    byId('watchSummary').textContent = [formatShortDate(day), link.duration === null ? '' : formatDuration(link.duration), countStages(as, link.shots.length)].filter(Boolean).join(' · ');
    byId('watchTypes').querySelectorAll('button').forEach(b => setChipOn(b, b.dataset.watchType === ask.type));
    byId('watchRows').replaceChildren(...link.shots.map((n, i) => buildRow(`${stageWords(as).one} ${i + 1}`, String(n))));
    byId('watchTotal').textContent = shotsText(link);
  };
  byId('watchTypes').onclick = (e) => {
    const btn = e.target.closest('[data-watch-type]');
    if (btn) { ask.type = btn.dataset.watchType; render(); }
  };
  byId('btnWatchNew').onclick = () => { closeWatchModal(); startNewEntry(ask); };
  byId('watchEntries').replaceChildren(...entries.map(target => buildEntryButton(ask, target)));
  render();
  showModal('watchModal', { dismiss: closeWatchModal });
}

function buildRow(label, value) {
  const row = document.createElement('div');
  row.className = 'flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-tactical-950 border border-white/10 text-sm text-slate-300';
  row.innerHTML = '<span></span><b class="font-condensed text-lg leading-none text-white"></b>';
  row.firstElementChild.textContent = label;
  row.lastElementChild.textContent = value;
  return row;
}

// „In den Eintrag von heute“, darunter welcher es ist und was die Uhr überschreibt
function buildEntryButton(ask, target) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'w-full min-h-[44px] py-2 px-3 rounded-xl bg-tactical-800 hover:bg-tactical-700 border border-white/10 text-sm font-semibold text-slate-200 transition active:scale-95 touch-manipulation';
  btn.innerHTML = '<span class="block"></span><span class="block text-[11px] font-normal text-slate-400 leading-snug"></span><span class="block text-[11px] font-semibold text-gold-300 leading-snug"></span>';
  const [title, which, overwrite] = btn.children;
  const { type, title: name } = summarizeEntry(target.entry, store.scoringProfiles);
  title.textContent = `In den Eintrag ${getEntryDayLabel(ask.day, getTodayIso())}`;
  which.textContent = [type, name, countStages(target.entry), target.open ? 'gerade offen' : ''].filter(Boolean).join(' · ');
  overwrite.textContent = describeOverwrite(target.entry, ask.link);
  btn.onclick = () => { closeWatchModal(); fillEntry(ask, target); };
  return btn;
}

// Anderer Eintrag mit ungespeicherten Änderungen offen: erst nachfragen; „Abbrechen“ führt zurück zum Fenster, der Link ginge sonst verloren
const leaveOpenEntry = (ask, action) => confirmDiscard(action, {
  title: 'Ungespeicherter Eintrag',
  message: 'Ein anderer, ungespeicherter Eintrag ist geöffnet. Möchtest du ihn verwerfen und die Schüsse von der Uhr übernehmen?',
  okLabel: 'Verwerfen',
  onCancel: () => showWatchModal(ask)
});

function startNewEntry(ask) {
  leaveOpenEntry(ask, () => {
    store.editReturnEntryId = null;
    openInEditor(createStateFromWatch(ask.link, {
      sessionType: ask.type, day: ask.day, sessions: store.sessions, profiles: store.scoringProfiles, targets: store.targets
    }), { tab: 'hits' });
    markDirty(); // die Schüsse stehen nur hier, bis der Nutzer speichert
    showToast(`Neuer Eintrag mit ${shotsText(ask.link)} erstellt, noch nicht gespeichert`, { ms: 5000 });
  });
}

function fillEntry(ask, { entry, open }) {
  if (open) { fillOpenEntry(ask); return; }
  leaveOpenEntry(ask, () => {
    store.editReturnEntryId = null;
    openInEditor(cloneSessionToEditor(entry));
    fillOpenEntry(ask);
  });
}

// Schüsse in den Eintrag des Editors schreiben, mit „Rückgängig“ (solange derselbe Eintrag offen ist)
function fillOpenEntry({ link }) {
  const st = store.state;
  const before = JSON.stringify({ stages: st.stages, duration: st.duration });
  const { isDirty } = store;
  const { updatedAt } = st;
  deleteWithUndo({
    done: `${shotsText(link)} von der Uhr übernommen`,
    undone: 'Übernahme der Schüsse rückgängig gemacht',
    remove: () => {
      applyWatchShots(st, link);
      store.activeTab = 'hits';
      store.activeStage = null;
      if (store.activeView !== 'editor') switchView('editor');
      commitEditorChange();
    },
    undo: () => {
      if (store.state !== st || !st.stages) return false;
      const { stages, duration } = JSON.parse(before);
      st.stages = stages;
      if (duration === undefined) delete st.duration;
      else st.duration = duration;
      commitEditorChange();
      if (!isDirty && st.updatedAt === updatedAt) markDirty(false); // wieder wie gespeichert
      return true;
    }
  });
}

/** Einstellungen → Funktionen → Garmin → IPSC: Beispiel nur, solange Demo-Daten geladen sind (Nutzer 2026-12-29). */
export function renderWatchExample() {
  ['watchExampleHint', 'btnWatchExample'].forEach(id => byId(id).classList.toggle('hidden', !store.demoActive));
}

// Einstellungen → Funktionen → Garmin → IPSC
export function bindWatchLinkEvents() {
  byId('btnWatchClose').addEventListener('click', closeWatchModal);
  byId('btnWatchDiscard').addEventListener('click', closeWatchModal);
  const input = byId('inputWatchLink');
  const openPasted = () => {
    const hash = extractWatchLink(input.value);
    if (!hash) return showToast('Kein Link von der Uhr gefunden. Kopiere ihn vollständig und füge ihn erneut ein.');
    input.value = '';
    openWatchLink(hash);
  };
  byId('btnOpenWatchLink').addEventListener('click', openPasted);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); openPasted(); } });
  byId('btnWatchExample').addEventListener('click', () => openWatchLink(buildWatchLink('', { shots: [24, 12, 32, 19], duration: 42, date: getTodayIso() })));
}
