// Stammdaten: Scheiben – nur Maße (die Punkte legt der Wertungsmodus fest), Ring- oder Rasterscheibe, Vorlagen, gezeichnete Vorschau.
import { formatPlain, sortByName } from '../../core/format.js';
import { describeTarget, GRID_TARGET_TEMPLATES, isGridTarget, ringTargets, sanitizeTarget, TARGET_TEMPLATES } from '../../core/targets.js';
import { cloneSessionToEditor } from '../../core/model.js';
import { store } from '../../store.js';
import { byId, fillSelect } from '../dom.js';
import { markDirty } from '../draft.js';
import { renderTargetPreview } from '../targetSvg.js';
import { createMasterRow, registerMasterKind, renderChoiceButtons, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';

// Alle Vorlagen (Auswahl „Vorlage übernehmen“)
const TEMPLATES = [...TARGET_TEMPLATES, ...GRID_TARGET_TEMPLATES];
let formKind = 'rings'; // 'rings' | 'grid'

function readForm() {
  const v = (id) => byId(id).value;
  if (formKind === 'grid') {
    return {
      kind: 'grid', name: v('targetFormName'), code: v('targetFormCode'), caliber: v('targetFormCaliber'),
      stepMm: v('targetFormStep'), halfMm: v('targetFormHalf'), boldEvery: v('targetFormBoldEvery'),
      diamondMm: v('targetFormDiamond'), diamondInnerMm: v('targetFormDiamondInner'), ringMm: v('targetFormRing')
    };
  }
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

// Felder der Rasterscheibe: ohne Scheibe die Maße der Vorlage (MRAD-Raster)
function fillGridFields(t) {
  const g = isGridTarget(t) ? t : sanitizeTarget(GRID_TARGET_TEMPLATES[0]);
  const set = (id, val) => { byId(id).value = formatPlain(val); };
  set('targetFormStep', g.stepMm);
  set('targetFormHalf', g.halfMm);
  set('targetFormBoldEvery', g.boldEvery);
  set('targetFormDiamond', g.diamondMm);
  set('targetFormDiamondInner', g.diamondInnerMm);
  set('targetFormRing', g.ringMm);
}

function setFormKind(kind) {
  formKind = kind === 'grid' ? 'grid' : 'rings';
  renderChoiceButtons('target-kind-btn', 'targetKind', formKind);
  byId('targetFormRingFields').classList.toggle('hidden', formKind === 'grid');
  byId('targetFormGridFields').classList.toggle('hidden', formKind !== 'grid');
  byId('targetFormKindHint').classList.toggle('hidden', formKind !== 'grid');
}

function fillForm(t) {
  const set = (id, val) => { byId(id).value = formatPlain(val); };
  const grid = isGridTarget(t);
  setFormKind(grid ? 'grid' : 'rings');
  fillGridFields(t);
  if (grid) t = { ...t, ...sanitizeTarget(TARGET_TEMPLATES[0]), name: t.name, code: t.code, caliber: t.caliber }; // Ringfelder mit Vorgaben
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

// Vorlagen; eine gespeicherte Scheibe behält ihre Art (Wertungsmodi verweisen auf Ringscheiben)
function renderTemplateOptions(existing) {
  const sel = byId('targetFormTemplate');
  const list = existing ? TEMPLATES.filter(t => isGridTarget(t) === isGridTarget(existing)) : TEMPLATES;
  fillSelect(sel, list.map(t => [t.id, t.name]), { first: ['', '– keine –'] });
  sel.value = '';
}

let newKind = 'rings'; // Art einer neuen Scheibe (Fleck-Assistent: Raster)

function openTargetForm(id = null) {
  const t = id ? store.targets.find(x => x.id === id) : null;
  renderTemplateOptions(t);
  fillForm(t);
  if (!t && newKind === 'grid') {
    fillForm({ ...sanitizeTarget(GRID_TARGET_TEMPLATES[0]), name: '', code: '' }); // Maße der Vorlage, Name selbst wählen
  }
  newKind = 'rings';
  document.querySelectorAll('.target-kind-btn').forEach(btn => { btn.disabled = Boolean(t); });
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
  if (isGridTarget(t)) {
    return [
      ['Art', 'Raster (nur Fleck-Assistent)'], ['Rasterweite', mm(t.stepMm)], ['Raster von der Mitte', mm(t.halfMm)],
      ['Dicke Linie alle', t.boldEvery ? `${t.boldEvery} Felder` : 'keine'], ['Raute in der Mitte', t.diamondMm ? mm(t.diamondMm) : 'keine'],
      ['Innenraute', t.diamondInnerMm ? mm(t.diamondInnerMm) : 'keine'], ['Ring in der Raute', t.ringMm ? `Ø ${mm(t.ringMm)}` : 'keiner'],
      ['Übliches Kaliber', mm(t.caliber)], ['Kennung', t.code]
    ];
  }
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

/** Neue Scheibe anlegen; kind 'grid' startet als Rasterscheibe mit den Maßen der Vorlage (Fleck-Assistent). */
export function newTarget(kind = 'rings') {
  newKind = kind;
  newRecord('target');
}

export function bindTargetEvents() {
  registerMasterKind({
    kind: 'target', storeKey: 'targets', label: 'Scheibe', listView: 'master:targets', newTitle: 'Neue Scheibe', formId: 'targetForm',
    name: (t) => t.name, title: (t) => t.name, facts: targetFacts, extra: targetPreview,
    removeNote: 'Gespeicherte Einträge behalten ihre Scheibe und Wertung.',
    render: renderTargetList, open: openTargetForm, close: closeTargetForm, save: saveTargetForm,
    canRemove: (t) => isGridTarget(t) || ringTargets(store.targets).length > 1 // die letzte Ringscheibe bleibt
  });
  byId('btnNewTarget').addEventListener('click', () => newRecord('target'));
  byId('btnTargetFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnTargetFormSave').addEventListener('click', saveTargetForm);
  byId('targetFormTemplate').addEventListener('change', (e) => {
    const tpl = TEMPLATES.find(t => t.id === e.target.value);
    if (!tpl) return;
    const name = byId('targetFormName').value;
    fillForm(sanitizeTarget(tpl));
    if (name.trim()) byId('targetFormName').value = name; // eigenen Namen behalten
    renderFormState();
  });
  document.querySelectorAll('.target-kind-btn').forEach(btn => btn.addEventListener('click', () => {
    setFormKind(btn.dataset.targetKind);
    renderFormState();
  }));
  ['targetFormName', 'targetFormRings', 'targetFormTopDiameter', 'targetFormRingWidth', 'targetFormInnerDiameter', 'targetFormBlackFrom',
    'targetFormInnerLabel', 'targetFormCaliber', 'targetFormStep', 'targetFormHalf', 'targetFormBoldEvery', 'targetFormDiamond',
    'targetFormDiamondInner', 'targetFormRing'].forEach(id => byId(id).addEventListener('input', renderFormState));
}
