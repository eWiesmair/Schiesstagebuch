// Navigation (switchView), Status-Anzeigen und Tabs des Editors; das Setup eines Eintrags steht in editorSetup.js.
import { formatShortDate } from '../core/format.js';
import { isShootingSession } from '../core/sessionType.js';
import { store } from '../store.js';
import { renderBackupView } from './backup.js';
import { byId, fillDatalist } from './dom.js';
import { renderSetupUI } from './editorSetup.js';
import { renderRoundsUI } from './hits.js';
import { renderHomeView } from './home.js';
import { renderLogbookView, resetLogbookPaging } from './logbook.js';
import { renderEntryView } from './entryView.js';
import { renderBallisticsView } from './ballistics.js';
import { renderMasterView } from './master.js';
import { recordView } from './navHistory.js';
import { renderCanvas } from './preview.js';
import { renderProofView } from './proof.js';
import { renderItemPage } from './itemPage.js';
import { applySettingsPage, parseViewName } from './settingsNav.js';
import { renderSensorMoveUI } from './sensor.js';
import { renderStatsView } from './statsView.js';

const VIEWS = ['home', 'editor', 'logbook', 'entry', 'master', 'stats', 'proof', 'backup', 'ballistics', 'item'];
const VIEW_TITLES = { home: 'Schießtagebuch', editor: 'Erfassen', logbook: 'Tagebuch', entry: 'Eintrag', master: 'Stammdaten', stats: 'Analyse', proof: 'Nachweis', backup: 'Einstellungen', ballistics: 'Ballistik', item: 'Stammdaten' };

// viewName: Ansicht, bei den Einstellungen auch „backup:<Seite>“ (Unterseite, eigener Verlaufseintrag)
// fromHistory: Wechsel kam über die Zurück-/Vor-Taste → Verlauf nicht erneut ändern
// openSection: auf einer Einstellungsseite mit mehreren Bereichen diesen Bereich aufgeklappt öffnen
export function switchView(viewName, { fromHistory = false, openSection = null } = {}) {
  const parsed = parseViewName(viewName);
  store.activeView = VIEWS.includes(parsed.view) ? parsed.view : 'home';
  const view = store.activeView;
  if (!fromHistory) recordView(parsed.page ? `${view}:${parsed.page}` : view);
  VIEWS.forEach(v => {
    const cap = v.charAt(0).toUpperCase() + v.slice(1);
    byId('view' + cap).classList.toggle('hidden', v !== view);
  });
  // Navigation nur über das Logo links oben (führt zur Startseite)
  byId('headerHomeHint').classList.toggle('hidden', view === 'home');
  byId('headerTitle').textContent = VIEW_TITLES[view];
  byId('headerSummaryBadge').classList.toggle('hidden', view !== 'editor');

  if (view === 'home') renderHomeView();
  if (view === 'logbook') { resetLogbookPaging(); renderLogbookView(); }
  if (view === 'entry') renderEntryView();
  if (view === 'master') renderMasterView();
  if (view === 'stats') renderStatsView();
  if (view === 'proof') renderProofView();
  if (view === 'ballistics') renderBallisticsView();
  if (view === 'backup') { applySettingsPage(parsed.page, { openSection }); renderBackupView(); }
  if (view === 'item') renderItemPage(parsed.page);
  window.scrollTo({ top: 0 });
}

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
