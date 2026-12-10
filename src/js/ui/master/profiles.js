// Stammdaten: Wertungsmodi (Ringe/Punkte mit Scheibe, IPSC Minor/Major, Fallscheiben, Zielscheiben-Icon).
import { sortByName } from '../../core/format.js';
import {
  applyProfileToState, describeProfile, findProfileForState, sanitizeScoringProfile
} from '../../core/masterdata.js';
import { describeTarget, getInnerLabel } from '../../core/targets.js';
import { store } from '../../store.js';
import { openConfirm, showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { markDirty } from '../draft.js';
import { renderAllEditorUI } from '../editor.js';
import { CHOICE_BASE, CHOICE_OFF, CHOICE_ON, createMasterRow, expandMasterSection, persist, setError, setMasterSummary } from './common.js';
import { renderTargetPreview } from '../targetSvg.js';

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
  byId('profileFormTargetWrap').classList.toggle('hidden', !rings);
  const target = store.targets.find(t => t.id === profileFormTargetId);
  byId('profileFormTargetPreview').innerHTML = rings && target ? renderTargetPreview(target) : '';
  const label = getInnerLabel(target);
  const inner = target && target.innerScoring === 'x' && (!target.scaled || target.innerDiameter > 0)
    ? `, ${label.short === label.long ? label.long : `${label.short} = ${label.long}`} zählt wie der Höchstwert` : '';
  byId('profileFormTargetHint').textContent = rings && target
    ? `${describeTarget(target)} – Höchstwert ${target.ringMax}${inner}. Scheiben unter Stammdaten → Scheiben.`
    : '';
  byId('profileFormShowXWrap').classList.toggle('hidden', profileFormMode !== 'rings');
}

export function renderProfileList() {
  const wrap = byId('profileList');
  wrap.innerHTML = '';
  setMasterSummary('masterProfiles', String(store.scoringProfiles.length));
  const current = findProfileForState(store.scoringProfiles, store.state);
  sortByName(store.scoringProfiles).forEach(p => wrap.appendChild(createMasterRow({
    title: p.name + (current && current.id === p.id ? '  ✓' : ''),
    subtitle: describeProfile(p, store.targets),
    onEdit: () => openProfileForm(p.id),
    onRemove: store.scoringProfiles.length > 1 ? () => confirmRemoveProfile(p.id) : null
  })));
}

export function openProfileForm(id = null) {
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

export async function saveProfileForm() {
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
  closeProfileForm();
  renderProfileList();
  renderAllEditorUI();
  showToast(existing ? 'Wertungsmodus aktualisiert' : `${rec.name} angelegt`);
  await persist('scoringProfiles', store.scoringProfiles);
}

function confirmRemoveProfile(id) {
  const p = store.scoringProfiles.find(x => x.id === id);
  if (!p || store.scoringProfiles.length <= 1) return;
  openConfirm('Wertungsmodus löschen?', `„${p.name}“ löschen? Gespeicherte Aktivitäten behalten ihre Wertung.`, async () => {
    store.scoringProfiles = store.scoringProfiles.filter(x => x.id !== id);
    if (store.profileEditId === id) closeProfileForm();
    renderProfileList();
    renderAllEditorUI();
    showToast('Wertungsmodus gelöscht');
    await persist('scoringProfiles', store.scoringProfiles);
  });
}

export function bindProfileEvents() {
  byId('btnNewProfile').addEventListener('click', () => openProfileForm());
  byId('btnProfileFormCancel').addEventListener('click', closeProfileForm);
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
}
