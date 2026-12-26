// Abgleich-Dialog: Vorschau mit Unterschieden und Häkchen je Datensatz – Stammdaten-Datei, Vorlage der App und
// JSON-Backup (core/backupPlan.js) und Cloud-Abgleich (core/cloudPlan.js). Übernommen wird nur, was angehakt ist;
// die App entscheidet nichts selbst.
// Wählbar sind neue und geänderte Datensätze (Vorauswahl je Datensatz: preselect); gleiche, Namenskonflikte,
// „nur auf diesem Gerät“ und immer Ergänztes („Ergänzt“) werden nur angezeigt.
import { describePlanCounts } from '../core/importPlan.js';
import { defaultShareSelection, isSelectableShareItem, shareItemKey } from '../core/share.js';
import { byId, setChipOn } from './dom.js';
import { hideModal, showModal } from './modal.js';

// Hinweis unter dem Titel; source: „Datei“ bzw. „Vorlage“
export const sharedImportHint = (source = 'Datei') =>
  `Häkchen = übernehmen. Geänderte Datensätze werden auf den Stand der ${source} gebracht; Trainings, Waffen und persönliche Daten bleiben unberührt.`;

const DEFAULTS = {
  title: 'Stammdaten übernehmen',
  hint: sharedImportHint(),
  okLabel: (n) => `Übernehmen (${n})`,
  allowEmpty: false,
  modes: [], // Vorauswahlen zum Umschalten: [{ id, label, text, all }] (core/backupPlan.js restoreModes)
  // Zählzeile des gewählten Bereichs – gleiche Begriffe für Datei, Vorlage und Backup (core/importPlan.js)
  counts: (p) => describePlanCounts([p]) || 'keine Einträge'
};
let current = { plan: [], selection: new Set(), categoryId: '', modeId: '', onApply: null, opts: DEFAULTS };

const STATUS = {
  new: { label: 'Neu', cls: 'bg-emerald-500/15 text-emerald-300' },
  changed: { label: 'Geändert', cls: 'bg-sky-500/15 text-sky-300' },
  same: { label: 'Gleich', cls: 'bg-white/5 text-slate-400' },
  conflict: { label: 'Name vergeben', cls: 'bg-amber-500/15 text-amber-300' },
  merge: { label: 'Ergänzt', cls: 'bg-teal-500/15 text-teal-300' },
  onlyLocal: { label: 'Nur hier', cls: 'bg-white/5 text-slate-300' },
  info: { label: 'Info', cls: 'bg-white/5 text-slate-300' }
};
// Schild nach Art der Änderung (Cloud-Abgleich: item.tone)
const TONES = {
  both: 'bg-violet-500/15 text-violet-300',
  device: 'bg-amber-500/15 text-amber-300',
  deleted: 'bg-red-500/15 text-red-300'
};
// Schild geänderter Datensätze je Vorschlag (Backup: Zeitvergleich)
const CHANGED_TONE = {
  'Gerät neuer': 'bg-amber-500/15 text-amber-300',
  Unterschied: 'bg-violet-500/15 text-violet-300'
};

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

const selectedIn = (p) => p.items.filter(it => current.selection.has(shareItemKey(p.id, it.index))).length;
const selectableIn = (p) => p.items.filter(isSelectableShareItem).length;
const currentCategory = () => current.plan.find(p => p.id === current.categoryId) || current.plan[0];

function renderCategories() {
  const box = byId('sharedImportCats');
  box.replaceChildren(...current.plan.map(p => {
    const btn = el('button', 'chip shrink-0 px-3 py-2 text-xs',
      selectableIn(p) ? `${p.label} ${selectedIn(p)}/${selectableIn(p)}` : p.label);
    btn.type = 'button';
    btn.dataset.category = p.id;
    btn.setAttribute('role', 'tab');
    setChipOn(btn, p.id === currentCategory().id, 'aria-selected');
    return btn;
  }));
}

function renderRow(p, item) {
  const key = shareItemKey(p.id, item.index);
  const selectable = isSelectableShareItem(item);
  const li = el('li', `rounded-xl border border-white/10 bg-tactical-850${['same', 'onlyLocal', 'info'].includes(item.status) ? ' opacity-60' : ''}`);
  li.dataset.status = item.status;
  const label = el('label', `flex items-center gap-2.5 px-3 py-2 min-h-[44px] ${selectable ? 'cursor-pointer' : ''}`);
  const box = el('input', 'w-[18px] h-[18px] accent-gold-500 shrink-0');
  box.type = 'checkbox';
  box.dataset.key = key;
  box.checked = current.selection.has(key);
  box.disabled = !selectable;
  const st = { ...STATUS[item.status], ...(item.statusLabel ? { label: item.statusLabel } : {}) };
  if (item.status === 'changed' && CHANGED_TONE[st.label]) st.cls = CHANGED_TONE[st.label];
  if (item.tone && TONES[item.tone]) st.cls = TONES[item.tone];
  const title = el('span', 'flex-1 min-w-0 flex flex-col');
  title.append(el('span', 'text-sm font-semibold text-slate-100 break-words', item.name));
  if (item.sub) title.append(el('span', 'text-[11px] text-slate-400 break-words', item.sub));
  label.append(box, title, el('span', `shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${st.cls}`, st.label));
  li.append(label);
  if (item.changes.length) {
    const dl = el('dl', 'pl-10 pr-3 pb-2 space-y-0.5 text-[11px]');
    item.changes.forEach(c => {
      const row = el('div', 'grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2');
      const dd = el('dd', 'min-w-0 break-words');
      dd.append(el('span', 'text-red-300 line-through', c.from), el('span', 'text-slate-500', ' → '), el('span', 'text-emerald-300', c.to));
      row.append(el('dt', 'text-slate-400 break-words', c.label), dd);
      dl.append(row);
    });
    li.append(dl);
  }
  const note = item.note || (item.status === 'conflict' ? 'Ein anderer eigener Datensatz trägt schon diesen Namen – bleibt unverändert.' : '');
  if (note) li.append(el('p', 'pl-10 pr-3 pb-2 text-[11px] text-amber-200/80', note));
  return li;
}

// Zähler, Reiter und Knopf (ohne die Liste neu zu zeichnen: Fokus und Scroll-Position bleiben beim Anhaken)
function renderSummary() {
  renderCategories();
  const total = current.selection.size;
  byId('btnSharedImportOk').textContent = current.opts.okLabel(total);
  byId('btnSharedImportOk').disabled = total === 0 && !current.opts.allowEmpty;
}

function render() {
  const p = currentCategory();
  byId('sharedImportCounts').textContent = current.opts.counts(p);
  const selectable = selectableIn(p) > 0;
  byId('btnSharedImportAll').disabled = !selectable;
  byId('btnSharedImportNone').disabled = !selectable;
  byId('sharedImportList').replaceChildren(...p.items.map(it => renderRow(p, it)));
  renderSummary();
}

/**
 * Vorschau öffnen. plan: planSharedImport(); source: Zeile unter dem Titel (z. B. „Vorlage · Stand 11.12.2026“);
 * onApply(plan, selection): übernimmt die ausgewählten Datensätze (Set von shareItemKey).
 * opts: { title, hint, okLabel(n), allowEmpty, modes, counts(Bereich), onClose } – Standard: Stammdaten übernehmen.
 * onClose: läuft bei jedem Schließen (Übernehmen, Abbrechen, ✕, Escape, Zurück-Taste) vor onApply.
 */
export function openSharedImportModal(plan, source, onApply, opts = {}) {
  const first = plan.find(p => p.items.some(isSelectableShareItem)) || plan[0];
  current = { plan, selection: defaultShareSelection(plan), categoryId: first ? first.id : '', onApply, opts: { ...DEFAULTS, ...opts } };
  byId('sharedImportTitle').textContent = current.opts.title;
  byId('sharedImportHint').textContent = current.opts.hint;
  byId('sharedImportSource').textContent = source || '';
  setMode(current.opts.modes[0]?.id || '');
  showModal('sharedImportModal', { dismiss: closeSharedImportModal });
}

export function closeSharedImportModal() {
  const { onClose } = current.opts;
  hideModal('sharedImportModal');
  current = { plan: [], selection: new Set(), categoryId: '', modeId: '', onApply: null, opts: DEFAULTS };
  if (typeof onClose === 'function') onClose();
}

// Vorauswahl umschalten: setzt die Häkchen in allen Bereichen neu
function setMode(id) {
  const { modes } = current.opts;
  const mode = modes.find(m => m.id === id);
  current.modeId = mode ? mode.id : '';
  if (mode) current.selection = defaultShareSelection(current.plan, { all: Boolean(mode.all) });
  byId('sharedImportModes').classList.toggle('hidden', !mode);
  byId('sharedImportModeButtons').replaceChildren(...modes.map(m => {
    const btn = el('button', 'chip px-2 py-2.5 min-h-[44px] text-xs', m.label);
    btn.type = 'button';
    btn.dataset.mode = m.id;
    btn.setAttribute('role', 'radio');
    setChipOn(btn, m === mode, 'aria-checked');
    return btn;
  }));
  byId('sharedImportModeText').textContent = mode ? mode.text : '';
  render();
}

function setAllInCategory(on) {
  const p = currentCategory();
  p.items.filter(isSelectableShareItem).forEach(it => {
    const key = shareItemKey(p.id, it.index);
    if (on) current.selection.add(key); else current.selection.delete(key);
  });
  render();
}

function confirmImport() {
  const { selection, onApply } = current;
  if ((!selection.size && !current.opts.allowEmpty) || !onApply) return;
  const plan = current.plan;
  closeSharedImportModal();
  onApply(plan, selection);
}

export function bindSharedImportEvents() {
  byId('sharedImportModeButtons').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (!btn || btn.dataset.mode === current.modeId) return;
    setMode(btn.dataset.mode);
    byId('sharedImportModeButtons').querySelector('[aria-checked="true"]').focus();
  });
  byId('sharedImportCats').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    current.categoryId = btn.dataset.category;
    render();
  });
  byId('sharedImportList').addEventListener('change', (e) => {
    const box = e.target.closest('input[data-key]');
    if (!box) return;
    if (box.checked) current.selection.add(box.dataset.key); else current.selection.delete(box.dataset.key);
    renderSummary();
  });
  byId('btnSharedImportAll').addEventListener('click', () => setAllInCategory(true));
  byId('btnSharedImportNone').addEventListener('click', () => setAllInCategory(false));
  byId('btnSharedImportOk').addEventListener('click', confirmImport);
  byId('btnSharedImportCancel').addEventListener('click', closeSharedImportModal);
  byId('btnSharedImportClose').addEventListener('click', closeSharedImportModal);
}
