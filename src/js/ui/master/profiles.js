// Stammdaten: Wertungsmodi (Ringe/Punkte, IPSC Minor/Major, Zielscheiben-Icon).
import {
  applyProfileToState, describeProfile, findProfileForState, sanitizeScoringProfile
} from '../../core/masterdata.js';
import { store } from '../../store.js';
import { openConfirm, showToast } from '../dialogs.js';
import { markDirty } from '../draft.js';
import { renderAllEditorUI } from '../editor.js';
import { CHOICE_BASE, CHOICE_OFF, CHOICE_ON, createMasterRow, persist, setError } from './common.js';

let profileFormMode = 'rings';   // 'rings' | 'ipsc-minor' | 'ipsc-major'
let profileFormTarget = 'target';

function renderProfileFormButtons() {
  document.querySelectorAll('.profile-mode-btn').forEach(btn => {
    btn.className = `profile-mode-btn ${CHOICE_BASE} ${btn.dataset.profileMode === profileFormMode ? CHOICE_ON : CHOICE_OFF}`;
  });
  document.querySelectorAll('.profile-target-btn').forEach(btn => {
    btn.className = `profile-target-btn ${CHOICE_BASE} ${btn.dataset.targetType === profileFormTarget ? CHOICE_ON : CHOICE_OFF}`;
  });
  document.getElementById('profileFormShowXWrap').classList.toggle('hidden', profileFormMode !== 'rings');
}

export function renderProfileList() {
  const wrap = document.getElementById('profileList');
  wrap.innerHTML = '';
  const current = findProfileForState(store.scoringProfiles, store.state);
  store.scoringProfiles.forEach(p => wrap.appendChild(createMasterRow({
    title: p.name + (current && current.id === p.id ? '  ✓' : ''),
    subtitle: describeProfile(p),
    onEdit: () => openProfileForm(p.id),
    onRemove: store.scoringProfiles.length > 1 ? () => confirmRemoveProfile(p.id) : null
  })));
}

export function openProfileForm(id = null) {
  const p = id ? store.scoringProfiles.find(x => x.id === id) : null;
  store.profileEditId = p ? p.id : null;
  profileFormMode = p ? (p.mode === 'ipsc' ? `ipsc-${p.ipscFactor}` : 'rings') : 'rings';
  profileFormTarget = p ? p.targetType : 'target';
  document.getElementById('profileFormTitle').textContent = p ? 'Wertungsmodus bearbeiten' : 'Neuer Wertungsmodus';
  document.getElementById('profileFormName').value = p ? p.name : '';
  document.getElementById('profileFormSort').checked = p ? p.sortRoundHitsDesc : true;
  document.getElementById('profileFormShowX').checked = p ? p.showXCount : true;
  setError('profileFormError', '');
  renderProfileFormButtons();
  document.getElementById('profileForm').classList.remove('hidden');
  document.getElementById('profileFormName').focus({ preventScroll: true });
}

export function closeProfileForm() {
  store.profileEditId = null;
  document.getElementById('profileForm').classList.add('hidden');
}

export async function saveProfileForm() {
  const existing = store.profileEditId ? store.scoringProfiles.find(p => p.id === store.profileEditId) : null;
  const isIpsc = profileFormMode !== 'rings';
  const rec = sanitizeScoringProfile({
    id: existing ? existing.id : undefined,
    name: document.getElementById('profileFormName').value,
    mode: isIpsc ? 'ipsc' : 'rings',
    ipscFactor: profileFormMode === 'ipsc-major' ? 'major' : 'minor',
    targetType: profileFormTarget,
    sortRoundHitsDesc: document.getElementById('profileFormSort').checked,
    showXCount: !isIpsc && document.getElementById('profileFormShowX').checked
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
    applyProfileToState(store.state, rec);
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
  document.getElementById('btnNewProfile').addEventListener('click', () => openProfileForm());
  document.getElementById('btnProfileFormCancel').addEventListener('click', closeProfileForm);
  document.getElementById('btnProfileFormSave').addEventListener('click', saveProfileForm);
  document.querySelectorAll('.profile-mode-btn').forEach(btn => btn.addEventListener('click', () => {
    const wasIpsc = profileFormMode !== 'rings';
    profileFormMode = btn.dataset.profileMode;
    const isIpsc = profileFormMode !== 'rings';
    if (isIpsc && !wasIpsc && profileFormTarget === 'target') profileFormTarget = 'ipsc';
    if (!isIpsc && wasIpsc && profileFormTarget === 'ipsc') profileFormTarget = 'target';
    renderProfileFormButtons();
  }));
  document.querySelectorAll('.profile-target-btn').forEach(btn => btn.addEventListener('click', () => {
    profileFormTarget = btn.dataset.targetType;
    renderProfileFormButtons();
  }));
}
