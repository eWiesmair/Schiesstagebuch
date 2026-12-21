// Status-Anzeigen und Tabs des Editors; das Setup eines Eintrags steht in editorSetup.js, der Wechsel der Ansichten in router.js.
import { formatShortDate } from '../core/format.js';
import { isShootingSession } from '../core/sessionType.js';
import { store } from '../store.js';
import { byId, fillDatalist } from './dom.js';
import { renderSetupUI } from './editorSetup.js';
import { renderRoundsUI } from './hits.js';
import { renderCanvas } from './preview.js';
import { renderSensorMoveUI } from './sensor.js';

// Editor wurde über „Bearbeiten“ in der Eintrag-Ansicht geöffnet und zeigt noch diesen Eintrag?
export function isEditingFromEntry() {
  return Boolean(store.editReturnEntryId) && store.state.id === store.editReturnEntryId;
}

export function renderSessionStatusUI() {
  const pill = byId('sessionStatusPill');
  const dot = byId('sessionStatusDot');
  const text = byId('sessionStatusText');
  const saveBtn = byId('btnSaveSession');
  const saved = Boolean(store.state.id);
  byId('btnSaveAsCopy').classList.toggle('hidden', !saved);
  byId('btnDeleteCurrentSession').classList.toggle('hidden', !saved);
  byId('btnEditorBack').classList.toggle('hidden', !isEditingFromEntry());

  const styles = {
    amber: ['bg-amber-500/15 border-amber-500/40 text-amber-300', 'bg-amber-400'],
    green: ['bg-emerald-500/15 border-emerald-500/35 text-emerald-300', 'bg-emerald-400'],
    gold: ['bg-gold-500/15 border-gold-500/35 text-gold-300', 'bg-gold-400']
  };
  const day = formatShortDate(store.state.date).slice(0, 6); // "07.12."
  let style, label, saveTitle = 'Eintrag speichern (Strg+S)';
  if (saved && store.isDirty) { style = styles.amber; label = `Geändert ${day}`; saveTitle = 'Änderungen speichern (Strg+S)'; }
  else if (saved) { style = styles.green; label = `Gespeichert ${day}`; }
  else if (store.isDirty) { style = styles.amber; label = 'Ungespeichert'; }
  else { style = styles.gold; label = 'Neuer Eintrag'; }
  pill.className = `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border min-w-0 ${style[0]}`;
  pill.title = saved ? `Eintrag vom ${formatShortDate(store.state.date)}` : label;
  dot.className = `w-2 h-2 rounded-full shrink-0 ${style[1]}`;
  text.textContent = label;
  saveBtn.title = saveTitle;
  saveBtn.setAttribute('aria-label', saveTitle);
  renderSensorMoveUI(); // Verschieben nur ohne offene Änderungen
}

// Vorschläge für Freitextfelder (Bewerbsname) aus bisherigen Einträgen
export function renderDatalists() {
  fillDatalist('competitionNameDatalist', store.sessions.map(s => String(s.competitionName || '').trim()).sort());
}

export function renderTabsUI() {
  const tabs = [
    { key: 'hits', btn: 'tabBtnHits', panel: 'panelHits' },
    { key: 'setup', btn: 'tabBtnSetup', panel: 'panelSetup' }
  ];
  if (!tabs.some(t => t.key === store.activeTab)) store.activeTab = 'hits';
  // DryFire, Weiterbildung, Siegerehrung: keine Treffer – nur das Setup (ohne Tab-Leiste)
  const shooting = isShootingSession(store.state);
  if (!shooting) store.activeTab = 'setup';
  byId('editorTabs').classList.toggle('hidden', !shooting);
  tabs.forEach(t => {
    const active = store.activeTab === t.key;
    byId(t.panel).classList.toggle('hidden', !active);
    byId(t.btn).className = [
      'py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 touch-manipulation',
      active ? 'bg-tactical-800 text-gold-400 shadow-sm border border-white/10' : 'text-slate-400 hover:text-slate-200'
    ].join(' ');
  });
}

export function renderAllEditorUI() {
  renderTabsUI();
  renderSessionStatusUI();
  renderCanvas();
  renderRoundsUI(); // zeichnet auch Tastenfeld und IPSC-Karte
  renderSetupUI();
}
