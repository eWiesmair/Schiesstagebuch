// Stammdaten übernehmen: Vorschau mit Unterschieden und Häkchen je Datensatz (Datei-Import und Vorlage der App).
// Neue und geänderte Datensätze sind vorausgewählt; gleiche und Namenskonflikte sind nicht wählbar.
// Auch für den Abgleich-Vergleich beim Backup-Import (V4): eigener Titel/Hinweis, Weiter ohne Auswahl möglich.
import { defaultShareSelection, isSelectableShareItem, shareItemKey } from '../core/share.js';
import { byId } from './dom.js';

const modal = () => byId('sharedImportModal');
const DEFAULTS = {
  title: 'Stammdaten übernehmen',
  hint: 'Häkchen = übernehmen. Geänderte Datensätze werden auf den Stand der Datei gebracht; Trainings, Waffen und persönliche Daten bleiben unberührt.',
  okLabel: (n) => `Übernehmen (${n})`,
  allowEmpty: false
};
let current = { plan: [], selection: new Set(), categoryId: '', onApply: null, opts: DEFAULTS };

const STATUS = {
  new: { label: 'Neu', cls: 'bg-emerald-500/15 text-emerald-300' },
  changed: { label: 'Geändert', cls: 'bg-sky-500/15 text-sky-300' },
  same: { label: 'Gleich', cls: 'bg-white/5 text-slate-400' },
  conflict: { label: 'Name vergeben', cls: 'bg-amber-500/15 text-amber-300' }
};

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

const selectedIn = (p) => p.items.filter(it => current.selection.has(shareItemKey(p.id, it.index))).length;
const currentCategory = () => current.plan.find(p => p.id === current.categoryId) || current.plan[0];

function renderCategories() {
  const box = byId('sharedImportCats');
  box.replaceChildren(...current.plan.map(p => {
    const on = p.id === currentCategory().id;
    const btn = el('button', `shrink-0 px-3 py-2 rounded-full border text-xs font-semibold transition ${on
      ? 'border-gold-400 text-gold-300 bg-gold-500/10' : 'border-white/10 text-slate-400 bg-tactical-850 hover:text-slate-200'}`,
    `${p.label} ${selectedIn(p)}/${p.items.length}`);
    btn.type = 'button';
    btn.dataset.category = p.id;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(on));
    return btn;
  }));
}

function renderRow(p, item) {
  const key = shareItemKey(p.id, item.index);
  const selectable = isSelectableShareItem(item);
  const li = el('li', `rounded-xl border border-white/10 bg-tactical-850${item.status === 'same' ? ' opacity-60' : ''}`);
  li.dataset.status = item.status;
  const label = el('label', `flex items-center gap-2.5 px-3 py-2 min-h-[44px] ${selectable ? 'cursor-pointer' : ''}`);
  const box = el('input', 'w-[18px] h-[18px] accent-gold-500 shrink-0');
  box.type = 'checkbox';
  box.dataset.key = key;
  box.checked = current.selection.has(key);
  box.disabled = !selectable;
  const st = { ...STATUS[item.status], ...(item.statusLabel ? { label: item.statusLabel } : {}) };
  label.append(box, el('span', 'flex-1 min-w-0 text-sm font-semibold text-slate-100 break-words', item.name),
    el('span', `shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${st.cls}`, st.label));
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
  if (item.status === 'conflict') {
    li.append(el('p', 'pl-10 pr-3 pb-2 text-[11px] text-amber-200/80', 'Ein anderer eigener Datensatz trägt schon diesen Namen – bleibt unverändert.'));
  }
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
  const n = (s) => p.items.filter(it => it.status === s).length;
  byId('sharedImportCounts').textContent = [
    `${n('new')} neu`, `${n('changed')} geändert`, `${n('same')} gleich`, n('conflict') ? `${n('conflict')} Name vergeben` : ''
  ].filter(Boolean).join(' · ');
  byId('sharedImportList').replaceChildren(...p.items.map(it => renderRow(p, it)));
  renderSummary();
}

/**
 * Vorschau öffnen. plan: planSharedImport(); source: Zeile unter dem Titel (z. B. „Vorlage · Stand 11.12.2026“);
 * onApply(plan, selection): übernimmt die ausgewählten Datensätze (Set von shareItemKey).
 * opts: { title, hint, okLabel(n), allowEmpty } – Standard: Stammdaten übernehmen.
 */
export function openSharedImportModal(plan, source, onApply, opts = {}) {
  const first = plan.find(p => p.items.some(isSelectableShareItem)) || plan[0];
  current = { plan, selection: defaultShareSelection(plan), categoryId: first ? first.id : '', onApply, opts: { ...DEFAULTS, ...opts } };
  byId('sharedImportTitle').textContent = current.opts.title;
  byId('sharedImportHint').textContent = current.opts.hint;
  byId('sharedImportSource').textContent = source || '';
  render();
  modal().classList.remove('hidden');
}

export function closeSharedImportModal() {
  modal().classList.add('hidden');
  current = { plan: [], selection: new Set(), categoryId: '', onApply: null, opts: DEFAULTS };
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
  modal().addEventListener('click', (e) => { if (e.target.id === 'sharedImportModal') closeSharedImportModal(); });
}
