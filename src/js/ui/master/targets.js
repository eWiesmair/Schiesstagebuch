// Stammdaten: Scheiben – Maße (maßstabsgetreu) und Punktewertung, Vorlagen, gezeichnete Vorschau.
import { sortByName } from '../../core/format.js';
import { describeTarget, sanitizeTarget, TARGET_TEMPLATES } from '../../core/targets.js';
import { cloneSessionToEditor } from '../../core/model.js';
import { store } from '../../store.js';
import { openConfirm, showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { markDirty } from '../draft.js';
import { renderAllEditorUI } from '../editor.js';
import { renderTargetPreview } from '../targetSvg.js';
import { CHOICE_BASE, CHOICE_OFF, CHOICE_ON, createMasterRow, expandMasterSection, persist, setError, setMasterSummary } from './common.js';
import { renderProfileList } from './profiles.js';

let formInnerScoring = 'x';

const fmt = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','));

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
  const set = (id, val) => { byId(id).value = fmt(val); };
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
  byId('targetFormInnerWrap').classList.toggle('hidden', !preview || !preview.innerDiameter);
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
      onEdit: () => openTargetForm(t.id),
      onRemove: store.targets.length > 1 ? () => confirmRemoveTarget(t.id) : null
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

export function openTargetForm(id = null) {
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

export async function saveTargetForm() {
  const existing = store.targetEditId ? store.targets.find(t => t.id === store.targetEditId) : null;
  const rec = sanitizeTarget({ ...readForm(), id: existing ? existing.id : undefined });
  if (!rec) return setError('targetFormError', 'Bitte einen Namen angeben.');
  if (store.targets.some(t => t.id !== rec.id && t.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('targetFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  store.targets = existing ? store.targets.map(t => (t.id === rec.id ? rec : t)) : [...store.targets, rec];
  // Offene Aktivität mit dieser Scheibe übernimmt die Änderung (gespeicherte behalten ihre Kopie)
  if (existing && store.state.target && store.state.target.id === rec.id) {
    store.state.target = { ...rec };
    Object.assign(store.state, cloneSessionToEditor(store.state));
    markDirty();
  }
  closeTargetForm();
  renderTargetList();
  renderProfileList();
  renderAllEditorUI();
  showToast(existing ? 'Scheibe aktualisiert' : `${rec.name} angelegt`);
  await persist('targets', store.targets);
}

function confirmRemoveTarget(id) {
  const t = store.targets.find(x => x.id === id);
  if (!t || store.targets.length <= 1) return;
  const usedBy = store.scoringProfiles.filter(p => p.mode === 'rings' && p.targetId === id);
  if (usedBy.length) {
    showToast(`„${t.name}“ wird von ${usedBy.map(p => `„${p.name}“`).join(', ')} verwendet – dort zuerst eine andere Scheibe wählen.`);
    return;
  }
  openConfirm('Scheibe löschen?', `„${t.name}“ löschen? Gespeicherte Aktivitäten behalten ihre Scheibe und Wertung.`, async () => {
    store.targets = store.targets.filter(x => x.id !== id);
    if (store.targetEditId === id) closeTargetForm();
    renderTargetList();
    showToast('Scheibe gelöscht');
    await persist('targets', store.targets);
  });
}

export function bindTargetEvents() {
  byId('btnNewTarget').addEventListener('click', () => openTargetForm());
  byId('btnTargetFormCancel').addEventListener('click', closeTargetForm);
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
}
