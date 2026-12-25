// Stammdaten: Scheiben – Maße (maßstabsgetreu) und Punktewertung, Vorlagen, gezeichnete Vorschau.
import { formatPlain, sortByName } from '../../core/format.js';
import { describeTarget, describeTargetScoring, getInnerLabel, sanitizeTarget, TARGET_TEMPLATES } from '../../core/targets.js';
import { cloneSessionToEditor } from '../../core/model.js';
import { store } from '../../store.js';
import { byId, fillSelect, setFieldOff } from '../dom.js';
import { markDirty } from '../draft.js';
import { renderTargetPreview } from '../targetSvg.js';
import { createMasterRow, registerMasterKind, renderChoiceButtons, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { shortCodeFact } from './codes.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';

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
  renderChoiceButtons('target-inner-btn', 'innerScoring', formInnerScoring);
  const preview = sanitizeTarget({ ...readForm(), name: byId('targetFormName').value || 'Vorschau' });
  setFieldOff(byId('targetFormInnerWrap'), !preview || !preview.innerDiameter);
  byId('targetFormPreview').innerHTML = preview ? renderTargetPreview(preview) : '';
  byId('targetFormSummary').textContent = preview
    ? `${describeTarget(preview)}${preview.scaled ? ` · Höchstwert ${preview.ringMax}` : ''}`
    : '';
}

function renderTargetList() {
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
  fillSelect(sel, TARGET_TEMPLATES.map(t => [t.id, t.name]), { first: ['', '– keine –'] });
  sel.value = '';
}

function openTargetForm(id = null) {
  const t = id ? store.targets.find(x => x.id === id) : null;
  renderTemplateOptions();
  fillForm(t);
  setError('targetFormError', '');
  renderFormState();
  byId('targetForm').classList.remove('hidden');
  byId('targetFormName').focus({ preventScroll: true });
}

function closeTargetForm() {
  byId('targetForm').classList.add('hidden');
}

async function saveTargetForm() {
  const rec = sanitizeTarget({ ...readForm(), id: currentRecordId() || undefined });
  if (!rec) return setError('targetFormError', 'Bitte einen Namen angeben.');
  await saveMasterRecord({
    storeKey: 'targets', rec, label: 'Scheibe', errorId: 'targetFormError',
    // Offener Eintrag mit dieser Scheibe übernimmt die Änderung (gespeicherte behalten ihre Kopie)
    beforeStore: (existing) => {
      if (!existing || !store.state.target || store.state.target.id !== rec.id) return;
      store.state.target = { ...rec };
      Object.assign(store.state, cloneSessionToEditor(store.state));
      markDirty();
    }
  });
}

// Detailseite (ui/itemPage.js)
function targetFacts(t) {
  const mm = (v) => (v === null || v === undefined ? '' : `${formatPlain(v)} mm`);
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
    shortCodeFact('target', t.id), ['Kennung im Foto-Link', t.code]
  ];
}

function targetPreview(t) {
  const box = document.createElement('div');
  box.className = 'w-40 h-40 mx-auto rounded-lg overflow-hidden';
  box.innerHTML = renderTargetPreview(t);
  return box;
}

export function bindTargetEvents() {
  registerMasterKind({
    kind: 'target', storeKey: 'targets', label: 'Scheibe', section: 'masterTargets', newTitle: 'Neue Scheibe', formId: 'targetForm',
    name: (t) => t.name, title: (t) => t.name, facts: targetFacts, extra: targetPreview,
    removeNote: 'Gespeicherte Einträge behalten ihre Scheibe und Wertung.',
    render: renderTargetList, open: openTargetForm, close: closeTargetForm, save: saveTargetForm,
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
}
