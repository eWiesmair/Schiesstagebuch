// Tagebuch-Ansicht: Suche, einklappbare Filter, Sortierung, kompakte Eintragskarten.
import { compareEntriesByDate, summarizeEntry } from '../core/entry.js';
import { formatShortDate } from '../core/format.js';
import { cloneSessionToEditor, getWeaponLabel } from '../core/model.js';
import { getSessionType, getSessionTypeLabel } from '../core/scoring.js';
import { getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { openEntryView } from './entryView.js';

const FILTER_IDS = ['filterWeapon', 'filterDistance', 'filterMode', 'filterType'];

// Filter ein-/ausklappen (Standard: eingeklappt)
export function renderFilterPanel() {
  const open = store.logbookFiltersOpen;
  byId('logbookFilterPanel').classList.toggle('hidden', !open);
  byId('btnToggleFilters').setAttribute('aria-expanded', String(open));
  byId('filterChevron').classList.toggle('rotate-180', open);
}

export function toggleFilterPanel() {
  store.logbookFiltersOpen = !store.logbookFiltersOpen;
  renderFilterPanel();
}

export function populateFilterDropdowns() {
  // Waffe + Kaliber getrennt (z. B. „CZ Shadow 2 · 9×19“ und „CZ Shadow 2 · .22lr“)
  const weapons = [...new Set(store.sessions.map(getWeaponLabel).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  const distances = [...new Set(store.sessions.map(s => s.distance).filter(Boolean))].sort((a, b) => {
    const na = parseFloat(a) || 9999, nb = parseFloat(b) || 9999;
    return na - nb;
  });

  ['filterWeapon', 'statsFilterWeapon'].forEach(elId => {
    const sel = byId(elId);
    const prev = sel.value;
    sel.innerHTML = '<option value="">Alle Waffen</option>';
    weapons.forEach(w => {
      const opt = document.createElement('option');
      opt.value = w; opt.textContent = w;
      sel.appendChild(opt);
    });
    sel.value = weapons.includes(prev) ? prev : '';
  });

  ['filterDistance', 'statsFilterDistance'].forEach(elId => {
    const sel = byId(elId);
    const prev = sel.value;
    sel.innerHTML = '<option value="">Alle Distanzen</option>';
    distances.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d; opt.textContent = d;
      sel.appendChild(opt);
    });
    sel.value = distances.includes(prev) ? prev : '';
  });
}

export function renderLogbookView() {
  populateFilterDropdowns();

  const query = (byId('filterSearch').value || '').trim().toLowerCase();
  const fWeapon = byId('filterWeapon').value;
  const fDist = byId('filterDistance').value;
  const fMode = byId('filterMode').value;
  const fType = byId('filterType').value;
  const fSort = byId('filterSort').value;

  // Anzahl aktiver Filter (inkl. abweichender Sortierung) am eingeklappten Filter-Button
  const activeCount = FILTER_IDS.filter(id => byId(id).value).length + (fSort !== 'date_desc' ? 1 : 0);
  const countEl = byId('filterActiveCount');
  countEl.textContent = String(activeCount);
  countEl.classList.toggle('hidden', !activeCount);
  byId('btnResetFilters').classList.toggle('hidden', !(query || activeCount));
  renderFilterPanel();

  let filtered = store.sessions.filter(s => {
    if (fWeapon && getWeaponLabel(s) !== fWeapon) return false;
    if (fDist && s.distance !== fDist) return false;
    if (fMode && s.scoringMode !== fMode) return false;
    if (fType && getSessionType(s) !== fType) return false;
    if (query) {
      const hay = [s.weaponName, s.weaponCaliber, s.distance, s.ammo, s.location, s.date, formatShortDate(s.date), getSessionTypeLabel(s), s.competitionName, s.competitionReport]
        .join(' ').toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  // Kartendaten einmal je Eintrag: Titel für die Sortierung am selben Tag, danach für die Anzeige
  const cards = new Map(filtered.map(s => [s, summarizeEntry(cloneSessionToEditor(s), store.scoringProfiles)]));
  const dateKey = (s) => ({ date: s.date, ceremony: getSessionType(s) === 'ceremony', title: cards.get(s).title, updatedAt: s.updatedAt });
  const byDate = (a, b, asc) => compareEntriesByDate(dateKey(a), dateKey(b), asc);
  const metric = { score_desc: 'totalScore', avg_desc: 'avgShot', hf_desc: 'hitFactor' }[fSort];
  filtered.sort((a, b) => {
    if (fSort === 'date_asc') return byDate(a, b, true);
    if (metric) return ((getSessionSummary(b)[metric] || 0) - (getSessionSummary(a)[metric] || 0)) || byDate(a, b, false);
    return byDate(a, b, false);
  });

  byId('logbookFilterSummary').textContent =
    `${filtered.length} von ${store.sessions.length} ${store.sessions.length === 1 ? 'Eintrag' : 'Einträgen'} angezeigt`;

  const listEl = byId('logbookList');
  const emptyEl = byId('logbookEmptyState');
  listEl.innerHTML = '';

  if (filtered.length === 0) {
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  filtered.forEach(s => {
    const e = cards.get(s);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'w-full text-left rounded-2xl bg-tactical-900 hover:bg-tactical-850 border border-white/10 hover:border-gold-500/40 px-3.5 py-3 transition active:scale-[0.99] touch-manipulation space-y-0.5';
    card.setAttribute('aria-label', `${e.date} ${e.title} ansehen`);
    const line = (cls) => { const d = document.createElement('div'); d.className = `flex items-baseline justify-between gap-3 ${cls}`; card.appendChild(d); return d; };
    const span = (parent, cls, text) => { const el = document.createElement('span'); el.className = cls; el.textContent = text; parent.appendChild(el); return el; };

    const l1 = line('');
    const head = span(l1, 'min-w-0 truncate text-xs font-semibold text-slate-400', `${e.date} · `);
    span(head, e.highlight ? 'text-gold-300 font-bold' : '', e.type);
    span(l1, 'shrink-0 font-condensed text-xl font-bold leading-none text-gold-400', e.primary);

    const l2 = line('');
    span(l2, 'min-w-0 truncate text-sm font-bold text-white', e.title);
    span(l2, 'shrink-0 text-xs font-semibold text-slate-400', e.secondary);

    if (e.subtitle) span(line(''), 'min-w-0 truncate text-xs text-slate-400', e.subtitle);

    card.addEventListener('click', () => openEntryView(s.id, 'logbook'));
    listEl.appendChild(card);
  });
}
