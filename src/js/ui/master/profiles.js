// Stammdaten: Wertungsmodi (Ringe/Punkte mit Scheibe und Punkten, IPSC Minor/Major, Fallscheiben, Streuung mit Rasterscheibe, Zielscheiben-Icon).
import { sortByName } from '../../core/format.js';
import { applyProfileToState, describeProfile, findProfileForState, getProfileTarget, sanitizeScoringProfile, TARGET_TYPES } from '../../core/profiles.js';
import { describeScoring, describeTarget, INNER_SCORING, resolveScoring, ringTargets, targetsForMode } from '../../core/targets.js';
import { store } from '../../store.js';
import { addOption, byId, fillSelect, setFieldOff } from '../dom.js';
import { markDirty } from '../draft.js';
import { shortCodeFact } from './codes.js';
import { createMasterRow, registerMasterKind, renderChoiceButtons, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { renderTargetPreview } from '../targetSvg.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';

let profileFormMode = 'rings';   // 'rings' | 'ipsc-minor' | 'ipsc-major' | 'plates' | 'group'
// Zielscheiben-Icon, das zur Wertung gehört (beim Wechsel der Wertung mitgewählt)
const modeTarget = (mode) => (mode === 'plates' ? 'plate' : (['rings', 'group'].includes(mode) ? 'target' : 'ipsc'));
let profileFormTarget = 'target';
let profileFormTargetId = ''; // Scheibe aus den Stammdaten: Ringscheibe ('' = ohne Scheibe) bzw. bei Streuung Rasterscheibe
let otherTargetId = '';       // gewählte Scheibe der jeweils anderen Art (Wechsel Ringe ↔ Streuung)
let profileFormInner = 'x';   // Punkte der Innenzone: 'x' | 'plus' (core/targets.js)

// Auswahl der Scheiben (Stammdaten → Scheiben); eine gelöschte bleibt als „(nicht mehr vorhanden)“ stehen
function renderProfileTargetSelect() {
  const select = byId('profileFormTarget');
  const list = formTargets();
  const first = profileFormMode !== 'group' ? ['', 'ohne Scheibe'] : list.length ? null : ['', '– keine Rasterscheibe angelegt –'];
  fillSelect(select, sortByName(list).map(t => [t.id, t.name]), first ? { first } : {});
  if (profileFormTargetId && !list.some(t => t.id === profileFormTargetId)) addOption(select, profileFormTargetId, '(nicht mehr vorhanden)');
  select.value = profileFormTargetId;
}

const formTargets = () => targetsForMode(profileFormMode === 'group' ? 'group' : 'rings', store.targets);
const formTarget = () => formTargets().find(t => t.id === profileFormTargetId) || null;

// Punkte: mit Scheibe Innenzone als X oder eigene Zahl, ohne Scheibe der Höchstwert
function renderProfilePoints(rings) {
  const target = profileFormMode === 'group' ? null : formTarget();
  byId('profileFormPointsWrap').classList.toggle('hidden', !target);
  byId('profileFormRingMaxWrap').classList.toggle('hidden', Boolean(target));
  setFieldOff(byId('profileFormRingMaxWrap'), !rings);
  const input = byId('profileFormRingMax');
  byId('profileFormRingMaxHint').textContent = `${describeScoring(null, { ringMax: input.value })} + X`;
  if (!target) return;
  setFieldOff(byId('profileFormPointsWrap'), !rings || !target.innerDiameter);
  const scoring = resolveScoring(target, { innerScoring: profileFormInner });
  renderChoiceButtons('profile-points-btn', 'innerScoring', scoring.innerScoring);
  INNER_SCORING.forEach(innerScoring => {
    const option = resolveScoring(target, { innerScoring });
    byId(`profileFormPoints_${innerScoring}`).textContent = describeScoring(target, option);
    byId(`profileFormPointsHint_${innerScoring}`).textContent = `${target.innerLabel} zählt ${option.ringMax}`;
  });
  byId('profileFormPointsHint').textContent = `Höchstwert ${scoring.ringMax}${target.innerDiameter ? '' : ' · Scheibe ohne Innenzone'}`;
}

function renderProfileFormButtons() {
  renderChoiceButtons('profile-mode-btn', 'profileMode', profileFormMode);
  renderChoiceButtons('profile-target-btn', 'targetType', profileFormTarget);
  const rings = profileFormMode === 'rings';
  const group = profileFormMode === 'group';
  setFieldOff(byId('profileFormTargetWrap'), !rings && !group);
  const target = formTarget();
  byId('profileFormTargetPreview').innerHTML = renderTargetPreview(target, resolveScoring(null, { ringMax: byId('profileFormRingMax').value }));
  byId('profileFormTargetHint').textContent = group ? `${target ? `${describeTarget(target)}. ` : ''}Zur Wahl stehen nur Rasterscheiben (Stammdaten → Scheiben).`
    : !rings ? 'nur bei Ringwertung und Streuung'
    : target ? `${describeTarget(target)}. Maße unter Stammdaten → Scheiben.`
      : profileFormTargetId ? 'Diese Scheibe ist nicht mehr vorhanden.' : 'Nur Punkte, kein Trefferbild.';
  renderProfilePoints(rings);
  setFieldOff(byId('profileFormSortWrap'), group); // Streuung: Reihenfolge wie geschossen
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
  profileFormTargetId = p ? p.targetId : (ringTargets(store.targets)[0] || { id: '' }).id;
  otherTargetId = '';
  profileFormInner = p && p.innerScoring === 'plus' ? 'plus' : 'x';
  byId('profileFormRingMax').value = (p && p.ringMax) || 10;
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
  const group = profileFormMode === 'group';
  if (group && byId('profileFormName').value.trim() && !formTarget()) {
    return setError('profileFormError', 'Bitte wähle eine Rasterscheibe. Anlegen kannst du sie unter Stammdaten → Scheiben.');
  }
  const rec = sanitizeScoringProfile({
    id: currentRecordId() || undefined,
    name: byId('profileFormName').value,
    mode: isIpsc ? 'ipsc' : profileFormMode,
    ipscFactor: profileFormMode === 'ipsc-major' ? 'major' : 'minor',
    targetType: profileFormTarget,
    targetId: profileFormTargetId,
    innerScoring: !group && profileFormTargetId && resolveScoring(formTarget(), { innerScoring: profileFormInner }).innerScoring,
    ringMax: byId('profileFormRingMax').value,
    sortRoundHitsDesc: byId('profileFormSort').checked,
    showXCount: profileFormMode === 'rings' && byId('profileFormShowX').checked
  });
  if (!rec) return setError('profileFormError', 'Bitte gib einen Namen an.');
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
  const rings = p.mode === 'rings';
  const sheet = getProfileTarget(p, store.targets);
  const mode = { ipsc: `IPSC ${p.ipscFactor === 'major' ? 'Major' : 'Minor'}`, plates: 'Fallscheiben (Treffer/Fehler)', group: 'Streuung (Streukreis, keine Punkte)' }[p.mode] || 'Ringe/Punkte';
  return [
    ['Wertung', mode], ['Zielscheiben-Icon', target ? target.label : ''],
    ['Scheibe', rings || p.mode === 'group' ? (sheet ? `${sheet.name} (${describeTarget(sheet)})` : p.targetId ? 'fehlt' : 'ohne') : ''],
    ['Punkte', rings && (sheet || !p.targetId) ? `${describeScoring(sheet, p)} (Höchstwert ${resolveScoring(sheet, p).ringMax})` : ''],
    shortCodeFact('profile', p.id),
    ['Treffer je Runde', p.mode === 'group' ? '' : p.sortRoundHitsDesc ? 'absteigend sortiert' : 'in Schussfolge'],
    ['X-Anzahl in der Grafik', rings ? (p.showXCount ? 'anzeigen' : 'nicht anzeigen') : '']
  ];
}

export function bindProfileEvents() {
  registerMasterKind({
    kind: 'profile', storeKey: 'scoringProfiles', label: 'Wertungsmodus', listView: 'master:profiles', newTitle: 'Neuer Wertungsmodus', formId: 'profileForm',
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
    const wasGroup = profileFormMode === 'group';
    profileFormMode = btn.dataset.profileMode;
    if (wasGroup !== (profileFormMode === 'group')) {
      const fitting = formTargets();
      const next = fitting.some(t => t.id === otherTargetId) ? otherTargetId : (sortByName(fitting)[0] || { id: '' }).id;
      [otherTargetId, profileFormTargetId] = [profileFormTargetId, next];
      renderProfileTargetSelect();
    }
    if (profileFormTarget === before) profileFormTarget = modeTarget(profileFormMode);
    // Fallscheiben: Reihenfolge der Scheiben standardmäßig behalten (nicht sortieren)
    if (profileFormMode === 'plates' && before !== 'plate') byId('profileFormSort').checked = false;
    renderProfileFormButtons();
  }));
  document.querySelectorAll('.profile-target-btn').forEach(btn => btn.addEventListener('click', () => {
    profileFormTarget = btn.dataset.targetType;
    renderProfileFormButtons();
  }));
  document.querySelectorAll('.profile-points-btn').forEach(btn => btn.addEventListener('click', () => {
    profileFormInner = btn.dataset.innerScoring;
    renderProfileFormButtons();
  }));
  byId('profileFormTarget').addEventListener('change', (e) => {
    profileFormTargetId = e.target.value;
    renderProfileFormButtons();
  });
  byId('profileFormRingMax').addEventListener('input', renderProfileFormButtons);
}
