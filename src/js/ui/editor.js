// Navigation, Status-Anzeigen, Tabs und das Setup einer Aktivität.
import { formatDateTime, formatShortDate } from '../core/format.js';
import { getSessionSummary } from '../core/session.js';
import {
  applyProfileToState, applyWeaponToState, describeProfile, findProfileForState, findWeaponByName,
  getWeaponCaliber, weaponTypeLabel
} from '../core/masterdata.js';
import { store } from '../store.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { renderBackupView } from './backup.js';
import { renderDisciplineUI } from './discipline.js';
import { markDirty } from './draft.js';
import { renderKeypadUI, renderRoundsUI } from './hits.js';
import { renderHomeView } from './home.js';
import { renderLogbookView } from './logbook.js';
import { renderMasterView } from './master.js';
import { renderCanvas } from './preview.js';
import { renderStatsView } from './statsView.js';

const VIEWS = ['home', 'editor', 'logbook', 'master', 'stats', 'backup'];
const NAV_FOR_VIEW = { home: 'navBtnHome', editor: 'navBtnActivity', logbook: 'navBtnActivity', master: 'navBtnMaster', stats: 'navBtnStats', backup: 'navBtnBackup' };
const NAV_BASE = 'nav-main-btn py-2 px-1 rounded-xl text-[11px] sm:text-sm font-semibold transition flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 touch-manipulation';

export function switchView(viewName) {
  store.activeView = VIEWS.includes(viewName) ? viewName : 'home';
  const view = store.activeView;
  VIEWS.forEach(v => {
    const cap = v.charAt(0).toUpperCase() + v.slice(1);
    document.getElementById('view' + cap).classList.toggle('hidden', v !== view);
  });
  [...new Set(Object.values(NAV_FOR_VIEW))].forEach(id => {
    const active = NAV_FOR_VIEW[view] === id;
    document.getElementById(id).className = `${NAV_BASE} ${active
      ? 'bg-tactical-800 text-gold-400 shadow-sm border border-white/10'
      : 'text-slate-400 hover:text-slate-200'}`;
  });

  // Unternavigation "Erfassen | Tagebuch" im Bereich Aktivität
  const inActivity = view === 'editor' || view === 'logbook';
  document.getElementById('activitySubnav').classList.toggle('hidden', !inActivity);
  [['subBtnEditor', 'editor'], ['subBtnLogbook', 'logbook']].forEach(([id, v]) => {
    document.getElementById(id).className = [
      'activity-sub-btn px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition flex items-center gap-1.5',
      v === view ? 'bg-tactical-800 text-gold-400 border border-white/10' : 'text-slate-400 hover:text-slate-200'
    ].join(' ');
  });
  document.getElementById('headerSummaryBadge').classList.toggle('hidden', view !== 'editor');

  if (view === 'home') renderHomeView();
  if (view === 'logbook') renderLogbookView();
  if (view === 'master') renderMasterView();
  if (view === 'stats') renderStatsView();
  if (view === 'backup') renderBackupView();
  window.scrollTo({ top: 0 });
}

export function updateGlobalCounters() {
  const count = store.sessions.length;
  const totalShots = store.sessions.reduce((acc, s) => acc + getSessionSummary(s).totalShots, 0);
  document.getElementById('headerDbStatus').textContent = `IndexedDB • ${count} ${count === 1 ? 'Eintrag' : 'Einträge'} • ${totalShots} Schüsse`;
  document.getElementById('navBadgeCount').textContent = String(count);
}

export function renderSessionStatusUI() {
  const pill = document.getElementById('sessionStatusPill');
  const dot = document.getElementById('sessionStatusDot');
  const text = document.getElementById('sessionStatusText');
  const saveLabel = document.getElementById('btnSaveSessionLabel');
  const saved = Boolean(store.state.id);
  document.getElementById('btnSaveAsCopy').classList.toggle('hidden', !saved);
  document.getElementById('btnDeleteCurrentSession').classList.toggle('hidden', !saved);

  const styles = {
    amber: ['bg-amber-500/15 border-amber-500/40 text-amber-300', 'bg-amber-400'],
    green: ['bg-emerald-500/15 border-emerald-500/35 text-emerald-300', 'bg-emerald-400'],
    gold: ['bg-gold-500/15 border-gold-500/35 text-gold-300', 'bg-gold-400']
  };
  let style, label;
  if (saved && store.isDirty) { style = styles.amber; label = `Geändert (${formatShortDate(store.state.date)})`; saveLabel.textContent = 'Änderungen speichern'; }
  else if (saved) { style = styles.green; label = `Gespeichert (${formatShortDate(store.state.date)})`; saveLabel.textContent = 'Aktivität speichern'; }
  else if (store.isDirty) { style = styles.amber; label = 'Ungespeicherte Aktivität'; saveLabel.textContent = 'Aktivität speichern'; }
  else { style = styles.gold; label = 'Neue Aktivität'; saveLabel.textContent = 'Aktivität speichern'; }
  pill.className = `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 ${style[0]}`;
  dot.className = `w-2 h-2 rounded-full ${style[1]}`;
  text.textContent = label;
}

export function renderDatalists() {
  const ammoSet = new Set();
  const locSet = new Set();
  store.customAmmo.forEach(a => ammoSet.add(a.name));
  store.sessions.forEach(s => {
    if (s.ammo && s.ammo.trim()) ammoSet.add(s.ammo.trim());
    if (s.location && s.location.trim()) locSet.add(s.location.trim());
  });

  const ammoDl = document.getElementById('ammoDatalist');
  ammoDl.innerHTML = '';
  [...ammoSet].sort().forEach(v => {
    const o = document.createElement('option'); o.value = v; ammoDl.appendChild(o);
  });

  const locDl = document.getElementById('locationDatalist');
  locDl.innerHTML = '';
  [...locSet].sort().forEach(v => {
    const o = document.createElement('option'); o.value = v; locDl.appendChild(o);
  });

  const compNames = new Set(store.sessions.map(s => (s.competitionName || '').trim()).filter(Boolean));
  const compDl = document.getElementById('competitionNameDatalist');
  compDl.innerHTML = '';
  [...compNames].sort().forEach(v => {
    const o = document.createElement('option'); o.value = v; compDl.appendChild(o);
  });
}

export function renderTabsUI() {
  const tabs = [
    { key: 'hits', btn: 'tabBtnHits', panel: 'panelHits' },
    { key: 'setup', btn: 'tabBtnSetup', panel: 'panelSetup' },
    { key: 'details', btn: 'tabBtnDetails', panel: 'panelDetails' }
  ];
  tabs.forEach(t => {
    const active = store.activeTab === t.key;
    document.getElementById(t.panel).classList.toggle('hidden', !active);
    document.getElementById(t.btn).className = [
      'py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 touch-manipulation',
      active ? 'bg-tactical-800 text-gold-400 shadow-sm border border-white/10' : 'text-slate-400 hover:text-slate-200'
    ].join(' ');
  });
}

/* ------------------------------ Setup ------------------------------------ */

export function selectWeaponById(id) {
  const weapon = store.customWeapons.find(w => w.id === id) || null;
  if (id && !weapon) return;
  applyWeaponToState(store.state, weapon);
  markDirty();
  renderAllEditorUI();
}

export function selectScoringProfileById(id) {
  const profile = store.scoringProfiles.find(p => p.id === id);
  if (!profile) return;
  applyProfileToState(store.state, profile);
  markDirty();
  renderAllEditorUI();
}

function renderWeaponSelect() {
  const select = document.getElementById('selectWeapon');
  const current = findWeaponByName(store.customWeapons, store.state.weaponName);
  const currentName = (store.state.weaponName || '').trim();
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = store.customWeapons.length ? '— Waffe wählen —' : '— Noch keine Waffen in den Stammdaten —';
  select.appendChild(placeholder);
  store.customWeapons.forEach(w => {
    const opt = document.createElement('option');
    opt.value = w.id;
    opt.textContent = w.caliber ? `${w.name} (${w.caliber})` : w.name;
    select.appendChild(opt);
  });
  if (currentName && !current) {
    const opt = document.createElement('option');
    opt.value = '__current__';
    opt.textContent = `${currentName} (nicht in den Stammdaten)`;
    select.appendChild(opt);
  }
  select.value = current ? current.id : (currentName ? '__current__' : '');

  const info = document.getElementById('weaponInfo');
  if (current) {
    const caliber = getWeaponCaliber(store.customWeapons, current.name);
    info.textContent = `Icon: ${weaponTypeLabel(current.icon)}${caliber ? ` • Kaliber ${caliber}` : ''}`;
  } else if (currentName) {
    info.textContent = 'Diese Waffe stammt aus einem älteren Eintrag. Lege sie in den Stammdaten an, um sie wieder auswählen zu können.';
  } else {
    info.textContent = store.customWeapons.length ? '' : 'Lege deine Waffen unter „Stammdaten“ an – danach hier auswählen.';
  }
}

function renderProfileSelect() {
  const select = document.getElementById('selectScoringProfile');
  const current = findProfileForState(store.scoringProfiles, store.state);
  select.innerHTML = '';
  store.scoringProfiles.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    select.appendChild(opt);
  });
  if (!current) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '— Wertungsmodus wählen —';
    select.insertBefore(opt, select.firstChild);
  }
  select.value = current ? current.id : '';
  document.getElementById('profileInfo').textContent = current ? describeProfile(current) : '';
}

export function renderSetupUI() {
  const distInput = document.getElementById('inputDistance');
  if (document.activeElement !== distInput) distInput.value = store.state.distance;

  const dateInput = document.getElementById('inputDate');
  if (document.activeElement !== dateInput) dateInput.value = store.state.date;

  document.querySelectorAll('.dist-chip').forEach(btn => {
    const active = btn.dataset.dist === (store.state.distance || '').trim();
    btn.className = [
      'dist-chip py-2 rounded-xl border text-xs font-semibold transition active:scale-95 touch-manipulation',
      active ? 'bg-gold-500/20 border-gold-400 text-gold-300' : 'bg-tactical-800 hover:bg-tactical-700 border-white/10 text-slate-200'
    ].join(' ');
  });

  renderWeaponSelect();
  renderProfileSelect();
  renderDisciplineUI();
}

export function renderDetailsUI() {
  const ammoEl = document.getElementById('inputAmmo');
  const locEl = document.getElementById('inputLocation');
  const posEl = document.getElementById('inputPosition');
  const notesEl = document.getElementById('inputNotes');

  if (document.activeElement !== ammoEl) ammoEl.value = store.state.ammo || '';
  if (document.activeElement !== locEl) locEl.value = store.state.location || '';
  if (document.activeElement !== posEl) posEl.value = store.state.position || '';
  if (document.activeElement !== notesEl) notesEl.value = store.state.notes || '';

  renderAmmoPresetsUI();

  const metaCard = document.getElementById('entryMetaCard');
  if (store.state.id) {
    metaCard.classList.remove('hidden');
    document.getElementById('metaEntryId').textContent = store.state.id.slice(0, 12);
    document.getElementById('metaEntryCreated').textContent = formatDateTime(store.state.createdAt);
    document.getElementById('metaEntryUpdated').textContent = formatDateTime(store.state.updatedAt);
  } else {
    metaCard.classList.add('hidden');
  }
}

export function renderAllEditorUI() {
  renderSessionStatusUI();
  renderCanvas();
  renderRoundsUI();
  renderKeypadUI();
  renderSetupUI();
  renderDetailsUI();
}
