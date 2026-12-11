// Navigation, Status-Anzeigen, Tabs und das Setup einer Aktivität.
import { formatShortDate, sortByName } from '../core/format.js';
import { isShootingSession } from '../core/sessionType.js';
import {
  applyProfileToState, applyWeaponToState, countHits, describeProfile, findProfileForState, findWeaponForState,
  getActiveCaliber, groupWeaponsByType, ringMaxForProfile
} from '../core/masterdata.js';
import { buildMapsRouteUrl, findRangeForState, formatRangeAddress, getRangeMeterDistances } from '../core/ranges.js';
import { store } from '../store.js';
import { clearMismatchedAmmo, renderAmmoPresetsUI } from './ammo.js';
import { renderBackupView } from './backup.js';
import { openConfirm } from './dialogs.js';
import { renderDisciplineUI } from './discipline.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { renderKeypadUI, renderRoundsUI } from './hits.js';
import { renderHomeView } from './home.js';
import { renderLogbookView, resetLogbookPaging } from './logbook.js';
import { renderEntryView } from './entryView.js';
import { renderMasterView } from './master.js';
import { recordView } from './navHistory.js';
import { renderCanvas } from './preview.js';
import { renderProofView } from './proof.js';
import { applySettingsPage, parseViewName } from './settingsNav.js';
import { renderSensorMoveUI } from './sensor.js';
import { renderStatsView } from './statsView.js';

const VIEWS = ['home', 'editor', 'logbook', 'entry', 'master', 'stats', 'proof', 'backup'];
const VIEW_TITLES = { home: 'Schießtagebuch', editor: 'Erfassen', logbook: 'Tagebuch', entry: 'Eintrag', master: 'Stammdaten', stats: 'Analyse', proof: 'Nachweis', backup: 'Einstellungen' };
export const DEFAULT_DISTANCES = ['10m', '15m', '25m', '50m', '100m', '200m'];

// viewName: Ansicht, bei den Einstellungen auch „backup:<Seite>“ (Unterseite, eigener Verlaufseintrag)
// fromHistory: Wechsel kam über die Zurück-/Vor-Taste → Verlauf nicht erneut ändern
// openSection: auf einer Einstellungsseite mit mehreren Bereichen diesen Bereich aufgeklappt öffnen
export function switchView(viewName, { fromHistory = false, openSection = null } = {}) {
  const parsed = parseViewName(viewName);
  store.activeView = VIEWS.includes(parsed.view) ? parsed.view : 'home';
  const view = store.activeView;
  if (!fromHistory) recordView(view === 'backup' && parsed.page ? `backup:${parsed.page}` : view);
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
  if (view === 'backup') { applySettingsPage(parsed.page, { openSection }); renderBackupView(); }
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
  renderSensorMoveUI(); // Verschieben nur ohne offene Änderungen
}

// Vorschläge für Freitextfelder (Bewerbsname) aus bisherigen Einträgen
export function renderDatalists() {
  const fill = (id, values) => {
    const dl = byId(id);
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
    applyProfileToState(store.state, profile, store.targets);
    store.activeRound = 0;
    store.activeShot = 0;
    markDirty();
    renderAllEditorUI();
  };
  // Wechsel zwischen Ringen, IPSC und Fallscheiben: Treffer passen nicht mehr zusammen
  const modeChanges = profile.mode !== store.state.scoringMode;
  const hits = countHits(store.state.rounds);
  // Andere Scheibe mit kleinerem Höchstwert (z. B. Präzision 1–11 -> 1–10 + X)
  const { ringMax, lost } = ringMaxForProfile(store.state, profile, store.targets);
  if (modeChanges && hits > 0) {
    renderSetupUI(); // Auswahl bis zur Bestätigung zurücksetzen
    openConfirm(
      'Wertungsart wechseln?',
      `„${profile.name}“ nutzt ${{ ipsc: 'IPSC (Ziele)', plates: 'Fallscheiben (Treffer/Fehler)' }[profile.mode] || 'Ringe/Punkte (Runden)'}. Die ${hits} eingetragenen Treffer werden dabei geleert.`,
      apply
    );
  } else if (!modeChanges && lost > 0) {
    renderSetupUI();
    openConfirm(
      'Scheibe wechseln?',
      `„${profile.name}“ wertet bis ${ringMax}. ${lost} ${lost === 1 ? 'Treffer ist' : 'Treffer sind'} höher und ${lost === 1 ? 'wird' : 'werden'} entfernt.`,
      apply
    );
  } else {
    apply();
  }
}

function renderWeaponSelect() {
  const select = byId('selectWeapon');
  const current = findWeaponForState(store.customWeapons, store.state);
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

  const info = byId('weaponInfo');
  // Kaliber-Schnellauswahl nur bei mehreren Kalibern
  const multi = Boolean(current && current.calibers.length > 1);
  byId('weaponCaliberWrap').classList.toggle('hidden', !multi);
  const chips = byId('weaponCaliberChips');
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

  // Waffentyp (Icon) und Kaliber stehen schon in den Stammdaten bzw. im Auswahlfeld – nur Hinweise zeigen
  if (current) {
    info.textContent = '';
  } else if (currentName) {
    info.textContent = 'Diese Waffe stammt aus einem älteren Eintrag. Lege sie in den Stammdaten an, um sie wieder auswählen zu können.';
  } else {
    info.textContent = store.customWeapons.length ? '' : 'Lege deine Waffen unter „Stammdaten“ an – danach hier auswählen.';
  }
  info.classList.toggle('hidden', !info.textContent);
}

export function selectRangeById(id) {
  const range = store.customRanges.find(r => r.id === id) || null;
  if (id && !range) return;
  store.state.rangeId = range ? range.id : '';
  store.state.location = range ? range.name : '';
  markDirty();
  renderAllEditorUI();
}

function renderRangeSelect() {
  const select = byId('selectRange');
  const current = findRangeForState(store.customRanges, store.state);
  const currentName = (store.state.location || '').trim();
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = store.customRanges.length ? '— Kein Schießstand —' : '— Noch keine Schießstände in den Stammdaten —';
  select.appendChild(placeholder);
  sortByName(store.customRanges).forEach(r => {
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

  const info = byId('rangeInfo');
  const text = byId('rangeInfoText');
  const route = byId('rangeInfoRoute');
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
  const range = findRangeForState(store.customRanges, store.state);
  const rangeDistances = getRangeMeterDistances(range);
  const fromRange = rangeDistances.length > 0;
  const list = fromRange ? rangeDistances : DEFAULT_DISTANCES;
  const wrap = byId('distChips');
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
  const hint = byId('distChipsHint');
  hint.textContent = fromRange ? `Distanzen am Stand ${range.name}` : '';
  hint.classList.toggle('hidden', !fromRange);
}

function renderProfileSelect() {
  const select = byId('selectScoringProfile');
  const current = findProfileForState(store.scoringProfiles, store.state);
  select.innerHTML = '';
  sortByName(store.scoringProfiles).forEach(p => {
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
  byId('profileInfo').textContent = current ? describeProfile(current, store.targets) : '';
}

export function renderSetupUI() {
  const distInput = byId('inputDistance');
  if (document.activeElement !== distInput) distInput.value = store.state.distance;

  const dateInput = byId('inputDate');
  if (document.activeElement !== dateInput) dateInput.value = store.state.date;

  renderDistanceChips();
  renderRangeSelect();
  renderWeaponSelect();
  renderAmmoPresetsUI();
  renderProfileSelect();
  renderDisciplineUI();
}

export function renderAllEditorUI() {
  renderTabsUI();
  renderSessionStatusUI();
  renderCanvas();
  renderRoundsUI();
  renderKeypadUI();
  renderSetupUI();
}
