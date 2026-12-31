// Stammdaten: Scheiben – nur Maße (die Punkte legt der Wertungsmodus fest), Vorlagen, gezeichnete Vorschau.
import { formatPlain, sortByName } from '../../core/format.js';
import { describeTarget, sanitizeTarget, TARGET_TEMPLATES } from '../../core/targets.js';
import { cloneSessionToEditor } from '../../core/model.js';
import { store } from '../../store.js';
import { byId, fillSelect } from '../dom.js';
import { markDirty } from '../draft.js';
import { renderTargetPreview } from '../targetSvg.js';
import { createMasterRow, registerMasterKind, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';

function readForm() {
  const v = (id) => byId(id).value;
  return {
    name: v('targetFormName'),
    code: v('targetFormCode'),
    rings: v('targetFormRings'),
    topDiameter: v('targetFormTopDiameter'),
    ringWidth: v('targetFormRingWidth'),
    innerDiameter: v('targetFormInnerDiameter'),
    blackFrom: v('targetFormBlackFrom'),
    caliber: v('targetFormCaliber'),
    innerLabel: v('targetFormInnerLabel')
  };
}

function fillForm(t) {
  const set = (id, val) => { byId(id).value = formatPlain(val); };
  set('targetFormName', t ? t.name : '');
  set('targetFormCode', t ? t.code : '');
  set('targetFormRings', t ? t.rings : 10);
  set('targetFormTopDiameter', t ? t.topDiameter : 50);
  set('targetFormRingWidth', t ? t.ringWidth : 25);
  set('targetFormInnerDiameter', t ? t.innerDiameter : 25);
  set('targetFormBlackFrom', t ? t.blackFrom : 7);
  set('targetFormCaliber', t ? t.caliber : 9);
  set('targetFormInnerLabel', t ? t.innerLabel : 'Innenzehner');
}

// Vorschau zu den Eingaben
function renderFormState() {
  const preview = sanitizeTarget({ ...readForm(), name: byId('targetFormName').value || 'Vorschau' });
  byId('targetFormPreview').innerHTML = preview ? renderTargetPreview(preview) : '';
  byId('targetFormSummary').textContent = describeTarget(preview);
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
  if (!rec) return setError('targetFormError', 'Bitte gib einen Namen an.');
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
  const mm = (v) => `${formatPlain(v)} mm`;
  return [
    ['Höchster Ring', t.rings], ['Ø höchster Ring', mm(t.topDiameter)], ['Ringbreite', mm(t.ringWidth)],
    ['Ø Innenzone', t.innerDiameter ? mm(t.innerDiameter) : 'keine'], ['Name Innenzone', t.innerDiameter ? t.innerLabel : ''],
    ['Spiegel ab Ring', t.blackFrom ? t.blackFrom : 'keiner'], ['Übliches Kaliber', mm(t.caliber)], ['Kennung im Foto-Link', t.code]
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
    kind: 'target', storeKey: 'targets', label: 'Scheibe', listView: 'master:targets', newTitle: 'Neue Scheibe', formId: 'targetForm',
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
  ['targetFormName', 'targetFormRings', 'targetFormTopDiameter', 'targetFormRingWidth',
    'targetFormInnerDiameter', 'targetFormBlackFrom', 'targetFormInnerLabel'].forEach(id => byId(id).addEventListener('input', renderFormState));
}
