// Navigation, Status-Anzeigen, Tabs und das Setup einer Aktivität.
import { formatShortDate } from '../core/format.js';
import { getSessionSummary } from '../core/session.js';
import {
  applyProfileToState, applyWeaponToState, countHits, describeProfile, findProfileForState, findWeaponByName,
  getActiveCaliber, groupWeaponsByType, weaponTypeLabel
} from '../core/masterdata.js';
import { buildMapsRouteUrl, findRangeByName, formatRangeAddress, getRangeMeterDistances } from '../core/ranges.js';
import { store } from '../store.js';
import { clearMismatchedAmmo, renderAmmoPresetsUI } from './ammo.js';
import { renderBackupView } from './backup.js';
import { openConfirm } from './dialogs.js';
import { renderDisciplineUI } from './discipline.js';
import { markDirty } from './draft.js';
import { renderKeypadUI, renderRoundsUI } from './hits.js';
import { renderHomeView } from './home.js';
import { renderLogbookView } from './logbook.js';
import { renderEntryView } from './entryView.js';
import { renderMasterView } from './master.js';
import { renderCanvas } from './preview.js';
import { renderStatsView } from './statsView.js';

const VIEWS = ['home', 'editor', 'logbook', 'entry', 'master', 'stats', 'backup'];
const VIEW_TITLES = { home: 'Schießtagebuch', editor: 'Erfassen', logbook: 'Tagebuch', entry: 'Eintrag', master: 'Stammdaten', stats: 'Analyse', backup: 'Daten' };
export const DEFAULT_DISTANCES = ['10m', '15m', '25m', '50m', '100m', '200m'];

export function switchView(viewName) {
  store.activeView = VIEWS.includes(viewName) ? viewName : 'home';
  const view = store.activeView;
  VIEWS.forEach(v => {
    const cap = v.charAt(0).toUpperCase() + v.slice(1);
    document.getElementById('view' + cap).classList.toggle('hidden', v !== view);
  });
  // Navigation nur über das Logo links oben (führt zur Startseite)
  document.getElementById('headerHomeHint').classList.toggle('hidden', view === 'home');
  document.getElementById('headerTitle').textContent = VIEW_TITLES[view];
  document.getElementById('headerSummaryBadge').classList.toggle('hidden', view !== 'editor');

  if (view === 'home') renderHomeView();
  if (view === 'logbook') renderLogbookView();
  if (view === 'entry') renderEntryView();
  if (view === 'master') renderMasterView();
  if (view === 'stats') renderStatsView();
  if (view === 'backup') renderBackupView();
  window.scrollTo({ top: 0 });
}

export function updateGlobalCounters() {
  const count = store.sessions.length;
  const totalShots = store.sessions.reduce((acc, s) => acc + getSessionSummary(s).totalShots, 0);
  document.getElementById('headerDbStatus').textContent = `IndexedDB • ${count} ${count === 1 ? 'Eintrag' : 'Einträge'} • ${totalShots} Schüsse`;
}

export function renderSessionStatusUI() {
  const pill = document.getElementById('sessionStatusPill');
  const dot = document.getElementById('sessionStatusDot');
  const text = document.getElementById('sessionStatusText');
  const saveBtn = document.getElementById('btnSaveSession');
  const saved = Boolean(store.state.id);
  document.getElementById('btnSaveAsCopy').classList.toggle('hidden', !saved);
  document.getElementById('btnDeleteCurrentSession').classList.toggle('hidden', !saved);

  const styles = {
    amber: ['bg-amber-500/15 border-amber-500/40 text-amber-300', 'bg-amber-400'],
    green: ['bg-emerald-500/15 border-emerald-500/35 text-emerald-300', 'bg-emerald-400'],
    gold: ['bg-gold-500/15 border-gold-500/35 text-gold-300', 'bg-gold-400']
  };
  const day = formatShortDate(store.state.date).slice(0, 6); // "07.12."
  let style, label, saveTitle = 'Aktivität speichern (Strg+S)';
  if (saved && store.isDirty) { style = styles.amber; label = `Geändert ${day}`; saveTitle = 'Änderungen speichern (Strg+S)'; }
  else if (saved) { style = styles.green; label = `Gespeichert ${day}`; }
  else if (store.isDirty) { style = styles.amber; label = 'Ungespeichert'; }
  else { style = styles.gold; label = 'Neue Aktivität'; }
  pill.className = `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border min-w-0 ${style[0]}`;
  pill.title = saved ? `Eintrag vom ${formatShortDate(store.state.date)}` : label;
  dot.className = `w-2 h-2 rounded-full shrink-0 ${style[1]}`;
  text.textContent = label;
  saveBtn.title = saveTitle;
  saveBtn.setAttribute('aria-label', saveTitle);
}

// Vorschläge für Freitextfelder (Bewerbsname) aus bisherigen Einträgen
export function renderDatalists() {
  const fill = (id, values) => {
    const dl = document.getElementById(id);
    dl.innerHTML = '';
    [...new Set(values.map(v => String(v || '').trim()).filter(Boolean))].sort().forEach(v => {
      const o = document.createElement('option'); o.value = v; dl.appendChild(o);
    });
  };
  fill('competitionNameDatalist', store.sessions.map(s => s.competitionName));
}

export function renderTabsUI() {
  const tabs = [
    { key: 'hits', btn: 'tabBtnHits', panel: 'panelHits' },
    { key: 'setup', btn: 'tabBtnSetup', panel: 'panelSetup' }
  ];
  if (!tabs.some(t => t.key === store.activeTab)) store.activeTab = 'hits';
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
  clearMismatchedAmmo(); // Munition eines anderen Kalibers passt nicht mehr
  markDirty();
  renderAllEditorUI();
}

// Waffe mit mehreren Kalibern: Kaliber wählen
export function selectWeaponCaliber(caliber) {
  if (store.state.weaponCaliber === caliber) return;
  store.state.weaponCaliber = caliber;
  clearMismatchedAmmo();
  markDirty();
  renderAllEditorUI();
}

export function selectScoringProfileById(id) {
  const profile = store.scoringProfiles.find(p => p.id === id);
  if (!profile) return;
  const apply = () => {
    applyProfileToState(store.state, profile);
    store.activeRound = 0;
    store.activeShot = 0;
    markDirty();
    renderAllEditorUI();
  };
  // Wechsel zwischen Ringen und IPSC: Treffer passen nicht mehr zusammen
  const modeChanges = profile.mode !== store.state.scoringMode;
  const hits = countHits(store.state.rounds);
  if (modeChanges && hits > 0) {
    renderSetupUI(); // Auswahl bis zur Bestätigung zurücksetzen
    openConfirm(
      'Wertungsart wechseln?',
      `„${profile.name}“ nutzt ${profile.mode === 'ipsc' ? 'IPSC (Ziele)' : 'Ringe/Punkte (Runden)'}. Die ${hits} eingetragenen Treffer werden dabei geleert.`,
      apply
    );
  } else {
    apply();
  }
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
  groupWeaponsByType(store.customWeapons).forEach(g => {
    const og = document.createElement('optgroup');
    og.label = g.label;
    g.items.forEach(w => {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = w.calibers.length ? `${w.name} (${w.calibers.join(', ')})` : w.name;
      og.appendChild(opt);
    });
    select.appendChild(og);
  });
  if (currentName && !current) {
    const opt = document.createElement('option');
    opt.value = '__current__';
    opt.textContent = `${currentName} (nicht in den Stammdaten)`;
    select.appendChild(opt);
  }
  select.value = current ? current.id : (currentName ? '__current__' : '');

  const info = document.getElementById('weaponInfo');
  // Kaliber-Schnellauswahl nur bei mehreren Kalibern
  const multi = Boolean(current && current.calibers.length > 1);
  document.getElementById('weaponCaliberWrap').classList.toggle('hidden', !multi);
  const chips = document.getElementById('weaponCaliberChips');
  chips.innerHTML = '';
  if (multi) {
    const active = getActiveCaliber(store.customWeapons, store.state);
    current.calibers.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.caliber = c;
      btn.textContent = c;
      btn.className = [
        'weapon-caliber-chip px-3.5 py-2 rounded-xl border text-sm font-semibold transition active:scale-95 touch-manipulation',
        c === active ? 'bg-gold-500/20 border-gold-400 text-gold-300' : 'bg-tactical-800 hover:bg-tactical-700 border-white/10 text-slate-200'
      ].join(' ');
      chips.appendChild(btn);
    });
  }

  if (current) {
    const caliber = getActiveCaliber(store.customWeapons, store.state);
    info.textContent = `Icon: ${weaponTypeLabel(current.icon)}${caliber && !multi ? ` • Kaliber ${caliber}` : ''}`;
  } else if (currentName) {
    info.textContent = 'Diese Waffe stammt aus einem älteren Eintrag. Lege sie in den Stammdaten an, um sie wieder auswählen zu können.';
  } else {
    info.textContent = store.customWeapons.length ? '' : 'Lege deine Waffen unter „Stammdaten“ an – danach hier auswählen.';
  }
}

export function selectRangeById(id) {
  const range = store.customRanges.find(r => r.id === id) || null;
  if (id && !range) return;
  store.state.location = range ? range.name : '';
  markDirty();
  renderAllEditorUI();
}

function renderRangeSelect() {
  const select = document.getElementById('selectRange');
  const current = findRangeByName(store.customRanges, store.state.location);
  const currentName = (store.state.location || '').trim();
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = store.customRanges.length ? '— Kein Schießstand —' : '— Noch keine Schießstände in den Stammdaten —';
  select.appendChild(placeholder);
  store.customRanges.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.city ? `${r.name} (${r.city})` : r.name;
    select.appendChild(opt);
  });
  if (currentName && !current) {
    const opt = document.createElement('option');
    opt.value = '__current__';
    opt.textContent = `${currentName} (nicht in den Stammdaten)`;
    select.appendChild(opt);
  }
  select.value = current ? current.id : (currentName ? '__current__' : '');

  const info = document.getElementById('rangeInfo');
  const text = document.getElementById('rangeInfoText');
  const route = document.getElementById('rangeInfoRoute');
  const routeUrl = current ? buildMapsRouteUrl(current) : '';
  if (current) text.textContent = formatRangeAddress(current) || 'Keine Adresse hinterlegt.';
  else if (currentName) text.textContent = 'Dieser Stand stammt aus einem älteren Eintrag. Lege ihn in den Stammdaten an, um ihn wieder auswählen zu können.';
  else text.textContent = store.customRanges.length ? '' : 'Lege deine Schießstände unter „Stammdaten“ an – danach hier auswählen.';
  route.classList.toggle('hidden', !routeUrl);
  route.href = routeUrl || '#';
  info.classList.toggle('hidden', !text.textContent && !routeUrl);
}

// Schnellauswahl Distanz: Distanzen des gewählten Stands, sonst Standardwerte
function renderDistanceChips() {
  const range = findRangeByName(store.customRanges, store.state.location);
  const rangeDistances = getRangeMeterDistances(range);
  const fromRange = rangeDistances.length > 0;
  const list = fromRange ? rangeDistances : DEFAULT_DISTANCES;
  const wrap = document.getElementById('distChips');
  const current = (store.state.distance || '').trim();
  wrap.innerHTML = '';
  list.forEach(d => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.dist = d;
    btn.textContent = d;
    btn.className = [
      'dist-chip py-2 px-1 rounded-xl border text-xs font-semibold transition active:scale-95 touch-manipulation truncate',
      d === current ? 'bg-gold-500/20 border-gold-400 text-gold-300' : 'bg-tactical-800 hover:bg-tactical-700 border-white/10 text-slate-200'
    ].join(' ');
    wrap.appendChild(btn);
  });
  const hint = document.getElementById('distChipsHint');
  hint.textContent = fromRange ? `Distanzen am Stand ${range.name}` : '';
  hint.classList.toggle('hidden', !fromRange);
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

  renderDistanceChips();
  renderRangeSelect();
  renderWeaponSelect();
  renderAmmoPresetsUI();
  renderProfileSelect();
  renderDisciplineUI();
}

export function renderAllEditorUI() {
  renderSessionStatusUI();
  renderCanvas();
  renderRoundsUI();
  renderKeypadUI();
  renderSetupUI();
}
