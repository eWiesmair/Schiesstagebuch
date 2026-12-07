// Navigation, Status-Anzeigen, Tabs, Waffen-Auswahl und Editor-Formulare.
import { STANDARD_WEAPON_CATEGORIES } from '../core/constants.js';
import { dbSetMeta } from '../core/db.js';
import { formatDateTime, formatShortDate } from '../core/format.js';
import { getScoreUnit, getSessionType } from '../core/scoring.js';
import { getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { renderBackupView } from './backup.js';
import { showToast } from './dialogs.js';
import { renderDisciplineUI } from './discipline.js';
import { markDirty } from './draft.js';
import { renderKeypadUI, renderRoundsUI } from './hits.js';
import { renderLogbookView } from './logbook.js';
import { renderCanvas } from './preview.js';
import { renderStatsView } from './statsView.js';

export function switchView(viewName) {
  store.activeView = viewName;
  ['editor', 'logbook', 'stats', 'backup'].forEach(v => {
    const cap = v.charAt(0).toUpperCase() + v.slice(1);
    document.getElementById('view' + cap).classList.toggle('hidden', v !== store.activeView);
    const btn = document.getElementById('navBtn' + cap);
    btn.className = [
      'nav-main-btn py-2.5 px-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 touch-manipulation',
      v === store.activeView
        ? 'bg-tactical-800 text-gold-400 shadow-sm border border-white/10'
        : 'text-slate-400 hover:text-slate-200'
    ].join(' ');
  });

  if (store.activeView === 'logbook') renderLogbookView();
  if (store.activeView === 'stats') renderStatsView();
  if (store.activeView === 'backup') renderBackupView();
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
  const btnCopy = document.getElementById('btnSaveAsCopy');
  const btnDel = document.getElementById('btnDeleteCurrentSession');

  if (store.state.id) {
    btnCopy.classList.remove('hidden');
    btnDel.classList.remove('hidden');
    if (store.isDirty) {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 bg-amber-500/15 border-amber-500/40 text-amber-300';
      dot.className = 'w-2 h-2 rounded-full bg-amber-400';
      text.textContent = `Geändert (${formatShortDate(store.state.date)})`;
      saveLabel.textContent = 'Änderungen speichern';
    } else {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
      dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
      text.textContent = `Gespeichert (${formatShortDate(store.state.date)})`;
      saveLabel.textContent = 'Aktualisieren';
    }
  } else {
    btnCopy.classList.add('hidden');
    btnDel.classList.add('hidden');
    if (store.isDirty) {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 bg-amber-500/15 border-amber-500/40 text-amber-300';
      dot.className = 'w-2 h-2 rounded-full bg-amber-400';
      text.textContent = 'Ungespeicherter Entwurf';
    } else {
      pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 bg-gold-500/15 border-gold-500/35 text-gold-300';
      dot.className = 'w-2 h-2 rounded-full bg-gold-400';
      text.textContent = 'Neues Training';
    }
    saveLabel.textContent = 'Im Tagebuch speichern';
  }

  const quickSel = document.getElementById('quickSessionSelect');
  if (quickSel) quickSel.value = store.state.id || '';
}

export function renderQuickSessionSelect() {
  const sel = document.getElementById('quickSessionSelect');
  sel.innerHTML = '';

  const defOpt = document.createElement('option');
  defOpt.value = '';
  defOpt.textContent = store.sessions.length > 0
    ? `— Gespeichertes Ergebnis wählen (${store.sessions.length}) —`
    : '— Noch keine gespeicherten Ergebnisse —';
  sel.appendChild(defOpt);

  store.sessions.forEach(s => {
    const st = getSessionSummary(s);
    const opt = document.createElement('option');
    opt.value = s.id;
    const unit = getScoreUnit(s).short;
    const typeMark = getSessionType(s) === 'competition' ? ' • Bewerb' : '';
    opt.textContent = `${formatShortDate(s.date)} • ${s.weaponName} (${s.distance})${typeMark} — ${st.totalScore}/${st.maxTotal} ${unit}`;
    sel.appendChild(opt);
  });

  sel.value = store.state.id || '';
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

export function selectWeaponPreset(name, icon) {
  store.state.weaponName = name;
  if (icon) store.state.weaponIcon = icon;
  document.getElementById('inputWeaponName').value = name;
  markDirty();
  renderAllEditorUI();
}

// Wertungsmodus wechseln – das Zieltyp-Icon (rechts oben + Wasserzeichen) wird
// wie beim Waffen-Preset automatisch mitgezogen:
//   IPSC  → IPSC-Ziel
//   Ringe → Zielscheibe (eine bewusst gewählte Wild-Scheibe bleibt erhalten)
export function setScoringMode(mode) {
  const nextMode = mode === 'ipsc' ? 'ipsc' : 'rings';
  let nextTarget = store.state.targetType;
  if (nextMode === 'ipsc') nextTarget = 'ipsc';
  else if (store.state.targetType === 'ipsc') nextTarget = 'target';

  if (store.state.scoringMode === nextMode && store.state.targetType === nextTarget) return;
  store.state.scoringMode = nextMode;
  store.state.targetType = nextTarget;
  markDirty();
  renderAllEditorUI();
}

export function renderWeaponPresetsUI() {
  const select = document.getElementById('selectWeaponPreset');
  select.innerHTML = '';

  const currentTrim = (store.state.weaponName || '').trim();
  let matchedValue = '__custom__';

  const customOpt = document.createElement('option');
  customOpt.value = '__custom__';
  customOpt.textContent = '— Waffe aus Standard-Liste wählen —';
  select.appendChild(customOpt);

  STANDARD_WEAPON_CATEGORIES.forEach(cat => {
    const og = document.createElement('optgroup');
    og.label = cat.label;
    cat.weapons.forEach(wName => {
      const opt = document.createElement('option');
      const val = JSON.stringify({ name: wName, icon: cat.icon });
      opt.value = val;
      opt.textContent = wName;
      if (wName.toLowerCase() === currentTrim.toLowerCase()) matchedValue = val;
      og.appendChild(opt);
    });
    select.appendChild(og);
  });

  if (store.customWeapons.length > 0) {
    const ogCustom = document.createElement('optgroup');
    ogCustom.label = 'Eigene Waffen';
    store.customWeapons.forEach(cw => {
      const opt = document.createElement('option');
      const val = JSON.stringify({ name: cw.name, icon: cw.icon || 'pistol' });
      opt.value = val;
      opt.textContent = cw.name;
      if (cw.name.toLowerCase() === currentTrim.toLowerCase()) matchedValue = val;
      ogCustom.appendChild(opt);
    });
    select.appendChild(ogCustom);
  }
  select.value = matchedValue;

  const wrap = document.getElementById('presetChipsContainer');
  wrap.innerHTML = '';

  STANDARD_WEAPON_CATEGORIES.forEach(cat => {
    const group = document.createElement('div');
    group.className = 'space-y-1.5';
    const heading = document.createElement('div');
    heading.className = 'text-[11px] font-bold uppercase tracking-wider text-slate-400';
    heading.textContent = cat.label;
    group.appendChild(heading);

    const chipsRow = document.createElement('div');
    chipsRow.className = 'flex flex-wrap gap-1.5';
    cat.weapons.forEach(wName => {
      const isActive = wName.toLowerCase() === currentTrim.toLowerCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = [
        'px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition active:scale-95 touch-manipulation',
        isActive
          ? 'bg-gold-500/20 border-gold-400 text-gold-300 shadow-sm shadow-gold-500/10'
          : 'bg-tactical-850 hover:bg-tactical-800 border-white/10 text-slate-200'
      ].join(' ');
      btn.textContent = wName;
      btn.addEventListener('click', () => {
        selectWeaponPreset(wName, cat.icon);
        showToast(`${wName} gewählt`);
      });
      chipsRow.appendChild(btn);
    });
    group.appendChild(chipsRow);
    wrap.appendChild(group);
  });

  if (store.customWeapons.length > 0) {
    const group = document.createElement('div');
    group.className = 'space-y-1.5 pt-1';
    const heading = document.createElement('div');
    heading.className = 'text-[11px] font-bold uppercase tracking-wider text-gold-400/80';
    heading.textContent = 'Eigene Waffen';
    group.appendChild(heading);

    const chipsRow = document.createElement('div');
    chipsRow.className = 'flex flex-wrap gap-1.5';
    store.customWeapons.forEach(cw => {
      const isActive = cw.name.toLowerCase() === currentTrim.toLowerCase();
      const chip = document.createElement('div');
      chip.className = [
        'inline-flex items-center rounded-xl border text-xs font-semibold overflow-hidden',
        isActive ? 'bg-gold-500/20 border-gold-400 text-gold-300' : 'bg-tactical-850 border-white/10 text-slate-200'
      ].join(' ');

      const btnSelect = document.createElement('button');
      btnSelect.type = 'button';
      btnSelect.className = 'px-2.5 py-1.5 hover:bg-white/5 transition touch-manipulation';
      btnSelect.textContent = cw.name;
      btnSelect.addEventListener('click', () => selectWeaponPreset(cw.name, cw.icon || store.state.weaponIcon));

      const btnRemove = document.createElement('button');
      btnRemove.type = 'button';
      btnRemove.className = 'px-2 py-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/15 transition touch-manipulation';
      btnRemove.title = 'Eigene Waffe entfernen';
      btnRemove.textContent = '×';
      btnRemove.addEventListener('click', async () => {
        store.customWeapons = store.customWeapons.filter(item => item.name !== cw.name);
        await dbSetMeta('customWeapons', store.customWeapons);
        renderWeaponPresetsUI();
        showToast('Eigene Waffe entfernt');
      });

      chip.appendChild(btnSelect);
      chip.appendChild(btnRemove);
      chipsRow.appendChild(chip);
    });
    group.appendChild(chipsRow);
    wrap.appendChild(group);
  }
}

export function renderSetupUI() {
  const weaponInput = document.getElementById('inputWeaponName');
  if (document.activeElement !== weaponInput) weaponInput.value = store.state.weaponName;

  const distInput = document.getElementById('inputDistance');
  if (document.activeElement !== distInput) distInput.value = store.state.distance;

  const dateInput = document.getElementById('inputDate');
  if (document.activeElement !== dateInput) dateInput.value = store.state.date;

  renderWeaponPresetsUI();

  document.querySelectorAll('.dist-chip').forEach(btn => {
    const active = btn.dataset.dist === (store.state.distance || '').trim();
    btn.className = [
      'dist-chip py-2 rounded-xl border text-xs font-semibold transition active:scale-95 touch-manipulation',
      active ? 'bg-gold-500/20 border-gold-400 text-gold-300' : 'bg-tactical-800 hover:bg-tactical-700 border-white/10 text-slate-200'
    ].join(' ');
  });

  document.querySelectorAll('.weapon-icon-btn').forEach(btn => {
    const active = btn.dataset.weaponIcon === store.state.weaponIcon;
    btn.className = [
      'weapon-icon-btn p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition active:scale-95 touch-manipulation',
      active ? 'bg-gold-500/15 border-gold-400 text-gold-300 shadow-lg shadow-gold-500/10' : 'bg-tactical-950/70 border-white/10 text-slate-300 hover:bg-tactical-800'
    ].join(' ');
  });

  document.querySelectorAll('.target-type-btn').forEach(btn => {
    const active = btn.dataset.targetType === store.state.targetType;
    btn.className = [
      'target-type-btn p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition active:scale-95 touch-manipulation',
      active ? 'bg-gold-500/15 border-gold-400 text-gold-300 shadow-lg shadow-gold-500/10' : 'bg-tactical-950/70 border-white/10 text-slate-300 hover:bg-tactical-800'
    ].join(' ');
  });

  const isIpsc = store.state.scoringMode === 'ipsc';
  document.getElementById('btnModeRings').className = [
    'p-3 rounded-xl border text-left transition active:scale-95 touch-manipulation',
    !isIpsc ? 'bg-gold-500/15 border-gold-400 text-white' : 'bg-tactical-950/70 border-white/10 text-slate-300 hover:bg-tactical-800'
  ].join(' ');
  document.getElementById('btnModeIpsc').className = [
    'p-3 rounded-xl border text-left transition active:scale-95 touch-manipulation',
    isIpsc ? 'bg-gold-500/15 border-gold-400 text-white' : 'bg-tactical-950/70 border-white/10 text-slate-300 hover:bg-tactical-800'
  ].join(' ');

  document.getElementById('quickModeRings').className = [
    'px-2.5 py-1.5 rounded-xl text-xs font-semibold transition touch-manipulation',
    !isIpsc ? 'bg-gold-500 text-slate-950' : 'bg-tactical-800 text-slate-300 hover:bg-tactical-700'
  ].join(' ');
  document.getElementById('quickModeIpsc').className = [
    'px-2.5 py-1.5 rounded-xl text-xs font-semibold transition touch-manipulation',
    isIpsc ? 'bg-gold-500 text-slate-950' : 'bg-tactical-800 text-slate-300 hover:bg-tactical-700'
  ].join(' ');

  document.getElementById('ipscFactorWrap').classList.toggle('hidden', !isIpsc);
  document.getElementById('wrapToggleShowX').classList.toggle('hidden', isIpsc);

  document.getElementById('btnFactorMinor').className = [
    'py-2 px-3 rounded-xl border text-xs font-semibold transition active:scale-95 touch-manipulation',
    store.state.ipscFactor === 'minor' ? 'bg-gold-500/20 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/10 text-slate-300'
  ].join(' ');
  document.getElementById('btnFactorMajor').className = [
    'py-2 px-3 rounded-xl border text-xs font-semibold transition active:scale-95 touch-manipulation',
    store.state.ipscFactor === 'major' ? 'bg-gold-500/20 border-gold-400 text-gold-300' : 'bg-tactical-950 border-white/10 text-slate-300'
  ].join(' ');

  document.getElementById('toggleSortDesc').checked = Boolean(store.state.sortRoundHitsDesc);
  document.getElementById('toggleShowX').checked = Boolean(store.state.showXCount);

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
