// Stammdaten: Scheiben – Maße (maßstabsgetreu) und Punktewertung, Vorlagen, gezeichnete Vorschau.
import { formatPlain, sortByName } from '../../core/format.js';
import { describeTarget, describeTargetScoring, getInnerLabel, sanitizeTarget, TARGET_TEMPLATES } from '../../core/targets.js';
import { cloneSessionToEditor } from '../../core/model.js';
import { store } from '../../store.js';
import { showToast } from '../dialogs.js';
import { byId, setFieldOff } from '../dom.js';
import { markDirty } from '../draft.js';
import { renderAllEditorUI } from '../editor.js';
import { renderTargetPreview } from '../targetSvg.js';
import { CHOICE_BASE, CHOICE_OFF, CHOICE_ON, confirmRemoveMaster, createMasterRow, expandMasterSection, setError, setMasterSummary } from './common.js';
import { renderProfileList } from './profiles.js';
import { persist } from '../persist.js';
import { cancelRecordEdit, newRecord, openRecord, recordSaved, registerRecordKind } from '../itemPage.js';

let formInnerScoring = 'x';

function readForm() {
  const v = (id) => byId(id).value;
  return {
    name: v('targetFormName'),
    code: v('targetFormCode'),
    scaled: byId('targetFormScaled').checked,
    ringMax: v('targetFormRingMax'),
    rings: v('targetFormRings'),
    topDiameter: v('targetFormTopDiameter'),
    ringWidth: v('targetFormRingWidth'),
    innerDiameter: v('targetFormInnerDiameter'),
    blackFrom: v('targetFormBlackFrom'),
    caliber: v('targetFormCaliber'),
    innerLabel: v('targetFormInnerLabel'),
    innerScoring: formInnerScoring
  };
}

function fillForm(t) {
  const set = (id, val) => { byId(id).value = formatPlain(val); };
  set('targetFormName', t ? t.name : '');
  set('targetFormCode', t ? t.code : '');
  byId('targetFormScaled').checked = t ? t.scaled : true;
  set('targetFormRingMax', t && !t.scaled ? t.ringMax : 10);
  set('targetFormRings', t && t.scaled ? t.rings : 10);
  set('targetFormTopDiameter', t && t.scaled ? t.topDiameter : 50);
  set('targetFormRingWidth', t && t.scaled ? t.ringWidth : 25);
  set('targetFormInnerDiameter', t && t.scaled ? t.innerDiameter : 25);
  set('targetFormBlackFrom', t && t.scaled ? t.blackFrom : 7);
  set('targetFormCaliber', t && t.scaled ? t.caliber : 9);
  set('targetFormInnerLabel', t ? t.innerLabel : 'Innenzehner');
  formInnerScoring = t && t.innerScoring === 'plus' ? 'plus' : 'x';
}

// Formular: Felder je nach „Maßstabsgetreu“, Wertung der Innenzone, Vorschau
function renderFormState() {
  const scaled = byId('targetFormScaled').checked;
  byId('targetFormScaledFields').classList.toggle('hidden', !scaled);
  byId('targetFormUnscaled').classList.toggle('hidden', scaled);
  document.querySelectorAll('.target-inner-btn').forEach(btn => {
    btn.className = `target-inner-btn ${CHOICE_BASE} ${btn.dataset.innerScoring === formInnerScoring ? CHOICE_ON : CHOICE_OFF}`;
  });
  const preview = sanitizeTarget({ ...readForm(), name: byId('targetFormName').value || 'Vorschau' });
  setFieldOff(byId('targetFormInnerWrap'), !preview || !preview.innerDiameter);
  byId('targetFormPreview').innerHTML = preview ? renderTargetPreview(preview) : '';
  byId('targetFormSummary').textContent = preview
    ? `${describeTarget(preview)}${preview.scaled ? ` · Höchstwert ${preview.ringMax}` : ''}`
    : '';
}

export function renderTargetList() {
  const wrap = byId('targetList');
  wrap.innerHTML = '';
  setMasterSummary('masterTargets', String(store.targets.length));
  sortByName(store.targets).forEach(t => {
    const icon = document.createElement('div');
    icon.className = 'w-11 h-11 shrink-0 rounded-lg overflow-hidden';
    icon.innerHTML = renderTargetPreview(t);
    wrap.appendChild(createMasterRow({
      icon,
      title: t.name,
      subtitle: describeTarget(t),
      onOpen: () => openRecord('target', t.id)
    }));
  });
}

function renderTemplateOptions() {
  const sel = byId('targetFormTemplate');
  sel.innerHTML = '';
  const first = document.createElement('option');
  first.value = '';
  first.textContent = '– keine –';
  sel.appendChild(first);
  TARGET_TEMPLATES.forEach(t => {
    const o = document.createElement('option');
    o.value = t.id;
    o.textContent = t.name;
    sel.appendChild(o);
  });
  sel.value = '';
}

function openTargetForm(id = null) {
  const t = id ? store.targets.find(x => x.id === id) : null;
  store.targetEditId = t ? t.id : null;
  byId('targetFormTitle').textContent = t ? 'Scheibe bearbeiten' : 'Neue Scheibe';
  renderTemplateOptions();
  fillForm(t);
  setError('targetFormError', '');
  renderFormState();
  expandMasterSection('masterTargets');
  byId('targetForm').classList.remove('hidden');
  byId('targetFormName').focus({ preventScroll: true });
}

export function closeTargetForm() {
  store.targetEditId = null;
  byId('targetForm').classList.add('hidden');
}

async function saveTargetForm() {
  const existing = store.targetEditId ? store.targets.find(t => t.id === store.targetEditId) : null;
  const rec = sanitizeTarget({ ...readForm(), id: existing ? existing.id : undefined });
  if (!rec) return setError('targetFormError', 'Bitte einen Namen angeben.');
  if (store.targets.some(t => t.id !== rec.id && t.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('targetFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  store.targets = existing ? store.targets.map(t => (t.id === rec.id ? rec : t)) : [...store.targets, rec];
  // Offener Eintrag mit dieser Scheibe übernimmt die Änderung (gespeicherte behalten ihre Kopie)
  if (existing && store.state.target && store.state.target.id === rec.id) {
    store.state.target = { ...rec };
    Object.assign(store.state, cloneSessionToEditor(store.state));
    markDirty();
  }
  recordSaved(rec.id);
  renderTargetList();
  renderProfileList();
  renderAllEditorUI();
  showToast(existing ? 'Scheibe aktualisiert' : `${rec.name} angelegt`);
  await persist('targets', store.targets);
}

function confirmRemoveTarget(id) {
  const t = store.targets.find(x => x.id === id);
  if (!t || store.targets.length <= 1) return; // die letzte Scheibe bleibt (Knopf ausgeblendet)
  confirmRemoveMaster({
    kind: 'target', id, storeKey: 'targets', label: 'Scheibe', name: t.name,
    note: 'Gespeicherte Einträge behalten ihre Scheibe und Wertung.',
    rerender: renderTargetList
  });
}

// Detailseite (ui/itemPage.js)
function targetFacts(t) {
  const mm = (v) => (v === null || v === undefined ? '' : `${String(v).replace('.', ',')} mm`);
  const inner = getInnerLabel(t).long;
  return [
    ['Wertung', describeTargetScoring(t)],
    ['Maßstabsgetreu', t.scaled ? 'ja (Trefferbild, Foto-Auswertung)' : 'nein (ohne Maße)'],
    ...(t.scaled ? [
      ['Höchster Ring', t.rings], ['Ø höchster Ring', mm(t.topDiameter)], ['Ringbreite', mm(t.ringWidth)],
      ['Ø Innenzone', t.innerDiameter ? mm(t.innerDiameter) : 'keine'],
      ['Wertung Innenzone', t.innerDiameter ? (t.innerScoring === 'plus' ? `${inner} als eigene Zahl (${t.ringMax})` : `${inner} als X`) : ''],
      ['Spiegel ab Ring', t.blackFrom ? t.blackFrom : 'keiner'], ['Übliches Kaliber', mm(t.caliber)]
    ] : []),
    ['Kürzel', t.code]
  ];
}

function targetPreview(t) {
  const box = document.createElement('div');
  box.className = 'w-40 h-40 mx-auto rounded-lg overflow-hidden';
  box.innerHTML = renderTargetPreview(t);
  return box;
}

export function bindTargetEvents() {
  registerRecordKind({
    kind: 'target', label: 'Scheibe', newTitle: 'Neue Scheibe', formId: 'targetForm',
    find: (id) => store.targets.find(t => t.id === id) || null,
    title: (t) => t.name, facts: targetFacts, extra: targetPreview,
    open: openTargetForm, close: closeTargetForm, remove: confirmRemoveTarget,
    canRemove: () => store.targets.length > 1 // die letzte Scheibe bleibt
  });
  byId('btnNewTarget').addEventListener('click', () => newRecord('target'));
  byId('btnTargetFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnTargetFormSave').addEventListener('click', saveTargetForm);
  byId('targetFormTemplate').addEventListener('change', (e) => {
    const tpl = TARGET_TEMPLATES.find(t => t.id === e.target.value);
    if (!tpl) return;
    const name = byId('targetFormName').value;
    fillForm(sanitizeTarget(tpl));
    if (name.trim()) byId('targetFormName').value = name; // eigenen Namen behalten
    renderFormState();
  });
  byId('targetFormScaled').addEventListener('change', renderFormState);
  ['targetFormName', 'targetFormRingMax', 'targetFormRings', 'targetFormTopDiameter', 'targetFormRingWidth',
    'targetFormInnerDiameter', 'targetFormBlackFrom', 'targetFormInnerLabel'].forEach(id => byId(id).addEventListener('input', renderFormState));
  document.querySelectorAll('.target-inner-btn').forEach(btn => btn.addEventListener('click', () => {
    formInnerScoring = btn.dataset.innerScoring;
    renderFormState();
  }));
  // Enter in einem Eingabefeld speichert (wie in den übrigen Formularen)
  document.querySelectorAll('#targetForm input:not([type="checkbox"])').forEach(inp => inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); saveTargetForm(); }
  }));
}
