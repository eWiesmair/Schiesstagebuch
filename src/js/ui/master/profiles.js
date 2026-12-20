// Stammdaten: Wertungsmodi (Ringe/Punkte mit Scheibe, IPSC Minor/Major, Fallscheiben, Zielscheiben-Icon).
import { sortByName } from '../../core/format.js';
import { applyProfileToState, describeProfile, findProfileForState, sanitizeScoringProfile, TARGET_TYPES } from '../../core/profiles.js';
import { describeTarget, getInnerLabel } from '../../core/targets.js';
import { store } from '../../store.js';
import { byId, setFieldOff } from '../dom.js';
import { markDirty } from '../draft.js';
import { createMasterRow, registerMasterKind, renderChoiceButtons, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { renderTargetPreview } from '../targetSvg.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';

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
  renderChoiceButtons('profile-mode-btn', 'profileMode', profileFormMode);
  renderChoiceButtons('profile-target-btn', 'targetType', profileFormTarget);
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

function renderProfileList() {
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
  profileFormMode = p ? (p.mode === 'ipsc' ? `ipsc-${p.ipscFactor}` : p.mode) : 'rings';
  profileFormTarget = p ? p.targetType : 'target';
  profileFormTargetId = (p && p.targetId) || '';
  renderProfileTargetSelect();
  byId('profileFormName').value = p ? p.name : '';
  byId('profileFormSort').checked = p ? p.sortRoundHitsDesc : true;
  byId('profileFormShowX').checked = p ? p.showXCount : true;
  setError('profileFormError', '');
  renderProfileFormButtons();
  byId('profileForm').classList.remove('hidden');
  byId('profileFormName').focus({ preventScroll: true });
}

function closeProfileForm() {
  byId('profileForm').classList.add('hidden');
}

async function saveProfileForm() {
  const isIpsc = profileFormMode.startsWith('ipsc');
  const rec = sanitizeScoringProfile({
    id: currentRecordId() || undefined,
    name: byId('profileFormName').value,
    mode: isIpsc ? 'ipsc' : profileFormMode,
    ipscFactor: profileFormMode === 'ipsc-major' ? 'major' : 'minor',
    targetType: profileFormTarget,
    targetId: profileFormTargetId,
    sortRoundHitsDesc: byId('profileFormSort').checked,
    showXCount: profileFormMode === 'rings' && byId('profileFormShowX').checked
  });
  if (!rec) return setError('profileFormError', 'Bitte einen Namen angeben.');
  await saveMasterRecord({
    storeKey: 'scoringProfiles', rec, label: 'Wertungsmodus', errorId: 'profileFormError',
    // Wertungsmodus des offenen Eintrags: Änderung gleich übernehmen
    beforeStore: (existing) => {
      if (!existing || findProfileForState(store.scoringProfiles, store.state)?.id !== existing.id) return;
      applyProfileToState(store.state, rec, store.targets);
      markDirty();
    }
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
  registerMasterKind({
    kind: 'profile', storeKey: 'scoringProfiles', label: 'Wertungsmodus', section: 'masterProfiles', newTitle: 'Neuer Wertungsmodus', formId: 'profileForm',
    name: (p) => p.name, title: (p) => p.name, facts: profileFacts,
    render: renderProfileList, open: openProfileForm, close: closeProfileForm, save: saveProfileForm,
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
}
