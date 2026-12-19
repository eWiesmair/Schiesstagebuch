// Stammdaten: Wertungsmodi (Ringe/Punkte mit Scheibe, IPSC Minor/Major, Fallscheiben, Zielscheiben-Icon).
import { sortByName } from '../../core/format.js';
import {
  applyProfileToState, describeProfile, findProfileForState, sanitizeScoringProfile, TARGET_TYPES
} from '../../core/masterdata.js';
import { describeTarget, getInnerLabel } from '../../core/targets.js';
import { store } from '../../store.js';
import { showToast } from '../dialogs.js';
import { byId, setFieldOff } from '../dom.js';
import { markDirty } from '../draft.js';
import { renderAllEditorUI } from '../editor.js';
import { CHOICE_BASE, CHOICE_OFF, CHOICE_ON, confirmRemoveMaster, createMasterRow, expandMasterSection, setError, setMasterSummary } from './common.js';
import { renderTargetPreview } from '../targetSvg.js';
import { persist } from '../persist.js';
import { cancelRecordEdit, newRecord, openRecord, recordSaved, registerRecordKind } from '../itemPage.js';

let profileFormMode = 'rings';   // 'rings' | 'ipsc-minor' | 'ipsc-major' | 'plates'
// Zielscheiben-Icon, das zur Wertung gehört (beim Wechsel der Wertung mitgewählt)
const modeTarget = (mode) => (mode === 'plates' ? 'plate' : (mode === 'rings' ? 'target' : 'ipsc'));
let profileFormTarget = 'target';
let profileFormTargetId = ''; // Scheibe aus den Stammdaten (nur Ringwertung)

// Auswahl der Scheiben (Stammdaten → Scheiben) mit Bild und Wertung
function renderProfileTargetSelect() {
  const select = byId('profileFormTarget');
  if (!store.targets.some(t => t.id === profileFormTargetId)) profileFormTargetId = store.targets[0] ? store.targets[0].id : '';
  select.innerHTML = '';
  sortByName(store.targets).forEach(t => select.add(new Option(t.name, t.id)));
  select.value = profileFormTargetId;
}

function renderProfileFormButtons() {
  document.querySelectorAll('.profile-mode-btn').forEach(btn => {
    btn.className = `profile-mode-btn ${CHOICE_BASE} ${btn.dataset.profileMode === profileFormMode ? CHOICE_ON : CHOICE_OFF}`;
  });
  document.querySelectorAll('.profile-target-btn').forEach(btn => {
    btn.className = `profile-target-btn ${CHOICE_BASE} ${btn.dataset.targetType === profileFormTarget ? CHOICE_ON : CHOICE_OFF}`;
  });
  const rings = profileFormMode === 'rings';
  setFieldOff(byId('profileFormTargetWrap'), !rings);
  const target = store.targets.find(t => t.id === profileFormTargetId);
  byId('profileFormTargetPreview').innerHTML = target ? renderTargetPreview(target) : '';
  const label = getInnerLabel(target);
  const inner = target && target.innerScoring === 'x' && (!target.scaled || target.innerDiameter > 0)
    ? `, ${label.short === label.long ? label.long : `${label.short} = ${label.long}`} zählt wie der Höchstwert` : '';
  byId('profileFormTargetHint').textContent = !rings ? 'nur bei Ringwertung'
    : target ? `${describeTarget(target)} – Höchstwert ${target.ringMax}${inner}. Scheiben unter Stammdaten → Scheiben.` : '';
  setFieldOff(byId('profileFormShowXWrap'), !rings);
}

export function renderProfileList() {
  const wrap = byId('profileList');
  wrap.innerHTML = '';
  setMasterSummary('masterProfiles', String(store.scoringProfiles.length));
  const current = findProfileForState(store.scoringProfiles, store.state);
  sortByName(store.scoringProfiles).forEach(p => wrap.appendChild(createMasterRow({
    title: p.name + (current && current.id === p.id ? '  ✓' : ''),
    subtitle: describeProfile(p, store.targets),
    label: p.name,
    onOpen: () => openRecord('profile', p.id)
  })));
}

function openProfileForm(id = null) {
  const p = id ? store.scoringProfiles.find(x => x.id === id) : null;
  store.profileEditId = p ? p.id : null;
  profileFormMode = p ? (p.mode === 'ipsc' ? `ipsc-${p.ipscFactor}` : p.mode) : 'rings';
  profileFormTarget = p ? p.targetType : 'target';
  profileFormTargetId = (p && p.targetId) || '';
  renderProfileTargetSelect();
  byId('profileFormTitle').textContent = p ? 'Wertungsmodus bearbeiten' : 'Neuer Wertungsmodus';
  byId('profileFormName').value = p ? p.name : '';
  byId('profileFormSort').checked = p ? p.sortRoundHitsDesc : true;
  byId('profileFormShowX').checked = p ? p.showXCount : true;
  setError('profileFormError', '');
  renderProfileFormButtons();
  expandMasterSection('masterProfiles');
  byId('profileForm').classList.remove('hidden');
  byId('profileFormName').focus({ preventScroll: true });
}

export function closeProfileForm() {
  store.profileEditId = null;
  byId('profileForm').classList.add('hidden');
}

async function saveProfileForm() {
  const existing = store.profileEditId ? store.scoringProfiles.find(p => p.id === store.profileEditId) : null;
  const isIpsc = profileFormMode.startsWith('ipsc');
  const rec = sanitizeScoringProfile({
    id: existing ? existing.id : undefined,
    name: byId('profileFormName').value,
    mode: isIpsc ? 'ipsc' : profileFormMode,
    ipscFactor: profileFormMode === 'ipsc-major' ? 'major' : 'minor',
    targetType: profileFormTarget,
    targetId: profileFormTargetId,
    sortRoundHitsDesc: byId('profileFormSort').checked,
    showXCount: profileFormMode === 'rings' && byId('profileFormShowX').checked
  });
  if (!rec) return setError('profileFormError', 'Bitte einen Namen angeben.');
  if (store.scoringProfiles.some(p => p.id !== rec.id && p.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('profileFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  const usedNow = existing && findProfileForState(store.scoringProfiles, store.state)?.id === existing.id;
  store.scoringProfiles = existing
    ? store.scoringProfiles.map(p => (p.id === rec.id ? rec : p))
    : [...store.scoringProfiles, rec];
  if (usedNow) {
    applyProfileToState(store.state, rec, store.targets);
    markDirty();
  }
  recordSaved(rec.id);
  renderProfileList();
  renderAllEditorUI();
  showToast(existing ? 'Wertungsmodus aktualisiert' : `${rec.name} angelegt`);
  await persist('scoringProfiles', store.scoringProfiles);
}

function confirmRemoveProfile(id) {
  const p = store.scoringProfiles.find(x => x.id === id);
  if (!p || store.scoringProfiles.length <= 1) return; // der letzte Wertungsmodus bleibt (Knopf ausgeblendet)
  confirmRemoveMaster({
    kind: 'profile', id, storeKey: 'scoringProfiles', label: 'Wertungsmodus', name: p.name,
    rerender: () => { renderProfileList(); renderAllEditorUI(); }
  });
}

// Detailseite (ui/itemPage.js)
function profileFacts(p) {
  const target = TARGET_TYPES.find(t => t.id === p.targetType);
  const sheet = p.mode === 'rings' ? store.targets.find(t => t.id === p.targetId) : null;
  const mode = { ipsc: `IPSC ${p.ipscFactor === 'major' ? 'Major' : 'Minor'}`, plates: 'Fallscheiben (Treffer/Fehler)' }[p.mode] || 'Ringe/Punkte';
  return [
    ['Wertung', mode], ['Zielscheiben-Icon', target ? target.label : ''],
    ['Scheibe', p.mode === 'rings' ? (sheet ? `${sheet.name} (${describeTarget(sheet)})` : 'fehlt') : ''],
    ['Treffer je Runde', p.sortRoundHitsDesc ? 'absteigend sortiert' : 'in Schussfolge'],
    ['X-Anzahl in der Grafik', p.mode === 'rings' ? (p.showXCount ? 'anzeigen' : 'nicht anzeigen') : '']
  ];
}

export function bindProfileEvents() {
  registerRecordKind({
    kind: 'profile', label: 'Wertungsmodus', newTitle: 'Neuer Wertungsmodus', formId: 'profileForm',
    find: (id) => store.scoringProfiles.find(p => p.id === id) || null,
    title: (p) => p.name, facts: profileFacts,
    open: openProfileForm, close: closeProfileForm, remove: confirmRemoveProfile,
    canRemove: () => store.scoringProfiles.length > 1 // der letzte Wertungsmodus bleibt
  });
  byId('btnNewProfile').addEventListener('click', () => newRecord('profile'));
  byId('btnProfileFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnProfileFormSave').addEventListener('click', saveProfileForm);
  document.querySelectorAll('.profile-mode-btn').forEach(btn => btn.addEventListener('click', () => {
    // Icon folgt der Wertung, solange es das zur bisherigen Wertung passende war
    const before = modeTarget(profileFormMode);
    profileFormMode = btn.dataset.profileMode;
    if (profileFormTarget === before) profileFormTarget = modeTarget(profileFormMode);
    // Fallscheiben: Reihenfolge der Scheiben standardmäßig behalten (nicht sortieren)
    if (profileFormMode === 'plates' && before !== 'plate') byId('profileFormSort').checked = false;
    renderProfileFormButtons();
  }));
  document.querySelectorAll('.profile-target-btn').forEach(btn => btn.addEventListener('click', () => {
    profileFormTarget = btn.dataset.targetType;
    renderProfileFormButtons();
  }));
  byId('profileFormTarget').addEventListener('change', (e) => {
    profileFormTargetId = e.target.value;
    renderProfileFormButtons();
  });
  // Enter im Namensfeld speichert (wie in den übrigen Formularen)
  byId('profileFormName').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveProfileForm(); }
  });
}
